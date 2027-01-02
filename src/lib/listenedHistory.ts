/**
 * Pure helpers for managing multi-date listening history (`listenedDates`) and `listenCount`.
 *
 * - Keeps zero Firebase dependencies so both anonymous (`userActions.ts`) and signed-in
 *   (`auth/userData.ts`) code paths share identical behavior without breaking the zero-Firebase
 *   anonymous browsing invariant.
 * - Caps `listenedDates` at the most recent `MAX_LISTENED_DATES` (500) timestamps using a
 *   sliding window (dropping the oldest timestamps once past 500), while `listenCount`
 *   continues counting accurately beyond 500.
 */

export const MAX_LISTENED_DATES = 500;
export const MAX_LISTEN_COUNT = 100_000;

/**
 * Normalizes a raw `listenedDates` array into sorted ascending integer epoch-ms timestamps,
 * capped to the newest `MAX_LISTENED_DATES` entries.
 * If no valid array entries exist and `fallbackLastListenedAt` is provided, seeds with that
 * single timestamp for seamless backwards compatibility with older history records.
 */
export function normalizeListenedDates(
  raw: unknown,
  fallbackLastListenedAt?: number,
): number[] {
  const cleaned: number[] = [];
  if (Array.isArray(raw)) {
    for (const v of raw) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        cleaned.push(Math.floor(v));
      }
    }
  }
  if (
    cleaned.length === 0 &&
    typeof fallbackLastListenedAt === 'number' &&
    Number.isFinite(fallbackLastListenedAt) &&
    fallbackLastListenedAt > 0
  ) {
    cleaned.push(Math.floor(fallbackLastListenedAt));
  }
  cleaned.sort((a, b) => a - b);
  return cleaned.length > MAX_LISTENED_DATES
    ? cleaned.slice(-MAX_LISTENED_DATES)
    : cleaned;
}

/**
 * Computes the next `listenedDates`, `lastListenedAt`, and `listenCount` for either:
 * - A new listen (`isEdit: false`): appends `targetTimestamp`, drops oldest if > 500,
 *   and increments `listenCount`.
 * - A date correction (`isEdit: true`): replaces the most recent entry with `targetTimestamp`
 *   and preserves `listenCount` (does not double-count).
 */
export function computeNextListenedRecord(opts: {
  prevDates?: unknown;
  prevLastListenedAt?: number;
  prevListenCount?: number;
  targetTimestamp: number;
  isEdit: boolean;
}): {
  listenedDates: number[];
  lastListenedAt: number;
  listenCount: number;
} {
  const ts = Math.floor(opts.targetTimestamp);
  const base = normalizeListenedDates(opts.prevDates, opts.prevLastListenedAt);
  const prevCount =
    typeof opts.prevListenCount === 'number' && Number.isFinite(opts.prevListenCount) && opts.prevListenCount >= 0
      ? Math.floor(opts.prevListenCount)
      : base.length;

  let nextDates: number[];
  let nextListenCount: number;

  if (opts.isEdit) {
    nextDates = base.length > 0 ? [...base.slice(0, -1), ts] : [ts];
    nextDates.sort((a, b) => a - b);
    if (nextDates.length > MAX_LISTENED_DATES) {
      nextDates = nextDates.slice(-MAX_LISTENED_DATES);
    }
    nextListenCount = Math.max(
      1,
      Math.min(MAX_LISTEN_COUNT, Math.max(prevCount, nextDates.length)),
    );
  } else {
    nextDates = [...base, ts];
    nextDates.sort((a, b) => a - b);
    if (nextDates.length > MAX_LISTENED_DATES) {
      nextDates = nextDates.slice(-MAX_LISTENED_DATES);
    }
    nextListenCount = Math.min(MAX_LISTEN_COUNT, Math.max(prevCount + 1, nextDates.length));
  }

  return {
    listenedDates: nextDates,
    lastListenedAt: nextDates[nextDates.length - 1],
    listenCount: nextListenCount,
  };
}

/**
 * Merges local and cloud `listenedDates` arrays on sign-in, deduplicating exact timestamps,
 * sorting ascending, and keeping the newest `MAX_LISTENED_DATES` entries.
 */
export function mergeListenedDates(
  localDates?: unknown,
  cloudDates?: unknown,
  localFallback?: number,
  cloudFallback?: number,
): number[] {
  const a = normalizeListenedDates(localDates, localFallback);
  const b = normalizeListenedDates(cloudDates, cloudFallback);
  const merged = Array.from(new Set([...a, ...b])).sort((x, y) => x - y);
  return merged.length > MAX_LISTENED_DATES ? merged.slice(-MAX_LISTENED_DATES) : merged;
}
