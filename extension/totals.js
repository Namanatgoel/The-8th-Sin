export const STORAGE_KEY = 'dailyScroll';
const MAX_RECENT_BATCHES = 128;
const MAX_DAYS = 7;

export function isScrollBatch(batch) {
  return typeof batch?.id === 'string' && /^[0-9a-f-]{36}$/i.test(batch.id)
    && typeof batch.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(batch.day)
    && Number.isFinite(batch.screenfuls) && batch.screenfuls > 0;
}

export function applyScrollBatch(days, batch) {
  if (!isScrollBatch(batch)) throw new TypeError('Invalid scroll batch');

  const current = days[batch.day] ?? { screenfuls: 0, recentBatches: [] };
  if (current.recentBatches.includes(batch.id)) return days;

  const updated = {
    ...days,
    [batch.day]: {
      screenfuls: current.screenfuls + batch.screenfuls,
      recentBatches: [...current.recentBatches, batch.id].slice(-MAX_RECENT_BATCHES),
    },
  };
  const recentDays = Object.keys(updated).sort().slice(-MAX_DAYS);
  return Object.fromEntries(recentDays.map((day) => [day, updated[day]]));
}
