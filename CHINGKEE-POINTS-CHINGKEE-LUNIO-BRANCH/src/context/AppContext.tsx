/**
 * React state for the app. This file holds NO business rules — it calls the
 * backend through `api` (services/index.ts), then refreshes the role-scoped
 * snapshot. Swap the backend by changing VITE_API_MODE; screens don't change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BRANCHES, BRANCH_KEY, isBranchId, type Branch } from '../lib/constants';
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
import { IS_DEMO, api, type ProfileInput, type RegisterInput, type StaffInput } from '../services';

export type { ProfileInput, RegisterInput };

interface AppApi {
  /** Role-scoped data from the backend (customers only see their own). */
  db: Snapshot;
  /** False until the first snapshot has loaded. */
  ready: boolean;
  settings: EarningSettings;
  redemption: RedemptionSettings;
  currentUser: User | null;
  login: (username: string, password: string) => Promise<Result<User>>;
  /** Creates a customer account; member numbers and milestones are assigned by the backend. */
  register: (input: RegisterInput) => Promise<Result<{ user: User; milestone: Milestone | null }>>;
  logout: () => Promise<void>;
  /** Staff-only: records a COMPLETED purchase at this device's branch; points are calculated by the backend. */
  recordPurchase: (customerId: string, amount: number, description: string) => Promise<Result<Transaction>>;
  /** Staff-only manual correction (not used for normal sales). */
  adjustPoints: (customerId: string, delta: number, reason: string) => Promise<Result<Transaction>>;
  /** Staff-only: redeems a reward; its points are deducted by the backend. */
  redeemReward: (customerId: string, rewardId: string) => Promise<Result<Transaction>>;
  /** The signed-in user edits their own profile. */
  updateProfile: (input: ProfileInput) => Promise<Result<User>>;
  updateSettings: (next: EarningSettings) => Promise<Result<EarningSettings>>;
  updateRedemption: (next: RedemptionSettings) => Promise<Result<RedemptionSettings>>;
  acknowledgeMilestone: (id: MilestoneId) => void;
  markMilestonesSeen: () => void;
  createStaff: (input: StaffInput) => Promise<Result<User>>;
  resetStaffPassword: (staffId: string, password: string) => Promise<Result>;
  removeStaff: (staffId: string) => Promise<Result>;
  /** Branch this staff device records transactions for (device preference). */
  branch: string;
  setBranch: (id: string) => void;
  branches: ReadonlyArray<Branch>;
  branchLocked: boolean;
  isOwner: boolean;
  /** Demo-only tools; undefined when talking to a real backend. */
  addSampleCustomers?: (count: number) => Promise<Result<number>>;
  resetDemo?: () => Promise<void>;
  transactionsFor: (userId: string) => Transaction[];
}

const AppContext = createContext<AppApi | null>(null);

const EMPTY: Snapshot = {
  me: null,
  users: [],
  transactions: [],
  milestones: [],
  settings: { pesosPerPoint: 100, rules: [] },
  redemption: { minPoints: 10, maxPerDay: 1, rewards: [] },
  memberSeq: 0,
  totalOrders: 0,
};

const loadBranch = (): string => {
  try {
    const saved = localStorage.getItem(BRANCH_KEY);
    if (saved && BRANCHES.some((b) => b.id === saved)) return saved;
  } catch {
    // ignore
  }
  return BRANCHES[0].id;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Snapshot>(EMPTY);
  const [ready, setReady] = useState(false);
  const [branch, setBranchState] = useState<string>(loadBranch);

  const lockedBranch = db.me?.role === 'admin' && isBranchId(db.me.branchId) ? db.me.branchId : null;
  const activeBranch = lockedBranch ?? branch;
  const branches = useMemo<ReadonlyArray<Branch>>(() => (lockedBranch ? BRANCHES.filter((b) => b.id === lockedBranch) : BRANCHES), [lockedBranch]);

  const refresh = useCallback(async () => {
    setDb(await api.getSnapshot());
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
    return api.subscribe?.(() => void refresh());
  }, [refresh]);

  /** Run a backend call, then reload the snapshot so every screen is current. */
  const run = useCallback(
    async <T,>(call: () => Promise<T>): Promise<T> => {
      const result = await call();
      await refresh();
      return result;
    },
    [refresh],
  );

  const setBranch = useCallback((id: string) => {
    if (!BRANCHES.some((b) => b.id === id)) return;
    setBranchState(id);
    try {
      localStorage.setItem(BRANCH_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<AppApi>(
    () => ({
      db,
      ready,
      settings: db.settings,
      redemption: db.redemption,
      currentUser: db.me,
      login: (u, p) => run(() => api.login(u, p)),
      register: (input) => run(() => api.register(input)),
      logout: () => run(() => api.logout()),
      recordPurchase: (customerId, amount, description) =>
        run(() => api.recordPurchase({ customerId, amount, description, branchId: activeBranch })),
      adjustPoints: (customerId, delta, reason) => run(() => api.adjustPoints({ customerId, delta, reason, branchId: activeBranch })),
      redeemReward: (customerId, rewardId) => run(() => api.redeemReward({ customerId, rewardId, branchId: activeBranch })),
      updateProfile: (input) => run(() => api.updateProfile(input)),
      updateSettings: (next) => run(() => api.updateEarningSettings(next)),
      updateRedemption: (next) => run(() => api.updateRedemptionSettings(next)),
      acknowledgeMilestone: (id) => void run(() => api.acknowledgeMilestone(id)),
      markMilestonesSeen: () => void run(() => api.markMilestonesSeen()),
      createStaff: (input) => run(() => api.createStaff(input)),
      resetStaffPassword: (staffId, password) => run(() => api.resetStaffPassword({ staffId, password })),
      removeStaff: (staffId) => run(() => api.removeStaff(staffId)),
      branch: activeBranch,
      setBranch,
      branches,
      branchLocked: lockedBranch !== null,
      isOwner: db.me?.role === 'admin' && lockedBranch === null,
      addSampleCustomers: IS_DEMO && api.addSampleCustomers ? (n) => run(() => api.addSampleCustomers!(n)) : undefined,
      resetDemo: IS_DEMO && api.resetDemo ? () => run(() => api.resetDemo!()) : undefined,
      transactionsFor: (userId) => db.transactions.filter((t) => t.userId === userId),
    }),
    [db, ready, run, activeBranch, setBranch, branches, lockedBranch],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppApi {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
