import { useState } from 'react';
import { useApiLog } from './apiLog';

// Newer methods live at /api-reference/<method>, older ones at /api-reference/api-method-<method>.
const NEW_METHODS = new Set(['collection.getPermissions', 'collection.setPermissions', 'collection.sendEmail', 'collection.createFromTemplate']);

export function docsUrl(action: string) {
  const prefix = NEW_METHODS.has(action) ? '' : 'api-method-';
  return `https://developers.flipsnack.com/api-reference/${prefix}${action.toLowerCase()}`;
}

function pretty(value: unknown) {
  const text = JSON.stringify(value, null, 2) ?? '';
  return text.length > 6000 ? `${text.slice(0, 6000)}\n…` : text;
}

/** Shows every Flipsnack API call this page makes, so viewers see what the integration actually sends. */
export function ApiConsole() {
  const entries = useApiLog();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <aside className={`api-console ${open ? 'is-open' : ''}`} aria-label="API calls">
      <button className="api-console__toggle" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="api-console__dot" aria-hidden="true" />
        API calls
        <span className="api-console__count">{entries.length}</span>
      </button>

      {open ? (
        <div className="api-console__panel">
          <p className="api-console__hint">
            Requests go through this app's server, which signs them with the API secret. The secret never reaches the browser.
          </p>

          {entries.length === 0 ? <p className="api-console__empty">No calls yet.</p> : null}

          <ol className="api-console__list">
            {entries.map((entry) => {
              const code = (entry.response as { code?: number })?.code;
              const ok = entry.status < 400 && (code === undefined || code === 20);
              const isOpen = expanded === entry.id;

              return (
                <li key={entry.id} className="api-console__item">
                  <button
                    type="button"
                    className="api-console__row"
                    onClick={() => setExpanded(isOpen ? null : entry.id)}
                    aria-expanded={isOpen}
                  >
                    <span className={`api-console__status ${ok ? 'ok' : 'fail'}`}>{ok ? 'OK' : code ?? entry.status}</span>
                    <code className="api-console__action">{entry.action}</code>
                    {entry.simulated ? <span className="api-console__sim">simulated</span> : null}
                    <span className="api-console__ms">{entry.ms} ms</span>
                  </button>

                  {isOpen ? (
                    <div className="api-console__detail">
                      <a
                        className="api-console__docs"
                        href={docsUrl(entry.action)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Docs for {entry.action}
                      </a>
                      <p className="api-console__label">Params</p>
                      <pre>{pretty(entry.params)}</pre>
                      <p className="api-console__label">Response</p>
                      <pre>{pretty(entry.response)}</pre>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </aside>
  );
}
