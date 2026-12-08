import { useState, type ReactNode } from 'react';
import type { UploadAssets, UploadOptions, UploadSource } from './publications';
import { Icon } from '../../shared/Icon';

const MAX_DEMO_MB = 5;

// tooltipsLanguage values accepted by collection.create.
const LANGUAGES = ['Basque', 'Bosanski', 'Català', 'Czech', 'Dansk', 'Deutsch', 'English', 'Español', 'כשר', 'Française', 'ελληνικά', 'Hrvatski', 'Indonesian', 'Italiano', 'Magyar', 'Nederlands', 'Norsk', 'Polski', 'Português', 'Português do Brasil', 'Română', 'Pусский', 'Cрпски', 'Slovene', 'Suomi', 'Slovak', 'Swedish', 'Turkish'];

const VISIBILITY: Record<UploadOptions['collectionStatus'], string> = {
  public: 'Listed on your profile and in search.',
  unlisted: 'Anyone with the link can open it. Not listed anywhere.',
  private: 'Only people you give access to can open it.',
  editable: 'A draft. Not published until you publish it.',
};

type Props = {
  initialFile: File | null;
  defaults: UploadOptions;
  isDemo: boolean;
  onCancel: () => void;
  onSubmit: (source: UploadSource, options: UploadOptions, assets: UploadAssets) => void;
};

function titleFrom(name: string) {
  return name.replace(/\.(pdf|jpe?g)$/i, '');
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <details className="upload-section">
      <summary>
        <span>{title}</span>
        <span className="upload-section__hint">{hint}</span>
      </summary>
      <div className="upload-section__body">{children}</div>
    </details>
  );
}

export function UploadDialog({ initialFile, defaults, isDemo, onCancel, onSubmit }: Props) {
  const [kind, setKind] = useState<'file' | 'url'>('file');
  const [file, setFile] = useState<File | null>(initialFile);
  const [url, setUrl] = useState('');
  const [o, setO] = useState<UploadOptions>({ ...defaults, title: initialFile ? titleFrom(initialFile.name) : '' });
  const [assets, setAssets] = useState<UploadAssets>({});
  const [error, setError] = useState('');

  const set = <K extends keyof UploadOptions>(key: K, value: UploadOptions[K]) => setO((current) => ({ ...current, [key]: value }));
  const flag = (key: keyof UploadOptions, label: string, disabled = false) => (
    <label className="checkbox-label" key={key}>
      <input type="checkbox" checked={Boolean(o[key])} disabled={disabled} onChange={(e) => set(key, e.target.checked as never)} />
      <span>{label}</span>
    </label>
  );
  // Help text sits outside the label and is linked with aria-describedby, so the field's name stays short.
  const assetInput = (key: keyof UploadAssets, label: string, accept: string, help: string) => (
    <div className="field">
      <label htmlFor={`upload-${key}`}>{label}</label>
      <input
        id={`upload-${key}`}
        className="file-input"
        type="file"
        accept={accept}
        disabled={kind === 'url'}
        aria-describedby={`upload-${key}-help`}
        onChange={(e) => setAssets((current) => ({ ...current, [key]: e.target.files?.[0] }))}
      />
      <span className="helper" id={`upload-${key}-help`}>{help}</span>
    </div>
  );

  const pickFile = (next: File | undefined) => {
    setError('');
    if (!next) return;
    if (!/\.(pdf|jpe?g)$/i.test(next.name) && !['application/pdf', 'image/jpeg'].includes(next.type)) {
      setError(`"${next.name}" isn't a PDF or JPG.`);
      return;
    }
    if (isDemo && next.size > MAX_DEMO_MB * 1024 * 1024) {
      setError(`That file is ${(next.size / 1024 / 1024).toFixed(1)} MB. On the demo account, choose one under ${MAX_DEMO_MB} MB.`);
      return;
    }
    setFile(next);
    if (!o.title.trim()) set('title', titleFrom(next.name));
  };

  const submit = () => {
    setError('');
    if (kind === 'file' && !file) {
      setError('Choose a PDF or JPG file.');
      return;
    }
    const source: UploadSource = kind === 'file' ? { kind: 'file', file: file as File } : { kind: 'url', url };
    onSubmit(source, o, kind === 'file' ? assets : {});
  };

  return (
    <div className="overlay" onClick={onCancel}>
      <form
        className="modal modal--narrow upload-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="modal-header">
          <div className="modal-heading">
            <h2 className="modal-title" id="upload-title">New flipbook</h2>
            <p className="modal-subtitle">Turn a PDF or JPG into a flipbook. Only the file is required.</p>
          </div>
          <button className="icon-button" type="button" onClick={onCancel} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="modal-body tool-form">
          <div className="segmented" role="radiogroup" aria-label="Upload from">
            {(['file', 'url'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={kind === value}
                className={kind === value ? 'is-active' : ''}
                onClick={() => setKind(value)}
              >
                {value === 'file' ? 'From your computer' : 'From a link'}
              </button>
            ))}
          </div>

          {kind === 'file' ? (
            <div className="field">
              <label htmlFor="upload-file">PDF or JPG</label>
              {/* A dropped file can't be put into a native file input, so the chosen name is shown by us, not the browser. */}
              <label className="file-pick">
                <input id="upload-file" className="visually-hidden" type="file" accept="application/pdf,image/jpeg,.pdf,.jpg,.jpeg" aria-describedby="upload-file-help" onChange={(e) => pickFile(e.target.files?.[0])} />
                <span className="ghost-button">{file ? 'Change file' : 'Choose file'}</span>
                <span>{file ? file.name : 'No file chosen'}</span>
              </label>
              <span className="helper" id="upload-file-help">
                One file per flipbook.
                {isDemo ? ` Up to ${MAX_DEMO_MB} MB on the demo account.` : ''}
              </span>
            </div>
          ) : (
            <div className="field">
              <label htmlFor="upload-url">Link to the PDF or JPG</label>
              <input id="upload-url" className="text-input" type="url" required placeholder="https://example.com/catalog.pdf" aria-describedby="upload-url-help" value={url} onChange={(e) => setUrl(e.target.value)} />
              <span className="helper" id="upload-url-help">Flipsnack downloads the file from this address. Logo, background and audio files need a file upload.</span>
            </div>
          )}

          <label className="field">
            <span>Title</span>
            <input className="text-input" maxLength={200} value={o.title} onChange={(e) => set('title', e.target.value)} placeholder="Taken from the file if empty" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea className="text-input" rows={2} maxLength={2000} value={o.description} onChange={(e) => set('description', e.target.value)} placeholder="Taken from the first words of the document if empty" />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Visibility</span>
              <select className="text-input" value={o.collectionStatus} onChange={(e) => set('collectionStatus', e.target.value as UploadOptions['collectionStatus'])}>
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
                <option value="editable">Draft</option>
              </select>
              <span className="helper">{VISIBILITY[o.collectionStatus]}</span>
            </label>
            <label className="field">
              <span>Folder</span>
              <input
                className="text-input"
                value={isDemo ? '' : o.folder}
                disabled={isDemo}
                pattern="[A-Za-z0-9 ]{1,60}(/[A-Za-z0-9 ]{1,60}){0,2}"
                title="Up to 3 levels, English letters, digits and spaces, separated by /"
                placeholder={isDemo ? 'Not on the demo account' : 'Catalogs/2026'}
                onChange={(e) => set('folder', e.target.value)}
              />
            </label>
          </div>

          <Section title="Player" hint="Layout, page turns, navigation">
            <div className="field-row">
              <label className="field">
                <span>Layout</span>
                <select className="text-input" value={o.layoutStyle} onChange={(e) => set('layoutStyle', e.target.value as UploadOptions['layoutStyle'])}>
                  <option value="">Flipsnack default</option>
                  <option value="smartView">Smart view</option>
                  <option value="singlePage">Single page</option>
                  <option value="doublePage">Double page</option>
                </select>
              </label>
              <label className="field">
                <span>Skin</span>
                <select className="text-input" value={o.playerSkin} onChange={(e) => set('playerSkin', e.target.value as UploadOptions['playerSkin'])}>
                  <option value="">Flipsnack default</option>
                  <option value="default">Default</option>
                  <option value="classic">Classic</option>
                </select>
              </label>
            </div>
            <div className="field-row">
              {(['pageTransition', 'mobilePageTransition'] as const).map((key) => (
                <label className="field" key={key}>
                  <span>{key === 'pageTransition' ? 'Page turn on desktop' : 'Page turn on mobile'}</span>
                  <select className="text-input" value={o[key]} onChange={(e) => set(key, e.target.value as UploadOptions['pageTransition'])}>
                    <option value="">Flipsnack default</option>
                    <option value="flip">Flip</option>
                    <option value="slide">Slide</option>
                    <option value="scroll">Scroll</option>
                  </select>
                </label>
              ))}
            </div>
            <div className="field-row">
              <label className="field">
                <span>Accent color</span>
                <span className="color-field">
                  <input type="color" aria-label="Pick accent color" value={o.playerAccentColor || '#0362fc'} onChange={(e) => set('playerAccentColor', e.target.value)} />
                  <input className="text-input" pattern="#?[0-9a-fA-F]{3,8}" placeholder="Flipsnack default" value={o.playerAccentColor} onChange={(e) => set('playerAccentColor', e.target.value)} />
                </span>
              </label>
              <label className="field">
                <span>Player language</span>
                <select className="text-input" value={o.tooltipsLanguage} onChange={(e) => set('tooltipsLanguage', e.target.value)}>
                  <option value="">English (default)</option>
                  {LANGUAGES.map((language) => (
                    <option key={language} value={language}>{language}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field-row">
              <label className="field">
                <span>Embed width (px)</span>
                <input className="text-input" type="number" min={100} max={4000} placeholder="650" value={o.collectionWidth} onChange={(e) => set('collectionWidth', e.target.value)} />
              </label>
              <label className="field">
                <span>Embed height (px)</span>
                <input className="text-input" type="number" min={100} max={4000} placeholder="385" value={o.collectionHeight} onChange={(e) => set('collectionHeight', e.target.value)} />
              </label>
            </div>
            <div className="check-grid">
              {flag('showControls', 'Show navigation controls')}
              {flag('navigationArrows', 'Previous and next arrows')}
              {flag('enableThumbView', 'Page thumbnails')}
              {flag('showPageShadows', 'Page shadows')}
              {flag('singlePageView', 'One page at a time')}
              {flag('rightToLeftOrientation', 'Right to left')}
              {flag('enableToc', 'Table of contents (from the PDF)')}
              {flag('startWithTOCOpen', 'Open the table of contents', !o.enableToc)}
              {flag('enableRemoteControl', 'Remote control')}
              {flag('autoFlip', 'Turn pages automatically')}
            </div>
            {o.autoFlip ? (
              <label className="field field--short">
                <span>Seconds per page</span>
                <input className="text-input" type="number" min={1} max={120} value={o.autoFlipDelay} onChange={(e) => set('autoFlipDelay', e.target.value)} />
              </label>
            ) : null}
          </Section>

          <Section title="Reader options" hint="Download, print, search, share">
            <div className="check-grid">
              {flag('enableDownload', 'Allow downloads')}
              {flag('enablePrint', 'Allow printing')}
              {flag('enableSearch', 'Allow search')}
              {flag('enableFullScreen', 'Allow full screen')}
              {flag('enableShareOptions', 'Share menu')}
              {flag('shareLink', 'Share by link')}
            </div>
          </Section>

          <Section title="Branding" hint="Logo, background, music">
            {kind === 'url' ? <p className="simulated-note">Logo, background image and music need a file upload. Switch to From your computer to add them.</p> : null}
            <div className="field-row">
              <label className="field">
                <span>Background</span>
                <select className="text-input" value={o.background} onChange={(e) => set('background', e.target.value as UploadOptions['background'])}>
                  <option value="color">Color</option>
                  <option value="transparent">Transparent</option>
                  <option value="image">Image</option>
                </select>
              </label>
              {o.background === 'color' ? (
                <label className="field">
                  <span>Background color</span>
                  <span className="color-field">
                    <input type="color" aria-label="Pick background color" value={/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#444444'} onChange={(e) => set('color', e.target.value)} />
                    <input className="text-input" placeholder="#444444 or a CSS gradient" value={o.color} onChange={(e) => set('color', e.target.value)} />
                  </span>
                </label>
              ) : o.background === 'image' ? (
                <label className="field">
                  <span>Image fit</span>
                  <select className="text-input" value={o.backgroundScaleType} onChange={(e) => set('backgroundScaleType', e.target.value as UploadOptions['backgroundScaleType'])}>
                    <option value="scaleCrop">Fill and crop</option>
                    <option value="center">Center</option>
                    <option value="tile">Tile</option>
                  </select>
                </label>
              ) : null}
            </div>
            {o.background === 'image'
              ? assetInput('backgroundImage', 'Background image', 'image/jpeg,image/png,image/gif,image/webp,image/avif', 'JPEG, PNG, GIF, WebP or AVIF, up to 20 MB.')
              : null}
            <div className="field-row">
              {assetInput('logoImage', 'Logo', 'image/jpeg,image/png,image/gif,image/webp,image/avif,image/svg+xml', 'Up to 2 MB and 1000 × 1000 px, or an SVG up to 10 MB.')}
              <label className="field">
                <span>Logo link</span>
                <input className="text-input" type="url" placeholder="https://brightstudio.example" value={o.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} />
              </label>
            </div>
            {assetInput('backgroundAudio', 'Background music', 'audio/mpeg,.mp3', 'MP3, up to 20 MB.')}
            {assets.backgroundAudio ? (
              <div className="check-grid">
                {flag('backgroundAudioEnabled', 'Music on')}
                {flag('backgroundAudioLoop', 'Loop')}
                {flag('backgroundAudioAutoplay', 'Play on open')}
              </div>
            ) : null}
          </Section>

          <Section title="Tracking" hint="Google Analytics, Tag Manager">
            <div className="field-row">
              <label className="field">
                <span>Google Analytics ID</span>
                <input className="text-input" pattern="G-[A-Z0-9]{4,20}" title="Starts with G-" placeholder="G-XXXXXXX" value={o.googleAnalyticsID} onChange={(e) => set('googleAnalyticsID', e.target.value.toUpperCase())} />
              </label>
              <label className="field">
                <span>Tag Manager ID</span>
                <input className="text-input" pattern="GTM-[A-Z0-9]{4,20}" title="Starts with GTM-" placeholder="GTM-XXXXXX" value={o.googleTagManagerID} onChange={(e) => set('googleTagManagerID', e.target.value.toUpperCase())} />
              </label>
            </div>
            {flag('allowIPAnonymization', 'Anonymize reader IP addresses in Google Analytics', !o.googleAnalyticsID)}
          </Section>

          {error ? <div className="message-box error" role="alert">{error}</div> : null}

          <div className="actions-row">
            <button className="ghost-button" type="button" onClick={onCancel}>Cancel</button>
            <button className="primary-button" type="submit">Upload and convert</button>
          </div>
        </div>
      </form>
    </div>
  );
}
