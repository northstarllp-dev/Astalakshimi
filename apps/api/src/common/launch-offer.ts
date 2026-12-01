/**
 * Single source of truth for the free-Silver launch offer. Every backend path
 * (registration grant, admin creation, payment pricing, refund handling) must
 * read the deadline from here — never inline the date again.
 * The frontend copy in apps/web/src/lib/plans.ts mirrors this instant.
 */
export const SILVER_LAUNCH_OFFER_END = new Date('2027-02-11T23:59:59.999Z');

export function isSilverLaunchOfferActive(now: Date = new Date()): boolean {
  return now.getTime() < SILVER_LAUNCH_OFFER_END.getTime();
}
