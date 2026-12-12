import { motion } from 'framer-motion';
import { ArrowRight, Gift, History, Sprout } from 'lucide-react';
import { ActivityItem } from '../../components/ActivityItem';
import { Lavender, Paper, Postmark, TeaSprig } from '../../components/Botanical';
import { MilestoneChip } from '../../components/Milestone';
import { sortedRewards } from '../../lib/rewards';
import { Button, EmptyState, ProgressRing } from '../../components/ui';
import { WaysToEarn } from '../../components/WaysToEarn';
import { useApp } from '../../context/AppContext';
import { BRAND_TAGLINE } from '../../lib/constants';
import { formatDate, formatPeso, formatPoints, greeting, roundPts } from '../../lib/utils';
import type { CustomerPageProps } from './CustomerApp';

export function HomePage({ go }: CustomerPageProps) {
  const { currentUser, transactionsFor, settings, db, redemption } = useApp();
  if (!currentUser) return null;
  const recent = transactionsFor(currentUser.id).slice(0, 5);
  const firstName = currentUser.name.split(' ')[0];
  const rate = settings.pesosPerPoint;
  // Progress toward the next whole point (points have 2 decimals).
  const fraction = roundPts(currentUser.points - Math.floor(currentUser.points));
  const toNextWhole = Math.ceil(roundPts(1 - fraction) * rate);
  const milestone = db.milestones.find((m) => m.userId === currentUser.id);
  const enabled = sortedRewards(redemption).filter((r) => r.enabled);
  const nextReward = enabled.find((r) => r.points > currentUser.points);
  const canRedeem = currentUser.points >= redemption.minPoints && enabled.some((r) => r.points <= currentUser.points);

  return (
    <div className="space-y-12">
      {/* Welcome */}
      <div>
        <p className="eyebrow">{greeting()}</p>
        <h1 className="mt-1 font-display text-5xl leading-none font-semibold text-leaf-800 sm:text-6xl">Hello, {firstName}</h1>
        <p className="mt-2 font-brand text-xs font-bold tracking-[0.22em] text-sepia uppercase">{BRAND_TAGLINE}</p>
        {milestone && <MilestoneChip id={milestone.id} className="mt-2" />}
      </div>

      {/* Points card */}
      <Paper tape="top" className="px-6 py-8 sm:px-10 sm:py-10">
        <TeaSprig className="pointer-events-none absolute -top-6 right-4 hidden h-72 w-auto rotate-[18deg] opacity-90 md:block" />
        <Lavender className="pointer-events-none absolute right-40 -bottom-2 hidden h-44 w-auto -rotate-6 opacity-80 lg:block" />
        <Postmark className="pointer-events-none absolute right-6 bottom-6 size-24 -rotate-12 opacity-70 md:hidden" />

        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto] md:pr-48 lg:pr-72">
          <div>
            <p className="eyebrow">Points balance · @{currentUser.username}</p>
            <motion.p
              key={currentUser.points}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 font-display text-8xl leading-none font-semibold text-leaf-700 sm:text-9xl"
            >
              {formatPoints(currentUser.points)}
              <span className="ml-2 font-display text-3xl text-sepia italic">points</span>
            </motion.p>

            <dl className="rule-double mt-6 grid grid-cols-3 gap-4 py-3">
              {[
                ['Earned', `${formatPoints(currentUser.totalEarned)} pts`],
                ['Spent', formatPeso(currentUser.totalSpent)],
                ['Member since', formatDate(currentUser.joinedAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-mono text-[10px] tracking-widest text-sepia uppercase">{k}</dt>
                  <dd className="font-display text-xl font-semibold text-ink sm:text-2xl">{v}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 font-mono text-[12px] text-sepia">
              {canRedeem
                ? '✿ You have a reward ready — ask at the counter.'
                : nextReward
                  ? `✿ ${formatPoints(nextReward.points - currentUser.points)} more pts to ${nextReward.name.toLowerCase()}`
                  : ''}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button onClick={() => go('rewards')} icon={<Gift className="size-4" />}>
                Rewards
              </Button>
              <Button variant="outline" onClick={() => go('points')} icon={<Sprout className="size-4" />}>
                My points
              </Button>
            </div>
          </div>

          <div className="mx-auto flex flex-col items-center md:hidden lg:flex">
            <ProgressRing value={fraction} max={1} size={160} stroke={10}>
              <div>
                <p className="font-mono text-[10px] tracking-widest text-sepia uppercase">next full point</p>
                <p className="font-display text-3xl font-semibold text-ink">{formatPeso(toNextWhole)}</p>
                <p className="text-xs text-ink/55">to go</p>
              </div>
            </ProgressRing>
            <p className="mt-2 max-w-[11rem] text-center font-mono text-[11px] text-sepia">
              {formatPoints(fraction)} of 1 pt · every peso counts
            </p>
          </div>
        </div>
      </Paper>

      <WaysToEarn />

      {/* Recent activity */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="eyebrow">Latest</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-leaf-800">Recent activity</h2>
          </div>
          {recent.length > 0 && (
            <button onClick={() => go('activity')} className="flex items-center gap-1 font-brand text-[11px] font-bold tracking-[0.14em] uppercase text-leaf-600 hover:text-leaf-800">
              View all <ArrowRight className="size-4" />
            </button>
          )}
        </div>
        <div className="card overflow-hidden">
          {recent.length === 0 ? (
            <EmptyState
              icon={<History className="size-7" />}
              title="Your card is still blank"
              message={`Show your username (@${currentUser.username}) at the counter when you order. Staff will add 1 point for every ${formatPeso(rate)} you spend.`}
            />
          ) : (
            <ul className="divide-y divide-dashed divide-cream-200">
              {recent.map((t) => (
                <ActivityItem key={t.id} txn={t} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
