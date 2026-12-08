import { useState } from 'react';
import type { ApiCredentials } from '../features/publications/publications';

export type WorkspacePrefs = {
  workspaceName: string;
  visibility: 'public' | 'unlisted';
  allowDownloads: boolean;
};

export const DEFAULT_PREFS: WorkspacePrefs = {
  workspaceName: 'Bright Studio',
  visibility: 'public',
  allowDownloads: true,
};

type Props = {
  prefs: WorkspacePrefs;
  credentials?: ApiCredentials;
  onSave: (next: { prefs: WorkspacePrefs; credentials?: ApiCredentials }) => void;
};

export function SettingsPage({ prefs, credentials, onSave }: Props) {
  // Everything here is a draft until Save, so typing never reaches the API half-finished.
  const [draft, setDraft] = useState(prefs);
  const [apiKey, setApiKey] = useState(credentials?.apiKey ?? '');
  const [apiSecret, setApiSecret] = useState(credentials?.apiSecret ?? '');
  const [savedMessage, setSavedMessage] = useState('');
  const [error, setError] = useState('');

  const save = (nextCredentials?: ApiCredentials) => {
    setError('');
    const name = draft.workspaceName.trim();
    if (!name) {
      setError('Enter a workspace name.');
      return;
    }
    onSave({ prefs: { ...draft, workspaceName: name }, credentials: nextCredentials });
    setSavedMessage(nextCredentials ? 'Saved. Showing your Flipsnack account.' : 'Saved.');
    window.setTimeout(() => setSavedMessage(''), 3000);
  };

  const submit = () => {
    const key = apiKey.trim();
    const secret = apiSecret.trim();
    if (Boolean(key) !== Boolean(secret)) {
      setError('Enter both the API key and the API secret, or leave both empty.');
      return;
    }
    save(key && secret ? { apiKey: key, apiSecret: secret } : undefined);
  };

  const disconnect = () => {
    setApiKey('');
    setApiSecret('');
    save(undefined);
  };

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Workspace details, publishing defaults and the Flipsnack connection.</p>
        </div>
      </header>

      <form
        className="settings"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <section className="settings-section">
          <div className="settings-section__intro">
            <h2>Flipsnack connection</h2>
            <p>
              {credentials ? 'Connected to your Flipsnack account.' : 'This workspace uses a shared demo account.'} Enter your own{' '}
              <a className="text-link" href="https://developers.flipsnack.com/how-to-get-an-api-key" target="_blank" rel="noreferrer">
                API key and secret
              </a>{' '}
              to work with your flipbooks. They stay in this tab's memory and are gone when you reload.
            </p>
          </div>
          <div className="settings-section__fields">
            <label className="field">
              <span>API key</span>
              <input className="text-input" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
            </label>
            <label className="field">
              <span>API secret</span>
              <input className="text-input" type="password" autoComplete="off" value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} />
            </label>
            {credentials ? (
              <div>
                <button className="ghost-button" type="button" onClick={disconnect}>
                  Disconnect and use the demo account
                </button>
              </div>
            ) : null}
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section__intro">
            <h2>Workspace</h2>
            <p>Shown in the sidebar and in emails you send to clients.</p>
          </div>
          <div className="settings-section__fields">
            <label className="field">
              <span>Workspace name</span>
              <input className="text-input" value={draft.workspaceName} onChange={(e) => setDraft({ ...draft, workspaceName: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section__intro">
            <h2>Publishing defaults</h2>
            <p>Pre-filled on every new upload. You can still change them per flipbook.</p>
          </div>
          <div className="settings-section__fields">
            <label className="field">
              <span>Visibility</span>
              <select
                className="text-input"
                value={draft.visibility}
                onChange={(e) => setDraft({ ...draft, visibility: e.target.value === 'unlisted' ? 'unlisted' : 'public' })}
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
              </select>
            </label>
            <div className="toggle-row">
              <div>
                <p className="toggle-row__label">Allow downloads</p>
                <p className="helper">Readers can save a PDF copy.</p>
              </div>
              <button
                className={`settings-toggle ${draft.allowDownloads ? 'is-on' : ''}`}
                type="button"
                role="switch"
                aria-checked={draft.allowDownloads}
                aria-label="Allow downloads"
                onClick={() => setDraft({ ...draft, allowDownloads: !draft.allowDownloads })}
              >
                <span className="settings-toggle__thumb" />
              </button>
            </div>
          </div>
        </section>

        <div className="settings-footer">
          {error ? <span className="form-error" role="alert">{error}</span> : null}
          {savedMessage ? <span className="saved-note" role="status">{savedMessage}</span> : null}
          <button className="primary-button" type="submit">Save changes</button>
        </div>
      </form>
    </div>
  );
}
