/**
 * Real contact-unlock happy path (no PhonePe involved): a verified mutual
 * pair, quota credit spent through the real API/UI, phone revealed, quota
 * decremented, and a repeat unlock that does not burn a second credit.
 */
import { test, expect } from '@playwright/test';
import {
  seedContactUnlockPair,
  cleanupQuotaFixtures,
  closeQuotaFixtures,
  authCookiesFor,
  UNLOCK_TARGET_PHONE,
} from './helpers/quota-fixtures';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

let fx: Awaited<ReturnType<typeof seedContactUnlockPair>>;

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

test.beforeAll(async () => {
  fx = await seedContactUnlockPair();
});

test.afterAll(async () => {
  await cleanupQuotaFixtures();
  await closeQuotaFixtures();
});

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  await page.context().addCookies(authCookiesFor(fx.member.token, BASE_URL));
  await page.addInitScript(() => {
    localStorage.setItem('is_authenticated', 'true');
  });
});

test('unlock with a quota credit reveals the phone and decrements the quota', async ({ page }) => {
  const before = (await (await page.request.get('/api/proxy/contacts/usage')).json()) as {
    usedThisMonth: number;
    remaining: number;
  };
  expect(before.remaining).toBe(3);

  await page.goto(`/profiles/${fx.target.profileId}`);
  await page.getByRole('button', { name: /mobile number locked. tap to unlock/i }).click();

  const useCredit = page.getByRole('button', { name: /Use 1\/3 credit to unlock contact/i });
  await expect(useCredit).toBeVisible({ timeout: 15_000 });
  await useCredit.click();

  // The dialog closes and the real phone number is revealed inline.
  await expect(page.getByText(formatPhone(UNLOCK_TARGET_PHONE))).toBeVisible({ timeout: 15_000 });

  // Quota decremented by exactly one.
  const after = (await (await page.request.get('/api/proxy/contacts/usage')).json()) as {
    usedThisMonth: number;
    remaining: number;
  };
  expect(after.usedThisMonth).toBe(before.usedThisMonth + 1);
  expect(after.remaining).toBe(2);

  // The contact is listed with its phone.
  const unlocked = (await (await page.request.get('/api/proxy/contacts/unlocked')).json()) as Array<{
    profileId: string;
    phone: string;
  }>;
  const row = unlocked.find((u) => u.profileId === fx.target.profileId);
  expect(row).toBeTruthy();
  expect(row?.phone).toBe(UNLOCK_TARGET_PHONE);
});

test('a repeat unlock is already-unlocked and does not burn another credit', async ({ page }) => {
  const res = await page.request.post('/api/proxy/contacts/unlock', {
    data: { targetProfileId: fx.target.profileId },
  });
  expect(res.ok()).toBeTruthy();
  const body = (await res.json()) as {
    success: boolean;
    alreadyUnlocked: boolean;
    contactPhone: string | null;
    remaining: number;
  };
  expect(body.success).toBe(true);
  expect(body.alreadyUnlocked).toBe(true);
  expect(body.contactPhone).toBe(UNLOCK_TARGET_PHONE);
  expect(body.remaining).toBe(2);

  // Usage is unchanged by the repeat call.
  const usage = (await (await page.request.get('/api/proxy/contacts/usage')).json()) as {
    usedThisMonth: number;
    remaining: number;
  };
  expect(usage.usedThisMonth).toBe(1);
  expect(usage.remaining).toBe(2);
});

test('the unlocked contact shows its phone on a fresh profile view', async ({ page }) => {
  await page.goto(`/profiles/${fx.target.profileId}`);
  // Server-rendered state: the number is visible without any dialog.
  await expect(page.getByText(formatPhone(UNLOCK_TARGET_PHONE))).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /mobile number locked/i })).toHaveCount(0);
});
