import { ADMIN_KEY, BRANCHES, CUSTOMER_KEY, DUPLICATE_SALE_WINDOW_MS, MAX_PURCHASE, RESERVED_USERNAMES, SESSION_KEY, branchName, isBranchId } from '../../lib/constants';
import { computeEarning, validateSettings } from '../../lib/earning';
import { assignMilestone, redemptionsToday, rewardStatus, validateRedemption } from '../../lib/rewards';
import type { Database, RedemptionSettings, Result, Snapshot, Transaction, User, UserRecord } from '../../lib/types';
import { formatPoints, generateRefCode, roundPts, sleep, uid } from '../../lib/utils';
import type { LoyaltyApi } from '../api';
import { exclusive } from './mutex';
import { burnVerification, hashPassword, needsRehash, verifyPassword } from './security';
import { loadDatabase, loadSession, resetDatabase, saveDatabase, saveSession } from './storage';
import { clearFailures, lockSecondsLeft, recordFailure } from './throttle';

const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-\s]{7,20}$/;
const LATENCY = 450;
const SIGNUP_KEY = '__signup';
const SAVE_ERROR = 'Could not save your changes. Free up browser storage and try again.';

const fail = (error: string) => ({ ok: false as const, error });

const toPublic = ({ password: _password, ...user }: UserRecord): User => user;

const clean = (value: string, max: number): string =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const lockMessage = (seconds: number): string =>
  seconds >= 60 ? `Too many attempts. Try again in ${Math.ceil(seconds / 60)} min.` : `Too many attempts. Try again in ${seconds}s.`;

export function createLocalApi(): LoyaltyApi {
  const read = (): Database => loadDatabase();
  const commit = (next: Database): boolean => saveDatabase(next);

  const actor = (): UserRecord | null => {
    const id = loadSession();
    return id ? (read().users.find((u) => u.id === id) ?? null) : null;
  };

  const staffActor = (): UserRecord | null => {
    const a = actor();
    return a?.role === 'admin' ? a : null;
  };

  const validBranch = (id: string) => BRANCHES.some((b) => b.id === id);

  const ownerActor = (): UserRecord | null => {
    const a = staffActor();
    return a && !a.branchId ? a : null;
  };

  const servingError = (staff: UserRecord, customer: UserRecord, branchId: string): string | null => {
    if (customer.branchId === branchId) return null;
    if (staff.branchId) return 'That customer belongs to another branch.';
    return `${customer.name} is a member of ${branchName(customer.branchId)}. Switch to that branch to serve them.`;
  };

  const replaceUser = (current: Database, updated: UserRecord) => current.users.map((u) => (u.id === updated.id ? updated : u));

  const isDuplicateSale = (current: Database, userId: string, amount: number, branchId: string, description: string, staff: string, now: number) =>
    current.transactions.some(
      (t) =>
        t.type === 'purchase' &&
        t.userId === userId &&
        t.amount === amount &&
        t.branch === branchId &&
        t.staff === staff &&
        t.description === description &&
        now - new Date(t.createdAt).getTime() < DUPLICATE_SALE_WINDOW_MS,
    );

  const api: LoyaltyApi = {
    async login(username, password) {
      await sleep(LATENCY);
      const uname = clean(username, 40).toLowerCase();
      if (!uname || !password || password.length > 128) return fail('Incorrect username or password.');
      const locked = lockSecondsLeft(uname);
      if (locked > 0) return fail(lockMessage(locked));

      const current = read();
      const user = current.users.find((u) => u.username === uname);
      if (!user) {
        await burnVerification(password);
        recordFailure(uname);
        return fail('Incorrect username or password.');
      }
      const valid = await verifyPassword(password, user.password);
      if (!valid) {
        recordFailure(uname);
        const remaining = lockSecondsLeft(uname);
        return fail(remaining > 0 ? lockMessage(remaining) : 'Incorrect username or password.');
      }
      clearFailures(uname);
      let account = user;
      if (needsRehash(user.password)) {
        account = { ...user, password: await hashPassword(password) };
        const latest = read();
        commit({ ...latest, users: replaceUser(latest, account) });
      }
      saveSession(account.id);
      return { ok: true, data: toPublic(account) };
    },

    async register(input) {
      await sleep(LATENCY);
      const signupLock = lockSecondsLeft(SIGNUP_KEY);
      if (signupLock > 0) return fail(lockMessage(signupLock));
      const name = clean(input.name, 60);
      const username = input.username.trim().toLowerCase();
      const email = clean(input.email, 120);
      if (name.length < 2) return fail('Please enter your full name.');
      if (!USERNAME_RE.test(username)) return fail('Username: 3–20 lowercase letters, numbers, . or _');
      if (RESERVED_USERNAMES.includes(username)) return fail('That username is not available.');
      if (!EMAIL_RE.test(email)) return fail('Please enter a valid email.');
      if (input.password.length < 6) return fail('Password must be at least 6 characters.');
      if (input.password.length > 128) return fail('Password must be 128 characters or fewer.');
      const current = read();
      if (current.users.some((u) => u.username === username)) return fail('That username is already taken.');
      if (current.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return fail('An account with that email already exists.');

      const branchId = isBranchId(input.branchId) ? input.branchId : BRANCHES[0].id;
      const memberNo = current.memberSeq + 1;
      const joinedAt = new Date().toISOString();
      const user: UserRecord = {
        id: uid('usr'),
        role: 'customer',
        name,
        username,
        password: await hashPassword(input.password),
        email,
        phone: '',
        favoriteDrink: '',
        joinedAt,
        branchId,
        points: 0,
        totalEarned: 0,
        totalSpent: 0,
        spendCarry: 0,
        totalRedeemed: 0,
        memberNo,
      };
      const latest = read();
      if (latest.users.some((u) => u.username === username || u.email.toLowerCase() === email.toLowerCase())) {
        return fail('That username is already taken.');
      }
      const seq = Math.max(latest.memberSeq + 1, memberNo);
      const registered: UserRecord = { ...user, memberNo: seq };
      const milestone = assignMilestone(seq, registered.id, latest.milestones, joinedAt);
      const saved = commit({
        ...latest,
        users: [...latest.users, registered],
        memberSeq: seq,
        milestones: milestone ? [...latest.milestones, milestone] : latest.milestones,
      });
      if (!saved) return fail(SAVE_ERROR);
      recordFailure(SIGNUP_KEY);
      saveSession(registered.id);
      return { ok: true, data: { user: toPublic(registered), milestone } };
    },

    async logout() {
      saveSession(null);
    },

    async getSnapshot(): Promise<Snapshot> {
      const current = read();
      const me = actor();
      const totalOrders = current.transactions.filter((t) => t.type === 'purchase').length;
      const base = { settings: current.settings, redemption: current.redemption, totalOrders };
      if (!me) return { ...base, me: null, users: [], transactions: [], milestones: [], memberSeq: 0 };
      if (me.role === 'admin' && me.branchId) {
        const mine = current.users.filter((u) => u.role === 'customer' && u.branchId === me.branchId);
        const ids = new Set(mine.map((u) => u.id));
        const transactions = current.transactions.filter((t) => ids.has(t.userId));
        return {
          ...base,
          totalOrders: transactions.filter((t) => t.type === 'purchase').length,
          me: toPublic(me),
          users: [toPublic(me), ...mine.map(toPublic)],
          transactions,
          milestones: [],
          memberSeq: mine.length,
        };
      }
      if (me.role === 'admin') {
        return {
          ...base,
          me: toPublic(me),
          users: current.users.map(toPublic),
          transactions: current.transactions,
          milestones: current.milestones,
          memberSeq: current.memberSeq,
        };
      }
      return {
        ...base,
        me: toPublic(me),
        users: [toPublic(me)],
        transactions: current.transactions.filter((t) => t.userId === me.id),
        milestones: current.milestones.filter((m) => m.userId === me.id),
        memberSeq: 0,
      };
    },

    async updateProfile(input) {
      await sleep(LATENCY);
      const me = actor();
      if (!me) return fail('Please sign in again.');
      const name = clean(input.name, 60);
      const email = clean(input.email, 120);
      const phone = clean(input.phone, 20);
      if (name.length < 2) return fail('Please enter your full name.');
      if (!EMAIL_RE.test(email)) return fail('Please enter a valid email.');
      if (phone && !PHONE_RE.test(phone)) return fail('Please enter a valid mobile number.');
      const current = read();
      if (current.users.some((u) => u.id !== me.id && u.email.toLowerCase() === email.toLowerCase())) return fail('Another account already uses that email.');
      const updated: UserRecord = {
        ...me,
        name,
        email,
        phone,
        favoriteDrink: clean(input.favoriteDrink, 60),
      };
      if (!commit({ ...current, users: replaceUser(current, updated) })) return fail(SAVE_ERROR);
      return { ok: true, data: toPublic(updated) };
    },

    async acknowledgeMilestone(id) {
      const me = actor();
      if (!me) return;
      const current = read();
      commit({
        ...current,
        milestones: current.milestones.map((m) => (m.id === id && m.userId === me.id ? { ...m, celebrated: true } : m)),
      });
    },

    async recordPurchase({ customerId, amount, description, branchId }) {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Only staff can record purchases and add points.');
      const branch = staff.branchId ?? branchId;
      if (!validBranch(branch)) return fail('Choose a valid branch first.');
      if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) return fail('Enter the purchase total in whole pesos.');
      if (amount > MAX_PURCHASE) return fail(`That looks too large (max ₱${MAX_PURCHASE.toLocaleString('en-PH')}).`);

      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');
      const blocked = servingError(staff, user, branch);
      if (blocked) return fail(blocked);

      const now = new Date();
      const note = clean(description, 200) || 'In-store purchase';
      if (isDuplicateSale(current, user.id, amount, branch, note, staff.username, now.getTime())) {
        return fail('This sale was just recorded. Wait a few seconds before adding the same sale again.');
      }
      const earn = computeEarning({
        userId: user.id,
        amount,
        carry: user.spendCarry,
        at: now,
        transactions: current.transactions,
        settings: current.settings,
      });
      const updated: UserRecord = {
        ...user,
        points: roundPts(user.points + earn.total),
        totalEarned: roundPts(user.totalEarned + earn.total),
        totalSpent: user.totalSpent + amount,
        spendCarry: earn.carryAfter,
      };
      const txn: Transaction = {
        id: uid('txn'),
        userId: user.id,
        type: 'purchase',
        points: earn.total,
        amount,
        basePoints: earn.basePoints,
        carryBefore: earn.carryBefore,
        carryAfter: earn.carryAfter,
        rate: earn.rate,
        bonuses: earn.bonuses,
        orderNumber: earn.orderNumber,
        description: note,
        createdAt: now.toISOString(),
        balanceAfter: updated.points,
        staff: staff.username,
        branch,
      };
      if (!commit({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] })) return fail(SAVE_ERROR);
      return { ok: true, data: txn };
    },

    async redeemReward({ customerId, rewardId, branchId }) {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Only staff can process redemptions.');
      const branch = staff.branchId ?? branchId;
      if (!validBranch(branch)) return fail('Choose a valid branch first.');
      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');
      const blocked = servingError(staff, user, branch);
      if (blocked) return fail(blocked);
      const reward = current.redemption.rewards.find((r) => r.id === rewardId);
      if (!reward) return fail('That reward no longer exists.');
      const now = new Date();
      const status = rewardStatus(user, reward, current.redemption, redemptionsToday(user.id, current.transactions, now));
      if (status.state === 'off') return fail('That reward is currently turned off.');
      if (status.state === 'belowMin') return fail(`Customers need at least ${current.redemption.minPoints} pts to redeem.`);
      if (status.state === 'short') return fail(`Not enough points: ${formatPoints(user.points)} pts, needs ${formatPoints(reward.points)}.`);
      if (status.state === 'limit') return fail(`Daily limit reached (${current.redemption.maxPerDay} per customer per day).`);

      const codes = new Set(current.transactions.map((t) => t.refCode).filter((c): c is string => !!c));
      const refCode = generateRefCode('R', codes);
      const updated: UserRecord = {
        ...user,
        points: roundPts(user.points - reward.points),
        totalRedeemed: roundPts(user.totalRedeemed + reward.points),
      };
      const txn: Transaction = {
        id: uid('txn'),
        userId: user.id,
        type: 'redeem',
        points: -reward.points,
        description: reward.name,
        rewardId: reward.id,
        rewardName: reward.name,
        rewardValue: reward.value,
        refCode,
        createdAt: now.toISOString(),
        balanceAfter: updated.points,
        staff: staff.username,
        branch,
      };
      if (!commit({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] })) return fail(SAVE_ERROR);
      return { ok: true, data: txn };
    },

    async adjustPoints({ customerId, delta, reason, branchId }) {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Staff access only.');
      const branch = staff.branchId ?? branchId;
      if (!validBranch(branch)) return fail('Choose a valid branch first.');
      if (!Number.isFinite(delta) || delta === 0 || roundPts(delta) !== delta) return fail('Enter points with at most 2 decimals, e.g. 1.25.');
      if (Math.abs(delta) > 10000) return fail('That adjustment is too large.');
      const note = clean(reason, 200);
      if (note.length < 3) return fail('Please add a short reason.');
      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');
      const blocked = servingError(staff, user, branch);
      if (blocked) return fail(blocked);
      if (roundPts(user.points + delta) < 0) return fail(`Cannot deduct more than the ${formatPoints(user.points)} pt balance.`);

      const updated: UserRecord = {
        ...user,
        points: roundPts(user.points + delta),
        totalEarned: delta > 0 ? roundPts(user.totalEarned + delta) : user.totalEarned,
      };
      const txn: Transaction = {
        id: uid('txn'),
        userId: user.id,
        type: delta > 0 ? 'admin_add' : 'admin_deduct',
        points: delta,
        description: note,
        staff: staff.username,
        branch,
        createdAt: new Date().toISOString(),
        balanceAfter: updated.points,
      };
      if (!commit({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] })) return fail(SAVE_ERROR);
      return { ok: true, data: txn };
    },

    async updateEarningSettings(next) {
      await sleep(LATENCY);
      if (!ownerActor()) return fail('Only the owner account can change earning rules.');
      const error = validateSettings(next);
      if (error) return fail(error);
      const current = read();
      const maxCarry = (next.pesosPerPoint - 1) / 100;
      const users = current.users.map((u) => (u.spendCarry > maxCarry ? { ...u, spendCarry: maxCarry } : u));
      if (!commit({ ...current, users, settings: next })) return fail(SAVE_ERROR);
      return { ok: true, data: next };
    },

    async updateRedemptionSettings(next) {
      await sleep(LATENCY);
      if (!ownerActor()) return fail('Only the owner account can change reward settings.');
      const normalized: RedemptionSettings = {
        ...next,
        rewards: next.rewards.map((r) => ({ ...r, name: clean(r.name, 60), description: clean(r.description, 200) })),
      };
      const error = validateRedemption(normalized);
      if (error) return fail(error);
      if (!commit({ ...read(), redemption: normalized })) return fail(SAVE_ERROR);
      return { ok: true, data: normalized };
    },

    async markMilestonesSeen() {
      if (!ownerActor()) return;
      const current = read();
      commit({ ...current, milestones: current.milestones.map((m) => ({ ...m, staffSeen: true })) });
    },

    async addSampleCustomers(count): Promise<Result<number>> {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Staff access only.');
      if (!Number.isInteger(count) || count < 1 || count > 200) return fail('Choose 1–200 sample customers.');
      const current = read();
      const users = [...current.users];
      const milestones = [...current.milestones];
      let seq = current.memberSeq;
      for (let i = 0; i < count; i++) {
        seq += 1;
        const tag = String(seq).padStart(3, '0');
        let username = `guest${tag}`;
        while (users.some((u) => u.username === username)) username += 'x';
        const joinedAt = new Date().toISOString();
        const user: UserRecord = {
          id: uid('usr'),
          role: 'customer',
          name: `Sample Guest ${tag}`,
          username,
          password: 'demo123',
          email: `${username}@sample.local`,
          phone: '',
          favoriteDrink: '',
          joinedAt,
          branchId: staff.branchId ?? BRANCHES[i % BRANCHES.length].id,
          points: 0,
          totalEarned: 0,
          totalSpent: 0,
          spendCarry: 0,
          totalRedeemed: 0,
          memberNo: seq,
        };
        users.push(user);
        const m = assignMilestone(seq, user.id, milestones, joinedAt);
        if (m) milestones.push(m);
      }
      if (!commit({ ...current, users, milestones, memberSeq: seq })) return fail(SAVE_ERROR);
      return { ok: true, data: count };
    },

    async createStaff(input) {
      await sleep(LATENCY);
      if (!ownerActor()) return fail('Only the owner account can manage staff.');
      const name = clean(input.name, 60);
      const username = input.username.trim().toLowerCase();
      if (name.length < 2) return fail('Please enter the full name.');
      if (!USERNAME_RE.test(username)) return fail('Username: 3–20 lowercase letters, numbers, . or _');
      if (RESERVED_USERNAMES.includes(username)) return fail('That username is not available.');
      if (!isBranchId(input.branchId)) return fail('Choose a branch.');
      if (input.password.length < 6 || input.password.length > 128) return fail('Password must be 6–128 characters.');
      const password = await hashPassword(input.password);
      const current = read();
      if (current.users.some((u) => u.username === username)) return fail('That username is already taken.');
      const user: UserRecord = {
        id: uid('usr'),
        role: 'admin',
        name,
        username,
        password,
        email: `${username}@staff.local`,
        phone: '',
        favoriteDrink: '',
        joinedAt: new Date().toISOString(),
        branchId: input.branchId,
        points: 0,
        totalEarned: 0,
        totalSpent: 0,
        spendCarry: 0,
        totalRedeemed: 0,
      };
      if (!commit({ ...current, users: [user, ...current.users] })) return fail(SAVE_ERROR);
      return { ok: true, data: toPublic(user) };
    },

    async resetStaffPassword({ staffId, password }) {
      await sleep(LATENCY);
      const owner = ownerActor();
      if (!owner) return fail('Only the owner account can manage staff.');
      if (password.length < 6 || password.length > 128) return fail('Password must be 6–128 characters.');
      const hashed = await hashPassword(password);
      const current = read();
      const target = current.users.find((u) => u.id === staffId);
      if (!target || target.role !== 'admin') return fail('Staff account not found.');
      if (target.id !== owner.id && !target.branchId) return fail('That account cannot be changed here.');
      clearFailures(target.username);
      if (!commit({ ...current, users: replaceUser(current, { ...target, password: hashed }) })) return fail(SAVE_ERROR);
      return { ok: true, data: undefined };
    },

    async removeStaff(staffId) {
      await sleep(LATENCY);
      const owner = ownerActor();
      if (!owner) return fail('Only the owner account can manage staff.');
      const current = read();
      const target = current.users.find((u) => u.id === staffId);
      if (!target || target.role !== 'admin' || !target.branchId) return fail('Branch admin not found.');
      if (!commit({ ...current, users: current.users.filter((u) => u.id !== staffId) })) return fail(SAVE_ERROR);
      return { ok: true, data: undefined };
    },

    async resetDemo() {
      resetDatabase();
      saveSession(null);
    },

    subscribe(onChange) {
      const handler = (e: StorageEvent) => {
        if (e.key === CUSTOMER_KEY || e.key === ADMIN_KEY || e.key === SESSION_KEY) onChange();
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };

  const serialized = [
    'register',
    'updateProfile',
    'recordPurchase',
    'redeemReward',
    'adjustPoints',
    'updateEarningSettings',
    'updateRedemptionSettings',
    'addSampleCustomers',
    'createStaff',
    'resetStaffPassword',
    'removeStaff',
  ] as const;
  const target = api as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  for (const key of serialized) {
    const original = target[key].bind(api);
    target[key] = (...args) => exclusive(() => original(...args));
  }
  return api;
}
