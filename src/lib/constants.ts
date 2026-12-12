import type { MenuItem } from './types';

/**
 * Chingkeetea's menu, from chingkeetea.com/our-menu.
 * PRICES ARE PLACEHOLDERS — the website doesn't list prices. Edit them here.
 */
const PRICE = { milk: 120, premium: 130, fruit: 110, yakult: 125 } as const;

const milk = (id: string, flavor: string, premium = false): MenuItem => ({
  id,
  name: `${flavor} Milk Tea`,
  price: premium ? PRICE.premium : PRICE.milk,
  category: 'milk',
  note: 'Milk tea',
});
const fruit = (id: string, flavor: string): MenuItem => ({ id, name: `${flavor} Fruit Tea`, price: PRICE.fruit, category: 'fruit', note: 'Fruit tea' });
const yakult = (id: string, flavor: string): MenuItem => ({ id, name: `${flavor} Yakult`, price: PRICE.yakult, category: 'yakult', note: 'Yakult series' });

const FRUITS = ['Peach', 'Strawberry', 'Green Apple', 'Mango', 'Kiwi', 'Lychee', 'Honeydew', 'Blueberry'];

export const MENU: readonly MenuItem[] = [
  // The first six are used by the demo seed data — keep their order.
  milk('mk-classic', 'Classic'),
  milk('mk-wintermelon', 'Wintermelon'),
  milk('mk-taro', 'Taro'),
  milk('mk-blacksugar', 'Black Sugar', true),
  milk('mk-honeydew', 'Honeydew'),
  milk('mk-thai', 'Thai'),
  milk('mk-chocomint', 'Chocolate Mint', true),
  milk('mk-butterscotch', 'Butterscotch'),
  milk('mk-vanilla', 'Vanilla'),
  milk('mk-strawberry', 'Strawberry'),
  milk('mk-honey', 'Honey'),
  milk('mk-chocolate', 'Chocolate'),
  milk('mk-blueberry', 'Blueberry'),
  milk('mk-oreo', 'Oreo', true),
  milk('mk-caramel', 'Caramel'),
  ...FRUITS.map((f) => fruit(`ft-${f.toLowerCase().replace(/\s/g, '')}`, f)),
  ...FRUITS.map((f) => yakult(`yk-${f.toLowerCase().replace(/\s/g, '')}`, f)),
];

export const MENU_CATEGORIES: ReadonlyArray<{ id: MenuItem['category']; label: string }> = [
  { id: 'milk', label: 'Milk teas' },
  { id: 'fruit', label: 'Fruit teas' },
  { id: 'yakult', label: 'Yakult series' },
];

/** Chingkeetea branches, from chingkeetea.com. */
export const BRANCHES: ReadonlyArray<{ id: string; name: string; city: string }> = [
  { id: 'cdo-velez', name: 'Velez-Gaerlan', city: 'Cagayan de Oro' },
  { id: 'cdo-centrio', name: 'Ayala Centrio', city: 'Cagayan de Oro' },
  { id: 'cdo-grandcentral', name: 'Grand Central', city: 'Cagayan de Oro' },
  { id: 'cebu-ramos', name: 'F. Ramos St.', city: 'Cebu' },
  { id: 'cebu-stpatrick', name: 'St. Patrick Square', city: 'Cebu' },
  { id: 'iligan-poblacion', name: 'Poblacion', city: 'Iligan' },
  { id: 'iligan-msuiit', name: 'MSU-IIT', city: 'Iligan' },
];

export const branchName = (id: string | undefined): string => {
  const b = BRANCHES.find((x) => x.id === id);
  return b ? `${b.name}, ${b.city}` : '—';
};

export const BRAND_TAGLINE = 'Every cup is a new story';

/**
 * v3 storage is split in two so customer data and admin data are kept apart:
 *  - CUSTOMER_KEY: customer accounts, their transactions and milestones
 *  - ADMIN_KEY:    staff accounts, earning rules and reward settings
 */
export const CUSTOMER_KEY = 'chingkeetea.v4.customers';
export const ADMIN_KEY = 'chingkeetea.v4.admin';
export const SESSION_KEY = 'chingkeetea.v4.session';
/** Which branch this staff device is working at (per browser). */
export const BRANCH_KEY = 'chingkeetea.v4.branch';
/** Older keys, removed on load so stale data doesn't linger. */
export const LEGACY_KEYS = ['chingkeetea.v3.customers', 'chingkeetea.v3.admin', 'chingkeetea.v3.session', 'chingkeetea.rewards.db.v2', 'chingkeetea.rewards.session.v2', 'chingkeetea.rewards.db.v1', 'chingkeetea.rewards.session.v1'];

/** Largest single purchase the demo accepts, to catch typos like ₱120000. */
export const MAX_PURCHASE = 100_000;

export const ATTEMPTS_KEY = 'chingkeetea.v4.attempts';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_LOGIN_ATTEMPTS = 5;
export const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
export const BASE_LOCK_MS = 30 * 1000;
export const MAX_LOCK_MS = 15 * 60 * 1000;
export const DUPLICATE_SALE_WINDOW_MS = 4000;
export const RESERVED_USERNAMES: readonly string[] = ['admin', 'administrator', 'staff', 'root', 'support', 'chingkeetea'];

export type Branch = { id: string; name: string; city: string };

export const isBranchId = (id: unknown): id is string => typeof id === 'string' && BRANCHES.some((b) => b.id === id);

export const branchAdminUsername = (id: string): string => id.split('-').slice(1).join('');

export const BRANCH_ADMIN_PASSWORD = 'branch123';
