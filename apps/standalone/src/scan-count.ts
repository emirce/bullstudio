/**
 * Keys per SCAN call from `REDIS_SCAN_COUNT`. Undefined when unset or not a
 * positive integer (which SCAN would reject), so the scan default applies.
 */
export function getScanCount(): number | undefined {
  const count = Number(process.env.REDIS_SCAN_COUNT);
  return Number.isSafeInteger(count) && count > 0 ? count : undefined;
}
