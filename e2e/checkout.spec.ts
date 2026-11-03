/**
 * Checkout browser flow e2e: /checkout → order → gateway redirect →
 * /checkout/return verify → onward routing.
 *
 * Only the PhonePe boundary is mocked, at the network layer:
 *   - POST /api/proxy/payments/orders and /contacts/unlock/order reply with a
 *     redirectUrl pointing at an intercepted "__e2e/phonepe" page that bounces
 *     the browser back to the real /checkout/return with the real query.
 *   - POST /api/proxy/payments/verify and /contacts/unlock/verify reply with
 *     the requested PhonePe outcome (completed / pending / failed).
 * Everything else — checkout UI, sessionStorage handoff, return page, query
 * parsing, cache invalidation, routing — is the real app.
 */
import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mintAccessToken } from './helpers/match-fixtures';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const GATEWAY_PATH = '__e2e/phonepe';

/**
 * No DB seeding needed for this spec. The member's own read-model calls the
 * (dashboard) layout gate makes before rendering (`/api/proxy/auth/me` and
 * `/api/auth/sync-enrollment`) are stubbed; every payments/contacts call in
 * the flow itself is mocked at the PhonePe boundary as described above.
 */
const memberToken = mintAccessToken({
  id: randomUUID(),
  phone: '9100000068',
  role: 'member',
});

let verifyBodies: Array<Record<string, unknown>> = [];

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  verifyBodies = [];
  // Layout-gate read-model: a member with a profile, answered instantly.
  await page.route('**/api/proxy/auth/me', async (route) => {
    await route.fulfill({
      json: {
        user: { id: 'e2e-checkout-member', phone: '9100000068', role: 'member' },
        hasProfile: true,
      },
    });
  });
  await page.route('**/api/auth/sync-enrollment', async (route) => {
    await route.fulfill({ json: { hasProfile: true } });
  });
  await page.context().addCookies([
    { name: 'astalakshimi.auth_token', value: memberToken, url: BASE_URL, httpOnly: true, sameSite: 'Lax' as const },
    { name: 'astalakshimi.refresh_token', value: memberToken, url: BASE_URL, httpOnly: true, sameSite: 'Lax' as const },
    { name: 'astalakshimi.has_profile', value: '1', url: BASE_URL, httpOnly: true, sameSite: 'Lax' as const },
  ]);
  await page.addInitScript(() => {
    localStorage.setItem('is_authenticated', 'true');
  });
});

/** The fake PhonePe checkout page: bounce straight back to our return URL. */
function mockGateway(page: Page) {
  return page.route(`**/${GATEWAY_PATH}*`, async (route) => {
    const query = new URL(route.request().url()).search;
    await route.fulfill({
      contentType: 'text/html',
      body: `<html><body>PhonePe (mocked)</body><script>location.replace('/checkout/return${query}');</script></html>`,
    });
  });
}

function gatewayUrl(params: string) {
  return `${BASE_URL}/${GATEWAY_PATH}${params}`;
}

test('plan checkout: order → gateway → verify success → routed to /plans', async ({ page }) => {
  await mockGateway(page);

  await page.route('**/api/proxy/payments/orders', async (route) => {
    await route.fulfill({
      json: {
        orderId: 'pp_e2e_order_1',
        redirectUrl: gatewayUrl('?orderId=pp_e2e_order_1'),
        amount: 29900,
        currency: 'INR',
        planId: 'silver',
        planSlug: 'silver',
        planName: 'Silver',
      },
    });
  });
  await page.route('**/api/proxy/payments/verify', async (route) => {
    verifyBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      json: { success: true, planName: 'Silver', planSlug: 'silver', status: 'COMPLETED' },
    });
  });

  await page.goto('/checkout?plan=silver');
  await expect(page.getByRole('heading', { name: 'Silver' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /^Pay ₹299$/ }).click();

  // Through the (mocked) gateway and the real return page, onto /plans.
  await expect(page).toHaveURL(/\/plans$/, { timeout: 30_000 });

  // The return page verified OUR order id...
  expect(verifyBodies).toContainEqual({ orderId: 'pp_e2e_order_1' });
  // ...and cleaned up the checkout handoff.
  const stored = await page.evaluate(() => sessionStorage.getItem('astalakshimi.phonepeCheckout'));
  expect(stored).toBeNull();
});

test('plan checkout: pending verification shows the pending page and does not route', async ({ page }) => {
  await mockGateway(page);
  await page.route('**/api/proxy/payments/orders', async (route) => {
    await route.fulfill({
      json: {
        orderId: 'pp_e2e_pending_1',
        redirectUrl: gatewayUrl('?orderId=pp_e2e_pending_1'),
        amount: 29900,
        currency: 'INR',
        planSlug: 'silver',
        planName: 'Silver',
      },
    });
  });
  await page.route('**/api/proxy/payments/verify', async (route) => {
    await route.fulfill({ json: { success: false, status: 'PENDING', message: 'Payment pending' } });
  });

  await page.goto('/checkout?plan=silver');
  await page.getByRole('button', { name: /^Pay ₹299$/ }).click();

  await expect(page.getByRole('heading', { name: 'Payment pending' })).toBeVisible({ timeout: 30_000 });
  expect(page.getByRole('heading', { name: 'Payment failed' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/checkout\/return/);
  // A pending order is NOT cleared from the handoff — the return trip can retry.
  const stored = await page.evaluate(() => sessionStorage.getItem('astalakshimi.phonepeCheckout'));
  expect(stored).toContain('pp_e2e_pending_1');
});

test('plan checkout: failed verification shows failure and does not route', async ({ page }) => {
  await mockGateway(page);
  await page.route('**/api/proxy/payments/orders', async (route) => {
    await route.fulfill({
      json: {
        orderId: 'pp_e2e_fail_1',
        redirectUrl: gatewayUrl('?orderId=pp_e2e_fail_1'),
        amount: 29900,
        currency: 'INR',
        planSlug: 'silver',
        planName: 'Silver',
      },
    });
  });
  await page.route('**/api/proxy/payments/verify', async (route) => {
    await route.fulfill({ json: { success: false, status: 'FAILED', message: 'Payment failed' } });
  });

  await page.goto('/checkout?plan=silver');
  await page.getByRole('button', { name: /^Pay ₹299$/ }).click();

  await expect(page.getByRole('heading', { name: 'Payment failed' })).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/checkout\/return/);
});

test('extra contact checkout: order → gateway → verify → routed back to the profile', async ({ page }) => {
  await mockGateway(page);
  await page.route('**/api/proxy/contacts/unlock/order', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ targetProfileId: 'target-1' });
    await route.fulfill({
      json: {
        orderId: 'pp_e2e_unlock_1',
        redirectUrl: gatewayUrl('?orderId=pp_e2e_unlock_1&targetProfileId=target-1'),
        amount: 2900,
        currency: 'INR',
        targetProfileId: 'target-1',
      },
    });
  });
  await page.route('**/api/proxy/contacts/unlock/verify', async (route) => {
    verifyBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ json: { success: true, contactPhone: '9100000067' } });
  });

  await page.goto('/checkout?plan=extra_contact&targetProfileId=target-1');
  await expect(page.getByRole('heading', { name: 'Extra Contact Unlock' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /^Pay ₹29$/ }).click();

  await expect(page).toHaveURL(/\/profiles\/target-1$/, { timeout: 30_000 });
  expect(verifyBodies).toContainEqual({ orderId: 'pp_e2e_unlock_1', targetProfileId: 'target-1' });
  const stored = await page.evaluate(() => sessionStorage.getItem('astalakshimi.phonepeCheckout'));
  expect(stored).toBeNull();
});

test('checkout page stores the order handoff before leaving for the gateway', async ({ page }) => {
  // The gateway page is same-origin: it copies the live handoff into a marker
  // key (sessionStorage survives same-origin navigations) before bouncing
  // back, so the test can read what was stored at the moment of the redirect.
  await page.route(`**/${GATEWAY_PATH}*`, async (route) => {
    const query = new URL(route.request().url()).search;
    await route.fulfill({
      contentType: 'text/html',
      body: `<html><body>PhonePe (mocked)</body><script>
        sessionStorage.setItem('__e2e_captured_handoff', sessionStorage.getItem('astalakshimi.phonepeCheckout'));
        location.replace('/checkout/return${query}');
      </script></html>`,
    });
  });
  await page.route('**/api/proxy/payments/orders', async (route) => {
    await route.fulfill({
      json: {
        orderId: 'pp_e2e_handoff_1',
        redirectUrl: gatewayUrl('?orderId=pp_e2e_handoff_1'),
        amount: 29900,
        currency: 'INR',
        planSlug: 'silver',
        planName: 'Silver',
      },
    });
  });
  await page.route('**/api/proxy/payments/verify', async (route) => {
    await route.fulfill({ json: { success: false, status: 'PENDING', message: 'Payment pending' } });
  });

  await page.goto('/checkout?plan=silver');
  await page.getByRole('button', { name: /^Pay ₹299$/ }).click();
  await expect(page.getByRole('heading', { name: 'Payment pending' })).toBeVisible({ timeout: 30_000 });

  // The handoff was stored before leaving and survived the gateway round-trip
  // (the fallback for when the return query is stripped).
  const captured = await page.evaluate(() => sessionStorage.getItem('__e2e_captured_handoff'));
  expect(captured).toContain('pp_e2e_handoff_1');
  expect(JSON.parse(captured as string)).toEqual({
    orderId: 'pp_e2e_handoff_1',
    targetProfileId: null,
  });
});
