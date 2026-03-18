import type { Publication } from './publications';
import { DocMethodLink } from '../../shared/DocMethodLink';

type Props = {
  publications: Publication[];
  loading: boolean;
  uploading: boolean;
  query: string;
  message: { type: 'success' | 'error'; text: string } | null;
  onQueryChange: (value: string) => void;
  onUpload: (file: File) => void;
  onOpenPreview: (publication: Publication) => void;
  onDeleteTemporary: (publication: Publication) => void;
};

export function PublishingLibraryPage({
  publications,
  loading,
  uploading,
  query,
  message,
  onQueryChange,
  onUpload,
  onOpenPreview,
  onDeleteTemporary,
}: Props) {
  return (
    <div className="page-shell">
      <div className="section-stack">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">New publication</h2>
            <p className="panel-subtitle">
              Upload a PDF to create a new publication in your library.
            </p>
          </div>

          <div className="panel-body stack">
            <div className="upload-box">
              <div className="upload-grid upload-grid-single">
                <div
                  className="dropzone"
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.currentTarget.classList.add('drag-over');
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    event.currentTarget.classList.remove('drag-over');
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.currentTarget.classList.remove('drag-over');
                    const file = event.dataTransfer.files?.[0];
                    if (file) {
                      onUpload(file);
                    }
                  }}
                >
                  <p className="dropzone-title">Drag and drop a PDF</p>
                  <p className="dropzone-text">
                    Drop a PDF here or browse from your computer to add it to the library.
                  </p>

                  <div className="dropzone-actions">
                    <label className="primary-button" style={{ display: 'inline-flex', alignItems: 'center' }}>
                      {uploading ? 'Uploading...' : 'Browse files'}
                      <input
                        type="file"
                        accept="application/pdf"
                        style={{ display: 'none' }}
                        disabled={uploading}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            onUpload(file);
                            event.currentTarget.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div className="dropzone-meta">PDF only</div>
                </div>

                <div className="docs-badges docs-badges-end">
                  <DocMethodLink
                    label="Upload API endpoint"
                    href="https://developers.flipsnack.com/api-reference/api-method-Upload API endpoint"
                    tooltip="Uploads a file and creates a publication. Used by the upload section."
                  />                </div>
              </div>
            </div>

          </div>
        </section>

        <section className="panel publications-panel-fill">
          <div className="panel-header">
            <h2 className="panel-title">Library</h2>
            <p className="panel-subtitle">
              Browse your publications, search the library, and open previews without leaving the page.
            </p>
          </div>

          <div className="panel-body stack">
            {message ? <div className={`message-box ${message.type}`}>{message.text}</div> : null}

            <div className="search-row">
              <input
                className="text-input"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="Search publications"
              />
            </div>

            <div className="docs-badges">
              <DocMethodLink
                label="collection.getList"
                href="https://developers.flipsnack.com/api-reference/api-method-collection.getlist"
                tooltip="Returns the list of publications for the current account. Used to populate the library."
              />
              <DocMethodLink
                label="collection.getCollection"
                href="https://developers.flipsnack.com/api-reference/api-method-collection.getcollection"
                tooltip="Returns details for one publication. Used when opening a preview."
              />
              <DocMethodLink
                label="collection.getEmbed"
                href="https://developers.flipsnack.com/api-reference/api-method-collection.getembed"
                tooltip="Returns the embeddable viewer. Used to render the pop-up preview."
              />
              <DocMethodLink
                label="collection.getStats"
                href="https://developers.flipsnack.com/api-reference/api-method-collection.getstats"
                tooltip="Returns publication analytics. Used in the stats tab inside the preview."
              />
            </div>

            {publications.length === 0 ? (
              <div className="state">
                {loading ? 'Loading publications...' : 'Upload a PDF to create your first interactive publication.'}
              </div>
            ) : (
              <div className="library-grid">
                {publications.map((publication) => (
                  <article
                    className="publication-card"
                    key={publication.collectionHash}
                    onClick={() => onOpenPreview(publication)}
                    title="Open publication preview"
                  >
                    <img className="card-cover" src={publication.thumbnailUrl} alt={publication.title} />

                    <div>
                      <h3 className="card-title">{publication.title}</h3>
                      <p className="card-meta">{publication.createdDate || 'No creation date available'}</p>
                      <p className="card-meta">{publication.description}</p>
                    </div>

                    {publication.isProcessing || publication.isTemporary ? (
                      <span
                        className="card-status"
                        title={publication.isProcessing ? 'The file is still being processed by Flipsnack.' : 'This item was uploaded through the demo and can be deleted.'}
                      >
                        {publication.isProcessing ? 'Processing' : 'Demo upload'}
                      </span>
                    ) : null}

                    <div className="card-actions">
                      <button
                        className="primary-button"
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenPreview(publication);
                        }}
                      >
                        Open preview
                      </button>

                      {publication.isTemporary ? (
                        <button
                          className="ghost-button"
                          type="button"
                          title="Deletes this uploaded demo flipbook."
                          onClick={(event) => {
                            event.stopPropagation();
                            onDeleteTemporary(publication);
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
