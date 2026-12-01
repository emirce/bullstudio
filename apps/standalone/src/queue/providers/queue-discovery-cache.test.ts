import Redis from "ioredis";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  withBullMqProvider,
  withBullProvider,
} from "../test-utils/provider-fixture";
import {
  createTestRedis,
  ensureRedisAvailable,
  flushTestDb,
} from "../test-utils/redis";
import { seedBullQueue } from "../test-utils/seed-bull";
import { seedBullMqQueue } from "../test-utils/seed-bullmq";
import type { QueueService, QueueServiceConfig } from "../types";

type Seeded = { close: () => Promise<void> };

const providers: Array<{
  type: string;
  withProvider: <T>(
    config: Partial<QueueServiceConfig>,
    fn: (provider: QueueService) => Promise<T>,
  ) => Promise<T>;
  seed: (name: string) => Promise<Seeded>;
}> = [
  {
    type: "BullMqProvider",
    withProvider: withBullMqProvider,
    seed: (name) =>
      seedBullMqQueue({ prefix: "bull", name, jobs: [{ name: "job" }] }),
  },
  {
    type: "BullProvider",
    withProvider: withBullProvider,
    seed: (name) => seedBullQueue({ prefix: "bull", name }),
  },
];

describe.each(providers)(
  "$type queue discovery cache",
  ({ withProvider, seed }) => {
    let redis: Redis;
    const seeded: Seeded[] = [];

    beforeAll(async () => {
      await ensureRedisAvailable();
      redis = createTestRedis();
    });

    afterAll(async () => {
      await redis?.quit().catch(() => {});
    });

    beforeEach(async () => {
      await flushTestDb(redis);
      seeded.push(await seed("orders"));
    });

    afterEach(async () => {
      vi.restoreAllMocks();
      while (seeded.length > 0) {
        await seeded
          .pop()
          ?.close()
          .catch(() => {});
      }
    });

    /** Count SCAN commands sent while `fn` runs. */
    async function countScans(fn: () => Promise<unknown>): Promise<number> {
      const scan = vi.spyOn(Redis.prototype, "scan");
      try {
        await fn();
        return scan.mock.calls.length;
      } finally {
        scan.mockRestore();
      }
    }

    const names = (queues: { name: string }[]) =>
      queues.map((q) => q.name).sort();

    it("sends no SCAN for repeated loads within the TTL", async () => {
      await withProvider({ discoveryCacheTtl: 60_000 }, async (provider) => {
        await provider.getQueues();
        seeded.push(await seed("emails"));

        const scans = await countScans(async () => {
          expect(names(await provider.getQueues())).toEqual(["orders"]);
        });

        expect(scans).toBe(0);
      });
    });

    it("runs one scan for concurrent loads", async () => {
      await withProvider({ discoveryCacheTtl: 60_000 }, async (provider) => {
        const scans = await countScans(async () => {
          const results = await Promise.all([
            provider.getQueues(),
            provider.getQueues(),
            provider.getQueues(),
          ]);
          for (const queues of results) {
            expect(names(queues)).toEqual(["orders"]);
          }
        });

        expect(scans).toBe(1);
      });
    });

    it("rescans after the cache is cleared manually", async () => {
      await withProvider({ discoveryCacheTtl: 60_000 }, async (provider) => {
        await provider.getQueues();
        seeded.push(await seed("emails"));

        provider.clearQueueCache();

        expect(names(await provider.getQueues())).toEqual(["emails", "orders"]);
      });
    });

    it("rescans after a disconnect", async () => {
      await withProvider({ discoveryCacheTtl: 60_000 }, async (provider) => {
        await provider.getQueues();
        seeded.push(await seed("emails"));

        await provider.disconnect();
        await provider.connect();

        expect(names(await provider.getQueues())).toEqual(["emails", "orders"]);
      });
    });

    it("rescans after Redis reconnects", async () => {
      await withProvider({ discoveryCacheTtl: 60_000 }, async (provider) => {
        await provider.getQueues();
        seeded.push(await seed("emails"));

        // Drop the provider's connection; ioredis reconnects on its own.
        const connection = (provider as unknown as { connection: Redis })
          .connection;
        const ready = new Promise((resolve) =>
          connection.once("ready", resolve),
        );
        connection.disconnect(true);
        await ready;

        expect(names(await provider.getQueues())).toEqual(["emails", "orders"]);
      });
    });
  },
);
