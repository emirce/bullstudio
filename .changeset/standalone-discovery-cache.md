---
"bullstudio": minor
---

Cache standalone queue discovery so the queue list no longer scans the whole Redis keyspace on every load. Repeated loads within `REDIS_DISCOVERY_CACHE_TTL` (default `30000` ms, `0` disables) reuse the cached list, concurrent loads share one scan, and an expired list is served while it refreshes in the background. Use **Settings → Queue list → Refresh** to rescan right away.
