import { useMemo, useState } from 'react';
import { CLIENTS, type ClientRecord } from '../data/mockClients';

type PublicationOption = {
  id: string;
  title: string;
};

type Props = {
  title: string;
  description: string;
};

const PUBLICATIONS: PublicationOption[] = [
  { id: 'p1', title: 'Spring campaign brochure' },
  { id: 'p2', title: 'Client proposal deck' },
  { id: 'p3', title: 'Product launch catalog' },
  { id: 'p4', title: 'Quarterly lookbook' },
];

export function ClientsPage({ title, description }: Props) {
  const [selectedClientId, setSelectedClientId] = useState<string>(CLIENTS[0].id);
  const [selectedPublicationId, setSelectedPublicationId] = useState<string>(PUBLICATIONS[0].id);
  const [bannerMessage, setBannerMessage] = useState('');

  const selectedClient = useMemo(
    () => CLIENTS.find((client) => client.id === selectedClientId) ?? CLIENTS[0],
    [selectedClientId],
  );

  const selectedPublication = useMemo(
    () => PUBLICATIONS.find((publication) => publication.id === selectedPublicationId) ?? PUBLICATIONS[0],
    [selectedPublicationId],
  );

  const handleSend = () => {
    setBannerMessage(`Publication sent: "${selectedPublication.title}" to ${selectedClient.name}.`);
    window.setTimeout(() => setBannerMessage(''), 2200);
  };

  return (
    <div className="page-shell">
      <section className="panel analytics-shell analytics-shell--tight">
        <div className="analytics-header">
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{description}</p>
        </div>

        {bannerMessage ? <div className="message-box success">{bannerMessage}</div> : null}

        <div className="analytics-cards analytics-cards--compact">
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">4</p>
            <p className="analytics-card-label">Clients tracked</p>
            <p className="analytics-card-helper">Tracked inside the workspace</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">2</p>
            <p className="analytics-card-label">Active deals</p>
            <p className="analytics-card-helper">Clients with active outreach</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">57%</p>
            <p className="analytics-card-label">Avg. open rate</p>
            <p className="analytics-card-helper">Across recent publications</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">1</p>
            <p className="analytics-card-label">Needs follow-up</p>
            <p className="analytics-card-helper">Clients waiting on follow-up</p>
          </article>
        </div>

        <div className="clients-grid">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Client list</h2>
              <p className="panel-subtitle">
                Manage client relationships, review publication performance, and share materials from one place.
              </p>
            </div>

            <div className="panel-body clients-list">
              {CLIENTS.map((client) => (
                <button
                  key={client.id}
                  className={`client-row ${selectedClientId === client.id ? 'is-active' : ''}`}
                  type="button"
                  onClick={() => setSelectedClientId(client.id)}
                >
                  <div className="client-row__main">
                    <div>
                      <p className="client-row__name">{client.name}</p>
                      <p className="client-row__company">{client.company}</p>
                    </div>
                    <span className={`client-status client-status--${client.status.toLowerCase().replace(/\s+/g, '-')}`}>
                      {client.status}
                    </span>
                  </div>

                  <div className="client-row__meta">
                    <span>{client.lastPublication}</span>
                    <span>{client.lastActivity}</span>
                    <span>{client.openRate} open rate</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Client details</h2>
              <p className="panel-subtitle">
                Select a client, review recent activity, and send the right publication.
              </p>
            </div>

            <div className="panel-body stack">
              <div className="meta-card">
                <p className="meta-label">Selected client</p>
                <p className="meta-value">{selectedClient.name} · {selectedClient.company}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Contact</p>
                <p className="meta-value">{selectedClient.contact}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Last publication</p>
                <p className="meta-value">{selectedClient.lastPublication}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Next action</p>
                <p className="meta-value">
                  {selectedClient.status === 'Needs follow-up'
                    ? 'Follow up with a fresh publication.'
                    : selectedClient.status === 'Proposal sent'
                    ? 'Reinforce the proposal with supporting materials.'
                    : 'Share the latest update to keep momentum high.'}
                </p>
              </div>

              <div className="settings-field">
                <label className="settings-label">Choose publication to send</label>
                <select
                  className="text-input settings-select"
                  value={selectedPublicationId}
                  onChange={(event) => setSelectedPublicationId(event.target.value)}
                >
                  {PUBLICATIONS.map((publication) => (
                    <option key={publication.id} value={publication.id}>
                      {publication.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="actions-row">
                <button className="primary-button" type="button" onClick={handleSend}>
                  Send publication
                </button>
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
