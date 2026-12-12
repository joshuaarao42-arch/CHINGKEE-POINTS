# API contract

This is the API the frontend expects when `VITE_API_MODE=http`. It is implemented on the client side in [`src/services/http/httpApi.ts`](../src/services/http/httpApi.ts). The **reference behaviour**, meaning every validation, permission check and calculation, is in [`src/services/local/localApi.ts`](../src/services/local/localApi.ts). The TypeScript types are in [`src/lib/types.ts`](../src/lib/types.ts) and [`src/services/api.ts`](../src/services/api.ts).

## Conventions

| Topic          | Expectation                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Base URL       | `VITE_API_BASE_URL`, with all paths under `/api`                                                    |
| Format         | JSON request and response bodies. Timestamps are ISO-8601 strings in UTC.                           |
| Success        | `2xx`; the body **is** the data (no `{data: …}` wrapper)                                            |
| Error          | non-`2xx` with body `{ "error": "Human-readable message" }`. The message is shown to the user as-is. |
| Auth           | Session cookie: `HttpOnly; Secure; SameSite=Lax`. The frontend sends `credentials: 'include'`.      |
| CSRF           | For non-GET requests the frontend copies the `csrf_token` cookie (not HttpOnly) into the `X-CSRF-Token` header. Verify it matches the session. |
| Idempotency     | Every non-GET request carries a unique `Idempotency-Key` header. Allow it in CORS (`Access-Control-Allow-Headers`) and return the original result when a key is replayed. |
| Status codes   | `400` validation, `401` not signed in, `403` wrong role, `404` not found, `409` conflict (e.g. username taken), `429` rate limited |
| Identity       | **Always** take the acting user from the session, never from the body.                             |
| IDs            | Opaque strings (UUID recommended).                                                                  |

If you prefer bearer tokens, change `request()` in `httpApi.ts`. It is the only place that handles auth.

## Endpoints

| Method | Path                               | Who      | Body → Response                                  |
| ------ | ---------------------------------- | -------- | ------------------------------------------------ |
| POST   | `/api/auth/login`                  | anyone   | `{username, password}` → `User`                  |
| POST   | `/api/auth/register`               | anyone   | `RegisterInput` → `{user, milestone}`            |
| POST   | `/api/auth/logout`                 | signed in| – → `204`                                        |
| GET    | `/api/snapshot`                    | anyone   | – → `Snapshot` (scoped by role)                  |
| PATCH  | `/api/me`                          | signed in| `ProfileInput` → `User`                          |
| POST   | `/api/me/milestones/:id/ack`       | customer | – → `204`                                        |
| POST   | `/api/purchases`                   | staff    | `PurchaseInput` → `Transaction`                  |
| POST   | `/api/redemptions`                 | staff    | `RedeemInput` → `Transaction`                    |
| POST   | `/api/adjustments`                 | staff    | `AdjustInput` → `Transaction`                    |
| PUT    | `/api/settings/earning`            | staff    | `EarningSettings` → `EarningSettings`            |
| PUT    | `/api/settings/redemption`         | staff    | `RedemptionSettings` → `RedemptionSettings`      |
| POST   | `/api/milestones/seen`             | staff    | – → `204`                                        |

After each mutation the frontend calls `GET /api/snapshot` again, so mutations only need to return the object named above.

---

### POST `/api/auth/login`

```json
{ "username": "bea", "password": "••••••" }
```

- Lower-case and trim the username.
- On failure return `401 {"error":"Incorrect username or password."}`. Use the **same message** whether the user doesn't exist or the password is wrong.
- Rate-limit per IP and per username.
- On success, rotate the session ID, set the session and `csrf_token` cookies, and return `User` (no password).

### POST `/api/auth/register`

```json
{ "name": "Bea Santos", "username": "bea", "password": "••••••", "email": "bea@example.com" }
```

Validation (the same as `localApi.register`):

- `name`: at least 2 characters after trimming
- `username`: `^[a-z0-9._]{3,20}$` and unique (`409` if taken)
- `email`: valid and unique, case-insensitive
- `password`: at least 6 characters (consider raising this to 8 or more on the server)

Always creates a **customer**. Staff accounts are never created through this endpoint.

In **one DB transaction**:

1. Increment `memberSeq` with a row lock.
2. Insert the user with `memberNo = memberSeq`.
3. If `memberNo` is 1 or 100, insert the milestone. The milestone ID is unique, so it can only be awarded once.

Signs the new user in. Response:

```json
{ "user": { ...User }, "milestone": { "id": "hundredth", "memberNo": 100, ... } | null }
```

### POST `/api/auth/logout`

Destroys the server session and clears the cookies. Always returns `204`, even when there is no session.

### GET `/api/snapshot`

Everything the current user may see, **scoped by role**:

| Field          | Signed out | Customer                         | Staff                    |
| -------------- | ---------- | -------------------------------- | ------------------------ |
| `me`           | `null`     | own `User`                       | own `User`               |
| `users`        | `[]`       | `[me]`                           | all users                |
| `transactions` | `[]`       | **own** transactions only        | all transactions         |
| `milestones`   | `[]`       | **own** milestones only          | all milestones           |
| `settings`     | ✓          | ✓                                | ✓                        |
| `redemption`   | ✓          | ✓                                | ✓                        |
| `memberSeq`    | `0`        | `0`                              | real count               |
| `totalOrders`  | ✓          | ✓                                | ✓                        |

`totalOrders` is the store-wide count of purchases, which drives the "lucky customer" counter shown to customers.

> **Scaling note:** the staff snapshot currently returns *all* users and transactions, which is fine for a pilot. Once data grows, add pagination or filtered endpoints (for example `GET /api/transactions?branch=&type=&cursor=`) and update the staff pages. Keep the customer snapshot as it is.

### PATCH `/api/me`

```json
{ "name": "Bea Santos", "email": "bea@example.com", "phone": "0917…", "favoriteDrink": "Wintermelon" }
```

Updates **only the signed-in user**. Never accept a user ID. Email must be valid and unique. Username, role, points and member number are **not** editable here. Cap the length of each text field.

### POST `/api/me/milestones/:id/ack`

`:id` is `first` or `hundredth`. Sets `celebrated = true` only if that milestone belongs to the signed-in user.

### POST `/api/purchases` (staff)

```json
{ "customerId": "u_123", "amount": 260, "description": "2× Wintermelon Milk Tea", "branchId": "cdo-velez" }
```

- `amount`: whole pesos, 1–100,000. The client **never** sends points.
- `branchId`: must be a known branch, and later one the staff member is allowed to use.
- The customer must exist and have role `customer`.
- Compute with `computeEarning()` from `src/lib/earning.ts`, using the **server clock** in Asia/Manila. It needs:
  - store-wide purchases today (early bird)
  - the store-wide order count (lucky Nth)
  - the customer's purchase count (first visit)
  - the customer's purchases in the last 7 days (streak)
  - the current `spendCarry` (a peso remainder worth < 0.01 pt; usually 0)
- In **one DB transaction** with the customer row locked:
  1. Insert the transaction with `type: "purchase"`, `points = total`, `amount`, `basePoints`, `carryBefore`, `carryAfter`, `rate`, `bonuses`, `orderNumber`, `staff`, `branch` and `balanceAfter`.
  2. Update the user's `points += total`, `totalEarned += total`, `totalSpent += amount` and `spendCarry = carryAfter`.
- The global `orderNumber` needs a sequence or lock so two counters can't both be the "100th" order.

Returns the created `Transaction`.

### POST `/api/redemptions` (staff)

```json
{ "customerId": "u_123", "rewardId": "rw_drink", "branchId": "cebu-ramos" }
```

In **one DB transaction** with the customer row locked, re-check everything with `rewardStatus()` from `src/lib/rewards.ts`. In order:

| Check                                        | Error                                                  |
| -------------------------------------------- | ------------------------------------------------------ |
| Reward exists                                | `That reward no longer exists.`                        |
| Reward enabled                               | `That reward is currently turned off.`                 |
| `points >= minPoints`                        | `Customers need at least N pts to redeem.`             |
| `points >= reward.points`                    | `Not enough points: X pts, needs Y.`                   |
| Redemptions today (Manila) `< maxPerDay` (if `> 0`) | `Daily limit reached (N per customer per day).` |

Then:

- Deduct the points and add to `totalRedeemed`.
- Insert a `redeem` transaction with negative `points`, `rewardId`, `rewardName`, `rewardValue`, `refCode`, `staff`, `branch` and `balanceAfter`.
- `refCode` looks like `CKT-R-XXXX-XXXX` and has a **UNIQUE** constraint; retry on collision.

### POST `/api/adjustments` (staff)

```json
{ "customerId": "u_123", "delta": -3, "reason": "Recorded ₱300 instead of ₱30", "branchId": "cdo-velez" }
```

- `delta`: non-zero, at most 2 decimals (e.g. `-1.25`), `|delta| <= 10000`. The balance can't go below 0.
- `reason`: at least 3 characters. It is stored as the description.
- Type is `admin_add` or `admin_deduct`. Positive deltas also add to `totalEarned`.
- **Audit-log** every adjustment with staff, customer, delta, reason, branch and IP. Consider limiting this to managers.

### PUT `/api/settings/earning` (staff)

The body is the full `EarningSettings`. Validate it with `validateSettings()` from `src/lib/earning.ts`:

- Rate: integer from 1 to 10,000.
- Rules: known IDs only, points from 0 to 1,000, and each parameter within the range in `RULE_META`.

Store it with a version and timestamp, and audit-log the change. Changes affect future purchases only.

### PUT `/api/settings/redemption` (staff)

The body is the full `RedemptionSettings`. Validate it with `validateRedemption()` from `src/lib/rewards.ts`:

- `minPoints`: 1–10,000
- `maxPerDay`: 0–20
- Each reward must cost at least `minPoints` and have valid fields.

Audit-log the change.

### POST `/api/milestones/seen` (staff)

Sets `staffSeen = true` on all milestones.

---

## Not to implement

`addSampleCustomers` and `resetDemo` exist only in the local demo backend. **Do not** expose them on the server. The UI hides them automatically when `VITE_API_MODE=http`.

## Points precision

All point values (`points`, `totalEarned`, `totalRedeemed`, `balanceAfter`, `basePoints`, transaction `points`) have **up to 2 decimals**. Store them as `numeric(12,2)` (or integer hundredths), never as float. `convertSpend()` in `src/lib/earning.ts` does the math in whole centavos: `hundredths = floor(centavos / rate)`. Round every sum to 2 decimals. Bonus points and reward costs are whole numbers.

## Data shapes

See [`src/lib/types.ts`](../src/lib/types.ts), which is the source of truth. Summary:

```ts
User {
  id, role: 'customer' | 'admin', name, username, email, phone, favoriteDrink, joinedAt,
  points, totalEarned, totalSpent, spendCarry, totalRedeemed, memberNo?
}

Transaction {
  id, userId, type: 'purchase' | 'redeem' | 'admin_add' | 'admin_deduct',
  points /* signed */, description, createdAt, balanceAfter, staff?, branch?,
  // purchases:
  amount?, basePoints?, carryBefore?, carryAfter?, rate?, bonuses?: {id, label, points}[], orderNumber?,
  // redemptions:
  rewardId?, rewardName?, rewardValue?, refCode?
}

Milestone { id: 'first' | 'hundredth', memberNo, userId, reachedAt, celebrated, staffSeen }

EarningSettings { pesosPerPoint, rules: { id, enabled, points, param? }[] }

RedemptionSettings {
  minPoints, maxPerDay,
  rewards: { id, name, description, kind, points, value, enabled }[]
}
```

Branch IDs are listed in `BRANCHES` in [`src/lib/constants.ts`](../src/lib/constants.ts). Move them to a `branches` table and serve them from the API when convenient.

## Branch-scoped staff

Staff accounts have two levels.

| Level        | `branchId` on the user | Sees                                                                 | Can change settings |
| ------------ | ---------------------- | -------------------------------------------------------------------- | ------------------- |
| Owner        | none                   | every branch, customer, transaction and milestone                    | yes                 |
| Branch admin | one branch id          | only customers of that branch and those customers' transactions      | no                  |

- Every customer has a `branchId` (home branch), chosen at sign-up through `RegisterInput.branchId`.
- Branch admins always record purchases, redemptions and adjustments at their own branch. The `branchId` sent by the client is ignored, and a customer from another branch is rejected.
- An owner records at the branch passed by the client, and the customer must belong to that branch.
- `PUT /api/settings/earning` and `PUT /api/settings/redemption` are owner-only and return 403 for branch admins.
- For a branch admin, `GET /api/snapshot` returns `milestones: []`, `memberSeq` equal to the branch's customer count and `totalOrders` for the branch only.
- Demo accounts: owner `admin` / `admin123`; branch admins `velez`, `centrio`, `grandcentral`, `ramos`, `stpatrick`, `poblacion`, `msuiit` / `branch123`.

## Staff management (owner only)

| Method | Path                           | Body                                      | Result |
| ------ | ------------------------------ | ----------------------------------------- | ------ |
| POST   | `/api/staff`                   | `{name, username, password, branchId}`    | `User` |
| PUT    | `/api/staff/:id/password`      | `{password}`                              | `204`  |
| DELETE | `/api/staff/:id`               | –                                         | `204`  |

Branch admins receive 403 on all three. Resetting a password also clears that account's login lockout. Removing an account ends its sessions; past transactions keep the staff username.
