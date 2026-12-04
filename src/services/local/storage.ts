/**
 * Frontend-only persistence. Everything lives in this browser's localStorage.
 * This is a DEMO: data is not encrypted, not shared across devices, and anyone
 * with access to the browser can read or change it. Not production-secure.
 *
 * Customer data and admin data are stored under two separate keys:
 *   CUSTOMER_KEY → customer accounts, their transactions, milestones, member counter
 *   ADMIN_KEY    → staff accounts, earning rules, reward/redemption settings
 * The app merges them into one in-memory Database and splits them again on save.
 */
import { ADMIN_KEY, CUSTOMER_KEY, LEGACY_KEYS, SESSION_KEY } from '../../lib/constants';
import { convertSpend, normalizeSettings } from '../../lib/earning';
import { roundPts } from '../../lib/utils';
import { normalizeRedemption } from '../../lib/rewards';
import { buildSeedDatabase } from './seed';
import type { Database, EarningSettings, Milestone, RedemptionSettings, Transaction, UserRecord as User } from '../../lib/types';

interface CustomerStore {
  version: 3;
  customers: User[];
  transactions: Transaction[];
  milestones: Milestone[];
  memberSeq: number;
}

interface AdminStore {
  version: 3;
  staff: User[];
  settings: EarningSettings;
  redemption: RedemptionSettings;
}

const read = (key: string): unknown => {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
};

const isCustomerStore = (v: unknown): v is CustomerStore => {
  const c = v as Partial<CustomerStore> | null;
  return !!c && c.version === 3 && Array.isArray(c.customers) && Array.isArray(c.transactions) && Array.isArray(c.milestones);
};

const isAdminStore = (v: unknown): v is AdminStore => {
  const a = v as Partial<AdminStore> | null;
  return !!a && a.version === 3 && Array.isArray(a.staff) && a.staff.length > 0;
};

/**
 * Points used to be whole numbers, with left-over pesos (e.g. ₱50) carried to the
 * next purchase. Points now have 2 decimals, so convert any such carry into
 * points right away. Idempotent: a carry already below 0.01 pt is left alone.
 */
const migrateCarry = (u: User, rate: number): User => {
  if (!u.spendCarry) return u;
  const { points, carryAfter } = convertSpend(0, u.spendCarry, rate);
  if (points === 0) return u;
  return { ...u, points: roundPts(u.points + points), totalEarned: roundPts(u.totalEarned + points), spendCarry: carryAfter };
};

export const loadDatabase = (): Database => {
  try {
    const c = read(CUSTOMER_KEY);
    const a = read(ADMIN_KEY);
    if (isCustomerStore(c) && isAdminStore(a)) {
      const settings = normalizeSettings(a.settings);
      return {
        version: 3,
        users: [...a.staff, ...c.customers.map((u) => migrateCarry({ ...u, totalRedeemed: u.totalRedeemed ?? 0 }, settings.pesosPerPoint))],
        transactions: c.transactions,
        milestones: c.milestones,
        memberSeq: Math.max(c.memberSeq || 0, ...c.customers.map((u) => u.memberNo ?? 0)),
        settings,
        redemption: normalizeRedemption(a.redemption),
      };
    }
  } catch {
    // Corrupt or unavailable storage: fall through to a fresh seed.
  }
  for (const k of LEGACY_KEYS) {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
};

export const saveDatabase = (db: Database): void => {
  const customers: CustomerStore = {
    version: 3,
    customers: db.users.filter((u) => u.role === 'customer'),
    transactions: db.transactions,
    milestones: db.milestones,
    memberSeq: db.memberSeq,
  };
  const admin: AdminStore = {
    version: 3,
    staff: db.users.filter((u) => u.role === 'admin'),
    settings: db.settings,
    redemption: db.redemption,
  };
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customers));
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
  } catch {
    // Storage full or blocked (e.g. private mode). App keeps working in memory.
  }
};

export const resetDatabase = (): Database => {
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
};

export const loadSession = (): string | null => {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
};

export const saveSession = (userId: string | null): void => {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
};
