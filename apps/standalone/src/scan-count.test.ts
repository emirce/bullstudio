import { Queue } from "bullmq";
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
import { disconnectProvider, getQueueProvider } from "./connection";
import { resolveConfiguredPrefixes } from "./queue/detection/prefix-discovery";
import {
  createTestRedis,
  ensureRedisAvailable,
  testRedisUrlWithDb,
  uniquePrefix,
} from "./queue/test-utils/redis";
import { seedBullQueue } from "./queue/test-utils/seed-bull";
import { getScanCount } from "./scan-count";

describe("getScanCount", () => {
  const original = process.env.REDIS_SCAN_COUNT;

  beforeEach(() => {
    delete process.env.REDIS_SCAN_COUNT;
  });

  afterEach(() => {
    if (original === undefined) {
      delete process.env.REDIS_SCAN_COUNT;
    } else {
      process.env.REDIS_SCAN_COUNT = original;
    }
  });

  it("is undefined when unset, so the scan default applies", () => {
    expect(getScanCount()).toBeUndefined();
  });

  it("treats an empty string as unset", () => {
    process.env.REDIS_SCAN_COUNT = "";
    expect(getScanCount()).toBeUndefined();
  });

  it("returns a positive integer", () => {
    process.env.REDIS_SCAN_COUNT = "5000";
    expect(getScanCount()).toBe(5000);
  });

  it("trims surrounding whitespace", () => {
    process.env.REDIS_SCAN_COUNT = " 1000 ";
    expect(getScanCount()).toBe(1000);
  });

  it.each(["0", "-5", "1.5", "abc", "5000abc", "1e20"])(
    "ignores %j, which SCAN would reject",
    (value) => {
      process.env.REDIS_SCAN_COUNT = value;
      expect(getScanCount()).toBeUndefined();
    },
  );
});

describe("REDIS_SCAN_COUNT reaches every SCAN of a queue load", () => {
  // Full discovery (`*`) queries every queue in the database, so this suite
  // gets a database to itself: other packages' tests write to the default one
  // concurrently in CI.
  const redisUrl = testRedisUrlWithDb(14);
  let redis: Redis;
  let queue: Queue;
  let prefix: string;

  beforeAll(async () => {
    await ensureRedisAvailable();
    redis = createTestRedis(redisUrl);
    prefix = uniquePrefix("scan-count");
    queue = new Queue("orders", { connection: redis, prefix });
    await queue.add("job", {});
  });

  afterEach(async () => {
    await disconnectProvider();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await queue?.obliterate({ force: true }).catch(() => {});
    await queue?.close().catch(() => {});
    await redis?.quit().catch(() => {});
  });

  /** Load the queue list the way the dashboard does; report each SCAN's COUNT. */
  async function loadQueues(env: { prefix: string; scanCount?: string }) {
    vi.stubEnv("REDIS_URL", redisUrl);
    vi.stubEnv("REDIS_PREFIX", env.prefix);
    vi.stubEnv("REDIS_SCAN_COUNT", env.scanCount);
    const scan = vi.spyOn(Redis.prototype, "scan");

    const queues = await (await getQueueProvider()).getQueues();

    const counts = scan.mock.calls.map((args) =>
      Number(args[args.indexOf("COUNT") + 1]),
    );
    return { queues, counts };
  }

  it.each([
    ["full discovery", () => "*"],
    ["a prefix pattern", () => `${prefix}*`],
    ["a literal prefix", () => prefix],
  ])("uses the configured count with %s", async (_, prefixEnv) => {
    const { queues, counts } = await loadQueues({
      prefix: prefixEnv(),
      scanCount: "5000",
    });

    expect(queues).toContainEqual(
      expect.objectContaining({ name: "orders", prefix }),
    );
    expect(new Set(counts)).toEqual(new Set([5000]));
  });

  it("uses the configured count for Bull (not BullMQ) queues", async () => {
    const bullPrefix = uniquePrefix("scan-count-bull");
    const bull = await seedBullQueue({
      prefix: bullPrefix,
      name: "invoices",
      redisUrl,
    });
    try {
      // A pattern, so the Bull provider also expands prefixes itself.
      const { queues, counts } = await loadQueues({
        prefix: `${bullPrefix}*`,
        scanCount: "5000",
      });

      expect(queues).toContainEqual(
        expect.objectContaining({ name: "invoices", prefix: bullPrefix }),
      );
      expect(new Set(counts)).toEqual(new Set([5000]));
    } finally {
      await bull.queue.obliterate({ force: true }).catch(() => {});
      await bull.close();
    }
  });

  // Providers only see a raw "*" when factory detection fails, so this branch
  // is exercised directly rather than through the env var.
  it("uses the given count when a provider expands '*' itself", async () => {
    const scan = vi.spyOn(Redis.prototype, "scan");

    const prefixes = await resolveConfiguredPrefixes(
      redis,
      ["*"],
      "bull",
      5000,
    );

    expect(prefixes).toContain(prefix);
    const counts = scan.mock.calls.map((args) =>
      Number(args[args.indexOf("COUNT") + 1]),
    );
    expect(new Set(counts)).toEqual(new Set([5000]));
  });

  it("keeps COUNT 200 when REDIS_SCAN_COUNT is unset", async () => {
    const { queues, counts } = await loadQueues({ prefix: "*" });

    expect(queues).toContainEqual(
      expect.objectContaining({ name: "orders", prefix }),
    );
    expect(new Set(counts)).toEqual(new Set([200]));
  });
});
