import { Gift, Receipt, Search, UserRound, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActivityItem } from '../../components/ActivityItem';
import { Chamomile, Paper, TeaSprig } from '../../components/Botanical';
import { MilestoneChip } from '../../components/Milestone';
import { PurchaseModal } from '../../components/PurchaseModal';
import { RedeemModal } from '../../components/RedeemModal';
import { Avatar, Button, EmptyState, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { branchName } from '../../lib/constants';
import { redemptionsToday, rewardStatus, sortedRewards } from '../../lib/rewards';
import { cn, formatPeso, formatPoints } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

/** Staff point-of-sale screen: find a customer → record a purchase or redeem a reward. */
export function CounterPage({ openCustomer }: AdminPageProps) {
  const { db, redemption, settings, branch } = useApp();
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const customers = useMemo(() => db.users.filter((u) => u.role === 'customer' && (!u.branchId || u.branchId === branch)), [db.users, branch]);
  const lastSeen = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of db.transactions) if (!m.has(t.userId)) m.set(t.userId, t.createdAt);
    return m;
  }, [db.transactions]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase().replace(/\s/g, '');
    const list = term
      ? customers.filter(
          (u) =>
            u.name.toLowerCase().replace(/\s/g, '').includes(term) ||
            u.username.includes(term) ||
            u.phone.replace(/\s/g, '').includes(term) ||
            String(u.memberNo ?? '') === term.replace(/^#/, ''),
        )
      : [...customers].sort((a, b) => (lastSeen.get(b.id) ?? b.joinedAt).localeCompare(lastSeen.get(a.id) ?? a.joinedAt));
    return list.slice(0, 8);
  }, [q, customers, lastSeen]);

  const selected = customers.find((u) => u.id === selectedId) ?? null;
  const milestoneOf = (id: string) => db.milestones.find((m) => m.userId === id);

  const rewards = sortedRewards(redemption).filter((r) => r.enabled);
  const usedToday = selected ? redemptionsToday(selected.id, db.transactions) : 0;
  const eligible = selected ? rewards.filter((r) => rewardStatus(selected, r, redemption, usedToday).state === 'available') : [];
  const nextReward = selected ? rewards.find((r) => r.points > selected.points) : undefined;
  const history = selected ? db.transactions.filter((t) => t.userId === selected.id).slice(0, 4) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Counter"
        title="Serve a customer"
        subtitle={`At ${branchName(branch)}. Find the customer, then record their purchase (${formatPeso(settings.pesosPerPoint)} = 1 pt) or redeem a reward.`}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        {/* Search */}
        <section className="card overflow-hidden">
          <div className="border-b border-dashed border-cream-200 p-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, username, phone or member no."
                className="input pl-10"
                aria-label="Find customer"
              />
            </label>
            <p className="mt-2 font-mono text-[11px] text-sepia">{q ? `${results.length} match${results.length === 1 ? '' : 'es'}` : 'Recently active'}</p>
          </div>
          {results.length === 0 ? (
            <EmptyState icon={<UserRound className="size-7" />} title="No customer found" message="Check the spelling, or ask for their username or phone number." />
          ) : (
            <ul className="divide-y divide-dashed divide-cream-200">
              {results.map((c) => {
                const ms = milestoneOf(c.id);
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => setSelectedId(c.id)}
                      className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition', selectedId === c.id ? 'bg-mint-50' : 'hover:bg-parchment')}
                    >
                      <Avatar name={c.name} className="size-10 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-semibold text-ink">{c.name}</span>
                          {ms && <MilestoneChip id={ms.id} className="hidden sm:inline-flex" />}
                        </span>
                        <span className="block font-mono text-xs text-ink/50">
                          No. {c.memberNo ?? '—'} · @{c.username}
                        </span>
                      </span>
                      <span className="kraft rounded-sm px-2 py-0.5 font-mono text-xs font-bold text-ink">{formatPoints(c.points)} pts</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Selected customer */}
        {selected ? (
          <Paper tape="corner" className="p-5 sm:p-7">
            <TeaSprig className="pointer-events-none absolute -top-4 right-2 h-44 w-auto rotate-12 opacity-50" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={selected.name} className="size-14 text-lg" />
                <div>
                  <p className="font-display text-3xl leading-tight font-semibold text-leaf-800">{selected.name}</p>
                  <p className="font-mono text-xs text-sepia">
                    Member No. {selected.memberNo ?? '—'} · @{selected.username}
                  </p>
                  {milestoneOf(selected.id) && <MilestoneChip id={milestoneOf(selected.id)!.id} className="mt-1" />}
                </div>
              </div>
              <button onClick={() => setSelectedId(null)} className="rounded-md p-2 text-ink/40 hover:bg-cream hover:text-ink" aria-label="Clear selection">
                <X className="size-4" />
              </button>
            </div>

            <div className="relative mt-5 grid grid-cols-3 gap-2">
              {[
                ['Available', `${formatPoints(selected.points)} pts`],
                ['Earned', `${formatPoints(selected.totalEarned)} pts`],
                ['Spent', formatPeso(selected.totalSpent)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-dashed border-kraft bg-[#fffaf0] p-3 text-center">
                  <p className="font-mono text-[10px] font-bold tracking-widest text-sepia uppercase">{k}</p>
                  <p className="font-display text-2xl font-semibold text-ink">{v}</p>
                </div>
              ))}
            </div>

            <div className="relative mt-5 grid gap-2 sm:grid-cols-2">
              <Button size="lg" onClick={() => setBuying(true)} icon={<Receipt className="size-4" />}>
                Record purchase
              </Button>
              <Button size="lg" variant="gold" onClick={() => setRedeeming(true)} icon={<Gift className="size-4" />}>
                Redeem reward
              </Button>
            </div>

            <div className="relative mt-4 rounded-lg bg-cream/70 p-3.5 text-sm">
              {eligible.length > 0 ? (
                <>
                  <p className="font-brand text-[10px] font-bold tracking-[0.16em] text-leaf-700 uppercase">Qualifies for</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {eligible.map((r) => (
                      <span key={r.id} className="rounded-sm border border-leaf-300 bg-mint-50 px-2 py-0.5 font-mono text-[11px] text-leaf-700">
                        {r.name} · {r.points} pts
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-ink/60">
                  {redemption.maxPerDay > 0 && usedToday >= redemption.maxPerDay
                    ? 'Already redeemed today — the daily limit has been reached.'
                    : selected.points < redemption.minPoints
                      ? `Not yet eligible: needs ${formatPoints(redemption.minPoints - selected.points)} more pts to reach the ${redemption.minPoints}-pt minimum.`
                      : 'No rewards available right now.'}
                </p>
              )}
              {nextReward && (
                <p className="mt-2 font-mono text-[11px] text-sepia">
                  Next: {nextReward.name} in {formatPoints(nextReward.points - selected.points)} pts (≈ {formatPeso(Math.ceil((nextReward.points - selected.points) * settings.pesosPerPoint - selected.spendCarry))} more spend)
                </p>
              )}
            </div>

            <div className="relative mt-5">
              <div className="mb-1 flex items-center justify-between">
                <p className="font-display text-xl font-semibold text-leaf-800">Recent activity</p>
                <button onClick={() => openCustomer(selected.id)} className="font-mono text-xs font-bold text-leaf-600 hover:text-leaf-800">
                  Full profile →
                </button>
              </div>
              {history.length === 0 ? (
                <p className="py-3 text-sm text-ink/50">No activity yet.</p>
              ) : (
                <ul className="-mx-4 divide-y divide-dashed divide-cream-200 sm:-mx-5">
                  {history.map((t) => (
                    <ActivityItem key={t.id} txn={t} />
                  ))}
                </ul>
              )}
            </div>
          </Paper>
        ) : (
          <div className="card relative grid min-h-80 place-items-center overflow-hidden p-8 text-center">
            <Chamomile className="pointer-events-none absolute -right-2 -bottom-4 h-44 w-auto opacity-40" />
            <div className="relative">
              <p className="font-display text-3xl font-semibold text-leaf-800">Who&apos;s at the counter?</p>
              <p className="mt-1 text-sm text-ink/60">Pick a customer on the left to record a purchase or redeem a reward.</p>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <>
          <PurchaseModal open={buying} onClose={() => setBuying(false)} userId={selected.id} />
          <RedeemModal open={redeeming} onClose={() => setRedeeming(false)} userId={selected.id} />
        </>
      )}
    </div>
  );
}
