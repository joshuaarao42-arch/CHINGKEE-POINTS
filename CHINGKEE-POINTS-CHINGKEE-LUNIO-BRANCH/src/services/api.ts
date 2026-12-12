/**
 * LoyaltyApi — the ONE boundary between the UI and the backend.
 *
 * Every screen talks to the backend only through this interface (via
 * `useApp()` in context/AppContext.tsx). There are two implementations:
 *
 *   services/local/localApi.ts  → demo backend in localStorage (default)
 *   services/http/httpApi.ts    → real backend over HTTP (to be finished by the backend team)
 *
 * Pick one with VITE_API_MODE=local | http (see .env.example).
 *
 * Rules for any implementation (see docs/API.md and docs/SECURITY.md):
 *  - Identity comes from the session (cookie/token), NEVER from the request body.
 *  - Staff-only methods must reject non-staff sessions on the server.
 *  - Points are always calculated on the server from the peso amount
 *    (lib/earning.ts) — the client never sends a points number for a sale.
 *  - Errors are returned as { ok: false, error } with a human-readable message.
 */
import type {
  EarningSettings,
  Milestone,
  MilestoneId,
  RedemptionSettings,
  Result,
  Snapshot,
  Transaction,
  User,
} from '../lib/types';

export interface RegisterInput {
  name: string;
  username: string;
  password: string;
  email: string;
  branchId?: string;
}

export interface StaffInput {
  name: string;
  username: string;
  password: string;
  branchId: string;
}

export interface ProfileInput {
  name: string;
  email: string;
  phone: string;
  favoriteDrink: string;
}

export interface PurchaseInput {
  customerId: string;
  /** Completed purchase total, whole pesos. */
  amount: number;
  description: string;
  /** Branch where the sale happened (staff device setting). */
  branchId: string;
}

export interface RedeemInput {
  customerId: string;
  rewardId: string;
  branchId: string;
}

export interface AdjustInput {
  customerId: string;
  /** Signed points change for corrections only, e.g. -3 or +5. */
  delta: number;
  reason: string;
  branchId: string;
}

export interface LoyaltyApi {
  /* ── Session ─────────────────────────────── POST /api/auth/* ── */
  /** POST /api/auth/login */
  login(username: string, password: string): Promise<Result<User>>;
  /** POST /api/auth/register — creates a CUSTOMER account; assigns member no. + milestone. */
  register(input: RegisterInput): Promise<Result<{ user: User; milestone: Milestone | null }>>;
  /** POST /api/auth/logout */
  logout(): Promise<void>;

  /* ── Reads ──────────────────────────────────────────────────── */
  /** GET /api/snapshot — everything the signed-in user may see, scoped by role. */
  getSnapshot(): Promise<Snapshot>;

  /* ── Customer (self) ────────────────────────────────────────── */
  /** PATCH /api/me — the signed-in user edits their OWN profile only. */
  updateProfile(input: ProfileInput): Promise<Result<User>>;
  /** POST /api/me/milestones/:id/ack — customer dismisses their celebration. */
  acknowledgeMilestone(id: MilestoneId): Promise<void>;

  /* ── Staff only ─────────────────────────────────────────────── */
  /** POST /api/purchases — points are calculated server-side from `amount`. */
  recordPurchase(input: PurchaseInput): Promise<Result<Transaction>>;
  /** POST /api/redemptions — server re-checks balance, minimum and daily limit, deducts, issues refCode. */
  redeemReward(input: RedeemInput): Promise<Result<Transaction>>;
  /** POST /api/adjustments — manual correction with a required reason (audit-logged). */
  adjustPoints(input: AdjustInput): Promise<Result<Transaction>>;
  /** PUT /api/settings/earning */
  updateEarningSettings(next: EarningSettings): Promise<Result<EarningSettings>>;
  /** PUT /api/settings/redemption */
  updateRedemptionSettings(next: RedemptionSettings): Promise<Result<RedemptionSettings>>;
  /** POST /api/milestones/seen — staff dismiss the dashboard notice. */
  markMilestonesSeen(): Promise<void>;

  createStaff(input: StaffInput): Promise<Result<User>>;
  resetStaffPassword(input: { staffId: string; password: string }): Promise<Result>;
  removeStaff(staffId: string): Promise<Result>;

  /* ── Demo only (do NOT implement on a production server) ──── */
  addSampleCustomers?(count: number): Promise<Result<number>>;
  resetDemo?(): Promise<void>;

  /** Optional push of external changes (other tab, websocket, polling). Returns unsubscribe. */
  subscribe?(onChange: () => void): () => void;
}
