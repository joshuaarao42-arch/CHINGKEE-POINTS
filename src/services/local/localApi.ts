/**
 * Demo backend that runs entirely in the browser (localStorage).
 *
 * It behaves the way the real server should — role checks, server-side point
 * calculation, scoped reads, no passwords in responses — so it doubles as the
 * reference implementation for the backend team. It is NOT secure: anyone can
 * edit localStorage. See docs/SECURITY.md.
 */
import { ADMIN_KEY, BRANCHES, CUSTOMER_KEY, MAX_PURCHASE } from '../../lib/constants';
import { computeEarning, validateSettings } from '../../lib/earning';
import { assignMilestone, redemptionsToday, rewardStatus, validateRedemption } from '../../lib/rewards';
import type { Database, RedemptionSettings, Result, Snapshot, Transaction, User, UserRecord } from '../../lib/types';
import { formatPoints, generateRefCode, roundPts, sleep, uid } from '../../lib/utils';
import type { LoyaltyApi } from '../api';
import { loadDatabase, loadSession, resetDatabase, saveDatabase, saveSession } from './storage';

const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Small artificial delay so loading states are visible in the demo. */
const LATENCY = 450;

const fail = (error: string) => ({ ok: false as const, error });

/** Strip the password before anything leaves the "server". */
const toPublic = ({ password: _password, ...user }: UserRecord): User => user;

export function createLocalApi(): LoyaltyApi {
  // Always read fresh from storage so other tabs' changes are respected.
  const read = (): Database => loadDatabase();
  const write = (next: Database) => saveDatabase(next);
  const actor = (): UserRecord | null => {
    const id = loadSession();
    return id ? (read().users.find((u) => u.id === id) ?? null) : null;
  };
  const staffActor = (): UserRecord | null => {
    const a = actor();
    return a?.role === 'admin' ? a : null;
  };
  const validBranch = (id: string) => BRANCHES.some((b) => b.id === id);

  const replaceUser = (current: Database, updated: UserRecord) => current.users.map((u) => (u.id === updated.id ? updated : u));

  return {
    async login(username, password) {
      await sleep(LATENCY);
      const uname = username.trim().toLowerCase();
      const user = read().users.find((u) => u.username === uname);
      // Same message for unknown user and wrong password (no account enumeration).
      if (!user || user.password !== password) return fail('Incorrect username or password.');
      saveSession(user.id);
      return { ok: true, data: toPublic(user) };
    },

    async register(input) {
      await sleep(LATENCY);
      const name = input.name.trim();
      const username = input.username.trim().toLowerCase();
      const email = input.email.trim();
      if (name.length < 2) return fail('Please enter your full name.');
      if (!USERNAME_RE.test(username)) return fail('Username: 3–20 lowercase letters, numbers, . or _');
      if (!EMAIL_RE.test(email)) return fail('Please enter a valid email.');
      if (input.password.length < 6) return fail('Password must be at least 6 characters.');
      const current = read();
      if (current.users.some((u) => u.username === username)) return fail('That username is already taken.');
      if (current.users.some((u) => u.email.toLowerCase() === email.toLowerCase()))
        return fail('An account with that email already exists.');

      // Only successfully created customer accounts get a member number.
      // Server: allocate memberNo inside the same DB transaction as the insert.
      const memberNo = current.memberSeq + 1;
      const joinedAt = new Date().toISOString();
      const user: UserRecord = {
        id: uid('usr'),
        role: 'customer', // self-registration can never create staff
        name,
        username,
        password: input.password,
        email,
        phone: '',
        favoriteDrink: '',
        joinedAt,
        points: 0,
        totalEarned: 0,
        totalSpent: 0,
        spendCarry: 0,
        totalRedeemed: 0,
        memberNo,
      };
      const milestone = assignMilestone(memberNo, user.id, current.milestones, joinedAt);
      write({
        ...current,
        users: [...current.users, user],
        memberSeq: memberNo,
        milestones: milestone ? [...current.milestones, milestone] : current.milestones,
      });
      saveSession(user.id);
      return { ok: true, data: { user: toPublic(user), milestone } };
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
      // Customers only ever receive their own data.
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
      const name = input.name.trim();
      const email = input.email.trim();
      if (name.length < 2) return fail('Please enter your full name.');
      if (!EMAIL_RE.test(email)) return fail('Please enter a valid email.');
      const current = read();
      if (current.users.some((u) => u.id !== me.id && u.email.toLowerCase() === email.toLowerCase()))
        return fail('Another account already uses that email.');
      // Only profile fields — never points, role, username or balances.
      const updated: UserRecord = {
        ...me,
        name,
        email,
        phone: input.phone.trim().slice(0, 20),
        favoriteDrink: input.favoriteDrink.trim().slice(0, 60),
      };
      write({ ...current, users: replaceUser(current, updated) });
      return { ok: true, data: toPublic(updated) };
    },

    async acknowledgeMilestone(id) {
      const me = actor();
      if (!me) return;
      const current = read();
      write({
        ...current,
        milestones: current.milestones.map((m) => (m.id === id && m.userId === me.id ? { ...m, celebrated: true } : m)),
      });
    },

    async recordPurchase({ customerId, amount, description, branchId }) {
      await sleep(LATENCY);
      // Customers can never add points to their own account — only staff record purchases.
      const staff = staffActor();
      if (!staff) return fail('Only staff can record purchases and add points.');
      if (!validBranch(branchId)) return fail('Choose a valid branch first.');
      if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0)
        return fail('Enter the purchase total in whole pesos.');
      if (amount > MAX_PURCHASE) return fail(`That looks too large (max ₱${MAX_PURCHASE.toLocaleString('en-PH')}).`);

      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');

      const now = new Date();
      // Points are calculated here from the amount — never sent by the client.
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
        description: description.trim().slice(0, 200) || 'In-store purchase',
        createdAt: now.toISOString(),
        balanceAfter: updated.points,
        staff: staff.username,
        branch: branchId,
      };
      write({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] });
      return { ok: true, data: txn };
    },

    async redeemReward({ customerId, rewardId, branchId }) {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Only staff can process redemptions.');
      if (!validBranch(branchId)) return fail('Choose a valid branch first.');
      // Re-checked against the latest data at the moment of confirmation.
      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');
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
        branch: branchId,
      };
      write({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] });
      return { ok: true, data: txn };
    },

    async adjustPoints({ customerId, delta, reason, branchId }) {
      await sleep(LATENCY);
      const staff = staffActor();
      if (!staff) return fail('Staff access only.');
      if (!validBranch(branchId)) return fail('Choose a valid branch first.');
      if (!Number.isFinite(delta) || delta === 0 || roundPts(delta) !== delta) return fail('Enter points with at most 2 decimals, e.g. 1.25.');
      if (Math.abs(delta) > 10000) return fail('That adjustment is too large.');
      if (reason.trim().length < 3) return fail('Please add a short reason.');
      const current = read();
      const user = current.users.find((u) => u.id === customerId);
      if (!user || user.role !== 'customer') return fail('Customer not found.');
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
        description: reason.trim().slice(0, 200),
        staff: staff.username,
        branch: branchId,
        createdAt: new Date().toISOString(),
        balanceAfter: updated.points,
      };
      write({ ...current, users: replaceUser(current, updated), transactions: [txn, ...current.transactions] });
      return { ok: true, data: txn };
    },

    async updateEarningSettings(next) {
      await sleep(LATENCY);
      if (!staffActor()) return fail('Staff access only.');
      const error = validateSettings(next);
      if (error) return fail(error);
      const current = read();
      // Carry is always worth < 0.01 pt at the current rate; clamp it if the rate dropped.
      const maxCarry = (next.pesosPerPoint - 1) / 100;
      const users = current.users.map((u) => (u.spendCarry > maxCarry ? { ...u, spendCarry: maxCarry } : u));
      write({ ...current, users, settings: next });
      return { ok: true, data: next };
    },

    async updateRedemptionSettings(next) {
      await sleep(LATENCY);
      if (!staffActor()) return fail('Staff access only.');
      const clean: RedemptionSettings = {
        ...next,
        rewards: next.rewards.map((r) => ({ ...r, name: r.name.trim(), description: r.description.trim() })),
      };
      const error = validateRedemption(clean);
      if (error) return fail(error);
      write({ ...read(), redemption: clean });
      return { ok: true, data: clean };
    },

    async markMilestonesSeen() {
      if (!staffActor()) return;
      const current = read();
      write({ ...current, milestones: current.milestones.map((m) => ({ ...m, staffSeen: true })) });
    },

    /* ── Demo only ── */

    async addSampleCustomers(count): Promise<Result<number>> {
      await sleep(LATENCY);
      if (!staffActor()) return fail('Staff access only.');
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
      write({ ...current, users, milestones, memberSeq: seq });
      return { ok: true, data: count };
    },

    async resetDemo() {
      resetDatabase();
      saveSession(null);
    },

    subscribe(onChange) {
      // Another tab changed the data.
      const handler = (e: StorageEvent) => {
        if (e.key === CUSTOMER_KEY || e.key === ADMIN_KEY) onChange();
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };
}
