import type { Publication, PublicationStats } from '../features/publications/publications';
import { formatDuration, readingTotals } from '../shared/format';

type UserStats = {
  impressions: number;
  views: number;
  time_spent: number;
  downloads: number;
  api_uploads_left: number;
};

type Props = {
  stats: UserStats | null;
  publications: Publication[];
  publicationStats: Record<string, PublicationStats | null>;
  loading: boolean;
  error: string;
  onOpenPreview: (publication: Publication) => void;
};

export function AnalyticsPage({ stats, publications, publicationStats, loading, error, onOpenPreview }: Props) {
  const rows = publications
    .filter((publication) => !publication.isProcessing)
    .map((publication) => ({ publication, stats: publicationStats[publication.collectionHash] }))
    .sort((a, b) => (b.stats?.views ?? 0) - (a.stats?.views ?? 0));
  const maxViews = Math.max(1, ...rows.map((row) => row.stats?.views ?? 0));
  const reading = readingTotals(rows.map((row) => row.stats));
  const readRate = reading.impressions > 0 ? Math.round((reading.views / reading.impressions) * 100) : 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Reading activity across every publication in the workspace, all time.</p>
        </div>
      </header>

      {error ? <div className="message-box error">{error}</div> : null}

      <dl className="metric-strip">
        <div>
          <dt>Impressions</dt>
          <dd>{reading.known ? reading.impressions.toLocaleString() : '–'}</dd>
          <span className="metric-note">Times a cover was shown</span>
        </div>
        <div>
          <dt>Views</dt>
          <dd>{reading.known ? reading.views.toLocaleString() : '–'}</dd>
          <span className="metric-note">{reading.known ? `${readRate}% of impressions opened` : ' '}</span>
        </div>
        <div>
          <dt>Time read</dt>
          <dd>{reading.known ? formatDuration(reading.seconds) : '–'}</dd>
          <span className="metric-note">{reading.known ? `${formatDuration(reading.average)} per view on average` : ' '}</span>
        </div>
        <div>
          <dt>Downloads</dt>
          <dd>{reading.known ? reading.downloads.toLocaleString() : '–'}</dd>
          <span className="metric-note">PDF copies saved</span>
        </div>
      </dl>

      <section className="section">
        <div className="section-head">
          <h2>By publication</h2>
        </div>

        {loading && !stats ? <p className="empty">Loading analytics…</p> : null}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Publication</th>
                <th scope="col" className="num">Views</th>
                <th scope="col" className="num">Impressions</th>
                <th scope="col" className="num">Time per view</th>
                <th scope="col" className="num">Clicks</th>
                <th scope="col" className="share-col">Share of views</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ publication, stats: row }) => (
                <tr key={publication.collectionHash}>
                  <td>
                    <button type="button" className="table-link" onClick={() => onOpenPreview(publication)}>
                      <img src={publication.thumbnailUrl} alt="" className="table-thumb" loading="lazy" />
                      <span>{publication.title}</span>
                    </button>
                  </td>
                  <td className="num">{row ? row.views.toLocaleString() : '–'}</td>
                  <td className="num">{row ? row.impressions.toLocaleString() : '–'}</td>
                  <td className="num">{row ? formatDuration(row.avgTimeSpent) : '–'}</td>
                  <td className="num">{row ? row.clicks.toLocaleString() : '–'}</td>
                  <td className="share-col">
                    <span className="share-bar" aria-hidden="true">
                      <span style={{ width: `${((row?.views ?? 0) / maxViews) * 100}%` }} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && !loading ? <p className="empty">No publications to measure yet.</p> : null}
      </section>
    </div>
  );
}
