export class RateLimiter {
  private buckets = new Map<string, { tokens: number; lastRefill: number }>();
  private readonly maxTokens: number;
  private readonly refillPerSec: number;
  private lastPruneAtMs = 0;

  constructor(maxTokens: number = 90, refillPerSec: number = 75) {
    this.maxTokens = maxTokens;
    this.refillPerSec = refillPerSec;
  }

  public allow(key: string, cost = 1, nowMs = Date.now()): boolean {
    if (this.buckets.size > 500 && nowMs - this.lastPruneAtMs > 60_000) {
      this.lastPruneAtMs = nowMs;
      const ttlMs = Math.max(60_000, Math.ceil((this.maxTokens / Math.max(1, this.refillPerSec)) * 2000));
      for (const [k, v] of this.buckets.entries()) {
        if (nowMs - v.lastRefill > ttlMs) {
          this.buckets.delete(k);
        }
      }
    }

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: nowMs };
      this.buckets.set(key, bucket);
    }

    const elapsedSec = Math.max(0, (nowMs - bucket.lastRefill) / 1000);
    if (elapsedSec > 0) {
      bucket.tokens = Math.min(
        this.maxTokens,
        bucket.tokens + elapsedSec * this.refillPerSec
      );
      bucket.lastRefill = nowMs;
    }

    if (bucket.tokens < cost) {
      return false;
    }

    bucket.tokens -= cost;
    return true;
  }

  public removeClient(prefix: string): void {
    for (const k of this.buckets.keys()) {
      if (k.startsWith(prefix)) {
        this.buckets.delete(k);
      }
    }
  }
}
