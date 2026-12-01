---
"bullstudio": minor
---

Cache standalone queue discovery so the queue list no longer scans the whole Redis keyspace on every load. Repeated loads within `REDIS_DISCOVERY_CACHE_TTL` (default `300000` ms, 5 minutes; `0` disables) reuse the cached list, concurrent loads share one scan, and an expired list is served while it refreshes in the background. Use **Settings → Queue list → Refresh** to rescan right away. With `REDIS_PREFIX` unset (or `*`), prefixes created after startup, or on a Redis that was empty at startup, are now discovered too, instead of only after a restart.
