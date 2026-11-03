/**
 * Real quota-exhaustion flows (no route mocking): a Free member with 3/3
 * contact unlocks and 30/30 interests used this cycle hits the real API
 * 403s and the real ₹29 paywall UI on a mutual match's profile.
 */
import { test, expect } from '@playwright/test';
import {
  seedExhaustedMember,
  cleanupQuotaFixtures,
  closeQuotaFixtures,
  authCookiesFor,
} from './helpers/quota-fixtures';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

let fx: Awaited<ReturnType<typeof seedExhaustedMember>>;

test.beforeAll(async () => {
  fx = await seedExhaustedMember();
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

test('real usage endpoint reports the exhausted Free quotas', async ({ page }) => {
  const usage = await page.request.get('/api/proxy/contacts/usage');
  expect(usage.ok()).toBeTruthy();
  const body = (await usage.json()) as {
    planSlug: string;
    limit: number;
    usedThisMonth: number;
    remaining: number;
    canPayExtra: boolean;
  };
  expect(body.planSlug).toBe('free');
  expect(body.limit).toBe(3);
  expect(body.usedThisMonth).toBe(3);
  expect(body.remaining).toBe(0);
  expect(body.canPayExtra).toBe(true);
});

test('real unlock API refuses with the ₹29 paywall message', async ({ page }) => {
  const res = await page.request.post('/api/proxy/contacts/unlock', {
    data: { targetProfileId: fx.target.profileId },
  });
  expect(res.status()).toBe(403);
  const body = (await res.json()) as { message: string };
  expect(body.message).toMatch(/used all 3 contact unlocks this month/i);
  expect(body.message).toMatch(/Pay ₹29/i);
});

test('real interest API refuses with the Free 30-interest quota message', async ({ page }) => {
  const res = await page.request.post('/api/proxy/interests', {
    data: { targetProfileId: fx.target.profileId },
  });
  expect(res.status()).toBe(403);
  const body = (await res.json()) as { message: string };
  expect(body.message).toMatch(/interest quota limit of 30/i);
});

test('profile page offers the ₹29 paid unlock instead of a quota credit', async ({ page }) => {
  await page.goto(`/profiles/${fx.target.profileId}`);

  // Mutual match, contact not unlocked → tapping the masked number opens the
  // unlock dialog. It must offer payment because 3/3 credits are spent.
  await page.getByRole('button', { name: /mobile number locked. tap to unlock/i }).click();

  await expect(page.getByText(/Monthly limit reached\. Pay ₹29/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Pay ₹29 to unlock$/i })).toBeVisible();
  expect(page.getByRole('button', { name: /credit to unlock/i })).toHaveCount(0);

  // Accepting the paywall lands on the real checkout page for this target.
  await page.getByRole('button', { name: /^Pay ₹29 to unlock$/i }).click();
  await expect(page).toHaveURL(
    new RegExp(`/checkout\\?plan=extra_contact&targetProfileId=${fx.target.profileId}`),
    { timeout: 15_000 },
  );
  await expect(page.getByRole('heading', { name: 'Extra Contact Unlock' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Pay ₹29$/ })).toBeVisible();
});

test('checkout page shows the ₹29 extra-contact offer for the exhausted member', async ({ page }) => {
  await page.goto(`/checkout?plan=extra_contact&targetProfileId=${fx.target.profileId}`);
  await expect(page.getByRole('heading', { name: 'Extra Contact Unlock' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Secure payments powered by PhonePe.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Pay ₹29$/ })).toBeVisible();
});
