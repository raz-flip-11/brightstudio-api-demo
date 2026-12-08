import { useEffect, useState } from 'react';
import type { Publication, UploadAssets, UploadOptions, UploadSource } from './publications';
import { UploadDialog } from './UploadDialog';
import { DEMO_TEMPLATES, type DemoTemplate } from '../../data/templates';
import { Cover } from './Cover';
import { formatDate } from '../../shared/format';
import { Icon } from '../../shared/Icon';

type Props = {
  publications: Publication[];
  loading: boolean;
  uploading: boolean;
  query: string;
  message: { type: 'success' | 'error'; text: string } | null;
  onQueryChange: (value: string) => void;
  onUpload: (source: UploadSource, options: UploadOptions, assets: UploadAssets) => void;
  isDemo: boolean;
  onOpenPreview: (publication: Publication) => void;
  onDeleteTemporary: (publication: Publication) => void;
  onCreateFromTemplate: (template: DemoTemplate, title: string, values: Record<string, string>) => void;
  /** Settings' publishing defaults, pre-filled in the upload form. */
  uploadDefaults: UploadOptions;
  /** A file picked elsewhere (Home's Upload PDF) that should open the upload form here. */
  pendingFile: File | null;
  onPendingFileHandled: () => void;
};


function TemplateDialog({ onCreate, onClose }: { onCreate: Props['onCreateFromTemplate']; onClose: () => void }) {
  const [template, setTemplate] = useState(DEMO_TEMPLATES[0]);
  const [title, setTitle] = useState(DEMO_TEMPLATES[0].name);
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(DEMO_TEMPLATES[0].fields.map((f) => [f.name, f.defaultValue])),
  );

  const pick = (hash: string) => {
    const next = DEMO_TEMPLATES.find((t) => t.templateHash === hash) ?? DEMO_TEMPLATES[0];
    setTemplate(next);
    setTitle(next.name);
    setValues(Object.fromEntries(next.fields.map((f) => [f.name, f.defaultValue])));
  };

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="modal modal--narrow"
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onCreate(template, title, values);
          onClose();
        }}
      >
        <div className="modal-header">
          <div className="modal-heading">
            <h2 className="modal-title" id="template-title">New from template</h2>
            <p className="modal-subtitle">{template.description}</p>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="modal-body tool-form">
          {DEMO_TEMPLATES.length > 1 ? (
            <label className="field">
              <span>Template</span>
              <select className="text-input" value={template.templateHash} onChange={(e) => pick(e.target.value)}>
                {DEMO_TEMPLATES.map((t) => (
                  <option key={t.templateHash} value={t.templateHash}>{t.name}</option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="field">
            <span>Title</span>
            <input className="text-input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {template.fields.map((field) => (
            <label className="field" key={field.name}>
              <span>{field.label}</span>
              <input className="text-input" value={values[field.name] ?? ''} onChange={(e) => setValues({ ...values, [field.name]: e.target.value })} />
            </label>
          ))}
          <div className="actions-row">
            <button className="ghost-button" type="button" onClick={onClose}>Cancel</button>
            <button className="primary-button" type="submit">Create flipbook</button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function PublishingLibraryPage({
  publications,
  loading,
  uploading,
  query,
  message,
  onQueryChange,
  onUpload,
  isDemo,
  onOpenPreview,
  onDeleteTemporary,
  onCreateFromTemplate,
  uploadDefaults,
  pendingFile,
  onPendingFileHandled,
}: Props) {
  // undefined: dialog closed. null: open with no file yet. File: open with that file picked.
  const [dialogFile, setDialogFile] = useState<File | null | undefined>(undefined);
  const [dragOver, setDragOver] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);

  useEffect(() => {
    if (!pendingFile) return;
    setDialogFile(pendingFile);
    onPendingFileHandled();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per handed-over file
  }, [pendingFile]);

  const fileInput = (
    <input
      className="visually-hidden"
      type="file"
      accept="application/pdf,image/jpeg,.pdf,.jpg,.jpeg"
      disabled={uploading}
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) setDialogFile(file);
        event.currentTarget.value = '';
      }}
    />
  );

  return (
    <div
      className={`page drop-target ${dragOver ? 'is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) setDialogFile(file);
      }}
    >
      <header className="page-header">
        <div>
          <h1>Publications</h1>
          <p>Client flipbooks made from your PDFs. Drop a PDF anywhere on this page to add one.</p>
        </div>
        <div className="page-actions">
          <label className="search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search"
              aria-label="Search publications"
            />
          </label>
          {DEMO_TEMPLATES.length ? (
            <button className="ghost-button" type="button" onClick={() => setTemplateOpen(true)} disabled={uploading}>
              New from template
            </button>
          ) : null}
          <button className="primary-button" type="button" disabled={uploading} onClick={() => setDialogFile(null)}>
            <Icon name="upload" size={16} />
            {uploading ? 'Uploading…' : 'New flipbook'}
          </button>
        </div>
      </header>

      {message ? <div className={`message-box ${message.type}`}>{message.text}</div> : null}

      {publications.length === 0 ? (
        <div className="empty-state">
          {loading ? (
            <p>Loading publications…</p>
          ) : query ? (
            <p>No publications match "{query}".</p>
          ) : (
            <>
              <p className="empty-state__title">No publications yet</p>
              <p>Upload a PDF and it becomes a flipbook you can share with clients.</p>
              <label className="primary-button">
                <Icon name="upload" size={16} />
                Upload PDF
                {fileInput}
              </label>
            </>
          )}
        </div>
      ) : (
        <div className="shelf">
          {publications.map((publication) => (
            <article className="shelf-card" key={publication.collectionHash}>
              <button className="shelf-item" type="button" onClick={() => onOpenPreview(publication)}>
                <Cover publication={publication} />
                <span className="shelf-item__title" title={publication.title}>{publication.title}</span>
                <span className="shelf-item__meta">{publication.isProcessing ? 'Converting…' : formatDate(publication.createdDate)}</span>
              </button>
              {publication.isTemporary && !publication.isProcessing ? (
                <button
                  className="shelf-card__delete"
                  type="button"
                  onClick={() => onDeleteTemporary(publication)}
                  aria-label={`Delete ${publication.title}`}
                >
                  Delete
                </button>
              ) : null}
            </article>
          ))}
        </div>
      )}

      {dragOver ? (
        <div className="drop-hint" aria-hidden="true">
          <Icon name="upload" size={28} />
          <p>Drop the PDF to upload it</p>
        </div>
      ) : null}

      {templateOpen ? <TemplateDialog onCreate={onCreateFromTemplate} onClose={() => setTemplateOpen(false)} /> : null}

      {dialogFile !== undefined ? (
        <UploadDialog
          initialFile={dialogFile}
          defaults={uploadDefaults}
          isDemo={isDemo}
          onCancel={() => setDialogFile(undefined)}
          onSubmit={(source, options, assets) => {
            onUpload(source, options, assets);
            setDialogFile(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
