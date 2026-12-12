import { BRANCHES, BRANCH_ADMIN_PASSWORD, MENU, branchAdminUsername } from '../../lib/constants';
import { DEFAULT_SETTINGS, computeEarning } from '../../lib/earning';
import { DEFAULT_REDEMPTION, assignMilestone } from '../../lib/rewards';
import type { Database, Milestone, Transaction, UserRecord as User } from '../../lib/types';
import { generateRefCode, roundPts, uid } from '../../lib/utils';

const daysAgo = (d: number, h = 14, m = 0): string => {
  const date = new Date();
  date.setDate(date.getDate() - d);
  date.setHours(h, m, 0, 0);
  return date.toISOString();
};

interface SeedCustomer {
  name: string;
  username: string;
  password: string;
  email: string;
  phone: string;
  favoriteDrink: string;
  joinedDaysAgo: number;
  /** [daysAgo, menuIndex, qty] completed purchases. */
  purchases: Array<[number, number, number]>;
  /** [daysAgo, rewardId] past redemptions at the counter. */
  redemptions?: Array<[number, string]>;
}

const CUSTOMERS: SeedCustomer[] = [
  {
    name: 'Bea Santos',
    username: 'bea',
    password: 'demo123',
    email: 'bea.santos@example.com',
    phone: '0917 555 0142',
    favoriteDrink: 'Taro Milk Tea',
    joinedDaysAgo: 48,
    purchases: [
      [45, 2, 2],
      [38, 0, 3],
      [30, 3, 2],
      [21, 1, 2],
      [12, 2, 3],
      [5, 3, 2],
      [3, 4, 1],
      [1, 0, 1],
    ],
  },
  {
    name: 'Miguel Reyes',
    username: 'miguel',
    password: 'demo123',
    email: 'miguel.r@example.com',
    phone: '0918 555 0177',
    favoriteDrink: 'Black Sugar Milk Tea',
    joinedDaysAgo: 70,
    purchases: [
      [66, 3, 4],
      [50, 3, 7],
      [33, 5, 3],
      [16, 3, 4],
      [3, 0, 2],
    ],
    redemptions: [[15, 'rw_upgrade']],
  },
  {
    name: 'Ana Dela Cruz',
    username: 'ana',
    password: 'demo123',
    email: 'ana.dc@example.com',
    phone: '0920 555 0119',
    favoriteDrink: 'Wintermelon Milk Tea',
    joinedDaysAgo: 12,
    purchases: [[5, 1, 1]],
  },
  {
    name: 'Paolo Garcia',
    username: 'paolo',
    password: 'demo123',
    email: 'paolo.g@example.com',
    phone: '0927 555 0163',
    favoriteDrink: 'Thai Milk Tea',
    joinedDaysAgo: 95,
    purchases: [
      [90, 5, 3],
      [72, 5, 8],
      [60, 2, 4],
      [44, 5, 3],
      [28, 3, 3],
      [7, 5, 4],
    ],
    redemptions: [
      [43, 'rw_addon'],
      [6, 'rw_drink'],
    ],
  },
  {
    name: 'Kim Villanueva',
    username: 'kim',
    password: 'demo123',
    email: 'kim.v@example.com',
    phone: '0905 555 0108',
    favoriteDrink: 'Lychee Yakult',
    joinedDaysAgo: 30,
    purchases: [
      [28, 4, 2],
      [18, 0, 2],
      [8, 4, 3],
      [2, 1, 2],
    ],
    redemptions: [[1, 'rw_addon']],
  },
];

export const buildBranchAdmin = (branchId: string): User => {
  const branch = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[0];
  return {
    id: uid('usr'),
    role: 'admin',
    name: `${branch.name} Admin`,
    username: branchAdminUsername(branch.id),
    password: BRANCH_ADMIN_PASSWORD,
    email: `${branchAdminUsername(branch.id)}@demo.local`,
    phone: '',
    favoriteDrink: '',
    joinedAt: daysAgo(90),
    branchId: branch.id,
    points: 0,
    totalEarned: 0,
    totalSpent: 0,
    spendCarry: 0,
    totalRedeemed: 0,
  };
};

export const buildSeedDatabase = (): Database => {
  const settings = DEFAULT_SETTINGS;
  const redemption = DEFAULT_REDEMPTION;
  const users: User[] = [];
  const transactions: Transaction[] = [];

  users.push({
    id: uid('usr'),
    role: 'admin',
    name: 'Owner',
    username: 'admin',
    password: 'admin123',
    email: 'staff@demo.local',
    phone: '',
    favoriteDrink: 'Classic Milk Tea',
    joinedAt: daysAgo(120),
    points: 0,
    totalEarned: 0,
    totalSpent: 0,
    spendCarry: 0,
    totalRedeemed: 0,
  });

  BRANCHES.forEach((b) => users.push(buildBranchAdmin(b.id)));

  type Ev =
    | { kind: 'buy'; user: User; at: string; menu: number; qty: number; branch: string }
    | { kind: 'redeem'; user: User; at: string; rewardId: string; branch: string };
  const events: Ev[] = [];

  // Member numbers follow sign-up order.
  const ordered = [...CUSTOMERS].sort((a, b) => b.joinedDaysAgo - a.joinedDaysAgo);
  const milestones: Milestone[] = [];

  ordered.forEach((c, ci) => {
    const memberNo = ci + 1;
    // Each sample customer has a home branch, with the odd visit elsewhere.
    const home = BRANCHES[(ci * 2) % BRANCHES.length].id;
    const user: User = {
      id: uid('usr'),
      role: 'customer',
      name: c.name,
      username: c.username,
      password: c.password,
      email: c.email,
      phone: c.phone,
      favoriteDrink: c.favoriteDrink,
      joinedAt: daysAgo(c.joinedDaysAgo, 10),
      branchId: home,
      points: 0,
      totalEarned: 0,
      totalSpent: 0,
      spendCarry: 0,
      totalRedeemed: 0,
      memberNo,
    };
    users.push(user);
    const m = assignMilestone(memberNo, user.id, milestones, user.joinedAt, true);
    if (m) milestones.push(m);
    c.purchases.forEach(([d, menu, qty], i) => {
      const hour = 9 + ((ci * 3 + i * 5) % 11);
      events.push({ kind: 'buy', user, at: daysAgo(d, hour, (ci * 7 + i * 13) % 60), menu, qty, branch: home });
    });
    (c.redemptions ?? []).forEach(([d, rewardId]) => events.push({ kind: 'redeem', user, at: daysAgo(d, 20, 15), rewardId, branch: home }));
  });

  // Replay everything in time order through the same rules the app uses.
  events.sort((a, b) => a.at.localeCompare(b.at));
  const codes = new Set<string>();
  for (const ev of events) {
    const { user } = ev;
    if (ev.kind === 'redeem') {
      const reward = redemption.rewards.find((r) => r.id === ev.rewardId);
      if (!reward || user.points < Math.max(reward.points, redemption.minPoints)) continue;
      user.points = roundPts(user.points - reward.points);
      user.totalRedeemed = roundPts(user.totalRedeemed + reward.points);
      const refCode = generateRefCode('R', codes);
      codes.add(refCode);
      transactions.push({
        id: uid('txn'),
        userId: user.id,
        type: 'redeem',
        points: -reward.points,
        description: reward.name,
        rewardId: reward.id,
        rewardName: reward.name,
        rewardValue: reward.value,
        refCode,
        createdAt: ev.at,
        balanceAfter: user.points,
        staff: 'admin',
        branch: ev.branch,
      });
      continue;
    }
    const item = MENU[ev.menu];
    const amount = item.price * ev.qty;
    const earn = computeEarning({
      userId: user.id,
      amount,
      carry: user.spendCarry,
      at: new Date(ev.at),
      transactions,
      settings,
    });
    user.points = roundPts(user.points + earn.total);
    user.totalEarned = roundPts(user.totalEarned + earn.total);
    user.totalSpent += amount;
    user.spendCarry = earn.carryAfter;
    transactions.push({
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
      description: `${ev.qty}× ${item.name}`,
      createdAt: ev.at,
      balanceAfter: user.points,
      staff: 'admin',
      branch: ev.branch,
    });
  }

  transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    version: 3,
    users,
    transactions,
    settings,
    redemption,
    milestones,
    memberSeq: ordered.length,
  };
};
