import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from '../shared/BrandLogo';
import { Icon, type IconName } from '../shared/Icon';
import { PublishingLibraryPage } from '../features/publications/PublishingLibraryPage';
import { PublicationPage } from '../features/publications/PublicationPage';
import { DashboardPage } from '../pages/DashboardPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { ClientsPage } from '../pages/ClientsPage';
import { DEFAULT_PREFS, SettingsPage, type WorkspacePrefs } from '../pages/SettingsPage';
import { brandStyle, brandingFromLink } from '../shared/branding';
import { ApiConsole } from '../shared/ApiConsole';
import type { DemoTemplate } from '../data/templates';
import {
  cleanupSessionOnLeave,
  createFromTemplate,
  deleteTemporaryPublication,
  getPublication,
  getPublicationEmbedUrl,
  getPublicationStats,
  getPublications,
  requestJson,
  uploadPublication,
  DEFAULT_UPLOAD_OPTIONS,
  type ApiCredentials,
  type Publication,
  type PublicationStats,
  type UploadAssets,
  type UploadOptions,
  type UploadSource,
} from '../features/publications/publications';

export type NavPage = 'dashboard' | 'publishing-library' | 'publication' | 'analytics' | 'clients' | 'settings';

// Hash URLs: the back button, reloads and shared links all land on the right page, inside the iframe too.
const SLUGS: Record<NavPage, string> = {
  dashboard: 'home',
  'publishing-library': 'publications',
  publication: 'publications', // followed by /<collectionHash>
  analytics: 'analytics',
  clients: 'clients',
  settings: 'settings',
};
const TITLES: Record<NavPage, string> = {
  dashboard: 'Home',
  'publishing-library': 'Publications',
  publication: 'Publication',
  analytics: 'Analytics',
  clients: 'Clients',
  settings: 'Settings',
};

type Route = { page: NavPage; id: string | null };

function routeFromHash(): Route {
  const slug = window.location.hash.replace(/^#\/?/, '');
  const detail = slug.match(/^publications\/([A-Za-z0-9_-]+)$/);
  if (detail) return { page: 'publication', id: detail[1] };
  const match = (Object.keys(SLUGS) as NavPage[]).find((page) => page !== 'publication' && SLUGS[page] === slug);
  return { page: match ?? 'dashboard', id: null };
}

type UserStats = {
  impressions: number;
  views: number;
  time_spent: number;
  downloads: number;
  api_uploads_left: number;
};

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** A readable default title: the file name (or the last part of the link) without its extension. */
function sourceName(source: UploadSource) {
  const name = source.kind === 'file' ? source.file.name : decodeURIComponent(source.url.split(/[?#]/)[0].split('/').pop() || 'Upload');
  return name.replace(/\.(pdf|jpe?g)$/i, '');
}

function createOptimisticPublication(source: UploadSource, options: UploadOptions): Publication {
  const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: tempId,
    title: options.title.trim() || sourceName(source),
    collectionHash: tempId,
    directLink: '',
    description: options.description.trim(),
    thumbnailUrl: 'https://placehold.co/500x700/e2e8f0/475569?text=Processing',
    createdDate: new Date().toISOString().replace('T', ' ').slice(0, 19),
    status: 'processing',
    isProcessing: true,
    isTemporary: true,
  };
}

function createUploadedPublication(uploadData: any, source: UploadSource, options: UploadOptions): Publication {
  const status = String(uploadData?.collectionStatus ?? 'processing');

  return {
    id: String(uploadData?.collectionHash ?? `upload-${Date.now()}`),
    title: String(
      uploadData?.collectionTitle ?? (options.title.trim() || sourceName(source)),
    ),
    collectionHash: String(uploadData?.collectionHash ?? ''),
    directLink: String(uploadData?.directLink ?? ''),
    description: String(uploadData?.collectionDescription ?? options.description.trim()),
    thumbnailUrl:
      String(uploadData?.coverImage ?? '') ||
      'https://placehold.co/500x700/e2e8f0/475569?text=Processing',
    createdDate: String(
      uploadData?.createdDate ?? new Date().toISOString().replace('T', ' ').slice(0, 19),
    ),
    status,
    isProcessing: status.toLowerCase() === 'processing',
    isTemporary: true,
  };
}

const branding = brandingFromLink(window.location.search);

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const activePage = route.page;
  const [prefs, setPrefs] = useState<WorkspacePrefs>({ ...DEFAULT_PREFS, workspaceName: branding.name || DEFAULT_PREFS.workspaceName });
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [focusClientId, setFocusClientId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedPublication, setSelectedPublication] = useState<Publication | null>(null);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedCode, setEmbedCode] = useState('');
  const [stats, setStats] = useState<PublicationStats | null>(null);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [publicationStats, setPublicationStats] = useState<Record<string, PublicationStats | null>>({});
  const isEmbedded = useMemo(() => window.self !== window.top, []);

  // Committed only when Settings is saved; typing a key must not fire API calls with half a key.
  const [credentials, setCredentials] = useState<ApiCredentials | undefined>();

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const name = activePage === 'publication' && selectedPublication ? selectedPublication.title : TITLES[activePage];
    document.title = `${name} – ${prefs.workspaceName}`;
  }, [activePage, prefs.workspaceName, selectedPublication]);

  useEffect(() => {
    if (message?.type !== 'success') return;
    const timer = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    // Coming back via back/forward cache would show uploads the beacon already deleted: start fresh.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pagehide', cleanupSessionOnLeave);
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener('pagehide', cleanupSessionOnLeave);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);

  useEffect(() => {
    if (!isEmbedded) return;

    let frame: number | null = null;
    let lastHeight = 0;
    let lock = false;

    const postHeight = () => {
      if (lock) return;

      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = window.requestAnimationFrame(() => {
        const nextHeight = Math.max(
          document.body.scrollHeight,
          document.documentElement.scrollHeight,
        );

        if (!Number.isFinite(nextHeight) || nextHeight <= 0) return;
        if (Math.abs(nextHeight - lastHeight) < 12) return;

        lastHeight = nextHeight;
        lock = true;

        window.parent.postMessage(
          {
            type: 'flipsnack-playground-height',
            height: nextHeight,
          },
          '*',
        );

        window.setTimeout(() => {
          lock = false;
        }, 120);
      });
    };

    const resizeObserver = new ResizeObserver(() => {
      postHeight();
    });

    resizeObserver.observe(document.body);

    window.addEventListener('load', postHeight);

    // do NOT listen to window resize on mobile iframe embeds
    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    if (!isMobile) {
      window.addEventListener('resize', postHeight);
    }

    const timeoutId = window.setTimeout(postHeight, 150);
    postHeight();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('load', postHeight);
      if (!isMobile) {
        window.removeEventListener('resize', postHeight);
      }
      window.clearTimeout(timeoutId);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [isEmbedded, activePage, publications.length, loading, uploading]);

  const navItems: Array<{ id: NavPage; label: string; icon: IconName }> = [
    { id: 'dashboard', label: 'Home', icon: 'home' },
    { id: 'publishing-library', label: 'Publications', icon: 'book' },
    { id: 'analytics', label: 'Analytics', icon: 'chart' },
    { id: 'clients', label: 'Clients', icon: 'users' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setMessage(null);

    try {
      const items = await getPublications(query, credentials);
      setPublications(items);
    } catch (error) {
      setMessage({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Failed to load the publishing library.',
      });
    } finally {
      setLoading(false);
    }
  }, [query, credentials]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError('');

    try {
      const data = await requestJson<{ data?: Record<string, unknown> }>('user.getStats', {}, credentials);
      const payload = data.data ?? {};

      setUserStats({
        impressions: Number(payload?.impressions ?? 0),
        views: Number(payload?.views ?? 0),
        time_spent: Number(payload?.time_spent ?? 0),
        downloads: Number(payload?.downloads ?? 0),
        api_uploads_left: Number(payload?.api_uploads_left ?? 0),
      });
    } catch (error) {
      setAnalyticsError(error instanceof Error ? error.message : 'Failed to load account stats.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [credentials]);

  const handleSaveSettings = useCallback(
    (next: { prefs: WorkspacePrefs; credentials?: ApiCredentials }) => {
      setPrefs(next.prefs);
      const changed = next.credentials?.apiKey !== credentials?.apiKey || next.credentials?.apiSecret !== credentials?.apiSecret;
      if (changed) {
        // New account: drop cached stats. The library and analytics effects reload on the new credentials.
        setPublicationStats({});
        setCredentials(next.credentials);
      }
    },
    [credentials],
  );

  // Latest list for lookups inside effects that shouldn't rerun on every list change.
  const publicationsRef = useRef(publications);
  publicationsRef.current = publications;

  const openPreview = useCallback((publication: Publication) => {
    if (publication.collectionHash.startsWith('temp-')) {
      setMessage({ type: 'error', text: 'The publication is still uploading. Wait a moment and try again.' });
      return;
    }
    // Show what we already know at once; the route effect fills in the rest.
    setSelectedPublication(publication);
    window.location.hash = `/publications/${publication.collectionHash}`;
    window.scrollTo({ top: 0 });
  }, []);

  // The publication page loads from the URL, so reloads and shared links work too.
  useEffect(() => {
    if (route.page !== 'publication' || !route.id) return;
    const hash = route.id;
    const isTemporary = publicationsRef.current.find((item) => item.collectionHash === hash)?.isTemporary ?? false;
    let cancelled = false;

    setSelectedPublication((current) => (current?.collectionHash === hash ? current : null));
    setEmbedUrl('');
    setEmbedCode('');
    setStats(null);
    setMessage(null);

    Promise.all([getPublication(hash, credentials), getPublicationEmbedUrl(hash, credentials)])
      .then(([detail, nextEmbedUrl]) => {
        if (cancelled) return;
        setSelectedPublication({ ...detail, isTemporary });
        setEmbedUrl(nextEmbedUrl);
        setEmbedCode(
          nextEmbedUrl ? `<iframe src="${nextEmbedUrl}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>` : '',
        );
      })
      .catch((error) => {
        if (!cancelled) setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Could not open this publication.' });
      });
    // Stats can be missing for a fresh upload; that must not block the page.
    getPublicationStats(hash, credentials).then(
      (next) => !cancelled && setStats(next),
      () => !cancelled && setStats(null),
    );

    return () => {
      cancelled = true;
    };
  }, [route.page, route.id, credentials]);

  const pollUntilReady = useCallback(
    async (collectionHash: string) => {
      try {
        for (let attempt = 0; attempt < 60; attempt += 1) {
          const fetched = await getPublication(collectionHash, credentials);

          setPublications((current) =>
            current.map((item) =>
              item.collectionHash === collectionHash ? { ...fetched, isTemporary: item.isTemporary } : item,
            ),
          );

          if (!fetched.isProcessing) break;
          await sleep(2500);
        }
      } catch {
        // ignore polling noise while processing
      }
    },
    [credentials],
  );

  const handleUpload = useCallback(
    async (source: UploadSource, options: UploadOptions, assets: UploadAssets) => {
      setUploading(true);
      setMessage(null);

      const optimisticPublication = { ...createOptimisticPublication(source, options), isTemporary: !credentials };
      setPublications((current) => [optimisticPublication, ...current]);

      try {
        const result = await uploadPublication(source, options, assets, credentials);
        const uploadedPublication = { ...createUploadedPublication(result.data ?? {}, source, options), isTemporary: !credentials };

        setPublications((current) =>
          current.map((item) =>
            item.collectionHash === optimisticPublication.collectionHash
              ? uploadedPublication
              : item,
          ),
        );

        void pollUntilReady(uploadedPublication.collectionHash);

        if (activePage === 'analytics') {
          await loadAnalytics();
        }
      } catch (error) {
        setPublications((current) =>
          current.filter((item) => item.collectionHash !== optimisticPublication.collectionHash),
        );

        setMessage({
          type: 'error',
          text: error instanceof Error ? error.message : 'Upload failed.',
        });
      } finally {
        setUploading(false);
      }
    },
    [activePage, loadAnalytics, credentials, pollUntilReady],
  );

  const handleCreateFromTemplate = useCallback(
    async (template: DemoTemplate, title: string, values: Record<string, string>) => {
      setUploading(true);
      setMessage(null);
      try {
        const collectionHash = await createFromTemplate(
          title,
          [
            {
              sectionType: 'static',
              templates: [{ templateHash: template.templateHash, templatePages: template.templatePages }],
              elements: Object.entries(values).map(([name, value]) => ({ name, value })),
            },
          ],
          credentials,
        );

        setPublications((current) => [
          {
            id: collectionHash,
            collectionHash,
            title: title || template.name,
            description: '',
            directLink: '',
            thumbnailUrl: '',
            createdDate: '',
            status: 'processing',
            isProcessing: true,
            isTemporary: !credentials,
          },
          ...current,
        ]);
        void pollUntilReady(collectionHash);
      } catch (error) {
        setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Could not create from template.' });
      } finally {
        setUploading(false);
      }
    },
    [credentials, pollUntilReady],
  );

  const handleDeleteTemporary = useCallback(async (publication: Publication) => {
    if (!publication.isTemporary) return;
    if (!window.confirm(`Delete "${publication.title}"? This can't be undone.`)) return;

    try {
      await deleteTemporaryPublication(publication.collectionHash, credentials);
      setMessage({ type: 'success', text: `Deleted "${publication.title}".` });
      setPublications((current) =>
        current.filter((item) => item.collectionHash !== publication.collectionHash),
      );

      if (selectedPublication?.collectionHash === publication.collectionHash) {
        if (activePage === 'publication') window.location.hash = '/publications';
        setSelectedPublication(null);
        setEmbedUrl('');
        setEmbedCode('');
        setStats(null);
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Delete failed.',
      });
    }
  }, [selectedPublication, credentials, activePage]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    // Every page uses the library. Debounce typing in search; load right away otherwise.
    const timer = window.setTimeout(() => void loadLibrary(), query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [loadLibrary, query]);

  // Per-publication stats for Home and Analytics, fetched once per ready publication.
  useEffect(() => {
    const missing = publications.filter(
      (item) => !item.isProcessing && !item.collectionHash.startsWith('temp-') && !(item.collectionHash in publicationStats),
    );
    if (missing.length === 0) return;

    void Promise.allSettled(missing.slice(0, 12).map((item) => getPublicationStats(item.collectionHash, credentials))).then(
      (results) =>
        setPublicationStats((current) => {
          const next = { ...current };
          results.forEach((result, index) => {
            next[missing[index].collectionHash] = result.status === 'fulfilled' ? result.value : null;
          });
          return next;
        }),
    );
  }, [publications, publicationStats, credentials]);

  const openPage = (page: NavPage) => {
    if (page === activePage) return;
    window.location.hash = `/${SLUGS[page]}`;
    window.scrollTo({ top: 0 });
  };

  const uploadDefaults: UploadOptions = {
    ...DEFAULT_UPLOAD_OPTIONS,
    collectionStatus: prefs.visibility,
    enableDownload: prefs.allowDownloads,
    playerAccentColor: branding.brand || DEFAULT_UPLOAD_OPTIONS.playerAccentColor,
  };

  return (
    <div className={`app-shell ${isEmbedded ? 'is-embedded' : ''}`} style={brandStyle(branding)}>
      <aside className="sidebar">
        <div className="sidebar__brand">
          {branding.logo ? <img className="sidebar__logo" src={branding.logo} alt="" /> : <BrandLogo />}
          <span>{prefs.workspaceName}</span>
        </div>

        <nav className="sidebar__nav" aria-label="Main">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activePage === item.id || (activePage === 'publication' && item.id === 'publishing-library') ? 'is-active' : ''}
              aria-current={activePage === item.id ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => openPage(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar__account">
          <span className="avatar" aria-hidden="true">AM</span>
          <span className="sidebar__who">
            <strong>Alex Morgan</strong>
            <span>{credentials ? 'Your Flipsnack account' : 'Demo workspace'}</span>
          </span>
        </div>
      </aside>

      <div className="main">
        <div className="demo-bar" role="note">
          <span>
            {credentials
              ? 'Connected to your Flipsnack account. Changes are real.'
              : (
                <>
                  Demo: a sample client app built on the Flipsnack API.
                  <span className="demo-bar__more"> Your uploads are private and deleted when you leave.</span>
                </>
              )}
          </span>
          <span className="demo-bar__links">
            {credentials ? null : (
              <button type="button" className="link-button" onClick={() => openPage('settings')}>
                Use your API keys
              </button>
            )}
            <a
              href="https://www.flipsnack.com/contact-sales?utm_source=brightstudio&utm_medium=api_demo&utm_campaign=request_access_cta"
              target="_blank"
              rel="noreferrer"
            >
              Request API access
            </a>
          </span>
        </div>

        <main className="content">
          {activePage === 'publishing-library' ? (
            <PublishingLibraryPage
              publications={publications}
              loading={loading}
              uploading={uploading}
              query={query}
              message={message}
              onQueryChange={setQuery}
              onUpload={(source, options, assets) => void handleUpload(source, options, assets)}
              isDemo={!credentials}
              onOpenPreview={openPreview}
              onDeleteTemporary={(publication) => void handleDeleteTemporary(publication)}
              onCreateFromTemplate={(template, title, values) => void handleCreateFromTemplate(template, title, values)}
              uploadDefaults={uploadDefaults}
              pendingFile={pendingFile}
              onPendingFileHandled={() => setPendingFile(null)}
            />
          ) : null}

          {activePage === 'publication' ? (
            <PublicationPage
              publication={selectedPublication}
              embedUrl={embedUrl}
              embedCode={embedCode}
              stats={stats}
              message={message}
              isDemo={!credentials}
              credentials={credentials}
              onUpdated={(updated) => {
                setSelectedPublication(updated);
                setPublications((current) =>
                  current.map((item) => (item.collectionHash === updated.collectionHash ? updated : item)),
                );
              }}
              onBack={() => openPage('publishing-library')}
              onDelete={(publication) => void handleDeleteTemporary(publication)}
            />
          ) : null}

          {activePage === 'dashboard' ? (
            <DashboardPage
              publications={publications}
              publicationStats={publicationStats}
              loading={loading}
              onOpenPreview={openPreview}
              onOpenPage={openPage}
              onUploadFile={(file) => {
                setPendingFile(file);
                openPage('publishing-library');
              }}
              onOpenClient={(clientId) => {
                setFocusClientId(clientId);
                openPage('clients');
              }}
            />
          ) : null}

          {activePage === 'analytics' ? (
            <AnalyticsPage
              stats={userStats}
              publications={publications}
              publicationStats={publicationStats}
              loading={analyticsLoading}
              error={analyticsError}
              onOpenPreview={openPreview}
            />
          ) : null}

          {activePage === 'clients' ? (
            <ClientsPage
              publications={publications}
              credentials={credentials}
              workspaceName={prefs.workspaceName}
              initialClientId={focusClientId}
            />
          ) : null}

          {activePage === 'settings' ? (
            <SettingsPage prefs={prefs} credentials={credentials} onSave={handleSaveSettings} />
          ) : null}
        </main>
      </div>

      <ApiConsole />

    </div>
  );
}
