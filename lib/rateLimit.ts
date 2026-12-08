
type Entry = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Entry>();

const MAX_BUCKETS = 5_000;
const DEFAULT_RETRY_AFTER = 60;

function removeExpiredEntries(now: number) {
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function getRetryAfter(now: number): number {
  let earliestResetAt = Number.POSITIVE_INFINITY;

  for (const entry of buckets.values()) {
    if (entry.resetAt < earliestResetAt) {
      earliestResetAt = entry.resetAt;
    }
  }

  if (!Number.isFinite(earliestResetAt)) {
    return DEFAULT_RETRY_AFTER;
  }

  return Math.max(
    1,
    Math.ceil((earliestResetAt - now) / 1000)
  );
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
) {
  const now = Date.now();

  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.length > 256 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !Number.isSafeInteger(windowMs) ||
    windowMs < 1
  ) {
    return {
      ok: false,
      retryAfter: DEFAULT_RETRY_AFTER,
    };
  }

  const entry = buckets.get(key);

  if (entry && entry.resetAt > now) {
    entry.count += 1;

    if (entry.count > limit) {
      return {
        ok: false,
        retryAfter: Math.max(
          1,
          Math.ceil((entry.resetAt - now) / 1000)
        ),
      };
    }

    return {
      ok: true,
      retryAfter: 0,
    };
  }

  // Remove expired entries before considering a new bucket.
  if (buckets.size >= MAX_BUCKETS) {
    removeExpiredEntries(now);
  }

  // Never evict an active bucket: deny new keys when capacity
  // remains exhausted so existing rate limits stay effective.
  if (buckets.size >= MAX_BUCKETS) {
    return {
      ok: false,
      retryAfter: getRetryAfter(now),
    };
  }

  buckets.set(key, {
    count: 1,
    resetAt: now + windowMs,
  });

  return {
    ok: true,
    retryAfter: 0,
  };
}
