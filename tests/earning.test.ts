import { describe, expect, it } from 'vitest';
import { computeEarning, convertSpend, DEFAULT_SETTINGS, luckyCounter, validateSettings } from '../src/lib/earning';
import type { BonusRule, Transaction } from '../src/lib/types';

const at = (day: number, hour = 12) => new Date(2026, 0, day, hour);
const purchase = (day: number, userId = 'ana') =>
  ({ id: `t${day}`, type: 'purchase', userId, createdAt: at(day).toISOString() }) as unknown as Transaction;

const bonuses = (rule: BonusRule, options: { amount?: number; when?: Date; past?: Transaction[] } = {}) =>
  computeEarning({
    userId: 'ana', amount: options.amount ?? 100, carry: 0, at: options.when ?? at(20),
    transactions: options.past ?? [], settings: { ...DEFAULT_SETTINGS, rules: [rule] },
  }).bonuses.length;

describe('spend to points', () => {
  it.each([[100, 1], [150, 1.5], [255, 2.55], [1000, 10], [0, 0]])('₱%d earns %d points', (amount, points) => {
    expect(convertSpend(amount, 0, 100)).toEqual({ points, carryAfter: 0 });
  });

  it('carries the remainder so no spend is lost', () => {
    let carry = 0;
    let points = 0;
    for (let i = 0; i < 7; i++) {
      const result = convertSpend(10, carry, 70);
      points += Math.round(result.points * 100);
      carry = result.carryAfter;
    }
    expect(points).toBe(100); // 7 × ₱10 at ₱70 per point is exactly 1 point
    expect(carry).toBe(0);
  });

  it('never gives points for a negative amount', () => {
    expect(convertSpend(-50, 0, 100).points).toBe(0);
  });
});

describe('bonus rules', () => {
  it('big order starts at the minimum spend', () => {
    const rule: BonusRule = { id: 'bigOrder', enabled: true, points: 2, param: 1000 };
    expect(bonuses(rule, { amount: 999 })).toBe(0);
    expect(bonuses(rule, { amount: 1000 })).toBe(1);
  });

  it('early bird is only the first order of the day', () => {
    const rule: BonusRule = { id: 'earlyBird', enabled: true, points: 1 };
    expect(bonuses(rule, { past: [purchase(19)] })).toBe(1);
    expect(bonuses(rule, { past: [purchase(20, 'ben')] })).toBe(0);
  });

  it('first visit ignores other customers', () => {
    const rule: BonusRule = { id: 'firstVisit', enabled: true, points: 1 };
    expect(bonuses(rule, { past: [purchase(1, 'ben')] })).toBe(1);
    expect(bonuses(rule, { past: [purchase(1)] })).toBe(0);
  });

  it('lucky customer wins on every Nth order', () => {
    const rule: BonusRule = { id: 'luckyOrder', enabled: true, points: 5, param: 3 };
    expect(bonuses(rule, { past: [purchase(1), purchase(2)] })).toBe(1);
    expect(bonuses(rule, { past: [purchase(1)] })).toBe(0);
    expect(luckyCounter(7, 3)).toEqual({ current: 1, every: 3, remaining: 2, winners: 2 });
  });

  it('happy hour lasts three hours', () => {
    const rule: BonusRule = { id: 'happyHour', enabled: true, points: 1, param: 14 };
    const hours = [13, 14, 16, 17].map((hour) => bonuses(rule, { when: at(20, hour) }));
    expect(hours).toEqual([0, 1, 1, 0]);
  });

  it('streak counts visits from the last 7 days', () => {
    const rule: BonusRule = { id: 'streak', enabled: true, points: 1, param: 3 };
    expect(bonuses(rule, { past: [purchase(17), purchase(18)] })).toBe(1);
    expect(bonuses(rule, { past: [purchase(5), purchase(18)] })).toBe(0);
  });

  it('disabled rules give nothing', () => {
    expect(bonuses({ id: 'firstVisit', enabled: false, points: 1 })).toBe(0);
  });
});

describe('settings', () => {
  it('accepts the defaults and rejects impossible rates', () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toBeNull();
    for (const pesosPerPoint of [0, -1, 1.5, 10001]) {
      expect(validateSettings({ ...DEFAULT_SETTINGS, pesosPerPoint })).not.toBeNull();
    }
  });
});
