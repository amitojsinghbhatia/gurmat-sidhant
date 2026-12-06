import { Firestore, Timestamp } from 'firebase-admin/firestore';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

export interface RateLimiter {
  consume(key: string, maxRequests: number, windowMs: number, nowMs?: number): Promise<RateLimitResult>;
}

/**
 * Firestore-backed transactional fixed-window rate limiter.
 * Stores ephemeral buckets under `rateLimits/{key}` with `expiresAt` TTL.
 */
export class FirestoreRateLimiter implements RateLimiter {
  constructor(private readonly db: Firestore) {}

  async consume(
    key: string,
    maxRequests: number,
    windowMs: number,
    nowMs: number = Date.now()
  ): Promise<RateLimitResult> {
    const safeKey = key.replace(/[^a-zA-Z0-9_:-]/g, '_').slice(0, 128);
    const ref = this.db.collection('rateLimits').doc(safeKey);

    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : undefined;
      const existingResetMs =
        typeof data?.resetAtMs === 'number' ? data.resetAtMs : 0;
      const existingCount = typeof data?.count === 'number' ? data.count : 0;

      if (!snap.exists || existingResetMs <= nowMs) {
        const resetAtMs = nowMs + windowMs;
        tx.set(ref, {
          count: 1,
          resetAtMs,
          expiresAt: Timestamp.fromMillis(resetAtMs + 60_000),
        });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          resetAtMs,
        };
      }

      if (existingCount >= maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          resetAtMs: existingResetMs,
        };
      }

      const nextCount = existingCount + 1;
      tx.set(
        ref,
        {
          count: nextCount,
          resetAtMs: existingResetMs,
          expiresAt: Timestamp.fromMillis(existingResetMs + 60_000),
        },
        { merge: true }
      );
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - nextCount),
        resetAtMs: existingResetMs,
      };
    });
  }
}

/**
 * Deterministic in-memory rate limiter for unit testing.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAtMs: number }>();

  async consume(
    key: string,
    maxRequests: number,
    windowMs: number,
    nowMs: number = Date.now()
  ): Promise<RateLimitResult> {
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAtMs <= nowMs) {
      const resetAtMs = nowMs + windowMs;
      this.buckets.set(key, { count: 1, resetAtMs });
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - 1),
        resetAtMs,
      };
    }

    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAtMs: existing.resetAtMs,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - existing.count),
      resetAtMs: existing.resetAtMs,
    };
  }
}
