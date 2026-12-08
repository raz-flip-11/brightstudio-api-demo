import { useEffect, useState } from 'react';
import {
  downloadHtmlPackage,
  getPermissions,
  sendPublicationEmail,
  setPermissions,
  updatePublication,
  type ApiCredentials,
  type CustomizeOptions,
  type EmailDraft,
  type Permission,
  type Publication,
} from './publications';

type Result = { type: 'success' | 'error' | 'info'; text: string } | null;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Request failed.';
}

function ResultBox({ result }: { result: Result }) {
  if (!result) return null;
  return <div className={`message-box ${result.type}`} role="status">{result.text}</div>;
}

function SimulatedNote() {
  return (
    <p className="simulated-note">
      Demo workspace: nothing is sent from here, because this would email real people. Connect your Flipsnack
      account in Settings to send for real.
    </p>
  );
}

export function DownloadHtmlButton({ publication, credentials }: { publication: Publication; credentials?: ApiCredentials }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const run = async () => {
    setBusy(true);
    setResult({ type: 'info', text: 'Building the HTML package. This can take up to a minute…' });
    try {
      const url = await downloadHtmlPackage(publication.collectionHash, credentials);
      window.open(url, '_blank', 'noopener');
      setResult({ type: 'success', text: 'Package ready. The download link expires after one minute.' });
    } catch (error) {
      setResult({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tool-inline">
      <button className="ghost-button" type="button" onClick={run} disabled={busy}>
        {busy ? 'Preparing package…' : 'Download as HTML'}
      </button>
      <ResultBox result={result} />
    </div>
  );
}

export function CustomizePanel({
  publication,
  canEdit,
  credentials,
  onUpdated,
}: {
  publication: Publication;
  canEdit: boolean;
  credentials?: ApiCredentials;
  onUpdated: (publication: Publication) => void;
}) {
  const [saved, setSaved] = useState<CustomizeOptions>(() => ({
    title: publication.title,
    description: publication.description,
    collectionStatus: publication.status === 'private' || publication.status === 'unlisted' ? publication.status : 'public',
    playerAccentColor: '#2400a8',
    pageTransition: 'flip',
    layoutStyle: 'smartView',
    autoFlip: false,
  }));
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  // The API doesn't return the current player settings, so the form starts from defaults.
  // Send only what the visitor changed, or a title edit would reset a real flipbook's player.
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => saved[key as keyof CustomizeOptions] !== value),
  ) as Partial<CustomizeOptions>;
  const hasChanges = Object.keys(changes).length > 0;

  const save = async () => {
    setBusy(true);
    setResult(null);
    try {
      const updated = await updatePublication(publication.collectionHash, changes, credentials);
      setSaved(draft);
      if (updated) onUpdated({ ...updated, isTemporary: publication.isTemporary });
      setResult({ type: 'success', text: 'Saved. The preview reloads with the new player settings.' });
    } catch (error) {
      setResult({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="tool-card">
      <header className="tool-card__header">
        <h4>Customize the player</h4>
      </header>

      {!canEdit ? (
        <p className="simulated-note">
          The sample flipbooks are read-only. Upload a PDF in the library, then open it here to change its title and
          player settings.
        </p>
      ) : null}

      <fieldset className="tool-form" disabled={!canEdit || busy}>
        <label className="field">
          <span>Title</span>
          <input className="text-input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea className="text-input" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Visibility</span>
            <select className="text-input" value={draft.collectionStatus} onChange={(e) => setDraft({ ...draft, collectionStatus: e.target.value as CustomizeOptions['collectionStatus'] })}>
              <option value="public">Public</option>
              <option value="unlisted">Unlisted</option>
              <option value="private">Private</option>
            </select>
          </label>
          <label className="field">
            <span>Accent color</span>
            <input className="color-input" type="color" value={draft.playerAccentColor} onChange={(e) => setDraft({ ...draft, playerAccentColor: e.target.value })} />
          </label>
          <label className="field">
            <span>Page transition</span>
            <select className="text-input" value={draft.pageTransition} onChange={(e) => setDraft({ ...draft, pageTransition: e.target.value as CustomizeOptions['pageTransition'] })}>
              <option value="flip">Flip</option>
              <option value="slide">Slide</option>
              <option value="scroll">Scroll</option>
            </select>
          </label>
          <label className="field">
            <span>Layout</span>
            <select className="text-input" value={draft.layoutStyle} onChange={(e) => setDraft({ ...draft, layoutStyle: e.target.value as CustomizeOptions['layoutStyle'] })}>
              <option value="smartView">Smart view</option>
              <option value="singlePage">Single page</option>
              <option value="doublePage">Double page</option>
            </select>
          </label>
        </div>
        <label className="checkbox-label">
          <input type="checkbox" checked={draft.autoFlip} onChange={(e) => setDraft({ ...draft, autoFlip: e.target.checked })} />
          <span>Turn pages automatically</span>
        </label>
        <div>
          <button className="primary-button" type="button" onClick={save} disabled={!hasChanges}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </fieldset>
      <ResultBox result={result} />
    </section>
  );
}

export function AccessPanel({
  publication,
  isDemo,
  credentials,
}: {
  publication: Publication;
  isDemo: boolean;
  credentials?: ApiCredentials;
}) {
  const [permissions, setPermissionList] = useState<Permission[] | null>(null);
  const [notPrivate, setNotPrivate] = useState(false);
  const [type, setType] = useState<'otp' | 'teammate'>('otp');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  useEffect(() => {
    getPermissions(publication.collectionHash, credentials)
      .then(setPermissionList)
      .catch((error) => {
        setPermissionList([]);
        // Flipsnack code 48: access lists exist only on private flipbooks.
        if (/private flipbooks/i.test(errorMessage(error))) setNotPrivate(true);
        else setResult({ type: 'error', text: errorMessage(error) });
      });
  }, [publication.collectionHash, credentials]);

  const save = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;

    // The API allows one access type per list, and setPermissions replaces the whole list.
    // Refuse rather than silently dropping readers of another type.
    const existing = permissions ?? [];
    const otherType = existing.find((p) => p.type !== type);
    if (otherType) {
      setResult({
        type: 'error',
        text: `This flipbook already uses "${otherType.type}" access. Pick that type, or remove those readers in Flipsnack first.`,
      });
      return;
    }
    const next: Permission[] = [...existing, { type, email: trimmed }];

    setBusy(true);
    setResult(null);
    try {
      const saved = await setPermissions(publication.collectionHash, next, credentials);
      setPermissionList(saved.permissions);
      setEmail('');
      setResult({
        type: 'success',
        text: saved.simulated ? `Simulated: ${trimmed} would get access. Nothing was changed.` : `${trimmed} now has access.`,
      });
    } catch (error) {
      setResult({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="tool-card">
      <header className="tool-card__header">
        <h4>Who can open it</h4>
      </header>

      {isDemo ? <SimulatedNote /> : null}

      {notPrivate ? (
        <p className="helper">
          Access lists apply only to private flipbooks. This one is {publication.status || 'public'}, so anyone with the
          link can open it. To restrict it, set Visibility to Private in Customize.
        </p>
      ) : permissions === null ? (
        <p className="helper">Loading access list…</p>
      ) : permissions.length === 0 ? (
        <p className="helper">No restrictions. Anyone with the link can open this flipbook.</p>
      ) : (
        <ul className="permission-list">
          {permissions.map((p, index) => (
            <li key={`${p.type}-${p.email ?? p.group ?? index}`}>
              <span className="permission-type">{p.type === 'otp' ? 'Email code' : p.type === 'sso' ? 'SSO' : 'Teammate'}</span>
              {p.email ?? p.group ?? 'Everyone of this type'}
            </li>
          ))}
        </ul>
      )}

      {notPrivate ? null : <form
        className="field-row field-row--end"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="field">
          <span>Access type</span>
          <select className="text-input" value={type} onChange={(e) => setType(e.target.value as 'otp' | 'teammate')}>
            <option value="otp">One-time email code</option>
            <option value="teammate">Workspace teammate</option>
          </select>
        </label>
        <label className="field field--grow">
          <span>Email</span>
          <input className="text-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reader@example.com" />
        </label>
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Grant access'}
        </button>
      </form>}
      <ResultBox result={result} />
    </section>
  );
}

export function EmailPanel({
  publication,
  isDemo,
  credentials,
}: {
  publication: Publication;
  isDemo: boolean;
  credentials?: ApiCredentials;
}) {
  const [draft, setDraft] = useState<EmailDraft>({
    recipients: '',
    subject: `New from Bright Studio: ${publication.title}`,
    title: publication.title,
    message: 'We just published something new. Take a look.',
    ctaLabel: 'View flipbook',
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const send = async () => {
    setBusy(true);
    setResult(null);
    try {
      const sent = await sendPublicationEmail(publication.collectionHash, draft, credentials);
      const count = sent.emailsQueued ?? 0;
      setResult({
        type: 'success',
        text: sent.simulated
          ? `Simulated: ${count} email${count === 1 ? '' : 's'} would be queued. Nothing was sent.`
          : `${count} email${count === 1 ? '' : 's'} queued. ${sent.emailsRemainingToday ?? ''} left today.`,
      });
    } catch (error) {
      setResult({ type: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof EmailDraft, label: string, multiline = false) => (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea className="text-input" rows={3} required value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
      ) : (
        <input className="text-input" required={key !== 'ctaLabel'} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
      )}
    </label>
  );

  return (
    <section className="tool-card">
      <header className="tool-card__header">
        <h4>Send by email</h4>
      </header>

      {isDemo ? <SimulatedNote /> : null}

      <form
        className="tool-form"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {field('recipients', 'To')}
        {field('subject', 'Subject')}
        {field('title', 'Headline')}
        {field('message', 'Message', true)}
        {field('ctaLabel', 'Button label')}
        <div>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send email'}
          </button>
        </div>
      </form>
      <ResultBox result={result} />
    </section>
  );
}
