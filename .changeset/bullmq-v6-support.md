---
"@bullstudio/bullmq-adapter": minor
"bullstudio": minor
---

Support BullMQ v6 alongside v5. `@bullstudio/bullmq-adapter` now accepts queues from either major version (peer dependency `^5.0.0 || ^6.0.0`), and the standalone `bullstudio` CLI runs on BullMQ v6. On BullMQ v6 a paused queue's jobs are reported as waiting, so the "paused" job count stays at 0 and filtering by "paused" returns no jobs. BullMQ v6 queues must use the Redis backend.
