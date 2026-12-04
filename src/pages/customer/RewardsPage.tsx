import { Check, Gift, Lock, Store } from 'lucide-react';
import { Lavender, Paper, VineDivider } from '../../components/Botanical';
import { EmptyState, PageHeader, ProgressBar } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { KIND_LABEL, redemptionsToday, rewardStatus, sortedRewards } from '../../lib/rewards';
import { cn, formatDateTime, formatPeso, formatPoints, roundPts } from '../../lib/utils';
import type { CustomerPageProps } from './CustomerApp';

export function RewardsPage(_: CustomerPageProps) {
  const { currentUser, redemption, settings, transactionsFor, db } = useApp();
  if (!currentUser) return null;
  const rate = settings.pesosPerPoint;
  const usedToday = redemptionsToday(currentUser.id, db.transactions);
  const rewards = sortedRewards(redemption).filter((r) => r.enabled);
  const history = transactionsFor(currentUser.id).filter((t) => t.type === 'redeem');
  const ready = rewards.filter((r) => rewardStatus(currentUser, r, redemption, usedToday).state === 'available');
  const carry = Math.min(currentUser.spendCarry, rate - 1);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Rewards"
        title="Treat yourself"
        subtitle="Show your username at the counter and our staff will redeem a reward for you. Points are deducted automatically."
      />

      <Paper tape="top" className="p-6 sm:p-8">
        <Lavender className="pointer-events-none absolute -top-3 right-4 hidden h-48 w-auto rotate-12 opacity-70 sm:block" />
        <div className="relative grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <div>
            <p className="eyebrow">Available to redeem</p>
            <p className="font-display text-8xl leading-none font-semibold text-leaf-700">
              {formatPoints(currentUser.points)}
              <span className="ml-2 text-3xl text-sepia italic">pts</span>
            </p>
          </div>
          <div className="sm:pr-40">
            <p className="font-display text-2xl font-semibold text-ink">
              {ready.length > 0 ? `You qualify for ${ready.length} reward${ready.length === 1 ? '' : 's'}` : 'Keep collecting'}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink/60">
              <Store className="size-4" /> Redeem in store · @{currentUser.username}
            </p>
            <VineDivider className="my-2 h-4 w-56" />
            <ul className="space-y-0.5 font-mono text-[11px] text-sepia">
              <li>· Minimum {redemption.minPoints} pts before redeeming</li>
              {redemption.maxPerDay > 0 && (
                <li>
                  · Up to {redemption.maxPerDay} reward{redemption.maxPerDay === 1 ? '' : 's'} per day ({usedToday} used today)
                </li>
              )}
              <li>· 1 pt for every {formatPeso(rate)} spent</li>
            </ul>
          </div>
        </div>
      </Paper>

      <section>
        <p className="eyebrow">The menu of rewards</p>
        <h2 className="mt-1 mb-4 font-display text-3xl font-semibold text-leaf-800">What your points can become</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.map((r) => {
            const st = rewardStatus(currentUser, r, redemption, usedToday);
            const ok = st.state === 'available';
            const need = Math.max(0, roundPts(r.points - currentUser.points));
            const spend = Math.max(0, Math.ceil(need * rate - carry));
            return (
              <div key={r.id} className={cn('card relative overflow-hidden p-5', ok && 'ring-2 ring-leaf-500/40')}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold tracking-widest text-sepia uppercase">{KIND_LABEL[r.kind]}</span>
                  <span className="kraft rounded-sm px-2 py-0.5 font-mono text-xs font-bold text-ink">{r.points} pts</span>
                </div>
                <p className="mt-2 font-display text-2xl leading-tight font-semibold text-ink">{r.name}</p>
                <p className="mt-1 min-h-10 text-sm text-ink/60">{r.description}</p>
                <div className="mt-3">
                  {ok ? (
                    <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-leaf-700">
                      <Check className="size-4" /> Ready — ask at the counter
                    </p>
                  ) : st.state === 'limit' ? (
                    <p className="flex items-center gap-1.5 font-mono text-xs text-sepia">
                      <Lock className="size-3.5" /> Daily limit reached — come back tomorrow
                    </p>
                  ) : (
                    <>
                      <ProgressBar value={currentUser.points} max={r.points} className="h-2" />
                      <p className="mt-1.5 font-mono text-[11px] text-sepia">
                        {formatPoints(need)} more pts · about {formatPeso(spend)} more spend
                      </p>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <p className="eyebrow">Your redemptions</p>
        <h2 className="mt-1 mb-4 font-display text-3xl font-semibold text-leaf-800">Rewards you&apos;ve enjoyed</h2>
        <div className="card overflow-hidden">
          {history.length === 0 ? (
            <EmptyState icon={<Gift className="size-7" />} title="Nothing redeemed yet" message="Your redeemed rewards and their reference numbers will show up here." />
          ) : (
            <ul className="divide-y divide-dashed divide-cream-200">
              {history.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-100 text-gold-700">
                    <Gift className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{t.rewardName ?? t.description}</p>
                    <p className="text-xs text-ink/50">{formatDateTime(t.createdAt)}</p>
                    <p className="font-mono text-[11px] font-bold tracking-wide text-sepia">Ref {t.refCode}</p>
                  </div>
                  <span className="font-mono text-sm font-bold text-rose-700">{formatPoints(t.points)} pts</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
