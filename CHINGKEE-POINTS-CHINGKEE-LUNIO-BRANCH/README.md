# ChingkeeTea Rewards

*Every cup is a new story.*

A loyalty-rewards web app for ChingkeeTea. Customers collect points on completed purchases and trade them for drinks, upgrades and discounts. Staff record sales, handle redemptions and configure the program from a staff console.

> **Status: frontend complete, backend not built yet.**
> Right now the app runs on a **demo backend** that lives entirely in the browser (`localStorage`). It is good for testing the screens and flows. It is **not secure**: passwords are stored in plain text and anyone can edit the data from DevTools. **Do not deploy it to real customers until the backend tasks in [Backend handoff](#backend-handoff) are done.**

---

## Contents

1. [Quick start](#quick-start)
2. [Demo accounts](#demo-accounts)
3. [Tech stack](#tech-stack)
4. [Project structure](#project-structure)
5. [Architecture](#architecture)
6. [Business rules](#business-rules)
7. [Customer guide](#customer-guide)
8. [Staff / admin guide](#staff--admin-guide)
9. [Backend handoff](#backend-handoff)
10. [Uploading to GitHub](#uploading-to-github)
11. [Known limitations](#known-limitations)

Further docs:

- [docs/API.md](docs/API.md): endpoint contract, payloads and the role-scoped snapshot
- [docs/DATABASE.md](docs/DATABASE.md): suggested SQL schema
- [docs/SECURITY.md](docs/SECURITY.md): security requirements and review checklist

---

## Quick start

You need **Node.js 20.19+ or 22.12+** (required by Vite).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command           | What it does                                    |
| ----------------- | ----------------------------------------------- |
| `npm run dev`     | Starts the dev server with hot reload           |
| `npm run build`   | Type-checks (`tsc -b`) and builds into `dist/`  |
| `npm run preview` | Serves the production build locally             |
| `npm run lint`    | Runs `oxlint`                                   |

### Environment variables

Copy `.env.example` to `.env.local`. The frontend holds **no secrets**; never put any in a `VITE_*` variable, because those are bundled into public JavaScript.

| Variable            | Values             | Default | Meaning                                                    |
| ------------------- | ------------------ | ------- | ---------------------------------------------------------- |
| `VITE_API_MODE`     | `local` \| `http`  | `local` | `local` = demo backend in the browser; `http` = real server |
| `VITE_API_BASE_URL` | URL                | –       | Backend origin, required when `VITE_API_MODE=http`         |

When `VITE_API_MODE=http`, every demo-only control is hidden automatically: demo accounts on the login page, "Reset demo data", the "add sample customers" tool and the demo banners.

---

## Demo accounts

Only in `local` mode. They are created on first load, and **Reset demo data** in the staff console restores them.

| Role     | Username | Password   | Notes                                       |
| -------- | -------- | ---------- | ------------------------------------------- |
| Customer | `bea`    | `demo123`  | Has history, points and rewards to redeem   |
| Customer | `ana`    | `demo123`  | New member with few points                  |
| Customer | `miguel`, `paolo`, `kim` | `demo123` | Extra sample customers  |
| Staff    | `admin`  | `admin123` | Staff console                               |

---

## Tech stack

- **React 19** with **TypeScript** (strict) on **Vite**
- **Tailwind CSS v4** (theme tokens in `src/index.css`)
- **Framer Motion** for animation and **lucide-react** for icons
- Hash-based routing (`#/rewards`, `#/counter` and so on) with no router dependency, so it works on any static host

---

## Project structure

```
src/
├── lib/                  Pure domain logic: no React, no storage. Safe to reuse on the server.
│   ├── types.ts          Data model (User, Transaction, Snapshot, settings, ...)
│   ├── earning.ts        Points calculation: rate, 2-decimal points, bonus rules
│   ├── rewards.ts        Reward tiers, redemption checks, milestones
│   ├── constants.ts      Menu, branches, storage keys, limits
│   └── utils.ts          Formatting, IDs, reference codes
│
├── services/             THE backend boundary
│   ├── api.ts            LoyaltyApi interface; each method maps to an HTTP endpoint
│   ├── index.ts          Chooses local or http by VITE_API_MODE
│   ├── local/            Demo backend (localStorage): reference implementation of every rule
│   │   ├── localApi.ts
│   │   ├── storage.ts
│   │   └── seed.ts
│   └── http/
│       └── httpApi.ts    fetch() client for the real backend (ready to use)
│
├── context/
│   ├── AppContext.tsx    React state; calls `api`, then reloads the snapshot. No business rules.
│   └── ToastContext.tsx
│
├── components/           Shared UI (cards, modals, purchase/redeem dialogs, botanical art)
└── pages/
    ├── AuthPage.tsx      Sign in / sign up
    ├── customer/         Customer app (home, rewards, history, profile)
    └── admin/            Staff console (overview, counter, customers, transactions,
                          redemptions, earning rules, reward settings)
```

---

## Architecture

```
 Screens (pages/, components/)
        │  useApp()
        ▼
 AppContext.tsx          holds the Snapshot, calls api.*, then refreshes
        │
        ▼
 services/api.ts         LoyaltyApi interface (the contract)
     ┌──┴───────────────┐
     ▼                  ▼
 local/localApi.ts   http/httpApi.ts ──► your backend (/api/*)
 (localStorage)      (cookies + CSRF)
```

- **Screens never touch storage directly.** Everything goes through `LoyaltyApi`, so switching to the real backend is one environment variable and needs no UI changes.
- **`localApi.ts` is the specification.** Each validation, permission check and calculation the server must perform is already written there, in TypeScript. Port it method by method.
- **`lib/` is shared logic.** `earning.ts` and `rewards.ts` have no browser dependencies. A Node/TypeScript backend can import them as-is; other stacks can treat them as the reference algorithm.
- **The snapshot is scoped by role.** `GET /api/snapshot` returns only what the signed-in user may see. A customer gets their own account and history and nothing about other customers. See [docs/API.md](docs/API.md#get-apisnapshot).

---

## Business rules

These are the defaults. Staff can change most of them in the console.

### Earning points

- **₱100 spent = 1 point** (configurable from ₱1 to ₱10,000 per point).
- **Points have 2 decimals, so every peso counts and nothing is rounded off.** ₱150 = 1.50 pts, ₱255 = 2.55 pts, ₱99 = 0.99 pts.
- Whole numbers are shown plainly (`12 pts`), fractions with 2 decimals (`12.50 pts`). Reward costs stay whole numbers.
- If staff pick a rate that doesn't divide evenly (e.g. ₱30/pt), points are rounded **down** to 0.01 and the tiny remainder (always under 0.01 pt) is kept in `spendCarry` for the next purchase, so nothing is lost over time.
- Points are given **only for completed purchases recorded by staff**. Customers cannot add points themselves.
- Maximum single purchase: ₱100,000.

### Bonus rules

Each rule can be turned on or off, with adjustable points and parameters:

| Rule           | Default | Condition                                                     |
| -------------- | ------- | ------------------------------------------------------------- |
| Big order      | +2 pts  | Spend ₱1,000 or more in one order                             |
| Early bird     | +1 pt   | First customer of the day (store-wide)                        |
| Lucky customer | +5 pts  | Every 100th order store-wide (the counter resets after a winner) |
| First visit    | +1 pt   | Customer's first completed purchase                           |
| Happy hour     | off     | Orders placed during a 3-hour window (default from 2 PM)     |
| Visit streak   | +1 pt   | 3 visits within 7 days                                        |

### Rewards and redemption

| Reward                  | Cost   | Value |
| ----------------------- | ------ | ----- |
| Free add-on             | 10 pts | ₱20   |
| Free size upgrade       | 15 pts | ₱25   |
| ₱40 off one drink       | 25 pts | ₱40   |
| Free regular milk tea   | 40 pts | ₱120  |
| ₱100 off a ₱300+ order  | 70 pts | ₱100  |

- A customer needs at least **10 points** before redeeming anything.
- Limit of **1 redemption per customer per day** (0 means no limit).
- **Only staff can redeem.** The customer shows their card at the counter, staff pick the reward, points are deducted, and a unique reference code such as `CKT-R-7H2K-Q9PX` is issued.
- The reward settings page shows the return rate (reward value ÷ pesos spent to earn it) and warns when a reward is too generous.

### Milestones

- The **1st** and **100th** registered customers receive a permanent badge, assigned automatically at sign-up. Each can be awarded only once.
- The customer sees a celebration once. Staff see a notice on the dashboard.

### Branches

There are 7 branches (Cagayan de Oro ×3, Cebu ×2, Iligan ×2). Each staff device picks its branch, and every purchase, redemption and adjustment is tagged with it.

> **Menu prices are placeholders.** `src/lib/constants.ts` lists the real menu names but uses estimated prices (`PRICE` object). Replace them with official prices.

---

## Customer guide

**Signing up**

1. Open the app, switch to the **Sign up** tab and fill in the form, then tap **Create my card**.
2. Enter your full name, a username (3–20 lowercase letters, numbers, `.` or `_`), email and password (at least 6 characters).
3. You get a member number. If you are member **No. 1** or **No. 100**, you also get a special badge.

**Earning points**

- Order at any ChingkeeTea branch and **tell the staff your username or show your card** (Home screen) **before paying**.
- After the order is completed, staff record it and points appear in your account right away.
- Each ₱100 earns 1 point, counted to 2 decimals: every peso counts (₱150 = 1.50 pts). Bonus points are added automatically when a rule applies (see **Ways to earn** on the Home screen).
- You can't add points yourself. If a purchase is missing, ask the staff at the branch with your receipt.

**Using rewards**

1. Open **Rewards** to see what you can afford, what you are saving toward, and today's limit.
2. At the counter, tell the staff which reward you want. **Staff process the redemption.** Points are deducted and you get a reference code.
3. Rules: you need a minimum balance (10 pts), there is one redemption per day, and rewards cannot be combined with other promos.

**Other screens**

- **My Points:** your balance, progress to your next full point, a points calculator, and where your points came from.
- **Activity:** every purchase, bonus, redemption and correction, with the branch and the balance after each one.
- **Profile:** change your name, email, phone and favorite drink. You can't change your username here.
- **Sign out:** the icon at the top right, or the button at the bottom of **Profile**. Always sign out on shared devices.

---

## Staff / admin guide

Sign in with a staff account and you land in the **Staff console**. **Sign out** is at the bottom of the left sidebar on desktop and top-right on mobile/tablet.

**Before your shift:** choose your **branch** in the sidebar picker. Everything you record is tagged with it.

| Page                | What it's for                                                                 |
| ------------------- | ----------------------------------------------------------------------------- |
| **Overview**        | Today's sales and points, recent activity, milestone notices, branch breakdown |
| **Counter**         | The main POS screen: find a customer, record a purchase or redeem a reward    |
| **Customers**       | Search all members. Open one to see their balance and history, record a sale, redeem, or make a correction |
| **Transactions**    | Full log with filters by type and branch                                      |
| **Redemptions**     | All redeemed rewards with reference codes                                     |
| **Earning rules**   | Earning rate and bonus rules, with a live preview                             |
| **Reward settings** | Reward tiers, costs and values, minimum balance, daily limit                  |

**Recording a sale (Counter)**

1. Search the customer by name, username or email.
2. Choose **Record purchase** and enter the **final amount paid** in whole pesos. A description is optional.
3. Record only **completed, paid** orders. Don't record refunded or cancelled orders.
4. The dialog shows the points earned (to 2 decimals) and any bonuses before you confirm.

**Redeeming a reward**

1. On **Counter** (or in the customer's details), choose **Redeem reward**.
2. Pick the reward. Unavailable rewards show the reason (not enough points, below the minimum, daily limit reached, or turned off).
3. Confirm, apply the reward to the order, and give the customer the **reference code**.

**Manual corrections**

Use these only to fix mistakes, such as a wrong amount or a missed purchase. Open the customer (Customers page) and use **Corrections (manual adjust)**. Corrections can use up to 2 decimals (e.g. 1.25). A **reason is required**, and every correction is logged with your username and branch. Do not use adjustments to give away free points.

**Changing rules and rewards**

- Changes apply to **future** transactions only. Past points are not recalculated.
- Keep rewards at a sustainable return rate. The page flags rewards that are too generous.

**Demo-only tools** (hidden on a real backend): *Reset demo data* and *Add sample sign-ups* (to test the 100th-customer milestone).

---

## Backend handoff

The frontend is ready for a real API. Work through this list; the details are in [docs/API.md](docs/API.md), [docs/DATABASE.md](docs/DATABASE.md) and [docs/SECURITY.md](docs/SECURITY.md).

**Build**

- [ ] Create the database ([docs/DATABASE.md](docs/DATABASE.md)) and seed one staff account and the default settings.
- [ ] Implement the 12 endpoints in [docs/API.md](docs/API.md), porting the logic from `src/services/local/localApi.ts`.
- [ ] Reuse `src/lib/earning.ts` and `src/lib/rewards.ts` (or port them exactly) so the server computes points.
- [ ] Return role-scoped snapshots: a customer must never receive another customer's data.

**Security (must-have before launch)**

- [ ] Hash passwords with argon2id or bcrypt. Never store or log plain text.
- [ ] Use HttpOnly, Secure, SameSite session cookies plus a CSRF token, or adjust `httpApi.ts` if you choose bearer tokens.
- [ ] Check roles on **every** staff endpoint, on the server.
- [ ] Wrap purchase, redemption, adjustment and sign-up in **DB transactions** with row locks (balance, daily limit, member number and milestone must be race-free).
- [ ] Rate-limit login and registration. Keep an audit log of staff actions.
- [ ] Remove the demo accounts and do **not** implement `resetDemo` or `addSampleCustomers`.

**Connect the frontend**

- [ ] Set `VITE_API_MODE=http` and `VITE_API_BASE_URL=https://your-api`.
- [ ] Configure CORS on the API for the frontend origin with `credentials: true`, or serve both from one domain.
- [ ] Test every flow in the [Customer guide](#customer-guide) and [Staff guide](#staff--admin-guide).

**Open decisions for the team**

- Staff accounts: should each staff member be limited to their own branch(es)? (Right now any staff can pick any branch.)
- Do we need staff roles (manager vs. cashier) so only managers can change rules and rewards?
- Password reset and email verification flow.
- Real menu prices, and whether purchases should be itemised or keep a single total.

---

## Uploading to GitHub

```bash
git init
git add .
git commit -m "ChingkeeTea Rewards frontend"
git branch -M main
git remote add origin https://github.com/<your-account>/chingkeetea-rewards.git
git push -u origin main
```

`.gitignore` already excludes `node_modules/`, `dist/` and `*.local` files (including `.env.local`). Commit `.env.example`, never `.env.local`.

---

## Known limitations

- **Demo mode is not secure** (see the top of this README). It is for testing only.
- In demo mode data stays in one browser. A different device or a cleared browser starts fresh.
- Menu prices are placeholders.
- No password reset, email verification or account deletion yet; these need the backend.
- Times use the device clock. On the real backend, use server time (Asia/Manila) for "first customer of the day", happy hour and the daily limit.
