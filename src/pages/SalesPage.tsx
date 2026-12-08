import { useEffect, useState } from 'react';
import { BrandLogo } from '../shared/BrandLogo';
import { EMPTY_BRANDING, brandStyle, brandingLink, isHex, type Branding } from '../shared/branding';

// /sales: behind Cloudflare Access (Flipsnack Google sign-in). Sales brand the demo for one client and copy the link.
const COLORS = [
  ['brand', 'Brand color', 'Buttons and links', '#2400a8'],
  ['sidebar', 'Sidebar color', 'The menu on the left', '#170a63'],
  ['accent', 'Accent color', 'Active menu item', '#e6d72d'],
] as const;

export function SalesPage() {
  const [b, setB] = useState<Branding>(EMPTY_BRANDING);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const link = brandingLink(b);

  useEffect(() => {
    fetch('/api/sales/me')
      .then(async (r) => (r.ok ? setEmail((await r.json()).email) : setError((await r.json()).error)))
      .catch(() => setError('Could not check your sign-in.'));
  }, []);

  const upload = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    setBusy(true);
    try {
      const r = await fetch('/api/sales/logo', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setB((current) => ({ ...current, logo: data.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setNote('Copied.');
    window.setTimeout(() => setNote(''), 2000);
  };

  return (
    <div className="page page--narrow sales-page">
      <header className="page-header">
        <div>
          <h1>Client demo link</h1>
          <p>Add the client's logo and colors, then send them the link. {email ? `Signed in as ${email}.` : ''}</p>
        </div>
      </header>

      <div className="settings">
      <section className="settings-section">
        <div className="settings-section__fields">
          <label className="field">
            <span>Client name</span>
            <input className="text-input" maxLength={60} placeholder="Bright Studio" value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} />
          </label>

          <div className="field">
            <label htmlFor="sales-logo">Logo</label>
            <div className="logo-pick">
              <span className="logo-pick__preview" style={brandStyle(b)}>
                {b.logo ? <img src={b.logo} alt="" /> : <BrandLogo />}
              </span>
              <label className="file-pick">
                <input id="sales-logo" className="visually-hidden" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
                <span className="ghost-button">{busy ? 'Uploading…' : b.logo ? 'Change logo' : 'Upload logo'}</span>
              </label>
              {b.logo ? <button className="link-button" type="button" onClick={() => setB({ ...b, logo: '' })}>Remove</button> : null}
            </div>
            <span className="helper">PNG, JPG, SVG or WebP, up to 500 KB. Square looks best.</span>
          </div>

          {COLORS.map(([key, label, help, fallback]) => (
            <div className="field" key={key}>
              <label htmlFor={`sales-${key}`}>{label}</label>
              <span className="color-field">
                <input type="color" aria-label={`Pick ${label.toLowerCase()}`} value={isHex(b[key]) ? b[key] : fallback} onChange={(e) => setB({ ...b, [key]: e.target.value })} />
                <input id={`sales-${key}`} className="text-input" placeholder={fallback} value={b[key]} onChange={(e) => setB({ ...b, [key]: e.target.value.trim() })} />
              </span>
              <span className="helper">{help}</span>
            </div>
          ))}

          <label className="field">
            <span>Link for the client</span>
            <input className="text-input" readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          {error ? <div className="message-box error" role="alert">{error}</div> : null}
          <div className="actions-row actions-row--start">
            <button className="primary-button" type="button" onClick={copy}>Copy link</button>
            <a className="ghost-button" href={link} target="_blank" rel="noreferrer">Open demo</a>
            {note ? <span className="saved-note" role="status">{note}</span> : null}
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
