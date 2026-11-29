import type { QueueProviderType } from "../types";
import { type RedisConnection, scanMatching } from "../utils";

export interface ProviderDetectionResult {
  type: QueueProviderType;
  confidence: "high" | "medium" | "low";
  detectedFrom: "meta-keys" | "id-keys" | "default";
}

/**
 * Detect queue provider type by analyzing Redis key patterns.
 *
 * BullMQ uses: bull:queueName:meta (metadata keys)
 * Bull uses: bull:queueName:id (direct job ID counter)
 *
 * On a cluster every master node is sampled, since each node only holds the
 * keys for its own slots. `scanCount` is the keys per SCAN call; `undefined`
 * uses the scan default.
 */
export async function detectProvider(
  redis: RedisConnection,
  prefix: string = "bull",
  scanCount?: number,
): Promise<ProviderDetectionResult> {
  try {
    // Check for BullMQ meta keys (bull:*:meta)
    const metaPattern = `${prefix}:*:meta`;
    if (await anyKeyMatches(redis, metaPattern, scanCount)) {
      return {
        type: "bullmq",
        confidence: "high",
        detectedFrom: "meta-keys",
      };
    }

    // Check for Bull id keys (bull:*:id)
    const idPattern = `${prefix}:*:id`;
    if (await anyKeyMatches(redis, idPattern, scanCount)) {
      return {
        type: "bull",
        confidence: "high",
        detectedFrom: "id-keys",
      };
    }

    // No queues found - default to BullMQ for new installations
    return {
      type: "bullmq",
      confidence: "low",
      detectedFrom: "default",
    };
  } catch (error) {
    console.warn(
      "[ProviderDetector] Detection failed, defaulting to BullMQ:",
      error,
    );
    return {
      type: "bullmq",
      confidence: "low",
      detectedFrom: "default",
    };
  }
}

/**
 * True when any scan target contains a key matching `pattern`.
 */
async function anyKeyMatches(
  redis: RedisConnection,
  pattern: string,
  scanCount: number | undefined,
): Promise<boolean> {
  let found = false;
  await scanMatching(
    redis,
    pattern,
    () => {
      found = true;
    },
    { stopAfterFirstMatch: true, count: scanCount },
  );
  return found;
}
