type Bucket = {
  timestamps: number[];
};

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

const MAX_BUCKETS = 2000;

export class MemoryRateLimiter {
  private buckets = new Map<string, Bucket>();

  check(key: string, options: RateLimitOptions, now = Date.now()): RateLimitResult {
    const windowStart = now - options.windowMs;
    const existing = this.buckets.get(key);
    const active = existing ? existing.timestamps.filter((ts) => ts > windowStart) : [];

    if (active.length >= options.limit) {
      this.buckets.set(key, { timestamps: active });
      const oldest = active[0];
      const retryAfterMs = Math.max(1000, oldest + options.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    active.push(now);
    this.buckets.set(key, { timestamps: active });

    if (this.buckets.size > MAX_BUCKETS) {
      this.prune(windowStart);
    }

    return {
      allowed: true,
      remaining: Math.max(0, options.limit - active.length),
      retryAfterSeconds: 0,
    };
  }

  private prune(windowStart: number) {
    for (const [key, bucket] of this.buckets.entries()) {
      const active = bucket.timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, { timestamps: active });
      }
    }
  }

  clear() {
    this.buckets.clear();
  }
}

export const defaultRateLimiter = new MemoryRateLimiter();

export function checkRateLimit(
  key: string,
  options: RateLimitOptions,
  now = Date.now(),
): RateLimitResult {
  return defaultRateLimiter.check(key, options, now);
}
