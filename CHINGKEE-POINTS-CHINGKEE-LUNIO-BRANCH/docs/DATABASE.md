# Suggested database schema

This is a starting point in PostgreSQL syntax; adapt it to your database. It mirrors [`src/lib/types.ts`](../src/lib/types.ts). Purchase amounts are **whole pesos** (`integer`). **Points have 2 decimals**: store them as `numeric(12,2)`, never `float`.

```sql
CREATE TABLE branches (
  id          text PRIMARY KEY,               -- 'cdo-velez', ... (see src/lib/constants.ts)
  name        text NOT NULL,
  city        text NOT NULL,
  active      boolean NOT NULL DEFAULT true
);

CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role            text NOT NULL CHECK (role IN ('customer','admin')),
  name            text NOT NULL,
  username        citext NOT NULL UNIQUE,
  email           citext NOT NULL UNIQUE,
  phone           text NOT NULL DEFAULT '',
  favorite_drink  text NOT NULL DEFAULT '',
  password_hash   text NOT NULL,              -- argon2id / bcrypt, NEVER plain text
  joined_at       timestamptz NOT NULL DEFAULT now(),
  points          numeric(12,2) NOT NULL DEFAULT 0 CHECK (points >= 0),
  total_earned    numeric(12,2) NOT NULL DEFAULT 0,
  total_spent     integer NOT NULL DEFAULT 0,          -- pesos
  spend_carry     numeric(10,2) NOT NULL DEFAULT 0 CHECK (spend_carry >= 0),  -- pesos worth < 0.01 pt
  total_redeemed  numeric(12,2) NOT NULL DEFAULT 0,
  member_no       integer UNIQUE,             -- customers only
  disabled_at     timestamptz
);

-- Which branches a staff member may record for (optional, recommended)
CREATE TABLE staff_branches (
  user_id    uuid REFERENCES users(id),
  branch_id  text REFERENCES branches(id),
  PRIMARY KEY (user_id, branch_id)
);

CREATE TABLE transactions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id),
  type           text NOT NULL CHECK (type IN ('purchase','redeem','admin_add','admin_deduct')),
  points         numeric(12,2) NOT NULL,      -- signed, 2 decimals
  description    text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  balance_after  numeric(12,2) NOT NULL,
  staff_id       uuid REFERENCES users(id),
  branch_id      text REFERENCES branches(id),
  -- purchase
  amount         integer,
  base_points    numeric(12,2),
  carry_before   numeric(10,2),
  carry_after    numeric(10,2),
  rate           integer,
  bonuses        jsonb,                       -- [{id,label,points}]
  order_number   bigint UNIQUE,
  -- redemption
  reward_id      text,
  reward_name    text,
  reward_value   integer,
  ref_code       text UNIQUE
);
CREATE INDEX ON transactions (user_id, created_at DESC);
CREATE INDEX ON transactions (type, created_at);
CREATE INDEX ON transactions (branch_id, created_at);

CREATE TABLE milestones (
  id          text PRIMARY KEY CHECK (id IN ('first','hundredth')),  -- each awarded once
  member_no   integer NOT NULL,
  user_id     uuid NOT NULL REFERENCES users(id),
  reached_at  timestamptz NOT NULL DEFAULT now(),
  celebrated  boolean NOT NULL DEFAULT false,
  staff_seen  boolean NOT NULL DEFAULT false
);

-- Single-row settings, versioned through the audit log
CREATE TABLE settings (
  id               smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  earning          jsonb NOT NULL,            -- EarningSettings
  redemption       jsonb NOT NULL,            -- RedemptionSettings
  member_seq       integer NOT NULL DEFAULT 0,
  order_seq        bigint  NOT NULL DEFAULT 0,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       uuid REFERENCES users(id)
);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  actor_id    uuid REFERENCES users(id),
  action      text NOT NULL,                  -- 'login','purchase','redeem','adjust','settings.earning', ...
  target_id   uuid,
  branch_id   text,
  ip          inet,
  details     jsonb
);

CREATE TABLE sessions (                        -- or use your framework's session store
  id          text PRIMARY KEY,               -- random, >=128 bits
  user_id     uuid NOT NULL REFERENCES users(id),
  csrf_token  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL
);
```

## Concurrency

All of these must run inside a transaction:

| Operation    | Lock                                                         | Why                                         |
| ------------ | ------------------------------------------------------------ | ------------------------------------------- |
| Register     | `SELECT … FROM settings FOR UPDATE` (member_seq)             | Exactly one No. 1 and one No. 100            |
| Purchase     | the customer row `FOR UPDATE` and `order_seq`                | Balance and carry stay correct; lucky Nth is unique |
| Redemption   | the customer row `FOR UPDATE`                                | No double-spend; the daily limit holds      |
| Adjustment   | the customer row `FOR UPDATE`                                | The balance can't go negative               |

`balance_after` on every transaction makes it possible to reconcile: `users.points` must equal the latest `balance_after` and also `SUM(points)` for that user.

## Seeding

- One staff account, with the password set through a CLI or migration and never committed.
- `settings.earning` = `DEFAULT_SETTINGS` from `src/lib/earning.ts`.
- `settings.redemption` = `DEFAULT_REDEMPTION` from `src/lib/rewards.ts`.
- `branches` = `BRANCHES` from `src/lib/constants.ts`.
- **Do not** seed the demo customers (`bea`, `ana` and so on) in production.
