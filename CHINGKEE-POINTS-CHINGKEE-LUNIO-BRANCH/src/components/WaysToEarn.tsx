import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { RULE_META, convertSpend, luckyCounter } from '../lib/earning';
import type { BonusRuleId } from '../lib/types';
import { formatPeso, formatPoints } from '../lib/utils';
import { ILLUSTRATIONS, type IllustrationName, Paper } from './Botanical';

const RULE_ART: Record<BonusRuleId, IllustrationName> = {
  bigOrder: 'TeaSprig',
  earlyBird: 'Chamomile',
  luckyOrder: 'RoseBud',
  firstVisit: 'Lace',
  happyHour: 'Chamomile',
  streak: 'Lavender',
};

/** Customer-facing explanation of how points are earned. */
export function WaysToEarn() {
  const { settings, db } = useApp();
  const rate = settings.pesosPerPoint;
  const active = settings.rules.filter((r) => r.enabled && r.points > 0);
  const orders = db.totalOrders;
  const lucky = luckyCounter(orders, settings.rules.find((r) => r.id === 'luckyOrder')?.param ?? 100);

  return (
    <section>
      <p className="eyebrow">Ways to earn</p>
      <h2 className="mt-1 mb-5 font-display text-3xl font-semibold text-leaf-800">Every cup counts</h2>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        {/* The main rule */}
        <Paper tone="kraft" tape="top" className="p-6">
          <p className="eyebrow">Plate No. 0 · Spend</p>
          <p className="mt-3 font-display text-6xl leading-none font-semibold text-leaf-800">1 pt</p>
          <p className="mt-1 font-display text-2xl text-ink/80">for every {formatPeso(rate)} spent</p>
          <div className="mt-5 space-y-1.5 font-mono text-[12px] text-ink/75">
            {[rate, Math.round(rate * 2.5), rate * 5, rate * 10].map((amt) => (
              <div key={amt} className="flex justify-between border-b border-dashed border-sepia/25 pb-1">
                <span>{formatPeso(amt)}</span>
                <span>
                  {formatPoints(convertSpend(amt, 0, rate).points)} pts
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 font-script text-2xl text-sepia">every peso counts</p>
        </Paper>

        {/* Bonus plates */}
        <div className="grid gap-3 sm:grid-cols-2">
          {active.length === 0 && (
            <p className="card p-5 text-sm text-ink/55 sm:col-span-2">No bonus rules are running right now.</p>
          )}
          {active.map((r, i) => {
            const meta = RULE_META[r.id];
            const Art = ILLUSTRATIONS[RULE_ART[r.id]];
            return (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="card flex gap-3 p-3.5 pr-4"
              >
                <div className="grid w-12 shrink-0 place-items-center rounded-md border border-cream-200 bg-[#fbf6ea]">
                  <Art className="h-20 w-10" />
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] tracking-widest text-sepia/80 uppercase">Plate {meta.plate}</p>
                      <p className="font-display text-xl leading-tight font-semibold text-ink">{meta.name}</p>
                    </div>
                    <span className="shrink-0 rounded-sm bg-gold-100 px-1.5 py-0.5 font-mono text-xs font-bold text-gold-700">
                      +{r.points}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink/60">{meta.describe(r)}</p>
                  {r.id === 'luckyOrder' && (
                    <div className="mt-2">
                      <div className="mb-1 flex justify-between font-mono text-[10px] text-sepia">
                        <span>counter</span>
                        <span>
                          {lucky.current}/{lucky.every}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-cream-200">
                        <motion.div
                          className="h-full rounded-full bg-rose-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${(lucky.current / lucky.every) * 100}%` }}
                          transition={{ duration: 0.9, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      {active.length > 0 && <p className="mt-3 text-xs text-ink/45">Bonuses stack on top of spend points — one order can earn several.</p>}
    </section>
  );
}
