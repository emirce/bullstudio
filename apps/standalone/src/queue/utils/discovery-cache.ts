/** Default TTL for cached queue discovery. */
export const DEFAULT_DISCOVERY_CACHE_TTL = 30_000;

/**
 * Caches the result of an expensive discovery (a keyspace SCAN) with
 * stale-while-revalidate semantics:
 *
 * - Reads within `ttlMs` of the last load return the cached value.
 * - Once expired, reads return the stale value right away and start one
 *   background refresh. A failed refresh keeps the stale value.
 * - Concurrent reads share one in-flight load.
 * - `clear()` drops the value; a load still in flight from before the clear
 *   does not repopulate the cache.
 *
 * A TTL of 0 disables caching (concurrent reads still share one load).
 */
export class DiscoveryCache<T> {
  private entry: { value: T; loadedAt: number } | null = null;
  private inFlight: Promise<T> | null = null;
  private generation = 0;

  constructor(
    private readonly load: () => Promise<T>,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
    private readonly onRefreshError: (error: unknown) => void = (error) =>
      console.error("[DiscoveryCache] Background refresh failed:", error),
  ) {}

  async get(): Promise<T> {
    const entry = this.entry;
    if (!entry || this.ttlMs <= 0) {
      return this.refresh();
    }
    if (this.now() - entry.loadedAt >= this.ttlMs) {
      this.refresh().catch(this.onRefreshError);
    }
    return entry.value;
  }

  clear(): void {
    this.entry = null;
    this.inFlight = null;
    this.generation++;
  }

  private refresh(): Promise<T> {
    if (this.inFlight) {
      return this.inFlight;
    }
    const generation = this.generation;
    const loading = this.load()
      .then((value) => {
        if (generation === this.generation) {
          this.entry = { value, loadedAt: this.now() };
        }
        return value;
      })
      .finally(() => {
        if (this.inFlight === loading) {
          this.inFlight = null;
        }
      });
    this.inFlight = loading;
    return loading;
  }
}
