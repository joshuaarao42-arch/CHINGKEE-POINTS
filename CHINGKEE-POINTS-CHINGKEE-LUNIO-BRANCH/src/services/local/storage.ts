import { ADMIN_KEY, BRANCHES, CUSTOMER_KEY, isBranchId, LEGACY_KEYS, SESSION_KEY, SESSION_TTL_MS } from '../../lib/constants';
import { convertSpend, normalizeSettings } from '../../lib/earning';
import { normalizeRedemption } from '../../lib/rewards';
import type { Database, EarningSettings, Milestone, RedemptionSettings, Transaction, UserRecord as User } from '../../lib/types';
import { roundPts } from '../../lib/utils';
import { buildBranchAdmin, buildSeedDatabase } from './seed';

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

interface StoredSession {
  id: string;
  exp: number;
}

const read = (key: string): unknown => {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
};

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

const isCustomerStore = (v: unknown): v is CustomerStore => {
  const c = v as Partial<CustomerStore> | null;
  return !!c && c.version === 3 && Array.isArray(c.customers) && Array.isArray(c.transactions) && Array.isArray(c.milestones);
};

const isAdminStore = (v: unknown): v is AdminStore => {
  const a = v as Partial<AdminStore> | null;
  return !!a && a.version === 3 && Array.isArray(a.staff) && a.staff.length > 0;
};

const sanitizeUser = (raw: unknown): User | null => {
  if (!isObject(raw)) return null;
  const id = str(raw.id);
  const username = str(raw.username).toLowerCase();
  const password = str(raw.password);
  if (!id || !username || !password) return null;
  const role = raw.role === 'admin' ? 'admin' : 'customer';
  const memberNo = typeof raw.memberNo === 'number' && Number.isInteger(raw.memberNo) && raw.memberNo > 0 ? raw.memberNo : undefined;
  return {
    id,
    role,
    name: str(raw.name, username),
    username,
    password,
    email: str(raw.email),
    phone: str(raw.phone),
    favoriteDrink: str(raw.favoriteDrink),
    joinedAt: str(raw.joinedAt, new Date(0).toISOString()),
    ...(isBranchId(raw.branchId) ? { branchId: raw.branchId } : {}),
    points: Math.max(0, roundPts(num(raw.points))),
    totalEarned: Math.max(0, roundPts(num(raw.totalEarned))),
    totalSpent: Math.max(0, num(raw.totalSpent)),
    spendCarry: Math.max(0, num(raw.spendCarry)),
    totalRedeemed: Math.max(0, roundPts(num(raw.totalRedeemed))),
    ...(memberNo ? { memberNo } : {}),
  };
};

const sanitizeUsers = (list: unknown[]): User[] => {
  const seen = new Set<string>();
  const out: User[] = [];
  for (const item of list) {
    const user = sanitizeUser(item);
    if (!user || seen.has(user.id) || seen.has(`@${user.username}`)) continue;
    seen.add(user.id);
    seen.add(`@${user.username}`);
    out.push(user);
  }
  return out;
};

const sanitizeTransactions = (list: unknown[]): Transaction[] =>
  list.filter((t): t is Transaction => isObject(t) && typeof t.id === 'string' && typeof t.userId === 'string' && typeof t.createdAt === 'string' && Number.isFinite(t.points));

const sanitizeMilestones = (list: unknown[]): Milestone[] =>
  list.filter((m): m is Milestone => isObject(m) && typeof m.id === 'string' && typeof m.userId === 'string');

const migrateCarry = (u: User, rate: number): User => {
  if (!u.spendCarry) return u;
  const { points, carryAfter } = convertSpend(0, u.spendCarry, rate);
  if (points === 0) return u;
  return { ...u, points: roundPts(u.points + points), totalEarned: roundPts(u.totalEarned + points), spendCarry: carryAfter };
};

const homeBranchFor = (user: User, transactions: Transaction[]): string => {
  if (user.branchId) return user.branchId;
  const tally = new Map<string, number>();
  for (const t of transactions) {
    if (t.userId === user.id && isBranchId(t.branch)) tally.set(t.branch, (tally.get(t.branch) ?? 0) + 1);
  }
  const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : BRANCHES[0].id;
};

const withBranches = (staff: User[], customers: User[], transactions: Transaction[]): { staff: User[]; customers: User[] } => {
  const taken = new Set(staff.map((u) => u.username));
  const seeded = staff.some((u) => u.branchId);
  const missing = seeded ? [] : BRANCHES.map((b) => buildBranchAdmin(b.id)).filter((u) => !taken.has(u.username));
  return {
    staff: [...staff, ...missing],
    customers: customers.map((u) => (u.branchId ? u : { ...u, branchId: homeBranchFor(u, transactions) })),
  };
};

const readStored = (): Database | null => {
  try {
    const c = read(CUSTOMER_KEY);
    const a = read(ADMIN_KEY);
    if (isCustomerStore(c) && isAdminStore(a)) {
      const settings = normalizeSettings(a.settings);
      const staff = sanitizeUsers(a.staff).map((u) => ({ ...u, role: 'admin' as const }));
      const customers = sanitizeUsers(c.customers)
        .filter((u) => !staff.some((s) => s.username === u.username))
        .map((u) => migrateCarry({ ...u, role: 'customer' as const }, settings.pesosPerPoint));
      if (staff.length > 0) {
        const transactions = sanitizeTransactions(c.transactions);
        const scoped = withBranches(staff, customers, transactions);
        const db: Database = {
          version: 3,
          users: [...scoped.staff, ...scoped.customers],
          transactions,
          milestones: sanitizeMilestones(c.milestones),
          memberSeq: Math.max(num(c.memberSeq), ...customers.map((u) => u.memberNo ?? 0)),
          settings,
          redemption: normalizeRedemption(a.redemption),
        };
        const migrated = scoped.staff.length !== staff.length || customers.some((u) => !u.branchId);
        if (migrated) saveDatabase(db);
        return db;
      }
    }
    return null;
  } catch {
    return null;
  }
};

export const loadDatabase = (): Database => {
  const stored = readStored();
  if (stored) return stored;
  for (const k of LEGACY_KEYS) {
    try {
      localStorage.removeItem(k);
    } catch {
      continue;
    }
  }
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
};

export const saveDatabase = (db: Database): boolean => {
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
  let previousCustomers: string | null = null;
  let previousAdmin: string | null = null;
  try {
    previousCustomers = localStorage.getItem(CUSTOMER_KEY);
    previousAdmin = localStorage.getItem(ADMIN_KEY);
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customers));
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
    return true;
  } catch {
    try {
      if (previousCustomers !== null) localStorage.setItem(CUSTOMER_KEY, previousCustomers);
      if (previousAdmin !== null) localStorage.setItem(ADMIN_KEY, previousAdmin);
    } catch {
      return false;
    }
    return false;
  }
};

export const resetDatabase = (): Database => {
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
};

const parseSession = (raw: string): StoredSession | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isObject(parsed) && typeof parsed.id === 'string' && typeof parsed.exp === 'number') return { id: parsed.id, exp: parsed.exp };
  } catch {
    return { id: raw, exp: Date.now() + SESSION_TTL_MS };
  }
  return null;
};

export const loadSession = (): string | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = parseSession(raw);
    const now = Date.now();
    if (!session || session.exp <= now) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (session.exp - now < SESSION_TTL_MS / 2 || !raw.startsWith('{')) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ id: session.id, exp: now + SESSION_TTL_MS }));
    }
    return session.id;
  } catch {
    return null;
  }
};

export const saveSession = (userId: string | null): void => {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, JSON.stringify({ id: userId, exp: Date.now() + SESSION_TTL_MS }));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    return;
  }
};
