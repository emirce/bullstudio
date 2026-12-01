const LATEST_RELEASE_URL =
  "https://api.github.com/repos/emirce/bullstudio/releases/latest";
const STORAGE_KEY = "bullstudio:latest-release";
// Unauthenticated GitHub API calls are limited to 60/hour per IP, so each
// browser checks at most once per interval, across reloads and tabs.
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface LatestRelease {
  version: string;
  url: string;
}

interface CachedCheck {
  checkedAt: number;
  release: LatestRelease | null;
}

function parseVersion(version: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  return match ? match.slice(1).map(Number) : null;
}

/** True when `latest` is a strictly higher `major.minor.patch` than `current`. */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function readCache(): CachedCheck | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CachedCheck) : null;
  } catch {
    return null;
  }
}

function writeCache(check: CachedCheck) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(check));
  } catch {
    // Storage unavailable (e.g. disabled or full): fall back to no caching.
  }
}

async function fetchLatestRelease(): Promise<LatestRelease> {
  const response = await fetch(LATEST_RELEASE_URL, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) {
    throw new Error(`GitHub API responded with ${response.status}`);
  }
  const body = (await response.json()) as {
    tag_name: string;
    html_url: string;
  };
  return { version: body.tag_name, url: body.html_url };
}

/**
 * Latest published (non-draft, non-prerelease) GitHub release, or null if
 * unknown. Served from localStorage while the last check is fresh. A failed
 * check is recorded too, so a rate-limited or offline browser does not retry
 * on every page load; it keeps showing the last known release meanwhile.
 */
export async function getLatestRelease(
  now = Date.now(),
): Promise<LatestRelease | null> {
  const cached = readCache();
  if (cached && now - cached.checkedAt < CHECK_INTERVAL_MS) {
    return cached.release;
  }

  let release = cached?.release ?? null;
  try {
    release = await fetchLatestRelease();
  } catch {
    // Keep the last known release.
  }
  writeCache({ checkedAt: now, release });
  return release;
}
