# @bullstudio/bullmq-adapter

## 2.5.6

### Patch Changes

- @bullstudio/connect-types@2.5.6

## 2.5.5

### Patch Changes

- @bullstudio/connect-types@2.5.5

## 2.5.4

### Patch Changes

- 5ea2e43: Discover BullMQ workers registered with plain queue names, including Python BullMQ workers, so worker listings and job retries work across implementations. Preserve worker discovery on Redis Cluster nodes that require `CLIENT LIST` through the generic client command.
  - @bullstudio/connect-types@2.5.4

## 2.5.3

### Patch Changes

- @bullstudio/connect-types@2.5.3

## 2.5.2

### Patch Changes

- @bullstudio/connect-types@2.5.2

## 2.5.1

### Patch Changes

- @bullstudio/connect-types@2.5.1

## 2.5.0

### Patch Changes

- @bullstudio/connect-types@2.5.0

## 2.4.0

### Patch Changes

- @bullstudio/connect-types@2.4.0

## 2.3.1

### Patch Changes

- @bullstudio/connect-types@2.3.1

## 2.3.0

### Minor Changes

- 0765b1e: Add queue filtering by name and prefix to the dashboard overview and sidebar.

  Also harden transitive dependency versions for known security advisories and move CLI asset copying into a Node script so the build works consistently across shells.

### Patch Changes

- Updated dependencies [0765b1e]
  - @bullstudio/connect-types@2.3.0

## 2.2.0

### Patch Changes

- c06b555: Coerce BullMQ's `Job.stacktrace` (now typed `string[] | null`) to `undefined` when null, matching the `@bullstudio/connect-types` `Job` contract.
  - @bullstudio/connect-types@2.2.0

## 2.1.0

### Patch Changes

- @bullstudio/connect-types@2.1.0

## 2.0.1

### Patch Changes

- @bullstudio/connect-types@2.0.1

## 2.0.0

### Major Changes

- Initial release of Bullstudio embedded mode.

  Mount Bullstudio inside your own application with a framework adapter — `@bullstudio/express`, `@bullstudio/fastify`, `@bullstudio/hono`, `@bullstudio/next`, or `@bullstudio/nestjs` — supply your Bull or BullMQ queues via `@bullstudio/bullmq-adapter` or `@bullstudio/bull-adapter`, and the dashboard exposes only those queues with server-side capability enforcement. `@bullstudio/embedded-core` provides the framework-neutral runtime and `@bullstudio/connect-types` the shared adapter contracts.

  These packages are versioned at 2.0.0 to align with the unified Bullstudio release line.

### Patch Changes

- Updated dependencies
  - @bullstudio/connect-types@2.0.0
