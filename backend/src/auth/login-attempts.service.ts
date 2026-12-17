import { Injectable } from '@nestjs/common';

const MAX_FAILURES = 10;
const LOCK_MS = 15 * 60_000;

interface Entry {
  failures: number;
  lockedUntil: number;
}

/**
 * Per-login lockout, complementing the per-IP throttle: it stops slow, distributed guessing
 * against a single account. In-memory is fine for one API instance; move to Redis/Postgres when
 * running several.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly entries = new Map<string, Entry>();

  /** Milliseconds left on the lock, or 0 when not locked. */
  lockedFor(key: string): number {
    const entry = this.entries.get(key);
    if (!entry) return 0;
    const left = entry.lockedUntil - Date.now();
    if (left <= 0 && entry.lockedUntil > 0) {
      this.entries.delete(key);
      return 0;
    }
    return Math.max(0, left);
  }

  recordFailure(key: string): void {
    const entry = this.entries.get(key) ?? { failures: 0, lockedUntil: 0 };
    entry.failures += 1;
    if (entry.failures >= MAX_FAILURES) {
      entry.lockedUntil = Date.now() + LOCK_MS;
      entry.failures = 0;
    }
    this.entries.set(key, entry);
    this.prune();
  }

  clear(key: string): void {
    this.entries.delete(key);
  }

  // Keeps memory bounded if someone sprays random usernames.
  private prune(): void {
    if (this.entries.size < 10_000) return;
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.lockedUntil < now) this.entries.delete(key);
    }
  }
}
