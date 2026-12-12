export type Role = 'customer' | 'admin';

export interface User {
  id: string;
  role: Role;
  name: string;
  username: string;
  email: string;
  phone: string;
  favoriteDrink: string;
  joinedAt: string;
  branchId?: string;
  /** Current loyalty point balance (up to 2 decimals, e.g. 12.5). */
  points: number;
  /** Lifetime points earned (spend + bonuses + staff additions). */
  totalEarned: number;
  /** Lifetime completed-purchase spend, in pesos. */
  totalSpent: number;
  /** Peso remainder not yet converted (worth < 0.01 pt; usually 0). */
  spendCarry: number;
  /** Lifetime points spent on rewards. */
  totalRedeemed: number;
  /**
   * Customers only: registration order (1 = first customer ever).
   * Assigned once, automatically, when the account is created.
   */
  memberNo?: number;
}

/**
 * Account as stored by the (demo) backend. The password must NEVER reach the UI:
 * the API returns `User`, not `UserRecord`.
 *
 * DEMO ONLY: the local backend keeps the password in plain text in localStorage.
 * A real backend must store a slow salted hash (argon2id / bcrypt) instead.
 */
export interface UserRecord extends User {
  password: string;
}

export type TransactionType = 'purchase' | 'redeem' | 'admin_add' | 'admin_deduct';

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  /** Signed point change: positive = earned, negative = deducted. */
  points: number;
  description: string;
  createdAt: string;
  /** Balance right after this transaction. */
  balanceAfter: number;
  /** Staff username who recorded it. */
  staff?: string;
  /** Branch id where it happened (staff-recorded only). */
  branch?: string;

  /* ── Purchases only ── */
  /** Completed purchase total in pesos. */
  amount?: number;
  /** Points from spend alone (after carry-over), before bonuses. */
  basePoints?: number;
  /** Pesos carried in from previous purchases. */
  carryBefore?: number;
  /** Pesos left over toward the next point. */
  carryAfter?: number;
  /** Earning rate in effect: ₱ per point. */
  rate?: number;
  /** Bonus rules that applied. */
  bonuses?: AppliedBonus[];
  /** Store-wide order number. */
  orderNumber?: number;

  /* ── Redemptions only ── */
  rewardId?: string;
  rewardName?: string;
  /** Retail value of the reward in pesos (what it's worth to the customer). */
  rewardValue?: number;
  /** Unique redemption reference, e.g. CKT-R-7H2K-Q9PX. */
  refCode?: string;
}

export type RewardKind = 'addon' | 'upgrade' | 'discount' | 'drink';

export interface RewardTier {
  id: string;
  name: string;
  description: string;
  kind: RewardKind;
  /** Points deducted when redeemed. */
  points: number;
  /** Peso value to the customer (a discount, or the retail price/cap of a free item). */
  value: number;
  enabled: boolean;
}

export interface RedemptionSettings {
  /** Customers need at least this many points before any reward can be redeemed. */
  minPoints: number;
  /** Max redemptions per customer per day (0 = no limit). */
  maxPerDay: number;
  rewards: RewardTier[];
}

export type MilestoneId = 'first' | 'hundredth';

export interface Milestone {
  id: MilestoneId;
  /** Registration number that earns it (1 or 100). */
  memberNo: number;
  userId: string;
  reachedAt: string;
  /** Customer has seen the celebration. */
  celebrated: boolean;
  /** Staff have seen the notice on the dashboard. */
  staffSeen: boolean;
}

export type BonusRuleId = 'bigOrder' | 'earlyBird' | 'luckyOrder' | 'firstVisit' | 'happyHour' | 'streak';

export interface BonusRule {
  id: BonusRuleId;
  enabled: boolean;
  /** Bonus points awarded when the rule matches. */
  points: number;
  /** Rule-specific value: min spend, every Nth customer, start hour, visits needed. */
  param?: number;
}

export interface AppliedBonus {
  id: BonusRuleId;
  label: string;
  points: number;
}

export interface EarningSettings {
  /** Earning rate: 1 point for every N pesos spent. */
  pesosPerPoint: number;
  rules: BonusRule[];
}

/**
 * Everything the (demo) backend stores. Only the backend sees this shape.
 * The local implementation splits it into a customer store and an admin store
 * in localStorage (see services/local/storage.ts).
 */
export interface Database {
  version: 3;
  users: UserRecord[];
  transactions: Transaction[];
  settings: EarningSettings;
  redemption: RedemptionSettings;
  milestones: Milestone[];
  /** Count of successfully registered customer accounts (never decreases). */
  memberSeq: number;
}

/**
 * What the API returns to the signed-in user (GET /api/snapshot).
 * Scoped by role:
 *   - signed out: settings + redemption only, everything else empty
 *   - customer:   only their own user, transactions and milestones
 *   - staff:      all customers, all transactions, all milestones
 */
export interface Snapshot {
  me: User | null;
  users: User[];
  transactions: Transaction[];
  milestones: Milestone[];
  settings: EarningSettings;
  redemption: RedemptionSettings;
  /** Registered customer accounts so far (staff only; 0 for customers). */
  memberSeq: number;
  /** Store-wide completed purchases, used by the lucky-customer counter. */
  totalOrders: number;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: 'milk' | 'fruit' | 'yakult';
  note: string;
}

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  message?: string;
}
