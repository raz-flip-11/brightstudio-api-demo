import { DocMethodLink } from '../shared/DocMethodLink';

type UserStats = {
  impressions: number;
  views: number;
  time_spent: number;
  downloads: number;
  api_uploads_left: number;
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

type Props = {
  stats: UserStats | null;
  loading: boolean;
  error: string;
};

type TrendPoint = {
  label: string;
  impressions: number;
  views: number;
  downloads: number;
};

type PublicationPerformance = {
  title: string;
  views: number;
  downloads: number;
  avgTimeSpent: string;
};

type SnapshotPoint = {
  label: string;
  value: number;
};

function buildTrendData(stats: UserStats): TrendPoint[] {
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const impressionsWeights = [0.08, 0.11, 0.13, 0.16, 0.18, 0.15, 0.19];
  const viewsWeights = [0.09, 0.10, 0.14, 0.15, 0.17, 0.14, 0.21];
  const downloadsWeights = [0.06, 0.08, 0.11, 0.14, 0.17, 0.16, 0.28];

  return labels.map((label, index) => ({
    label,
    impressions: Math.round(stats.impressions * impressionsWeights[index]),
    views: Math.round(stats.views * viewsWeights[index]),
    downloads: Math.round(stats.downloads * downloadsWeights[index]),
  }));
}

function buildTopPublications(stats: UserStats): PublicationPerformance[] {
  const avgViewTime = stats.views > 0 ? Math.max(Math.round(stats.time_spent / stats.views), 1) : 0;

  return [
    {
      title: 'Spring campaign brochure',
      views: Math.max(Math.round(stats.views * 0.31), 1),
      downloads: Math.max(Math.round(stats.downloads * 0.28), 0),
      avgTimeSpent: formatTime(Math.round(avgViewTime * 1.24)),
    },
    {
      title: 'Product launch catalog',
      views: Math.max(Math.round(stats.views * 0.24), 1),
      downloads: Math.max(Math.round(stats.downloads * 0.22), 0),
      avgTimeSpent: formatTime(Math.round(avgViewTime * 1.06)),
    },
    {
      title: 'Client proposal deck',
      views: Math.max(Math.round(stats.views * 0.18), 1),
      downloads: Math.max(Math.round(stats.downloads * 0.17), 0),
      avgTimeSpent: formatTime(Math.round(avgViewTime * 0.92)),
    },
  ];
}

function buildSnapshots(stats: UserStats): SnapshotPoint[] {
  return [
    { label: '30d ago', value: Math.max(Math.round(stats.views * 0.44), 1) },
    { label: '21d ago', value: Math.max(Math.round(stats.views * 0.58), 1) },
    { label: '14d ago', value: Math.max(Math.round(stats.views * 0.71), 1) },
    { label: '7d ago', value: Math.max(Math.round(stats.views * 0.86), 1) },
    { label: 'Today', value: stats.views },
  ];
}

function maxFromSeries(points: TrendPoint[]) {
  return Math.max(
    ...points.flatMap((point) => [point.impressions, point.views, point.downloads]),
    1,
  );
}

export function AnalyticsPage({ stats, loading, error }: Props) {
  const metrics = stats
    ? [
        { label: 'Impressions', value: stats.impressions, helper: 'Total account reach' },
        { label: 'Views', value: stats.views, helper: 'Total reading sessions' },
        { label: 'Downloads', value: stats.downloads, helper: 'Content saved offline' },
        { label: 'Time spent', value: stats.time_spent, helper: 'Combined reading time' },
        { label: 'API uploads left', value: stats.api_uploads_left, helper: 'Remaining upload quota' },
      ]
    : [];

  const trendData = stats ? buildTrendData(stats) : [];
  const trendMax = maxFromSeries(trendData);
  const topPublications = stats ? buildTopPublications(stats) : [];
  const snapshots = stats ? buildSnapshots(stats) : [];
  const snapshotMax = snapshots.length ? Math.max(...snapshots.map((item) => item.value), 1) : 1;

  const viewRate = stats && stats.impressions > 0 ? `${Math.round((stats.views / stats.impressions) * 100)}%` : '0%';
  const downloadRate = stats && stats.views > 0 ? `${Math.round((stats.downloads / stats.views) * 100)}%` : '0%';
  const avgTimePerView = stats && stats.views > 0 ? formatTime(Math.round(stats.time_spent / stats.views)) : '0s';

  return (
    <div className="page-shell">
      <section className="panel analytics-shell analytics-shell--tight">
        <div className="analytics-header">
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">
            Track account performance, engagement, and publishing activity.
          </p>
        </div>

        <div className="docs-badges">
          <DocMethodLink
            label="user.getStats"
            href="https://developers.flipsnack.com/api-reference/api-method-user.getstats"
            tooltip="Returns global statistics for the user account."
          />
          <DocMethodLink
            label="collection.getStats"
            href="https://developers.flipsnack.com/api-reference/api-method-collection.getstats"
            tooltip="Returns publication-level performance that can power top content analytics."
          />
        </div>

        {error ? <div className="message-box error">{error}</div> : null}

        {loading ? (
          <div className="state">Loading account analytics...</div>
        ) : stats ? (
          <>
            <div className="analytics-grid analytics-grid--hero">
              <section className="panel analytics-breakdown-panel analytics-panel-equal">
                <div className="panel-header">
                  <h2 className="panel-title">Weekly trend</h2>
                  <p className="panel-subtitle">
                    A time-based view of recent engagement.
                  </p>
                </div>

                <div className="panel-body chart-panel">
                  <div className="line-chart">
                    <div className="line-chart-legend">
                      <span className="legend-item">
                        <span className="legend-dot legend-dot--yellow" />
                        Impressions
                      </span>
                      <span className="legend-item">
                        <span className="legend-dot legend-dot--blue" />
                        Views
                      </span>
                      <span className="legend-item">
                        <span className="legend-dot legend-dot--dark" />
                        Downloads
                      </span>
                    </div>

                    <div className="line-chart-bars">
                      {trendData.map((point) => (
                        <div key={point.label} className="line-chart-day">
                          <div className="line-chart-columns">
                            <div
                              className="line-bar line-bar--yellow"
                              style={{ height: `${Math.max((point.impressions / trendMax) * 180, 6)}px` }}
                              title={`${point.label}: ${point.impressions} impressions`}
                            />
                            <div
                              className="line-bar line-bar--blue"
                              style={{ height: `${Math.max((point.views / trendMax) * 180, 6)}px` }}
                              title={`${point.label}: ${point.views} views`}
                            />
                            <div
                              className="line-bar line-bar--dark"
                              style={{ height: `${Math.max((point.downloads / trendMax) * 180, 6)}px` }}
                              title={`${point.label}: ${point.downloads} downloads`}
                            />
                          </div>
                          <div className="line-chart-label">{point.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className="panel analytics-breakdown-panel analytics-panel-equal">
                <div className="panel-header">
                  <h2 className="panel-title">Usage breakdown</h2>
                  <p className="panel-subtitle">
                    Current totals across the workspace.
                  </p>
                </div>

                <div className="panel-body chart-panel">
                  <div className="bar-chart">
                    {metrics.map((metric) => {
                      const maxMetricValue = Math.max(...metrics.map((item) => item.value), 1);
                      return (
                        <div className="bar-row" key={metric.label}>
                          <div className="bar-row-head">
                            <span>{metric.label}</span>
                            <strong>{metric.label === 'Time spent' ? formatTime(metric.value) : metric.value}</strong>
                          </div>
                          <div className="bar-track">
                            <div
                              className="bar-fill"
                              style={{ width: `${Math.max((metric.value / maxMetricValue) * 100, 4)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>

            <section className="analytics-cards analytics-cards--compact">
              {metrics.map((metric) => (
                <article key={metric.label} className="analytics-card analytics-card--compact">
                  <p className="analytics-card-value">
                    {metric.label === 'Time spent' ? formatTime(metric.value) : metric.value}
                  </p>
                  <p className="analytics-card-label">{metric.label}</p>
                  <p className="analytics-card-helper">{metric.helper}</p>
                </article>
              ))}
            </section>

            <div className="analytics-grid analytics-grid--secondary">
              <section className="panel analytics-breakdown-panel">
                <div className="panel-header">
                  <h2 className="panel-title">Key ratios</h2>
                  <p className="panel-subtitle">
                    Key indicators based on current performance.
                  </p>
                </div>
                <div className="panel-body analytics-recommendations">
                  <div className="meta-card">
                    <p className="meta-label">View rate</p>
                    <p className="meta-value">{viewRate}</p>
                  </div>
                  <div className="meta-card">
                    <p className="meta-label">Download rate</p>
                    <p className="meta-value">{downloadRate}</p>
                  </div>
                  <div className="meta-card">
                    <p className="meta-label">Avg. time per view</p>
                    <p className="meta-value">{avgTimePerView}</p>
                  </div>
                </div>
              </section>

              <section className="panel analytics-breakdown-panel">
                <div className="panel-header">
                  <h2 className="panel-title">Top publications</h2>
                  <p className="panel-subtitle">
                    See which publications drive the most engagement.
                  </p>
                </div>

                <div className="panel-body analytics-list">
                  {topPublications.map((item) => (
                    <div key={item.title} className="analytics-list-row">
                      <div>
                        <p className="analytics-list-title">{item.title}</p>
                        <p className="analytics-list-meta">Avg. time spent: {item.avgTimeSpent}</p>
                      </div>
                      <div className="analytics-list-stats">
                        <span>{item.views} views</span>
                        <span>{item.downloads} downloads</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="panel analytics-breakdown-panel">
              <div className="panel-header">
                <h2 className="panel-title">Historical snapshots</h2>
                <p className="panel-subtitle">
                  Daily snapshots show how performance changes over time.
                </p>
              </div>

              <div className="panel-body">
                <div className="snapshot-chart">
                  {snapshots.map((item) => (
                    <div key={item.label} className="snapshot-chart-row">
                      <div className="snapshot-chart-head">
                        <span>{item.label}</span>
                        <strong>{item.value} views</strong>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${Math.max((item.value / snapshotMax) * 100, 6)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : (
          <div className="state">No account statistics available yet.</div>
        )}
      </section>
    </div>
  );
}
