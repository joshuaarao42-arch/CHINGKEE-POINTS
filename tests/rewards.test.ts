import { describe, expect, it } from 'vitest';
import { assignMilestone, DEFAULT_REDEMPTION, rewardStatus, validateRedemption } from '../src/lib/rewards';

const reward = DEFAULT_REDEMPTION.rewards[1]; // costs 15 points

describe('redeeming a reward', () => {
  it.each([
    [5, 0, { state: 'belowMin', need: 5 }],
    [12.5, 0, { state: 'short', need: 2.5 }],
    [15, 0, { state: 'available' }],
    [15, 1, { state: 'limit' }],
  ])('with %d points and %d used today', (points, usedToday, expected) => {
    expect(rewardStatus({ points }, reward, DEFAULT_REDEMPTION, usedToday)).toEqual(expected);
  });

  it('is off when the reward is disabled', () => {
    expect(rewardStatus({ points: 99 }, { ...reward, enabled: false }, DEFAULT_REDEMPTION, 0)).toEqual({ state: 'off' });
  });
});

describe('reward settings', () => {
  it('accepts the defaults', () => expect(validateRedemption(DEFAULT_REDEMPTION)).toBeNull());

  it('rejects duplicate names and rewards below the minimum', () => {
    const [first, ...rest] = DEFAULT_REDEMPTION.rewards;
    expect(validateRedemption({ ...DEFAULT_REDEMPTION, rewards: [first, { ...first, id: 'copy' }] })).toMatch(/named/);
    expect(validateRedemption({ ...DEFAULT_REDEMPTION, rewards: [{ ...first, points: 5 }, ...rest] })).toMatch(/minimum/);
  });
});

describe('milestones', () => {
  it('are given once, to members 1 and 100', () => {
    const first = assignMilestone(1, 'ana', [], '2026-01-01');
    expect(first?.id).toBe('first');
    expect(assignMilestone(1, 'ben', [first!], '2026-01-02')).toBeNull();
    expect(assignMilestone(2, 'cy', [], '2026-01-02')).toBeNull();
    expect(assignMilestone(100, 'dee', [first!], '2026-01-02')?.id).toBe('hundredth');
  });
});
