import { useState } from 'react';
import { getClients, recordSend } from '../data/mockClients';
import { sendPublicationEmail, type ApiCredentials, type Publication } from '../features/publications/publications';
import { Icon } from '../shared/Icon';

type Props = {
  publications: Publication[];
  credentials?: ApiCredentials;
  workspaceName: string;
  initialClientId: string | null;
};

function initials(name: string) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2);
}

export function ClientsPage({ publications, credentials, workspaceName, initialClientId }: Props) {
  const [clients, setClients] = useState(getClients);
  const [selectedId, setSelectedId] = useState(initialClientId ?? clients[0].id);
  const [publicationHash, setPublicationHash] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const client = clients.find((item) => item.id === selectedId) ?? clients[0];

  const publication = publications.find((item) => item.collectionHash === publicationHash) ?? publications[0];

  const select = (id: string) => {
    setSelectedId(id);
    setResult(null);
    setNote('');
  };

  const send = async () => {
    if (!publication) return;
    setBusy(true);
    setResult(null);
    try {
      const sent = await sendPublicationEmail(
        publication.collectionHash,
        {
          recipients: client.contact,
          subject: `${publication.title} from ${workspaceName}`,
          title: publication.title,
          message: note.trim() || `Hi ${client.name.split(' ')[0]}, here's the latest from us. Let me know what you think.`,
          ctaLabel: 'Open the flipbook',
        },
        credentials,
      );
      setResult({
        type: 'success',
        text: sent.simulated
          ? `Demo workspace: nothing was sent. With your own API keys, ${client.name} would get "${publication.title}" by email.`
          : `Sent "${publication.title}" to ${client.name}.`,
      });
      setClients(recordSend(client.id, publication.title));
      setNote('');
    } catch (error) {
      setResult({ type: 'error', text: error instanceof Error ? error.message : 'Sending failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Clients</h1>
          <p>Who you're publishing for, and who needs a nudge.</p>
        </div>
      </header>

      <div className="split">
        <section className="section section--flush" aria-label="Client list">
          <ul className="client-list">
            {clients.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`client-item ${item.id === client.id ? 'is-active' : ''}`}
                  aria-pressed={item.id === client.id}
                  onClick={() => select(item.id)}
                >
                  <span className="avatar avatar--soft" aria-hidden="true">{initials(item.name)}</span>
                  <span className="client-item__main">
                    <strong>{item.company}</strong>
                    <span>{item.name}</span>
                  </span>
                  <span className={`status status--${item.status.toLowerCase().replace(/\s+/g, '-')}`}>{item.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="section client-detail" aria-live="polite">
          <div className="client-detail__head">
            <span className="avatar avatar--lg" aria-hidden="true">{initials(client.name)}</span>
            <div>
              <h2>{client.company}</h2>
              <p>{client.name}, <a className="text-link" href={`mailto:${client.contact}`}>{client.contact}</a></p>
            </div>
          </div>

          <dl className="facts">
            <div>
              <dt>Last sent</dt>
              <dd>{client.lastPublication}</dd>
            </div>
            <div>
              <dt>Last activity</dt>
              <dd>{client.lastActivity}</dd>
            </div>
            <div>
              <dt>Open rate</dt>
              <dd>{client.openRate}</dd>
            </div>
          </dl>

          <form
            className="send-form"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <h3>Send a publication</h3>
            <label className="field">
              <span>Publication</span>
              <select
                className="text-input"
                value={publication?.collectionHash ?? ''}
                onChange={(event) => setPublicationHash(event.target.value)}
                disabled={publications.length === 0}
              >
                {publications.map((item) => (
                  <option key={item.collectionHash} value={item.collectionHash}>{item.title}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Note (optional)</span>
              <textarea
                className="text-input"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={`Hi ${client.name.split(' ')[0]}, here's the latest from us.`}
              />
            </label>
            <div>
              <button className="primary-button" type="submit" disabled={busy || !publication}>
                <Icon name="send" size={16} />
                {busy ? 'Sending…' : `Send to ${client.name.split(' ')[0]}`}
              </button>
            </div>
            {result ? <div className={`message-box ${result.type}`} role="status">{result.text}</div> : null}
          </form>
        </section>
      </div>
    </div>
  );
}
