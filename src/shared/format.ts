export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export function formatDate(value: string) {
  if (!value) return 'Just now';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime())
    ? value.slice(0, 10)
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

type Stat = { views: number; impressions: number; downloads: number; avgTimeSpent: number };

/** Totals summed from the per-publication stats of the publications on screen. Account totals
 *  (user.getStats) also count flipbooks the app doesn't show (and the demo account's stats are seeded),
 *  so every headline figure comes from this one source and matches the table beside it. */
export function readingTotals(stats: Array<Stat | null | undefined>) {
  const totals = { views: 0, impressions: 0, downloads: 0, seconds: 0 };
  for (const item of stats) {
    if (!item) continue;
    totals.views += item.views;
    totals.impressions += item.impressions;
    totals.downloads += item.downloads;
    totals.seconds += item.avgTimeSpent * item.views;
  }
  return { ...totals, average: totals.views > 0 ? totals.seconds / totals.views : 0, known: stats.some(Boolean) };
}
