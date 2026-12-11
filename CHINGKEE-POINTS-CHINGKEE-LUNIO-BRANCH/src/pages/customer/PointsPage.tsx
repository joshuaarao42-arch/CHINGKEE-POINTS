import { Calculator, Receipt, Sprout } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Chamomile, Fern, Paper, VineDivider } from '../../components/Botanical';
import { PageHeader, ProgressBar, StatCard } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { RULE_META, convertSpend } from '../../lib/earning';
import type { BonusRuleId } from '../../lib/types';
import { formatPeso, formatPoints, ptsLabel, roundPts } from '../../lib/utils';
import type { CustomerPageProps } from './CustomerApp';

export function PointsPage(_: CustomerPageProps) {
  const { currentUser, transactionsFor, settings } = useApp();
  const [calc, setCalc] = useState('250');
  const rate = settings.pesosPerPoint;
  const txns = currentUser ? transactionsFor(currentUser.id) : [];

  const stats = useMemo(() => {
    const purchases = txns.filter((t) => t.type === 'purchase');
    const spendPts = roundPts(purchases.reduce((s, t) => s + (t.basePoints ?? 0), 0));
    const byRule = new Map<BonusRuleId, number>();
    for (const t of purchases) for (const b of t.bonuses ?? []) byRule.set(b.id, (byRule.get(b.id) ?? 0) + b.points);
    const bonusPts = [...byRule.values()].reduce((a, b) => a + b, 0);
    return { purchases: purchases.length, spendPts, bonusPts, byRule };
  }, [txns]);

  if (!currentUser) return null;
  const calcAmount = Number(calc) || 0;
  const calcPoints = convertSpend(calcAmount, 0, rate).points;
  // Progress toward the next whole point (points have 2 decimals).
  const fraction = roundPts(currentUser.points - Math.floor(currentUser.points));
  const toNextWhole = Math.ceil(roundPts(1 - fraction) * rate);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="My points"
        title="Your loyalty card"
        subtitle={`Points are added by our staff when your purchase is completed: 1 point for every ${formatPeso(rate)} you spend, counted to 2 decimals so every peso counts (e.g. ${formatPeso(Math.round(rate * 1.5))} = 1.50 pts).`}
      />

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* Balance */}
        <Paper tape="corner" className="p-6 sm:p-8">
          <Fern className="pointer-events-none absolute -right-2 -bottom-3 h-48 w-auto rotate-[12deg] opacity-60" />
          <p className="eyebrow">Current balance</p>
          <p className="mt-2 font-display text-8xl leading-none font-semibold text-leaf-700">
            {formatPoints(currentUser.points)}
            <span className="ml-2 text-3xl text-sepia italic">pts</span>
          </p>
          <div className="mt-8 max-w-sm">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="font-display text-xl font-semibold text-ink">Toward your next full point</span>
              <span className="font-mono text-xs text-sepia">{formatPoints(fraction)}/1 pt</span>
            </div>
            <ProgressBar value={fraction} max={1} />
            <p className="mt-2 text-sm text-ink/60">
              Spend <strong className="text-ink">{formatPeso(toNextWhole)}</strong> more to reach{' '}
              <strong className="text-ink">{formatPoints(Math.floor(currentUser.points) + 1)} pts</strong>.
            </p>
          </div>
        </Paper>

        {/* Calculator */}
        <Paper tone="kraft" className="p-6 sm:p-7">
          <p className="eyebrow flex items-center gap-2">
            <Calculator className="size-3.5" /> Points calculator
          </p>
          <label htmlFor="calc" className="mt-4 block font-display text-xl text-ink">
            If I spend…
          </label>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-display text-2xl text-sepia">₱</span>
            <input
              id="calc"
              inputMode="numeric"
              value={calc}
              onChange={(e) => setCalc(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
              className="input h-14 pl-10 font-display text-2xl font-semibold"
            />
          </div>
          <VineDivider className="my-3 h-5 w-full" />
          <p className="font-display text-4xl font-semibold text-leaf-800">
            {formatPoints(calcPoints)} <span className="text-2xl">{ptsLabel(calcPoints)}</span>
          </p>
          <p className="mt-1 font-mono text-[12px] leading-relaxed text-ink/70">
            Every peso counts: points are kept to 2 decimals, nothing is rounded off.
          </p>
          <p className="mt-2 text-[11px] text-ink/50">Plus any bonuses that apply on the day.</p>
        </Paper>
      </div>

      {/* Examples */}
      <section>
        <p className="eyebrow">How it adds up</p>
        <h2 className="mt-1 mb-4 font-display text-3xl font-semibold text-leaf-800">A few examples</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[rate, Math.round(rate * 2.5), rate * 5, rate * 10].map((amt, i) => {
            const r = convertSpend(amt, 0, rate);
            return (
              <div key={amt} className="card relative overflow-hidden p-5">
                {i === 1 && <Chamomile className="pointer-events-none absolute -right-3 -bottom-4 h-28 w-auto opacity-40" />}
                <p className="font-mono text-xs text-sepia">purchase</p>
                <p className="font-display text-3xl font-semibold text-ink">{formatPeso(amt)}</p>
                <p className="mt-2 font-display text-2xl font-semibold text-leaf-700">= {formatPoints(r.points)} {ptsLabel(r.points)}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personal stats */}
      <section>
        <p className="eyebrow">Your record</p>
        <h2 className="mt-1 mb-4 font-display text-3xl font-semibold text-leaf-800">Where your points came from</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Purchases" value={stats.purchases} icon={<Receipt className="size-4.5" />} />
          <StatCard label="Total spent" value={formatPeso(currentUser.totalSpent)} icon={<span className="font-display text-lg">₱</span>} tone="gold" />
          <StatCard label="From spending" value={`${formatPoints(stats.spendPts)} pts`} icon={<Sprout className="size-4.5" />} tone="lavender" />
          <StatCard label="From bonuses" value={`${formatPoints(stats.bonusPts)} pts`} icon={<span>✿</span>} tone="sky" />
        </div>
        {stats.byRule.size > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {[...stats.byRule].map(([id, pts]) => (
              <span key={id} className="rounded-sm border border-gold-200 bg-gold-50 px-2.5 py-1 font-mono text-xs text-gold-700">
                ✿ {RULE_META[id].name}: +{pts}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
