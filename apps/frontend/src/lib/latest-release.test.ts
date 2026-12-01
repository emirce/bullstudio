import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHECK_INTERVAL_MS,
  getLatestRelease,
  isNewerVersion,
} from "./latest-release";

describe("isNewerVersion", () => {
  it("detects a higher patch, minor or major version", () => {
    expect(isNewerVersion("v2.5.7", "v2.5.6")).toBe(true);
    expect(isNewerVersion("v2.6.0", "v2.5.9")).toBe(true);
    expect(isNewerVersion("v3.0.0", "v2.10.10")).toBe(true);
  });

  it("compares numerically, not lexically", () => {
    expect(isNewerVersion("v2.10.0", "v2.9.0")).toBe(true);
    expect(isNewerVersion("v2.9.0", "v2.10.0")).toBe(false);
  });

  it("is false for equal or older versions", () => {
    expect(isNewerVersion("v2.5.6", "v2.5.6")).toBe(false);
    expect(isNewerVersion("v2.5.5", "v2.5.6")).toBe(false);
  });

  it("accepts versions with or without a leading v", () => {
    expect(isNewerVersion("2.5.7", "v2.5.6")).toBe(true);
  });

  it("is false when either version cannot be parsed", () => {
    expect(isNewerVersion("v2.6.0-beta.1", "v2.5.6")).toBe(false);
    expect(isNewerVersion("v2.6.0", "")).toBe(false);
  });
});

describe("getLatestRelease", () => {
  const release = { version: "v2.6.0", url: "https://example.test/v2.6.0" };
  let store: Map<string, string>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ tag_name: release.version, html_url: release.url }),
    }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches once and serves later calls from the cache", async () => {
    expect(await getLatestRelease(1000)).toEqual(release);
    expect(await getLatestRelease(1000 + CHECK_INTERVAL_MS - 1)).toEqual(
      release,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("checks again once the cached result is stale", async () => {
    await getLatestRelease(1000);
    await getLatestRelease(1000 + CHECK_INTERVAL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the last known release and backs off when a check fails", async () => {
    await getLatestRelease(1000);
    fetchMock.mockResolvedValue({ ok: false, status: 403 });

    const later = 1000 + CHECK_INTERVAL_MS;
    expect(await getLatestRelease(later)).toEqual(release);
    expect(await getLatestRelease(later + 1)).toEqual(release);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null when nothing is known and the check fails", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(await getLatestRelease(1000)).toBeNull();
  });

  it("still works when localStorage is unavailable", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(await getLatestRelease(1000)).toEqual(release);
  });
});
