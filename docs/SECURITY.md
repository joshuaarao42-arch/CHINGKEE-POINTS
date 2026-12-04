# Security requirements and review checklist

The current app uses a **demo backend in the browser**. Everything below is the backend team's job before real customers use it. Each item lists **where the demo falls short** so reviewers can confirm it is fixed.

## Threat model in one paragraph

Customers can tamper with anything in their browser: requests, local storage and JavaScript. **The server must trust nothing the client sends** except the session cookie, and it must recompute every number. The valuable assets are **point balances** (which act like money), **customer personal data** (name, email, phone) and **staff accounts** (which can mint points).

## Must-have before launch

### Authentication

- [ ] **Hash passwords** with argon2id (preferred) or bcrypt (cost 12 or more). *Demo stores plain text in localStorage.*
- [ ] Use the **same error message** for an unknown user and a wrong password.
- [ ] **Rate-limit** login (for example 5 attempts per 15 minutes per username and per IP) and registration.
- [ ] Sessions: random ID of at least 128 bits, `HttpOnly; Secure; SameSite=Lax` cookie, rotated at login, invalidated at logout, idle timeout (for example 30 minutes for staff and 30 days for customers).
- [ ] **CSRF protection** on every state-changing request. The frontend already sends `X-CSRF-Token` from the `csrf_token` cookie.
- [ ] Staff accounts are created only by an admin process (CLI or DB), **never** by `/api/auth/register`. Use strong passwords, and ideally 2FA for staff.
- [ ] Remove all demo accounts (`admin/admin123`, `bea/demo123`, …).

### Authorization

- [ ] Take the identity from the **session only**. Ignore any user ID or role sent in the body.
- [ ] **Check roles on the server** for every staff endpoint: purchases, redemptions, adjustments, settings and milestones seen. Hiding buttons in the UI is not security.
- [ ] Customers can read and write **only their own** data. In particular:
  - `GET /api/snapshot` must return only the customer's own transactions and milestones.
  - `PATCH /api/me` and milestone ack must check ownership.
- [ ] Validate `branchId` against the database, and against the staff member's allowed branches once that exists.
- [ ] Consider a **manager** role for settings changes and manual adjustments.

### Integrity of points

- [ ] Compute **points on the server** from the peso amount using `src/lib/earning.ts`. Never accept a points value for a sale.
- [ ] Use **DB transactions with row locks** for register, purchase, redemption and adjustment (see [DATABASE.md](DATABASE.md#concurrency)). This prevents:
  - double redemption
  - a negative balance
  - two "100th customer" milestones
  - two "lucky Nth" orders
- [ ] Re-check every redemption rule on the server: enabled, minimum balance, enough points, daily limit.
- [ ] Use the **server clock** in Asia/Manila for early bird, happy hour, the daily limit and streaks. Never use the client's time.
- [ ] Put a `UNIQUE` constraint on `ref_code`; never reuse one.
- [ ] Cap input sizes: amount 1–100,000, \|delta\| ≤ 10,000, and text fields (≤ 200 chars for descriptions, ≤ 80 for names).
- [ ] Consider idempotency keys on `POST /api/purchases` and `/api/redemptions` so a double-tap or retry doesn't record twice.

### Auditing and monitoring

- [ ] Write an **audit log** for login (success and failure), purchases, redemptions, adjustments and settings changes, recording actor, target, branch, IP and timestamp.
- [ ] Make adjustments require a reason (already enforced) and be easy to review by staff member.
- [ ] Alert on anomalies, such as many adjustments by one staff member or very large purchases.

### Transport and platform

- [ ] Use HTTPS only, with HSTS.
- [ ] Restrict CORS to the frontend origin with credentials allowed, or serve frontend and API from the same domain.
- [ ] Add security headers: CSP (the app needs `fonts.googleapis.com` and `fonts.gstatic.com`), `X-Content-Type-Options`, `Referrer-Policy` and `frame-ancestors 'none'`.
- [ ] Keep secrets in server environment variables or a secret manager. The frontend has **none**, and `VITE_*` variables are public.
- [ ] Back up the database, and practise restoring it.

### Privacy (Philippine Data Privacy Act, RA 10173)

- [ ] Add a privacy notice and consent at sign-up, collecting only what is needed (name, username, email; phone is optional).
- [ ] Give customers a way to request export or deletion of their data.
- [ ] Never log passwords, session IDs or full request bodies with personal data.

## Not to ship

- `resetDemo` and `addSampleCustomers`: demo only, so don't implement them on the server. The UI hides them when `VITE_API_MODE=http`.
- `src/services/local/*` stays in the repo as the reference implementation. In http mode it is never called, but `services/index.ts` still imports it, so it is included in the bundle. Before launch, either remove it or load it with a dynamic `import()` in local mode only.

## Where the frontend already helps

- It never displays or receives password hashes, because the API returns `User`, not `UserRecord`.
- It sends `credentials: 'include'` and a CSRF header, and handles `401`, `403` and `429` with friendly messages.
- It escapes all text through React; no `dangerouslySetInnerHTML` is used.
- All amounts are whole pesos, validated before sending. The server must still validate them again.
