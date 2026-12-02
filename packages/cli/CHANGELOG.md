# bullstudio

## 2.6.0

### Minor Changes

- 02510eb: Support BullMQ v6 alongside v5. `@bullstudio/bullmq-adapter` now accepts queues from either major version (peer dependency `^5.0.0 || ^6.0.0`), and the standalone `bullstudio` CLI runs on BullMQ v6. On BullMQ v6 a paused queue's jobs are reported as waiting, so the "paused" job count stays at 0 and filtering by "paused" returns no jobs. BullMQ v6 queues must use the Redis backend.
- 2e0387e: Cache standalone queue discovery so the queue list no longer scans the whole Redis keyspace on every load. Repeated loads within `REDIS_DISCOVERY_CACHE_TTL` (default `300000` ms, 5 minutes; `0` disables) reuse the cached list, concurrent loads share one scan, and an expired list is served while it refreshes in the background. Use **Settings → Queue list → Refresh** to rescan right away. With `REDIS_PREFIX` unset (or `*`), prefixes created after startup, or on a Redis that was empty at startup, are now discovered too, instead of only after a restart.
- e05b977: Show an "update available" link next to the version in the sidebar when a newer Bullstudio release is published on GitHub. The browser checks the GitHub releases API at most once every 6 hours and caches the result in `localStorage`; if the check fails (offline, blocked, rate-limited) nothing is shown.

## 2.5.6

### Patch Changes

- b2cef22: Add `REDIS_SCAN_COUNT` to set the keys per Redis `SCAN` call during standalone queue discovery (default `200`).

## 2.5.5

### Patch Changes

- 8389bdd: Refresh dependencies and resolve all open security advisories, including fixes in Next.js, Hono, Fastify, undici, dompurify, multer and other transitive packages. The overview's slowest-jobs table no longer emits duplicate React keys when jobs in different queues share an id.

## 2.5.4

### Patch Changes

- 5ea2e43: Discover BullMQ workers registered with plain queue names, including Python BullMQ workers, so worker listings and job retries work across implementations. Preserve worker discovery on Redis Cluster nodes that require `CLIENT LIST` through the generic client command.

## 2.5.3

### Patch Changes

- 3d32204: Refresh compatible runtime and development dependencies across the workspace.

## 2.5.2

### Patch Changes

- 686d563: Make the dashboard sidebar collapsible on mobile devices using the native shadcn sidebar behavior, and derive the displayed dashboard version from the release package so it stays synchronized with published releases.

## 2.5.1

### Patch Changes

- 1fbc680: Refresh runtime, build, and development dependencies across the workspace, migrate documentation search to Fumadocs' current static client, and patch vulnerable transitive dependencies.

## 2.5.0

### Minor Changes

- 4fe7d00: Standalone mode can now serve the dashboard under a path prefix via `BULLSTUDIO_BASE_PATH` (or `--base-path`), for deployments behind path-routing proxies where subdomains are not available (e.g. `example.com/queues`). The UI, assets, login flow, and private dashboard API all mount under the prefix, HTML/CSS asset URLs are rewritten the same way embedded mode does it, and `/health` / `/healthz` remain at the root for container probes (and are also served under the prefix). Root serving is unchanged when no base path is configured.

## 2.4.0

### Minor Changes

- 185ab50: Standalone mode now supports Redis Cluster. Cluster mode is detected automatically from the target Redis (`INFO cluster`), the connection is established with a cluster client seeded from `REDIS_URL`, and prefix/queue discovery SCANs fan out across every master node — each node only returns keys for its own slots, so hash-tag prefixes like `{myapp}` are now discovered across the whole keyspace. Fixes the empty dashboard when pointing Bullstudio at a Redis Cluster (#8).

## 2.3.1

### Patch Changes

- c305b8c: Fix standalone tRPC streaming batch responses behind nginx by removing stale transfer framing after buffering the response body.

## 2.3.0

### Minor Changes

- 0765b1e: Add queue filtering by name and prefix to the dashboard overview and sidebar.

  Also harden transitive dependency versions for known security advisories and move CLI asset copying into a Node script so the build works consistently across shells.

## 2.2.0

### Minor Changes

- c06b555: Add a global dashboard overview page that aggregates job state, throughput, and the slowest jobs across every configured queue, with per-queue status cards.

  To support this across varied Redis deployments, `REDIS_PREFIX` now also accepts a `*` wildcard for full auto-discovery and glob patterns (e.g. `local:{*}`) that resolve to the concrete prefixes present in Redis, including Redis Cluster hash-tag and multi-segment tenant prefixes. Discovered prefixes are re-evaluated on every Redis connect/reconnect so the dashboard picks up new queues without a restart.

### Patch Changes

- c06b555: Fix dashboard UI fallout from recent dependency upgrades:

  - Inline the two sidebar brand icons that lucide-react 1.x dropped
  - Update the chart tooltip/legend prop types for recharts v3's reworked `Tooltip`/`Legend` shapes

- c06b555: Fix the queue page so its content can scroll horizontally. The page-level scroll area only mounted a vertical scrollbar, which locked `overflow-x` to hidden and could clip the expanded job detail view on narrower screens.

## 2.1.0

## 2.0.1

### Patch Changes

- ef18129: Fix the dashboard sidebar so the queue list scrolls internally instead of the whole page. The sidebar is now pinned to the viewport height, so it fills the height when there are few queues (footer stays at the bottom) and keeps the header/footer fixed while the queue list scrolls when there are many.

## 2.0.0

### Major Changes

- Bullstudio 2.0 introduces embedded mode alongside the existing standalone dashboard, and moves every published Bullstudio package onto a single, lockstep version.

  The standalone dashboard adds scheduler management for repeatable/scheduled jobs, a worker overview screen, flow tree and delay details in job detail, native queue metrics (throughput rendered as a line plot), prefix-qualified queue routing with per-prefix navigation (plus queue items and a drain action in the sidebar), configurable polling via operator config and a settings dialog, optional session-based authentication (`--username` / `--password`, `BULLSTUDIO_USERNAME`), and more graceful handling of Redis connection losses.

  The `npx bullstudio` standalone workflow is unchanged.

## 1.5.0

### Minor Changes

- b37f179: Streamline CLI npm publishing and Docker image publishing through the shared release workflow.
