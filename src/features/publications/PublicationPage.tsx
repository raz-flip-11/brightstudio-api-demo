import { useEffect, useRef, useState } from 'react';
import type { ApiCredentials, Publication, PublicationStats } from './publications';
import { Icon } from '../../shared/Icon';
import { formatDate, formatDuration } from '../../shared/format';
import { AccessPanel, CustomizePanel, DownloadHtmlButton, EmailPanel } from './PublicationTools';

type Props = {
  /** Null while the page is loading from a fresh URL. */
  publication: Publication | null;
  embedUrl: string;
  embedCode: string;
  stats: PublicationStats | null;
  message: { type: 'success' | 'error'; text: string } | null;
  isDemo: boolean;
  credentials?: ApiCredentials;
  onUpdated: (publication: Publication) => void;
  onBack: () => void;
  onDelete: (publication: Publication) => void;
};

// Facts and stats sit in the summary under the flipbook; the tabs are only for things you do with it.
const TABS = [
  { id: 'share', label: 'Share' },
  { id: 'customize', label: 'Customize' },
  { id: 'access', label: 'Access' },
  { id: 'email', label: 'Email' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 2000);
    } catch {
      // clipboard blocked (for example inside some iframes): the text is still visible to select
    }
  };
  return { copied, copy };
}

export function PublicationPage({
  publication,
  embedUrl,
  embedCode,
  stats,
  message,
  isDemo,
  credentials,
  onUpdated,
  onBack,
  onDelete,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('share');
  const [frameKey, setFrameKey] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { copied, copy } = useCopy();

  const hash = publication?.collectionHash;
  useEffect(() => {
    setActiveTab('share');
    titleRef.current?.focus();
  }, [hash]);

  const back = (
    <button className="back-link" type="button" onClick={onBack}>
      <Icon name="back" size={16} />
      Publications
    </button>
  );

  if (!publication) {
    return (
      <div className="page">
        {back}
        {message ? <div className={`message-box ${message.type}`}>{message.text}</div> : <p className="empty">Loading publication…</p>}
      </div>
    );
  }

  const canEdit = !isDemo || publication.isTemporary;
  const visibility = publication.isProcessing ? 'Converting' : (publication.status || 'ready').replace(/^./, (c) => c.toUpperCase());
  const ownership = publication.isTemporary ? 'Your upload' : isDemo ? 'Sample' : 'Your account';

  return (
    <div className="page publication-page">
      <div>
        {back}
        <header className="page-header">
          <div className="pub-head">
            <h1 tabIndex={-1} ref={titleRef}>{publication.title}</h1>
            <p className="pub-head__meta">
              <span className={`status ${publication.isTemporary ? 'status--active' : ''}`}>{ownership}</span>
              {publication.isTemporary ? <span>Deleted when you leave the demo.</span> : isDemo ? <span>View only.</span> : null}
            </p>
            {publication.description ? <p className="pub-head__desc">{publication.description}</p> : null}
          </div>
          <div className="page-actions">
            <button className="ghost-button" type="button" disabled={!publication.directLink} onClick={() => copy('head', publication.directLink)}>
              {copied === 'head' ? 'Link copied' : 'Copy link'}
            </button>
            {publication.directLink ? (
              <a className="ghost-button" href={publication.directLink} target="_blank" rel="noreferrer">
                Open in new tab
              </a>
            ) : null}
            {publication.isTemporary && !publication.isProcessing ? (
              <button className="ghost-button ghost-button--danger" type="button" onClick={() => onDelete(publication)}>
                Delete
              </button>
            ) : null}
          </div>
        </header>
      </div>

      {message ? <div className={`message-box ${message.type}`}>{message.text}</div> : null}

      <div className="stage">
        {publication.isProcessing ? (
          <div className="state preview-fixed-state">Still converting. The flipbook appears here when processing finishes.</div>
        ) : embedUrl ? (
          <iframe key={frameKey} className="preview-frame" src={embedUrl} title={publication.title} allowFullScreen />
        ) : (
          <div className="state preview-fixed-state">{message?.type === 'error' ? 'Preview not available.' : 'Loading preview…'}</div>
        )}
      </div>

      <dl className="metric-strip metric-strip--five" aria-label="Summary">
        <div>
          <dt>Views</dt>
          <dd>{stats ? stats.views.toLocaleString() : '–'}</dd>
        </div>
        <div>
          <dt>Impressions</dt>
          <dd>{stats ? stats.impressions.toLocaleString() : '–'}</dd>
        </div>
        <div>
          <dt>Time per view</dt>
          <dd>{stats ? formatDuration(stats.avgTimeSpent) : '–'}</dd>
        </div>
        <div>
          <dt>Visibility</dt>
          <dd className="metric-text">{visibility}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd className="metric-text">{formatDate(publication.createdDate)}</dd>
        </div>
      </dl>

      <section className="section pub-tools">
        <div className="preview-tabs" role="tablist" aria-label="Actions">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`preview-tab ${activeTab === tab.id ? 'active' : ''}`}
              type="button"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tab-panel" role="tabpanel">
          {activeTab === 'share' ? (
            <div className="tool-card">
              <header className="tool-card__header">
                <h4>Share it</h4>
              </header>
              <div className="tool-form">
                <label className="field">
                  <span>Link</span>
                  <div className="copy-row">
                    <input className="text-input" readOnly value={publication.directLink || 'Not available yet'} />
                    <button className="ghost-button" type="button" disabled={!publication.directLink} onClick={() => copy('link', publication.directLink)}>
                      {copied === 'link' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </label>
                <label className="field">
                  <span>Embed code for your website</span>
                  <div className="copy-row">
                    <textarea className="text-input code-input" readOnly rows={3} value={embedCode || 'Not available yet'} />
                    <button className="ghost-button" type="button" disabled={!embedCode} onClick={() => copy('embed', embedCode)}>
                      {copied === 'embed' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </label>
                <DownloadHtmlButton publication={publication} credentials={credentials} />
              </div>
            </div>
          ) : null}

          {activeTab === 'customize' ? (
            <CustomizePanel
              publication={publication}
              canEdit={canEdit}
              credentials={credentials}
              onUpdated={(updated) => {
                onUpdated(updated);
                setFrameKey((key) => key + 1);
              }}
            />
          ) : null}

          {activeTab === 'access' ? <AccessPanel publication={publication} isDemo={isDemo} credentials={credentials} /> : null}
          {activeTab === 'email' ? <EmailPanel publication={publication} isDemo={isDemo} credentials={credentials} /> : null}
        </div>
      </section>
    </div>
  );
}
