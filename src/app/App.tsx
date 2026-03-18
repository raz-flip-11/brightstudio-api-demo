import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppBrand } from '../shared/AppBrand';
import { PublishingLibraryPage } from '../features/publications/PublishingLibraryPage';
import { PreviewModal } from '../features/publications/PreviewModal';
import { DashboardPage } from '../pages/DashboardPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { ClientsPage } from '../pages/ClientsPage';
import { SettingsPage } from '../pages/SettingsPage';
import {
  deleteTemporaryPublication,
  getPublication,
  getPublicationEmbedUrl,
  getPublicationStats,
  getPublications,
  getTemporaryPublicationHashes,
  mergeTemporaryFlags,
  type Publication,
  type PublicationStats,
  uploadPublication,
} from '../features/publications/publications';

type NavPage = 'dashboard' | 'publishing-library' | 'analytics' | 'clients' | 'settings';

type UserStats = {
  impressions: number;
  views: number;
  time_spent: number;
  downloads: number;
  api_uploads_left: number;
};

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('publishing-library');
  const [query, setQuery] = useState('');
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedPublication, setSelectedPublication] = useState<Publication | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedCode, setEmbedCode] = useState('');
  const [stats, setStats] = useState<PublicationStats | null>(null);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const isEmbedded = useMemo(() => window.self !== window.top, []);

  useEffect(() => {
    if (!isEmbedded) return;

    let frame: number | null = null;

    const postHeight = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = window.requestAnimationFrame(() => {
        const root = document.documentElement;
        const body = document.body;
        const height = Math.max(
          root.scrollHeight,
          root.offsetHeight,
          body.scrollHeight,
          body.offsetHeight,
        );

        window.parent.postMessage(
          {
            type: 'flipsnack-playground-height',
            height,
          },
          '*',
        );
      });
    };

    const resizeObserver = new ResizeObserver(() => {
      postHeight();
    });

    resizeObserver.observe(document.body);
    resizeObserver.observe(document.documentElement);
    window.addEventListener('load', postHeight);
    window.addEventListener('resize', postHeight);
    postHeight();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('load', postHeight);
      window.removeEventListener('resize', postHeight);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [
    activePage,
    analyticsLoading,
    embedUrl,
    isEmbedded,
    loading,
    message,
    previewOpen,
    publications.length,
    query,
    selectedPublication,
    stats,
    uploading,
    userStats,
  ]);


  const navItems = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'publishing-library', label: 'Publishing library' },
      { id: 'analytics', label: 'Analytics' },
      { id: 'clients', label: 'Clients' },
      { id: 'settings', label: 'Settings' },
    ] as Array<{ id: NavPage; label: string }>,
    [],
  );

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [items, tempHashes] = await Promise.all([
        getPublications(query),
        getTemporaryPublicationHashes(),
      ]);
      setPublications(mergeTemporaryFlags(items, tempHashes));
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to load the publishing library.',
      });
    } finally {
      setLoading(false);
    }
  }, [query]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const response = await fetch('/api/flipsnack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'user.getStats', params: {} }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to load account stats.');
      }

      const payload = data?.data && typeof data.data === 'object' ? data.data : data;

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
  }, []);

  const openPreview = useCallback(async (publication: Publication) => {
    setPreviewOpen(true);
    setSelectedPublication(publication);
    setEmbedUrl('');
    setEmbedCode('');
    setStats(null);
    setMessage(null);

    try {
      const [detailPublication, nextEmbedUrl, nextStats] = await Promise.all([
        getPublication(publication.collectionHash),
        getPublicationEmbedUrl(publication.collectionHash),
        getPublicationStats(publication.collectionHash),
      ]);

      setSelectedPublication({ ...detailPublication, isTemporary: publication.isTemporary });
      setEmbedUrl(nextEmbedUrl);
      setEmbedCode(nextEmbedUrl ? `<iframe src="${nextEmbedUrl}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>` : '');
      setStats(nextStats);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Failed to open publication preview.',
      });
    }
  }, []);

  const handleUpload = useCallback(async (file: File) => {
    setUploading(true);
    setMessage(null);

    try {
      const result = await uploadPublication(file);
      setMessage({
        type: 'success',
        text: result.data?.collectionTitle
          ? `Upload started for "${result.data.collectionTitle}". Temporary demo uploads can be deleted automatically later.`
          : 'Upload started successfully.',
      });

      await loadLibrary();
      if (activePage === 'analytics') {
        await loadAnalytics();
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Upload failed.',
      });
    } finally {
      setUploading(false);
    }
  }, [activePage, loadAnalytics, loadLibrary]);

  const handleDeleteTemporary = useCallback(async (publication: Publication) => {
    if (!publication.isTemporary) return;

    try {
      await deleteTemporaryPublication(publication.collectionHash);
      setMessage({ type: 'success', text: `Deleted "${publication.title}".` });
      setPublications((current) => current.filter((item) => item.collectionHash !== publication.collectionHash));

      if (selectedPublication?.collectionHash === publication.collectionHash) {
        setPreviewOpen(false);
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
  }, [selectedPublication]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (activePage === 'publishing-library') {
      void loadLibrary();
    }
  }, [activePage, loadLibrary]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <AppBrand />

          <nav className="topbar-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={activePage === item.id ? 'active' : ''}
                onClick={() => setActivePage(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="topbar-badge">API demo</div>
      </header>

      <main className="content">
        {activePage === 'publishing-library' ? (
          <PublishingLibraryPage
            publications={publications}
            loading={loading}
            uploading={uploading}
            query={query}
            message={message}
            onQueryChange={setQuery}
            onUpload={(file) => void handleUpload(file)}
            onOpenPreview={(publication) => void openPreview(publication)}
            onDeleteTemporary={(publication) => void handleDeleteTemporary(publication)}
          />
        ) : null}

        {activePage === 'dashboard' ? (
          <DashboardPage
            publications={publications}
            stats={userStats}
            onOpenLibrary={() => setActivePage('publishing-library')}
            onOpenAnalytics={() => setActivePage('analytics')}
            onOpenClients={() => setActivePage('clients')}
          />
        ) : null}

        {activePage === 'analytics' ? (
          <AnalyticsPage
            stats={userStats}
            loading={analyticsLoading}
            error={analyticsError}
          />
        ) : null}

        {activePage === 'clients' ? (
          <ClientsPage
            title="Clients"
            description="Track clients, manage outreach, and share publications with the right contacts."
          />
        ) : null}

        {activePage === 'settings' ? <SettingsPage /> : null}
      </main>

      <PreviewModal
        publication={selectedPublication}
        open={previewOpen}
        embedUrl={embedUrl}
        embedCode={embedCode}
        loading={loading}
        stats={stats}
        message={message}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
