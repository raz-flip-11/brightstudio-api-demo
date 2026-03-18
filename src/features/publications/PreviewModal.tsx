import { useEffect, useState } from 'react';
import type { Publication, PublicationStats } from './publications';
import { DocMethodLink } from '../../shared/DocMethodLink';

type Props = {
  publication: Publication | null;
  open: boolean;
  embedUrl: string;
  embedCode: string;
  loading: boolean;
  stats: PublicationStats | null;
  message: { type: 'success' | 'error'; text: string } | null;
  onClose: () => void;
};

type TabId = 'overview' | 'stats' | 'share';

export function PreviewModal({
  publication,
  open,
  embedUrl,
  embedCode,
  loading,
  stats,
  message,
  onClose,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  useEffect(() => {
  if (!open) {
    setCopiedLink(false);
    setCopiedEmbed(false);
  }
}, [open]);

  const handleCopyLink = async () => {
  if (!publication?.directLink) return;

  try {
    await navigator.clipboard.writeText(publication.directLink);
    setCopiedLink(true);

    window.setTimeout(() => {
      setCopiedLink(false);
    }, 2000);
  } catch {
    // ignore for now
  }
};

const handleCopyEmbed = async () => {
  if (!embedCode) return;

  try {
    await navigator.clipboard.writeText(embedCode);
    setCopiedEmbed(true);

    window.setTimeout(() => {
      setCopiedEmbed(false);
    }, 2000);
  } catch {
    // ignore for now
  }
};

  if (!open || !publication) return null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal preview-modal-fixed" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Publication preview</h2>
            <p className="modal-subtitle">
              Review the publication, see stats, and access share options without leaving the library.
            </p>
          </div>

          <div className="actions-row">
            <button className="icon-button" type="button" onClick={onClose} aria-label="Close preview">
              Close
            </button>
          </div>
        </div>

        <div className="modal-body preview-modal-body">
          <div className="preview-frame-wrap">
            {publication.isProcessing ? (
              <div className="state preview-fixed-state">
                This publication is still processing. Close this preview and open it again after conversion finishes.
              </div>
            ) : embedUrl ? (
              <iframe className="preview-frame preview-frame-fixed" src={embedUrl} title={publication.title} />
            ) : (
              <div className="state preview-fixed-state">{loading ? 'Loading preview...' : 'Preview not available yet.'}</div>
            )}
          </div>

          {message ? <div className={`message-box ${message.type}`}>{message.text}</div> : null}

          <div className="preview-stack">
            <div className="preview-tabs preview-tabs-strong">
              <button
                className={`preview-tab preview-tab-strong ${activeTab === 'overview' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('overview')}
              >
                Overview
              </button>
              <button
                className={`preview-tab preview-tab-strong ${activeTab === 'stats' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('stats')}
              >
                Stats
              </button>
              <button
                className={`preview-tab preview-tab-strong ${activeTab === 'share' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('share')}
              >
                Share
              </button>
            </div>

            <div className="preview-text-block">
              <h3 className="preview-text-title">{publication.title}</h3>
            </div>

            <div className="tab-panel-wrap">
              {activeTab === 'overview' ? (
                <div className="tab-panel-single">
                  <section className="meta-card tab-card-single">
                    <p className="meta-label">Overview</p>
                    <div className="single-info-grid">
                      <div className="single-info-block">
                        <span className="single-info-title">Description</span>
                        <p className="meta-value">{publication.description || 'No description available.'}</p>
                      </div>
                      <div className="single-info-block">
                        <span className="single-info-title">Status</span>
                        <p className="meta-value">{publication.isProcessing ? 'Processing' : publication.status || 'Ready'}</p>
                      </div>
                      <div className="single-info-block">
                        <span className="single-info-title">Created</span>
                        <p className="meta-value">{publication.createdDate || 'Unknown'}</p>
                      </div>
                    </div>
                  </section>
                </div>
              ) : null}

              {activeTab === 'stats' ? (
                <div className="tab-panel-single">
                  <section className="stats-wrapper">
                    <div className="stats-grid">
                      <section className="stats-card">
                        <p className="stats-value">{stats?.views ?? 0}</p>
                        <p className="stats-label">Views</p>
                      </section>
                      <section className="stats-card">
                        <p className="stats-value">{stats?.clicks ?? 0}</p>
                        <p className="stats-label">Clicks</p>
                      </section>
                      <section className="stats-card">
                        <p className="stats-value">{stats?.avgTimeSpent ?? 0}</p>
                        <p className="stats-label">Average time spent</p>
                      </section>
                    </div>
                  </section>
                </div>
              ) : null}

              {activeTab === 'share' ? (
                <div className="tab-panel-single">
                  <section className="meta-card tab-card-single">
                    <p className="meta-label">Share</p>
                    <div className="single-info-grid">
                      <div className="single-info-block">
                        <span className="single-info-title">Public share link</span>
                        <p className="meta-value">{publication.directLink || 'No public link available.'}</p>
                      </div>
                      <div className="single-info-block">
                        <span className="single-info-title">Embed code</span>
                        <p className="meta-value">{embedCode ? 'Ready to copy' : 'Embed code not available.'}</p>
                      </div>
                    </div>
                    <div className="share-actions">
                      {publication.directLink ? (
                        <>
                          <a className="secondary-button" href={publication.directLink} target="_blank" rel="noreferrer">
                            Open share link
                          </a>
                          <button
  className="ghost-button"
  type="button"
  onClick={handleCopyLink}
  disabled={copiedLink}
>
  {copiedLink ? 'Link copied' : 'Copy link'}
</button>
                        </>
                      ) : null}
                      <button
  className="ghost-button"
  type="button"
  disabled={!embedCode || copiedEmbed}
  onClick={handleCopyEmbed}
>
  {copiedEmbed ? 'Embed code copied' : 'Copy embed code'}
</button>
                    </div>
                  </section>
                </div>
              ) : null}
            </div>

            <div className="preview-methods-footer">
              <section className="meta-card methods-card-single">
                <p className="meta-label">Methods used in this preview</p>
                <div className="docs-badges">
                  <DocMethodLink
                    label="collection.getCollection"
                    href="https://developers.flipsnack.com/api-reference/api-method-collection.getcollection"
                    tooltip="Loads the latest publication details shown in the modal."
                  />
                  <DocMethodLink
                    label="collection.getEmbed"
                    href="https://developers.flipsnack.com/api-reference/api-method-collection.getembed"
                    tooltip="Returns the viewer used at the top of this preview modal."
                  />
                  <DocMethodLink
                    label="collection.getStats"
                    href="https://developers.flipsnack.com/api-reference/api-method-collection.getstats"
                    tooltip="Provides the statistics shown in the stats tab."
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
