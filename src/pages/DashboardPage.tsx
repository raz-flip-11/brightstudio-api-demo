import { CLIENTS } from '../data/mockClients';
import type { Publication } from '../features/publications/publications';

type UserStats = {
  impressions: number;
  views: number;
  time_spent: number;
  downloads: number;
  api_uploads_left: number;
};

type Props = {
  publications: Publication[];
  stats: UserStats | null;
  onOpenLibrary: () => void;
  onOpenAnalytics: () => void;
  onOpenClients: () => void;
};

function formatTime(seconds: number) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const parts = [];
  if (hrs) parts.push(`${hrs}h`);
  if (mins) parts.push(`${mins}m`);
  if (secs || parts.length === 0) parts.push(`${secs}s`);

  return parts.join(' ');
}

export function DashboardPage({
  publications,
  stats,
  onOpenLibrary,
  onOpenAnalytics,
  onOpenClients,
}: Props) {
  const trackedClients = CLIENTS.length;
  const activeDeals = CLIENTS.filter((client) => client.status !== 'Needs follow-up').length;
  const needsFollowUp = CLIENTS.filter((client) => client.status === 'Needs follow-up').length;
  const processingCount = publications.filter((publication) => publication.isProcessing).length;
  const demoUploads = publications.filter((publication) => publication.isTemporary).length;
  const latestPublication = publications[0];
  const recentPublications = publications.slice(0, 4);
  const topClient = [...CLIENTS].sort((a, b) => Number.parseInt(b.openRate, 10) - Number.parseInt(a.openRate, 10))[0];

  return (
    <div className="page-shell">
      <section className="panel analytics-shell analytics-shell--tight">
        <div className="analytics-header">
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Monitor publishing activity, performance, and client engagement.
          </p>
        </div>

        <section className="analytics-cards analytics-cards--compact">
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">{publications.length}</p>
            <p className="analytics-card-label">Publications</p>
            <p className="analytics-card-helper">Items currently in your library</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">{stats?.views ?? 0}</p>
            <p className="analytics-card-label">Views</p>
            <p className="analytics-card-helper">Across the full account</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">{stats?.downloads ?? 0}</p>
            <p className="analytics-card-label">Downloads</p>
            <p className="analytics-card-helper">Total content downloads</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">{trackedClients}</p>
            <p className="analytics-card-label">Clients</p>
            <p className="analytics-card-helper">Contacts tracked in the workspace</p>
          </article>
          <article className="analytics-card analytics-card--compact">
            <p className="analytics-card-value">{stats ? formatTime(stats.time_spent) : '0s'}</p>
            <p className="analytics-card-label">Time spent</p>
            <p className="analytics-card-helper">Combined reading time</p>
          </article>
        </section>

        <div className="analytics-grid analytics-grid--secondary">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Publishing overview</h2>
              <p className="panel-subtitle">
                Current library status based on the live publication list.
              </p>
            </div>

            <div className="panel-body stack">
              <div className="meta-card">
                <p className="meta-label">Latest publication</p>
                <p className="meta-value">{latestPublication?.title ?? 'No publications available'}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Processing now</p>
                <p className="meta-value">{processingCount} publication{processingCount === 1 ? '' : 's'}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Demo uploads</p>
                <p className="meta-value">{demoUploads} publication{demoUploads === 1 ? '' : 's'} created in this demo</p>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Client activity</h2>
              <p className="panel-subtitle">
                A quick view of outreach and follow-up activity.
              </p>
            </div>

            <div className="panel-body stack">
              <div className="meta-card">
                <p className="meta-label">Active deals</p>
                <p className="meta-value">{activeDeals} client{activeDeals === 1 ? '' : 's'}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Needs follow-up</p>
                <p className="meta-value">{needsFollowUp} client{needsFollowUp === 1 ? '' : 's'}</p>
              </div>

              <div className="meta-card">
                <p className="meta-label">Highest open rate</p>
                <p className="meta-value">{topClient.company} · {topClient.openRate}</p>
              </div>
            </div>
          </section>
        </div>

        <div className="analytics-grid analytics-grid--secondary">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Recent publications</h2>
              <p className="panel-subtitle">
                The latest items from the library.
              </p>
            </div>

            <div className="panel-body analytics-list">
              {recentPublications.length > 0 ? (
                recentPublications.map((publication) => (
                  <div className="analytics-list-row" key={publication.collectionHash}>
                    <div>
                      <p className="analytics-list-title">{publication.title}</p>
                      <p className="analytics-list-meta">{publication.createdDate || 'Recently created'}</p>
                    </div>
                    <div className="analytics-list-stats">
                      <span>{publication.isProcessing ? 'Processing' : 'Ready'}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="state">No publications available yet.</div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Quick actions</h2>
              <p className="panel-subtitle">
                Jump directly to the next step in your workflow.
              </p>
            </div>

            <div className="panel-body stack">
              <button className="primary-button" type="button" onClick={onOpenLibrary}>
                Upload publication
              </button>
              <button className="ghost-button" type="button" onClick={onOpenAnalytics}>
                Open analytics
              </button>
              <button className="ghost-button" type="button" onClick={onOpenClients}>
                Send to client
              </button>
            </div>
          </section>
        </div>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Account snapshot</h2>
            <p className="panel-subtitle">
              A combined view of publishing and account-level performance.
            </p>
          </div>

          <div className="panel-body analytics-recommendations">
            <div className="meta-card">
              <p className="meta-label">Impressions</p>
              <p className="meta-value">{stats?.impressions ?? 0}</p>
            </div>
            <div className="meta-card">
              <p className="meta-label">API uploads left</p>
              <p className="meta-value">{stats?.api_uploads_left ?? 0}</p>
            </div>
            <div className="meta-card">
              <p className="meta-label">Last client send</p>
              <p className="meta-value">{CLIENTS[1]?.lastPublication ?? 'No activity recorded'}</p>
            </div>
          </div>
        </section>
      </section>
    </div>
  );
}
