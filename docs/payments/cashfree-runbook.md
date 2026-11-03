# PhonePe payments — merchant setup and UAT

PhonePe is the checkout provider. The NestJS API creates orders with `StandardCheckoutPayRequest`, redirects the browser to `redirectUrl`, and grants a plan or ₹29 contact unlock only after `getOrderStatus` returns root `state` `COMPLETED`.

Secrets live only in API env. Never commit client secrets or webhook passwords.

## Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `PHONEPE_CLIENT_ID` | Yes (fail-fast) | Dashboard client id. Passed as a string. |
| `PHONEPE_CLIENT_SECRET` | Yes (fail-fast) | Dashboard secret. |
| `PHONEPE_CLIENT_VERSION` | Yes (fail-fast) | Dashboard client version. The SDK takes a number. No default. |
| `PHONEPE_ENVIRONMENT` | Yes | `sandbox` or `production`. Default in examples is `sandbox`. |
| `PHONEPE_WEBHOOK_USERNAME` | For webhooks | Callback username. Verification rejects callbacks until this is set. |
| `PHONEPE_WEBHOOK_PASSWORD` | For webhooks | Callback password. SHA256 of `username:password` must match `Authorization`. |
| `FRONTEND_URL` | For return | Public web origin, for example `https://astalakshimi-web.vercel.app`. |
| `API_PUBLIC_URL` | For the handoff | Public API origin including `/api`. |

The SDK chooses sandbox or production from `PHONEPE_ENVIRONMENT`. The browser does not set a PhonePe mode.

## Database migration

Two migrations ship with the PhonePe swap:

- `0021_phonepe_provider.sql` — adds the `phonepe` provider enum value and sets the default provider.
- `0022_unlocked_contacts_unique.sql` — one unlock row per profile pair, so a concurrent double-click cannot burn two monthly credits or charge twice for the same contact.

Apply with the statement-by-statement runner:

```bash
pnpm --filter @astalakshimi/database db:apply-migration 0021_phonepe_provider.sql
pnpm --filter @astalakshimi/database db:apply-migration 0022_unlocked_contacts_unique.sql
```

Do not apply `0021` with `pnpm db:migrate` (drizzle-kit). drizzle-kit wraps a migration file in one transaction, and Postgres rejects a default that uses the new `phonepe` value in the same transaction that added it. `db:apply-migration` runs each `--> statement-breakpoint` statement in its own implicit transaction, which is exactly what `0021` needs.

## Sandbox, then UAT sign-off

Production credentials are not used until PhonePe signs off the UAT instance and that sign-off is acknowledged.

1. Local sandbox: set the variables above to sandbox dashboard values. `PHONEPE_ENVIRONMENT=sandbox`.
2. Automated tests mock the SDK. A live sandbox payment uses PhonePe’s simulation templates for success, failure, and pending. Do not invent template ids.
3. UAT is this same build on the public site, still `PHONEPE_ENVIRONMENT=sandbox`. Vercel preview uses the same EC2 API as production, so that API stays on sandbox credentials through UAT.
4. Send `POST {API_PUBLIC_URL}/payments/webhook/phonepe` to the PhonePe integration contact so they configure it for UAT. The production dashboard webhook is only after sign-off.
5. On that UAT instance, complete: a new `merchantOrderId` each time, amount in paisa, `expireAfter` 3600, success, failure, pending (status poll until terminal or 3600 seconds), a matching webhook, a rejected webhook, a refund to `COMPLETED`, and a failed refund retried with a new `merchantRefundId`. The ₹29 unlock must set `unlocked_contacts.payment_id`.
6. The return page and the webhook together grant once. Pending shows “Payment pending”, not a failure.
7. Fix any POC finding on this same UAT instance and show it again. Do not treat a localhost retest as the UAT retest.
8. After sign-off, acknowledge it, then accept production credentials. Go-live is a separate change to `PHONEPE_ENVIRONMENT=production` and the production webhook on the PhonePe Business Dashboard.

## Webhook contract

- Header: `Authorization` (SHA256 hex of `username:password`).
- Ignore callback `type`. Read `event` to tell an order from a refund, and `payload.state` for the outcome.
- Look up the payment by `payload.originalMerchantOrderId`.
- Re-fetch `getOrderStatus` before granting. Refund completion also requires refund root `state` `COMPLETED`.
- `PENDING` and `CONFIRMED` refunds stay open and block another refund for that order. `FAILED` is retried with a new `merchantRefundId`.

## Order status

| Root `state` | Our action |
| --- | --- |
| `PENDING` | Show payment pending. Poll on the UAT schedule. Do not grant. Do not refund if it later completes. |
| `COMPLETED` | Capture once and activate the plan or record the contact unlock. |
| `FAILED` | Mark the payment failed when it is not already captured. |

Pending poll, from order creation: first check at 20–25 seconds, then every 3 seconds for 30 seconds, every 6 seconds for 60 seconds, every 10 seconds for 60 seconds, every 30 seconds for 60 seconds, then every minute until `COMPLETED`, `FAILED`, or 3600 seconds.
