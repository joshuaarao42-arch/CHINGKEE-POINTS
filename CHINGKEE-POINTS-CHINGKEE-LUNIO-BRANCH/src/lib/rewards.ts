/**
 * Redemption rules — conservative by design.
 *
 * With the default earning rate (₱100 = 1 pt) a customer has to spend ₱1,000
 * before they can redeem anything, and the default rewards give back roughly
 * 2–3% of what they spent (at retail value; the shop's actual cost for a free
 * add-on or drink is lower still). Staff can tune every value in Reward settings.
 */
import type { Milestone, MilestoneId, RedemptionSettings, RewardKind, RewardTier, Transaction, User } from './types';
import { roundPts } from './utils';

export const DEFAULT_REDEMPTION: RedemptionSettings = {
  minPoints: 10,
  maxPerDay: 1,
  rewards: [
    {
      id: 'rw_addon',
      name: 'Free add-on',
      description: 'Pearls, nata, grass jelly or cream cheese foam on any drink.',
      kind: 'addon',
      points: 10,
      value: 20,
      enabled: true,
    },
    {
      id: 'rw_upgrade',
      name: 'Free size upgrade',
      description: 'Regular to large on any milk tea.',
      kind: 'upgrade',
      points: 15,
      value: 25,
      enabled: true,
    },
    {
      id: 'rw_off40',
      name: '₱40 off',
      description: 'Discount on one drink. Cannot be combined with other promos.',
      kind: 'discount',
      points: 25,
      value: 40,
      enabled: true,
    },
    {
      id: 'rw_drink',
      name: 'Free regular milk tea',
      description: 'Any regular-size milk tea up to ₱120.',
      kind: 'drink',
      points: 40,
      value: 120,
      enabled: true,
    },
    {
      id: 'rw_off100',
      name: '₱100 off a ₱300+ order',
      description: 'Discount on a single order of ₱300 or more.',
      kind: 'discount',
      points: 70,
      value: 100,
      enabled: true,
    },
  ],
};

export const KIND_LABEL: Record<RewardKind, string> = {
  addon: 'Add-on',
  upgrade: 'Upgrade',
  discount: 'Discount',
  drink: 'Free drink',
};

/**
 * Share of spend returned to the customer by a reward, at retail value.
 * e.g. 40 pts × ₱100 = ₱4,000 spent for a ₱120 drink → 3%.
 */
export function returnRate(reward: Pick<RewardTier, 'points' | 'value'>, pesosPerPoint: number): number {
  const spend = reward.points * pesosPerPoint;
  return spend > 0 ? reward.value / spend : 0;
}

export type Health = 'safe' | 'watch' | 'risky';
/** ≤3% comfortable, ≤5% watch the margin, above that likely to hurt profit. */
export function rateHealth(rate: number): Health {
  if (rate <= 0.03) return 'safe';
  if (rate <= 0.05) return 'watch';
  return 'risky';
}

export function normalizeRedemption(saved: Partial<RedemptionSettings> | undefined): RedemptionSettings {
  if (!saved || !Array.isArray(saved.rewards)) return DEFAULT_REDEMPTION;
  return {
    minPoints: Number.isInteger(saved.minPoints) ? Number(saved.minPoints) : DEFAULT_REDEMPTION.minPoints,
    maxPerDay: Number.isInteger(saved.maxPerDay) ? Number(saved.maxPerDay) : DEFAULT_REDEMPTION.maxPerDay,
    rewards: saved.rewards,
  };
}

export function validateRedemption(s: RedemptionSettings): string | null {
  if (!Number.isInteger(s.minPoints) || s.minPoints < 1 || s.minPoints > 10000)
    return 'Minimum points to redeem must be 1–10,000.';
  if (!Number.isInteger(s.maxPerDay) || s.maxPerDay < 0 || s.maxPerDay > 20)
    return 'Redemptions per day must be 0–20 (0 = no limit).';
  if (s.rewards.length === 0) return 'Add at least one reward.';
  if (!s.rewards.some((r) => r.enabled)) return 'Turn on at least one reward.';
  if (s.rewards.length > 12) return 'Keep the catalog to 12 rewards or fewer.';
  const names = new Set<string>();
  for (const r of s.rewards) {
    const label = r.name.trim() || 'A reward';
    if (r.name.trim().length < 2) return 'Every reward needs a name.';
    if (names.has(r.name.trim().toLowerCase())) return `Two rewards are named “${r.name.trim()}”.`;
    names.add(r.name.trim().toLowerCase());
    if (!Number.isInteger(r.points) || r.points < 1 || r.points > 100000) return `${label}: points must be 1–100,000.`;
    if (r.points < s.minPoints) return `${label}: costs fewer points than the ${s.minPoints}-pt minimum.`;
    if (!Number.isInteger(r.value) || r.value < 0 || r.value > 100000) return `${label}: value must be ₱0–₱100,000.`;
  }
  return null;
}

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function redemptionsToday(userId: string, transactions: readonly Transaction[], at = new Date()): number {
  return transactions.filter((t) => t.type === 'redeem' && t.userId === userId && sameDay(new Date(t.createdAt), at)).length;
}

export type RewardStatus =
  | { state: 'available' }
  | { state: 'short'; need: number }
  | { state: 'belowMin'; need: number }
  | { state: 'limit' }
  | { state: 'off' };

/** Can this customer redeem this reward right now? */
export function rewardStatus(
  user: Pick<User, 'points'>,
  reward: RewardTier,
  settings: RedemptionSettings,
  usedToday: number,
): RewardStatus {
  if (!reward.enabled) return { state: 'off' };
  if (user.points < settings.minPoints) return { state: 'belowMin', need: roundPts(settings.minPoints - user.points) };
  if (user.points < reward.points) return { state: 'short', need: roundPts(reward.points - user.points) };
  if (settings.maxPerDay > 0 && usedToday >= settings.maxPerDay) return { state: 'limit' };
  return { state: 'available' };
}

export const sortedRewards = (s: RedemptionSettings) => [...s.rewards].sort((a, b) => a.points - b.points);

/* ── Customer milestones ─────────────────────────────────────────── */

export const MILESTONES: Record<MilestoneId, { memberNo: number; title: string; short: string; blurb: string }> = {
  first: {
    memberNo: 1,
    title: 'First Customer',
    short: 'No. 1',
    blurb: 'The very first customer to join the Tea Room loyalty card.',
  },
  hundredth: {
    memberNo: 100,
    title: '100th Customer',
    short: 'No. 100',
    blurb: 'The 100th customer to join the Tea Room loyalty card.',
  },
};

export const milestoneForNo = (memberNo: number): MilestoneId | null =>
  (Object.keys(MILESTONES) as MilestoneId[]).find((id) => MILESTONES[id].memberNo === memberNo) ?? null;

/**
 * Returns the milestone a newly registered member earns, or null.
 * Each milestone can only ever be assigned once.
 */
export function assignMilestone(
  memberNo: number,
  userId: string,
  existing: readonly Milestone[],
  at: string,
  seen = false,
): Milestone | null {
  const id = milestoneForNo(memberNo);
  if (!id || existing.some((m) => m.id === id)) return null;
  return { id, memberNo, userId, reachedAt: at, celebrated: seen, staffSeen: seen };
}
