export interface StaleWhileRevalidateCacheOptions {
  /** How long a loaded value is fresh, in milliseconds. 0 disables caching. */
  ttlMs: number;
  /** Clock, injectable for tests. Defaults to `Date.now`. */
  now?: () => number;
  /** Called when a background refresh fails. Defaults to `console.error`. */
  onRefreshError?: (error: unknown) => void;
}

/**
 * Caches a single value that is expensive to load (such as the result of a
 * keyspace SCAN) with stale-while-revalidate semantics:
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
export class StaleWhileRevalidateCache<T> {
  private entry: { value: T; loadedAt: number } | null = null;
  private inFlight: Promise<T> | null = null;
  private generation = 0;

  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly onRefreshError: (error: unknown) => void;

  constructor(
    private readonly load: () => Promise<T>,
    options: StaleWhileRevalidateCacheOptions,
  ) {
    this.ttlMs = options.ttlMs;
    this.now = options.now ?? Date.now;
    this.onRefreshError =
      options.onRefreshError ??
      ((error) =>
        console.error(
          "[StaleWhileRevalidateCache] Background refresh failed:",
          error,
        ));
  }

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
