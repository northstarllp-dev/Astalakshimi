import { createHash } from 'crypto';

/** Standard Checkout maximum, and the expireAfter we send on every order. */
export const ORDER_EXPIRE_AFTER_MS = 3_600_000;

const FIRST_CHECK_MS = 20_000;
const EVERY_3S_UNTIL_MS = FIRST_CHECK_MS + 30_000;
const EVERY_6S_UNTIL_MS = EVERY_3S_UNTIL_MS + 60_000;
const EVERY_10S_UNTIL_MS = EVERY_6S_UNTIL_MS + 60_000;
const EVERY_30S_UNTIL_MS = EVERY_10S_UNTIL_MS + 60_000;

/** Interval between status calls once the first check is allowed. Null means stop. */
export function pollIntervalMs(ageMs: number): number | null {
  if (ageMs < FIRST_CHECK_MS || ageMs >= ORDER_EXPIRE_AFTER_MS) return null;
  if (ageMs < EVERY_3S_UNTIL_MS) return 3_000;
  if (ageMs < EVERY_6S_UNTIL_MS) return 6_000;
  if (ageMs < EVERY_10S_UNTIL_MS) return 10_000;
  if (ageMs < EVERY_30S_UNTIL_MS) return 30_000;
  return 60_000;
}

/**
 * UAT schedule: first check at 20–25s, then 3s / 6s / 10s / 30s / 1min
 * until a terminal state or expireAfter (3600s).
 */
export function isOrderPollDue(createdAt: Date, lastCheckAt: Date | null, now: Date): boolean {
  const ageMs = now.getTime() - createdAt.getTime();
  const interval = pollIntervalMs(ageMs);
  if (interval == null) return false;
  if (!lastCheckAt) return true;
  return now.getTime() - lastCheckAt.getTime() >= interval;
}

/** Fits payments.webhook_event_id varchar(100). A later state is a different key. */
export function webhookDedupKey(merchantOrderId: string, event: string, state: string): string {
  const raw = `${merchantOrderId}:${event}:${state}`;
  if (raw.length <= 100) return raw;
  return createHash('sha256').update(raw).digest('hex');
}
