import { describe, expect, it, vi } from "vitest";
import { StaleWhileRevalidateCache } from "./stale-while-revalidate-cache";

/** A loader whose calls resolve only when the test says so. */
function controlledLoader<T>() {
  const pending: Array<{
    resolve: (value: T) => void;
    reject: (error: Error) => void;
  }> = [];
  const load = vi.fn(
    () =>
      new Promise<T>((resolve, reject) => {
        pending.push({ resolve, reject });
      }),
  );
  return {
    load,
    resolve: (index: number, value: T) => pending[index]?.resolve(value),
    reject: (index: number, error: Error) => pending[index]?.reject(error),
  };
}

function clock(start = 0) {
  let now = start;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe("StaleWhileRevalidateCache", () => {
  it("serves repeated reads within the TTL from one load", async () => {
    const time = clock();
    const load = vi.fn(async () => ["orders"]);
    const cache = new StaleWhileRevalidateCache(load, {
      ttlMs: 30_000,
      now: time.now,
    });

    expect(await cache.get()).toEqual(["orders"]);
    time.advance(29_999);
    expect(await cache.get()).toEqual(["orders"]);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it("shares one in-flight load between concurrent reads", async () => {
    const loader = controlledLoader<string[]>();
    const cache = new StaleWhileRevalidateCache(loader.load, { ttlMs: 30_000 });

    const reads = [cache.get(), cache.get(), cache.get()];
    loader.resolve(0, ["orders"]);

    expect(await Promise.all(reads)).toEqual([
      ["orders"],
      ["orders"],
      ["orders"],
    ]);
    expect(loader.load).toHaveBeenCalledTimes(1);
  });

  it("returns stale data after the TTL and refreshes in the background", async () => {
    const time = clock();
    const loader = controlledLoader<string[]>();
    const cache = new StaleWhileRevalidateCache(loader.load, {
      ttlMs: 30_000,
      now: time.now,
    });

    const first = cache.get();
    loader.resolve(0, ["orders"]);
    await first;

    time.advance(30_000);
    expect(await cache.get()).toEqual(["orders"]);
    expect(loader.load).toHaveBeenCalledTimes(2);

    loader.resolve(1, ["orders", "emails"]);
    await vi.waitFor(async () =>
      expect(await cache.get()).toEqual(["orders", "emails"]),
    );
    expect(loader.load).toHaveBeenCalledTimes(2);
  });

  it("keeps serving stale data when a background refresh fails", async () => {
    const time = clock();
    const loader = controlledLoader<string[]>();
    const onError = vi.fn();
    const cache = new StaleWhileRevalidateCache(loader.load, {
      ttlMs: 30_000,
      now: time.now,
      onRefreshError: onError,
    });

    const first = cache.get();
    loader.resolve(0, ["orders"]);
    await first;

    time.advance(30_000);
    expect(await cache.get()).toEqual(["orders"]);
    loader.reject(1, new Error("redis down"));

    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(await cache.get()).toEqual(["orders"]);
  });

  it("propagates a failed load when there is nothing cached", async () => {
    const cache = new StaleWhileRevalidateCache(
      async () => {
        throw new Error("redis down");
      },
      { ttlMs: 30_000 },
    );

    await expect(cache.get()).rejects.toThrow("redis down");
  });

  it("loads again after being cleared", async () => {
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockResolvedValueOnce(["orders"])
      .mockResolvedValueOnce(["orders", "emails"]);
    const cache = new StaleWhileRevalidateCache(load, { ttlMs: 30_000 });

    expect(await cache.get()).toEqual(["orders"]);
    cache.clear();
    expect(await cache.get()).toEqual(["orders", "emails"]);
  });

  it("does not cache a load that was in flight when the cache was cleared", async () => {
    const loader = controlledLoader<string[]>();
    const cache = new StaleWhileRevalidateCache(loader.load, { ttlMs: 30_000 });

    const beforeClear = cache.get();
    cache.clear();
    const afterClear = cache.get();
    expect(loader.load).toHaveBeenCalledTimes(2);

    loader.resolve(1, ["orders", "emails"]);
    expect(await afterClear).toEqual(["orders", "emails"]);
    loader.resolve(0, ["orders"]);
    expect(await beforeClear).toEqual(["orders"]);

    expect(await cache.get()).toEqual(["orders", "emails"]);
  });

  it("loads on every read when the TTL is 0", async () => {
    const load = vi.fn(async () => ["orders"]);
    const cache = new StaleWhileRevalidateCache(load, { ttlMs: 0 });

    await cache.get();
    await cache.get();

    expect(load).toHaveBeenCalledTimes(2);
  });
});
