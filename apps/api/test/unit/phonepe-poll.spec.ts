import { isOrderPollDue, pollIntervalMs, webhookDedupKey, ORDER_EXPIRE_AFTER_MS } from '../../src/payments/phonepe-poll';

describe('PhonePe pending poll schedule', () => {
  const start = new Date('2026-10-03T12:00:00.000Z');

  function at(ms: number) {
    return new Date(start.getTime() + ms);
  }

  it('does not poll before 20 seconds or after expireAfter', () => {
    expect(isOrderPollDue(start, null, at(19_000))).toBe(false);
    expect(isOrderPollDue(start, null, at(ORDER_EXPIRE_AFTER_MS))).toBe(false);
    expect(pollIntervalMs(ORDER_EXPIRE_AFTER_MS)).toBeNull();
  });

  it('takes the first check at 20 seconds, then 3s, 6s, 10s, 30s, and 1 minute', () => {
    expect(isOrderPollDue(start, null, at(20_000))).toBe(true);
    expect(pollIntervalMs(20_000)).toBe(3_000);
    expect(pollIntervalMs(49_000)).toBe(3_000);
    expect(pollIntervalMs(109_000)).toBe(6_000);
    expect(pollIntervalMs(169_000)).toBe(10_000);
    expect(pollIntervalMs(229_000)).toBe(30_000);
    expect(isOrderPollDue(start, at(20_000), at(22_000))).toBe(false);
    expect(isOrderPollDue(start, at(20_000), at(23_000))).toBe(true);

    expect(pollIntervalMs(50_000)).toBe(6_000);
    expect(pollIntervalMs(110_000)).toBe(10_000);
    expect(pollIntervalMs(170_000)).toBe(30_000);
    expect(pollIntervalMs(230_000)).toBe(60_000);
    expect(isOrderPollDue(start, at(230_000), at(289_000))).toBe(false);
    expect(isOrderPollDue(start, at(230_000), at(290_000))).toBe(true);
  });

  it('keeps a later state as a distinct webhook id that fits varchar(100)', () => {
    const pending = webhookDedupKey('pp_order_1', 'checkout.order.completed', 'PENDING');
    const done = webhookDedupKey('pp_order_1', 'checkout.order.completed', 'COMPLETED');
    expect(pending).not.toBe(done);
    expect(done.length).toBeLessThanOrEqual(100);

    const longId = webhookDedupKey('p'.repeat(80), 'e'.repeat(40), 'COMPLETED');
    expect(longId).toHaveLength(64);
  });
});
