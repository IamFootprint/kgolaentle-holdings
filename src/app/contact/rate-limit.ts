// Best-effort, in-memory rate limit for the contact form, keyed by client IP.
//
// Limits: the state lives in one Worker isolate's memory, so it resets when the isolate is
// recycled and is not shared between isolates or Cloudflare locations. It slows a single
// client hammering the form; it is not a hard guarantee. A Cloudflare rate-limit binding
// (`ratelimits` in wrangler.jsonc) or a WAF rate-limiting rule on POST /contact would be
// stronger; neither is configured for this Worker today.

export type RateLimitOptions = {
  /** Submissions allowed per window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Most keys kept in memory; the oldest are dropped first. */
  maxKeys: number;
};

export const CONTACT_RATE_LIMIT: RateLimitOptions = {
  limit: 5,
  windowMs: 10 * 60 * 1000,
  maxKeys: 5000,
};

type Bucket = { count: number; resetAt: number };

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();

  /** Records one attempt for `key`; returns false when the key is over its limit. */
  return function allow(key: string, now: number = Date.now()): boolean {
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (bucket) buckets.delete(key);
      if (buckets.size >= options.maxKeys) {
        // Drop expired entries first, then the oldest, so memory stays bounded.
        for (const [k, b] of buckets) {
          if (b.resetAt <= now) buckets.delete(k);
        }
        while (buckets.size >= options.maxKeys) {
          const oldest = buckets.keys().next().value;
          if (oldest === undefined) break;
          buckets.delete(oldest);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= options.limit;
  };
}
