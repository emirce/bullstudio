/**
 * Queue discovery cache TTL in milliseconds from `REDIS_DISCOVERY_CACHE_TTL`.
 * Undefined when unset or not a non-negative integer, so the default applies.
 * `0` disables the cache.
 */
export function getDiscoveryCacheTtl(): number | undefined {
  const raw = process.env.REDIS_DISCOVERY_CACHE_TTL?.trim();
  if (!raw) return undefined;
  const ttl = Number(raw);
  return Number.isSafeInteger(ttl) && ttl >= 0 ? ttl : undefined;
}
