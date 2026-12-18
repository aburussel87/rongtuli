/**
 * A small in-memory cache for hot, public, anonymous reads. It stores the pending promise, so a
 * burst of identical requests makes one database query, not one each. Per instance only: with
 * several API instances each keeps its own copy, which is fine for data that may be a minute old.
 */
export class TtlCache<T> {
  private readonly entries = new Map<string, { value: Promise<T>; expires: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 100,
  ) {}

  get(key: string, load: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const hit = this.entries.get(key);
    if (hit && hit.expires > now) return hit.value;

    const value = load();
    const entry = { value, expires: now + this.ttlMs };
    this.entries.delete(key);
    this.entries.set(key, entry);
    // Never keep a failure: the next caller tries again.
    value.catch(() => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
    });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    return value;
  }

  clear(): void {
    this.entries.clear();
  }
}
