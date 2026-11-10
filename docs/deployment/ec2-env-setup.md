# EC2 environment setup — `ashtalakshimi-api`

The NestJS API runs on EC2 behind `https://api.salmamatrimony.in`. Its env lives
at `/home/ubuntu/Astalakshimi/.env`. This file lists every required variable and
the exact shell commands to update them.

---

## Routine: audit + edit

```bash
# Show the current env (redacted)
bash scripts/check-ec2-env.sh

# Apply this session's hardening + prod failsafe
bash scripts/fix-ec2-env.sh

# SSH into the EC2 box (alternatively use AWS SSM Session Manager; aws:startShellCommand)
ssh ubuntu@<EC2_HOST>
sudo -i   # or `cd /home/ubuntu/Astalakshimi` as the app user
```

---

## Required vars, by purpose

### Auth / JWT

| Var                       | Current (sensitive — don't commit)              | Production fail-fast? |
| ------------------------- | ----------------------------------------------- | ---------------------- |
| `JWT_SECRET`              | `e45059f3...0`                                | Yes — must be ≥32 chars, not start with `astalakshimi-` |
| `JWT_EXPIRES_IN`          | `1h`                                            | No  |
| `REFRESH_TOKEN_EXPIRES_IN`| `7d`                                            | No  |

If `JWT_SECRET` is weak or missing in prod, the API throws on boot (added during hardening).

### OTP / SMS

| Var                  | Value                                             | Fail-fast? |
| -------------------- | ------------------------------------------------ | ---------- |
| `SMS_PROVIDER`       | `apitxt`                                          | Yes — prod refuses to start if unset |
| `APITXT_AUTH_KEY`    | *(your apitxt dashboard key — rotate)*            | Required by SmsService when `SMS_PROVIDER=apitxt` |
| `APITXT_CHANNEL`     | `sms` (or `whatsapp` for WhatsApp delivery)       | Default `sms` |
| `APITXT_COUNTRY`     | `91`                                              | Default if unset |
| `APITXT_TEMPLATE_ID` | *(DLT template id)*                               | Optional |
| `OTP_TTL_SECONDS`    | `300` or `180` for tighter windows                | No |
| `OTP_MAX_PER_PHONE_PER_WINDOW` | `3`                                     | No |
| `OTP_SEND_WINDOW_SECONDS`     | `600` (or `300` for tighter windows)    | No |

There is no mock OTP mode — the API always sends a real SMS via the configured provider
and fails closed if delivery is not configured.

### RDS / Database

| Var           | Value (rotate in IAM-equivalent / RDS console)             |
| ------------- | ----------------------------------------------------------- |
| `DATABASE_URL`| `postgresql://postgres:<password>@ashtalakshmi-db.../ashtalakshmi?sslmode=require` |
| `DATABASE_POOL_MAX` | `20` (default `10` is too small for chat load)        |
| `DATABASE_STATEMENT_TIMEOUT_MS` | `15000`                                    |

### Storage (S3)

| Var                       | Value                                        |
| ------------------------- | -------------------------------------------- |
| `AWS_REGION`              | `ap-south-1`                                 |
| `AWS_ACCESS_KEY_ID`       | *(IAM — rotate)*                             |
| `AWS_SECRET_ACCESS_KEY`   | *(IAM — rotate)*                             |
| `AWS_S3_MEDIA_BUCKET`     | `ashtalakshmi-media-093443850493`            |
| `AWS_S3_VAULT_BUCKET`     | `ashtalakshmi-verification-093443850493`     |
| `CLOUDFRONT_URL`          | *(empty or your CDN)*                        |

### Payments (PhonePe)

| Var | UAT / production | Notes |
| --- | --- | --- |
| `PHONEPE_CLIENT_ID` | Sandbox id until sign-off | **Fail-fast:** API refuses to start without this. |
| `PHONEPE_CLIENT_SECRET` | Sandbox secret until sign-off | **Fail-fast.** |
| `PHONEPE_CLIENT_VERSION` | Dashboard version | **Fail-fast.** No default. |
| `PHONEPE_ENVIRONMENT` | `sandbox` until sign-off | `production` only after UAT sign-off is acknowledged. |
| `PHONEPE_WEBHOOK_USERNAME` | Callback username | Webhooks are rejected until set. |
| `PHONEPE_WEBHOOK_PASSWORD` | Callback password | SHA256 of `username:password`. |
| `FRONTEND_URL` | Public web origin | Sent as PhonePe `redirectUrl`. |
| `API_PUBLIC_URL` | Public API origin including `/api` | UAT webhook is `POST {API_PUBLIC_URL}/payments/webhook/phonepe`. |

The shared API stays on PhonePe sandbox credentials (`PHONEPE_ENVIRONMENT=sandbox`) while preview and production hosts use it. Switch to `production` only after UAT sign-off.

### App

| Var          | Prod                       |
| ------------ | -------------------------- |
| `NODE_ENV`   | `production`               |
| `PORT`       | `4000`                     |
| `API_PREFIX` | `api`                      |
| `CORS_ORIGIN`| `https://www.salmamatrimony.in,https://salmamatrimony.in` (comma-list if multiple) |

---

## Editing `.env` on the server (after rotation)

```bash
ssh ubuntu@<EC2_HOST>
cd /home/ubuntu/Astalakshimi
nano .env          # or vi .env

# After saving:
pm2 restart api    # pm2 picks up the fresh .env
sleep 5
curl -s http://127.0.0.1:4000/api/health
```

Update `pm2 status` and `pm2 logs api` if needed.

---

## The fail-fast rules (summary)

The API **refuses to boot** in production if any of these is missing/weak:

1. `JWT_SECRET` missing, < 32 chars, or starts with `astalakshimi-` → AuthConfig throws
2. `SMS_PROVIDER` unset (use `apitxt` with `APITXT_AUTH_KEY`)
3. `SMS_PROVIDER=apitxt` and `APITXT_AUTH_KEY` is missing → SmsService throws on first OTP
4. `PHONEPE_CLIENT_ID`, `PHONEPE_CLIENT_SECRET`, or `PHONEPE_CLIENT_VERSION` missing / non-numeric → PaymentsConfig throws
5. Any of `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_MEDIA_BUCKET`, `AWS_S3_VAULT_BUCKET` missing → StorageConfig throws

There is **no development fallback** for `JWT_SECRET` — these checks apply in every
environment. SMS also fails closed: set `SMS_PROVIDER=apitxt` + `APITXT_AUTH_KEY`
or send-otp returns 500.

---

## One-shot audit before deploy

```bash
bash scripts/check-ec2-env.sh
```

This is the redacted viewer — shows every var with values masked for secrets,
full URL with the password replaced by `***`.

To update runtime secrets cleanly without editing the file by hand, the
existing `bash scripts/fix-ec2-env.sh` script automates the common changes:
- forces `NODE_ENV=production`
- removes stale `MOCK_OTP_ENABLED`/`DEFAULT_MOCK_OTP` keys from the old setup
- verifies `SMS_PROVIDER` + `APITXT_AUTH_KEY` are set (exits if not)
- generates a new `JWT_SECRET` if the existing one is missing/short/default
- keeps `AWS_*_BUCKET` and `CORS_ORIGIN` aligned
