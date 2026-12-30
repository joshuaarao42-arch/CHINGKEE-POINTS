/**
 * Points engine — points are earned automatically from completed purchases.
 *
 *   points = (carry + amount) / rate, kept to 2 decimal places (rounded DOWN to 0.01)
 *   carry  = the tiny remainder below 0.01 pt (only when the rate doesn't divide evenly)
 *
 * With the default rate of ₱100 per point every peso counts, nothing is rounded:
 *   ₱100 → 1 pt · ₱150 → 1.50 pts · ₱255 → 2.55 pts · ₱1,000 → 10 pts
 *
 * Math is done in whole centavos to avoid floating-point drift.
 *
 * Optional bonus rules stack on top. Staff never type in points for a sale —
 * they record the purchase amount and everything below is calculated.
 */
import type { AppliedBonus, BonusRule, BonusRuleId, EarningSettings, Transaction } from './types';
import { roundPts } from './utils';

export const DEFAULT_RATE = 100;

export const DEFAULT_SETTINGS: EarningSettings = {
  pesosPerPoint: DEFAULT_RATE,
  rules: [
    { id: 'bigOrder', enabled: true, points: 2, param: 1000 },
    { id: 'earlyBird', enabled: true, points: 1 },
    { id: 'luckyOrder', enabled: true, points: 5, param: 100 },
    { id: 'firstVisit', enabled: true, points: 1 },
    { id: 'happyHour', enabled: false, points: 1, param: 14 },
    { id: 'streak', enabled: true, points: 1, param: 3 },
  ],
};

export const HAPPY_HOUR_LENGTH = 3;

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

const hourLabel = (h: number): string => {
  const n = ((h % 24) + 24) % 24;
  const v = n % 12 === 0 ? 12 : n % 12;
  return `${v} ${n < 12 ? 'AM' : 'PM'}`;
};

export interface RuleMeta {
  id: BonusRuleId;
  name: string;
  /** Short botanical-style plate label, e.g. "Pl. III". */
  plate: string;
  param?: { label: string; min: number; max: number; prefix?: string };
  describe: (r: BonusRule) => string;
}

export const RULE_META: Record<BonusRuleId, RuleMeta> = {
  bigOrder: {
    id: 'bigOrder',
    name: 'Big order',
    plate: 'I',
    param: { label: 'Minimum spend', min: 100, max: 100000, prefix: '₱' },
    describe: (r) => `Spend ₱${(r.param ?? 0).toLocaleString('en-PH')} or more in one order`,
  },
  earlyBird: {
    id: 'earlyBird',
    name: 'Early bird',
    plate: 'II',
    describe: () => 'Be the first customer of the day',
  },
  luckyOrder: {
    id: 'luckyOrder',
    name: 'Lucky customer',
    plate: 'III',
    param: { label: 'Every Nth customer', min: 2, max: 10000, prefix: '#' },
    describe: (r) => `Be the ${ordinal(r.param ?? 100)} customer — the counter resets after each winner`,
  },
  firstVisit: {
    id: 'firstVisit',
    name: 'First visit',
    plate: 'IV',
    describe: () => 'Your very first completed purchase',
  },
  happyHour: {
    id: 'happyHour',
    name: 'Happy hour',
    plate: 'V',
    param: { label: 'Starts at (hour, 0–23)', min: 0, max: 23 },
    describe: (r) =>
      `Order between ${hourLabel(r.param ?? 14)} and ${hourLabel((r.param ?? 14) + HAPPY_HOUR_LENGTH)}`,
  },
  streak: {
    id: 'streak',
    name: 'Visit streak',
    plate: 'VI',
    param: { label: 'Visits within 7 days', min: 2, max: 14 },
    describe: (r) => `Make ${r.param ?? 3} visits within 7 days`,
  },
};

/** Merges saved settings with defaults so new rules always exist. */
export function normalizeSettings(saved: Partial<EarningSettings> | undefined): EarningSettings {
  if (!saved) return DEFAULT_SETTINGS;
  const rate = Number(saved.pesosPerPoint);
  return {
    pesosPerPoint: Number.isInteger(rate) && rate > 0 ? rate : DEFAULT_RATE,
    rules: DEFAULT_SETTINGS.rules.map((def) => ({ ...def, ...(saved.rules ?? []).find((r) => r.id === def.id) })),
  };
}

/**
 * Pure spend → points conversion, to 2 decimal places.
 * `carry` / `carryAfter` are pesos (may have centavos) not yet converted: always
 * worth less than 0.01 pt, i.e. below ₱rate/100.
 */
export function convertSpend(amount: number, carry: number, rate: number) {
  const centavos = Math.round((Math.max(0, carry) + Math.max(0, amount)) * 100);
  // points × 100 = centavos / rate
  const hundredths = Math.floor(centavos / rate);
  return { points: hundredths / 100, carryAfter: (centavos - hundredths * rate) / 100 };
}

export interface EarningInput {
  userId: string;
  amount: number;
  /** Customer's carried-over pesos before this purchase. */
  carry: number;
  at: Date;
  transactions: readonly Transaction[];
  settings: EarningSettings;
}

export interface EarningBreakdown {
  basePoints: number;
  carryBefore: number;
  carryAfter: number;
  bonuses: AppliedBonus[];
  total: number;
  orderNumber: number;
  rate: number;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const DAY = 24 * 60 * 60 * 1000;

export function computeEarning({ userId, amount, carry, at, transactions, settings }: EarningInput): EarningBreakdown {
  const rate = settings.pesosPerPoint;
  // Carry is always worth < 0.01 pt; clamp in case the rate changed since.
  const carryBefore = Math.min(Math.max(0, carry), (rate - 1) / 100);
  const { points: basePoints, carryAfter } = convertSpend(amount, carryBefore, rate);

  const purchases = transactions.filter((t) => t.type === 'purchase' && new Date(t.createdAt) <= at);
  const mine = purchases.filter((t) => t.userId === userId);
  const orderNumber = purchases.length + 1;
  const bonuses: AppliedBonus[] = [];

  for (const rule of settings.rules) {
    if (!rule.enabled || rule.points <= 0) continue;
    let hit = false;
    switch (rule.id) {
      case 'bigOrder':
        hit = amount >= (rule.param ?? Infinity);
        break;
      case 'earlyBird':
        hit = !purchases.some((t) => sameDay(new Date(t.createdAt), at));
        break;
      case 'luckyOrder':
        hit = (rule.param ?? 0) > 1 && orderNumber % (rule.param ?? 1) === 0;
        break;
      case 'firstVisit':
        hit = mine.length === 0;
        break;
      case 'happyHour': {
        const start = rule.param ?? 14;
        const h = at.getHours();
        // Wraps around midnight, e.g. 11 PM to 2 AM.
        hit = (h - start + 24) % 24 < HAPPY_HOUR_LENGTH;
        break;
      }
      case 'streak': {
        const need = rule.param ?? 3;
        const recent = mine.filter((t) => at.getTime() - new Date(t.createdAt).getTime() < 7 * DAY).length;
        hit = recent === need - 1; // awarded once, on the visit that completes the streak
        break;
      }
    }
    if (hit) {
      const label = rule.id === 'luckyOrder' ? `Lucky ${ordinal(rule.param ?? 100)} customer` : RULE_META[rule.id].name;
      bonuses.push({ id: rule.id, label, points: rule.points });
    }
  }

  const total = roundPts(basePoints + bonuses.reduce((s, b) => s + b.points, 0));
  return { basePoints, carryBefore, carryAfter, bonuses, total, orderNumber, rate };
}

/** Resetting lucky-customer counter: orders #N, #2N, #3N… win. */
export function luckyCounter(totalOrders: number, every: number) {
  const n = Math.max(1, every);
  const current = totalOrders % n;
  return { current, every: n, remaining: n - current, winners: Math.floor(totalOrders / n) };
}

export function validateSettings(s: EarningSettings): string | null {
  if (!Number.isInteger(s.pesosPerPoint) || s.pesosPerPoint < 1 || s.pesosPerPoint > 10000)
    return 'Earning rate must be a whole number from ₱1 to ₱10,000 per point.';
  for (const r of s.rules) {
    const meta = RULE_META[r.id];
    if (!Number.isInteger(r.points) || r.points < 0 || r.points > 1000)
      return `${meta.name}: bonus points must be 0–1000.`;
    if (meta.param) {
      const v = r.param;
      if (v === undefined || !Number.isInteger(v) || v < meta.param.min || v > meta.param.max)
        return `${meta.name}: ${meta.param.label.toLowerCase()} must be ${meta.param.min}–${meta.param.max}.`;
    }
  }
  return null;
}
