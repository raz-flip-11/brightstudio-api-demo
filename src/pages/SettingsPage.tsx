import { useState } from 'react';
import { DocMethodLink } from '../shared/DocMethodLink';

export function SettingsPage() {
  const [workspaceName, setWorkspaceName] = useState('Bright Studio');
  const [defaultVisibility, setDefaultVisibility] = useState('Public');
  const [downloadsEnabled, setDownloadsEnabled] = useState(true);
  const [analyticsTracking, setAnalyticsTracking] = useState(true);
  const [defaultLanguage, setDefaultLanguage] = useState('English (US)');
  const [savedMessage, setSavedMessage] = useState('');

  const handleSave = () => {
    setSavedMessage('Settings saved');
    window.setTimeout(() => setSavedMessage(''), 2000);
  };

  return (
    <div className="page-shell">
      <section className="panel analytics-shell analytics-shell--tight">
        <div className="analytics-header">
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage workspace defaults, publishing preferences, and API access.
          </p>
        </div>

        <div className="docs-badges">
          <DocMethodLink
            label="How to get an API key"
            href="https://developers.flipsnack.com/how-to-get-an-api-key"
            tooltip="Open the Flipsnack guide for creating and locating your API key and secret."
          />
        </div>

        {savedMessage ? <div className="message-box success">{savedMessage}</div> : null}

        <div className="settings-stack">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Workspace</h2>
              <p className="panel-subtitle">
                Core workspace settings for your team.
              </p>
            </div>

            <div className="panel-body settings-list">
              <div className="settings-field">
                <label className="settings-label">Workspace name</label>
                <input
                  className="text-input"
                  value={workspaceName}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                />
              </div>

              <div className="settings-field">
                <label className="settings-label">Environment</label>
                <select className="text-input settings-select" defaultValue="Production">
                  <option>Production</option>
                  <option>Sandbox</option>
                </select>
              </div>

              <div className="settings-field">
                <label className="settings-label">Default language</label>
                <select
                  className="text-input settings-select"
                  value={defaultLanguage}
                  onChange={(event) => setDefaultLanguage(event.target.value)}
                >
                  <option>English (US)</option>
                  <option>English (UK)</option>
                  <option>French</option>
                  <option>German</option>
                </select>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Publishing preferences</h2>
              <p className="panel-subtitle">
                Set the default publishing behavior for new content.
              </p>
            </div>

            <div className="panel-body settings-list">
              <div className="settings-field">
                <label className="settings-label">Default visibility</label>
                <select
                  className="text-input settings-select"
                  value={defaultVisibility}
                  onChange={(event) => setDefaultVisibility(event.target.value)}
                >
                  <option>Public</option>
                  <option>Private</option>
                  <option>Unlisted</option>
                </select>
              </div>

              <div className="settings-toggle-row">
                <div>
                  <p className="settings-label">Download enabled</p>
                  <p className="helper">Allow readers to download published files by default.</p>
                </div>
                <button
                  className={`settings-toggle ${downloadsEnabled ? 'is-on' : ''}`}
                  type="button"
                  onClick={() => setDownloadsEnabled((value) => !value)}
                  aria-pressed={downloadsEnabled}
                >
                  <span className="settings-toggle__thumb" />
                </button>
              </div>

              <div className="settings-toggle-row">
                <div>
                  <p className="settings-label">Analytics tracking</p>
                  <p className="helper">Track engagement and performance across your publications.</p>
                </div>
                <button
                  className={`settings-toggle ${analyticsTracking ? 'is-on' : ''}`}
                  type="button"
                  onClick={() => setAnalyticsTracking((value) => !value)}
                  aria-pressed={analyticsTracking}
                >
                  <span className="settings-toggle__thumb" />
                </button>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">API configuration</h2>
              <p className="panel-subtitle">
                Reference credentials for this workspace.
              </p>
            </div>

            <div className="panel-body settings-list">
              <div className="settings-field">
                <label className="settings-label">Plan</label>
                <input className="text-input" value="Business" readOnly />
              </div>

              <div className="settings-field">
                <label className="settings-label">API access</label>
                <input className="text-input" value="Enabled" readOnly />
              </div>

              <div className="settings-field">
                <label className="settings-label">API key</label>
                <input className="text-input" value="fs_live_********************" readOnly />
              </div>

              <div className="settings-field">
                <label className="settings-label">API secret</label>
                <input className="text-input" value="******************************" readOnly />
              </div>
            </div>
          </section>

          <div className="actions-row">
            <button className="primary-button" type="button" onClick={handleSave}>
              Save settings
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
