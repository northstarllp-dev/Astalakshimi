# Vercel environment setup — `astalakshimi-web`

This file lists every env var you need to set on <https://vercel.com/dashboard>
→ `astalakshimi-web` → **Settings** → **Environment Variables**.

Each entry has: key, value (or where you get it), environments, and why it matters.

---

## Required in every environment

| Key                          | Value                                                      | Why |
| ---------------------------- | ---------------------------------------------------------- | --- |
| `NEXT_PUBLIC_API_URL`       | `https://api.salmamatrimony.in/api`                        | What the browser/BFF calls. Never `localhost`. |
| `NEXT_PUBLIC_AWS_REGION`     | `ap-south-1`                                               | Builds S3 URLs for media. |
| `NEXT_PUBLIC_S3_MEDIA_BUCKET`| `ashtalakshmi-media-093443850493`                          | Public bucket — covers `getMediaUrl()` fallbacks. |
| `NEXT_PUBLIC_CLOUDFRONT_URL` | *(empty, or your CDN once verified)*                        | When set, all images go via CDN. |

Set these in **Production**, **Preview**, and **Development**.

---

## These belong on EC2, not Vercel

The Next.js app only reads the `NEXT_PUBLIC_*` variables above. These are consumed by
the NestJS API and must be set in the EC2 `/home/ubuntu/Astalakshimi/.env`
(see `docs/deployment/ec2-env-setup.md`):

- `JWT_SECRET` (32+ chars, no dev fallback)
- `SMS_PROVIDER` + `APITXT_AUTH_KEY`
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- every `PHONEPE_*` value (client id/secret/version/environment + webhook credentials)

Adding them to Vercel has no effect and risks leaking server secrets into the frontend project.

---

## Preview / staging

Preview deploys talk to the same EC2 API as production (via `NEXT_PUBLIC_API_URL`).
The login flow requires the EC2 API to be reachable — there is no mock/dev OTP path.
If EC2 is down, `/api/proxy/*` returns 502 and the front end shows an error, which is
the correct failure mode.

---

## Things Vercel sets automatically

Don't override these on Vercel — the platform controls them:

- `NODE_ENV` — Vercel sets `production` for prod, `preview` for PR builds,
  `development` for `vercel dev`.
- `VERCEL_REGION`, `VERCEL_URL`, `VERCEL_ENV`, `PORT` — reserved.

---

## How to add them

1. Open <https://vercel.com/dashboard>.
2. Select the **`astalakshimi-web`** project.
3. **Settings → Environment Variables**.
4. Click **Add New**.
5. Paste **Key** and **Value**. Tick **Production**, **Preview**, and
   **Development** for every variable.
6. **Save**. Trigger a redeploy (Deployments → ... → Redeploy) for env changes
   to take effect.

---

## Order of operations (recommended)

```text
1. Rotate AWS keys in IAM.
2. Rotate the PhonePe client secret in the merchant dashboard (API `.env` on EC2, not Vercel). Keep sandbox credentials until UAT sign-off.
3. Rotate `JWT_SECRET` on EC2 (generate new, update `/home/ubuntu/Astalakshimi/.env`).
4. Paste the rotated server secrets into the EC2 `.env`.
5. Redeploy the web app (`NEXT_PUBLIC_*` changes need a rebuild).
6. Smoke test from the public site:
      curl -X POST https://www.salmamatrimony.in/api/proxy/auth/send-otp \
           -H "Content-Type: application/json" \
           -d '{"phone":"9999999999","consentAccepted":true}'
   Expect: 201 with a real OTP SMS landing on the test phone within a few seconds.
7. Verify the API health endpoint: `curl -s https://api.salmamatrimony.in/api/health`.
```

Doing Vercel first means even if your EC2 breaks during the rollout, the
front end still has up-to-date secrets; the BFF returns 502 from any
non-OTP route until EC2 is reachable again, but no real logins succeed
without the EC2 — which is what you want during a credential rotation.
