import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

  it.each(["0", "-5", "1.5", "abc", "5000abc"])(
    "ignores %j, which SCAN would reject",
    (value) => {
      process.env.REDIS_SCAN_COUNT = value;
      expect(getScanCount()).toBeUndefined();
    },
  );
});
