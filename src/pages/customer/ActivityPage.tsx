import { History, Receipt, Search, Sparkles, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActivityItem } from '../../components/ActivityItem';
import { EmptyState, PageHeader, StatCard } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { Transaction } from '../../lib/types';
import { cn, dayKey, dayLabel, formatPeso } from '../../lib/utils';
import type { CustomerPageProps } from './CustomerApp';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'bonus', label: 'With bonuses' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'adjust', label: 'Corrections' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

const match = (t: Transaction, f: Filter): boolean => {
  if (f === 'all') return true;
  if (f === 'purchases') return t.type === 'purchase';
  if (f === 'bonus') return (t.bonuses?.length ?? 0) > 0;
  if (f === 'rewards') return t.type === 'redeem';
  return t.type === 'admin_add' || t.type === 'admin_deduct';
};

export function ActivityPage(_: CustomerPageProps) {
  const { currentUser, transactionsFor } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const all = currentUser ? transactionsFor(currentUser.id) : [];

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all.filter(
      (t) =>
        match(t, filter) &&
        (!term || t.description.toLowerCase().includes(term) || String(t.amount ?? '').includes(term)),
    );
  }, [all, filter, q]);

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of list) {
      const k = dayKey(t.createdAt);
      map.set(k, [...(map.get(k) ?? []), t]);
    }
    return [...map.values()];
  }, [list]);

  if (!currentUser) return null;
  const purchases = all.filter((t) => t.type === 'purchase');
  const bonusPts = purchases.reduce((s, t) => s + (t.bonuses ?? []).reduce((a, b) => a + b.points, 0), 0);

  return (
    <div>
      <PageHeader eyebrow="My activity" title="Your points story" subtitle="Every completed purchase, the points it earned, and the rewards you redeemed." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Points earned" value={currentUser.totalEarned} icon={<TrendingUp className="size-4.5" />} />
        <StatCard label="Total spent" value={formatPeso(currentUser.totalSpent)} icon={<Receipt className="size-4.5" />} tone="gold" />
        <StatCard label="Purchases" value={purchases.length} icon={<History className="size-4.5" />} tone="lavender" />
        <StatCard label="Bonus points" value={bonusPts} icon={<Sparkles className="size-4.5" />} tone="sky" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'h-9 shrink-0 rounded-md px-4 font-brand text-[11px] font-bold tracking-[0.12em] uppercase transition',
                filter === f.id ? 'bg-leaf-600 text-parchment' : 'bg-parchment text-ink/60 ring-1 ring-cream-200 hover:text-ink',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search drinks or amounts" className="input h-10 py-2 pl-10" aria-label="Search activity" />
        </label>
      </div>

      {groups.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<History className="size-7" />}
            title={all.length === 0 ? 'No activity yet' : 'Nothing matches'}
            message={all.length === 0 ? 'Purchases recorded by our staff, and the points they earn, will appear here.' : 'Try a different filter or search.'}
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g[0].id}>
              <p className="mb-2 px-1 font-display text-lg font-semibold text-sepia italic">{dayLabel(g[0].createdAt)}</p>
              <ul className="card divide-y divide-dashed divide-cream-200 overflow-hidden">
                {g.map((t) => (
                  <ActivityItem key={t.id} txn={t} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
