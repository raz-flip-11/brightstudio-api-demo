import { getClients } from '../data/mockClients';
import type { NavPage } from '../app/App';
import type { Publication, PublicationStats } from '../features/publications/publications';
import { Cover } from '../features/publications/Cover';
import { formatDuration, readingTotals } from '../shared/format';
import { Icon } from '../shared/Icon';

type Props = {
  publications: Publication[];
  publicationStats: Record<string, PublicationStats | null>;
  loading: boolean;
  onUploadFile: (file: File) => void;
  onOpenClient: (clientId: string) => void;
  onOpenPreview: (publication: Publication) => void;
  onOpenPage: (page: NavPage) => void;
};

export function DashboardPage({ publications, publicationStats, loading, onOpenPreview, onOpenPage, onUploadFile, onOpenClient }: Props) {
  const recent = publications.slice(0, 4);
  const followUps = getClients().filter((client) => client.status !== 'Active');
  const ranked = publications
    .map((publication) => ({ publication, views: publicationStats[publication.collectionHash]?.views ?? 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);
  const reading = readingTotals(publications.map((publication) => publicationStats[publication.collectionHash]));

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Home</h1>
          <p>How your publications are doing and which clients to follow up with.</p>
        </div>
        <div className="page-actions">
          <label className="primary-button">
            <Icon name="upload" size={16} />
            Upload PDF
            <input
              className="visually-hidden"
              type="file"
              accept="application/pdf,image/jpeg,.pdf,.jpg,.jpeg"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.currentTarget.value = '';
                if (file) onUploadFile(file);
              }}
            />
          </label>
        </div>
      </header>

      <dl className="metric-strip">
        <div>
          <dt>Views</dt>
          <dd>{reading.known ? reading.views.toLocaleString() : '–'}</dd>
        </div>
        <div>
          <dt>Impressions</dt>
          <dd>{reading.known ? reading.impressions.toLocaleString() : '–'}</dd>
        </div>
        <div>
          <dt>Average read</dt>
          <dd>{reading.known ? formatDuration(reading.average) : '–'}</dd>
        </div>
        <div>
          <dt>Publications</dt>
          <dd>{publications.length}</dd>
        </div>
      </dl>

      <section className="section">
        <div className="section-head">
          <h2>Recently published</h2>
          <button className="link-button" type="button" onClick={() => onOpenPage('publishing-library')}>
            All publications
          </button>
        </div>
        {recent.length ? (
          <div className="shelf shelf--row">
            {recent.map((publication) => (
              <button key={publication.collectionHash} type="button" className="shelf-item" onClick={() => onOpenPreview(publication)}>
                <Cover publication={publication} />
                <span className="shelf-item__title" title={publication.title}>{publication.title}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="empty">{loading ? 'Loading publications…' : 'Nothing published yet. Upload a PDF to create your first flipbook.'}</p>
        )}
      </section>

      <div className="columns">
        <section className="section">
          <div className="section-head">
            <h2>Most read</h2>
            <button className="link-button" type="button" onClick={() => onOpenPage('analytics')}>
              Analytics
            </button>
          </div>
          <ol className="rows">
            {ranked.map(({ publication, views }) => (
              <li key={publication.collectionHash}>
                <button type="button" className="row-button" onClick={() => onOpenPreview(publication)}>
                  <span className="row-title">{publication.title}</span>
                  <span className="row-num">{views.toLocaleString()} views</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Needs your attention</h2>
            <button className="link-button" type="button" onClick={() => onOpenPage('clients')}>
              Clients
            </button>
          </div>
          <ul className="rows">
            {followUps.map((client) => (
              <li key={client.id}>
                <button type="button" className="row-button" onClick={() => onOpenClient(client.id)}>
                  <span className="row-title">
                    {client.company}
                    <span className="row-sub">{client.lastPublication} sent to {client.name}, {client.lastActivity.toLowerCase()}</span>
                  </span>
                  <span className={`status status--${client.status.toLowerCase().replace(/\s+/g, '-')}`}>{client.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
