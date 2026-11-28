# Security guide

## What is protected and how

| Area | Control |
|---|---|
| Admin login | Constant-time check (unknown email takes as long as a wrong password), failures tracked per IP+email (5 / 15 min) and per email (50 / hour), per-IP route limit (30 / 15 min), 12 hour tokens, `POST /api/auth/logout` revokes every session of that admin. |
| Student login | One identical answer for unknown phone, wrong password, disabled account and inactive student. Failures tracked per IP+phone, so an attacker cannot lock a real student out. Graduates (`Completed`) can log in; `Dropped` cannot (`server/src/utils/studentStatus.js`). |
| Rate limits | Redis-backed when `REDIS_URL` is set (shared by all instances, survives restarts); transparent in-memory fallback if Redis is missing or down. Global limit, auth, public forms (per IP and per phone), certificate verification, AI (per admin). |
| Input | `$`-prefixed keys and `__proto__` rejected in bodies; `?a[$ne]=x` cannot become an operator (simple query parser); strict field whitelists; text cleaned of control characters and `<>`; email/phone/photo/URL validators. |
| Search / regex | Every search is escaped and length-capped (`server/src/utils/safeRegex.js`), so patterns like `(a+)+$` are literal text. |
| Money | Payments are validated (0.01 – 1 crore, 2 decimals), serialised per student and applied with compare-and-set, so simultaneous or double-clicked requests can never exceed the fee. A fee must be set before a payment is recorded. |
| Certificates | New certificates carry a random number (`DSC-XXXX-XXXX-XXXX`). Old `DSCI-xxxxxx` numbers still verify but show only a masked name (no attendance/exam data). One rate-limited public route. |
| Public forms | Hidden honeypot field, minimum time on form, 30 KB body cap, per-IP and per-phone limits. A repeat submission for an existing lead only adds a timeline entry; it cannot change name, email, notes or status. |
| Headers | `helmet` on the API (strict CSP for JSON, `X-Frame-Options: DENY`, HSTS in production, no `X-Powered-By`). Static sites get framing, sniffing, referrer, permissions and HSTS headers from `render.yaml`. |
| Uploads | Student photos: PNG/JPG/WebP only, 300 KB max, validated again on the server. |

## Redis on Render (recommended)

1. Render dashboard → **New → Key Value** → Free plan, name `ds-ai-automation-redis`, region same as the API.
2. Copy its **Internal Connection String** (starts with `redis://`).
3. API service → Environment → add `REDIS_URL` = that string → Save (it redeploys).
4. Logs should show: `Redis connected: rate limits are shared across instances`
   and `Server running on port ... (rate-limit store: redis (memory fallback))`.

If you deployed from `render.yaml` as a Blueprint, steps 1-3 are done automatically.

## After deploying

- [ ] Rotate `JWT_SECRET` (any value that ever appeared in a zip, chat or repo is compromised).
- [ ] Change the admin password and remove `DEV_ADMIN_*` from the production environment.
- [ ] Log in to the admin site, then open `https://YOUR-API.onrender.com/api/auth/whoami` with your token (or check it in browser dev tools → Network after login). `ip` must be YOUR public IP. If it shows a private address (10.x), set `TRUST_PROXY=2` on the API; otherwise everyone shares one rate-limit bucket.
- [ ] Confirm `CORS_ALLOWED_ORIGINS` lists exactly your 3 frontend URLs (no trailing `/`).
- [ ] Atlas: use a dedicated database user with only readWrite on this database.
- [ ] Open an old printed certificate's verify link and a new one; both must work.

## Testing

```powershell
cd server
npm run test:security     # needs MongoDB (MONGO_URI_TEST) ; Redis checks run when REDIS_URL is set
```

## Known limits (honest list)

- Per-IP+phone lockout means someone on the *same* IP/Wi-Fi as a student can throttle that student. Per-account lockout would be worse (anyone could lock anyone).
- Admin and student tokens live in browser storage; a successful XSS would expose them. The UI escapes all output and CSP blocks framing/objects, but a full script CSP is not enforced because the print windows write inline HTML.
- There is no CAPTCHA. The honeypot and limits stop simple bots, not a determined human.
- Admin accounts have no 2FA.
- Dependency advisories that remain are build/dev tools (`nodemon`, `esbuild`) or unused code paths (`qs` stringify), not runtime request handling.
