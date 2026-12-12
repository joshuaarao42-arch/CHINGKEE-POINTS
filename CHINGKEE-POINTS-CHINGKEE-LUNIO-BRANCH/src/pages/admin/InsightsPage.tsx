import { Receipt, Repeat, ShoppingBag, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Chamomile } from '../../components/Botanical';
import { Avatar, EmptyState, PageHeader, StatCard } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { BRANCHES, branchName } from '../../lib/constants';
import { cn, formatPeso } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

const DAY = 24 * 60 * 60 * 1000;
const RANGES = [7, 30, 90] as const;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

const startOfDay = (t: number): number => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const hourLabel = (h: number): string => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`;

const change = (now: number, before: number): string | undefined => {
  if (before === 0) return now > 0 ? 'new activity this period' : undefined;
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs previous period`;
};

const itemName = (description: string): string => {
  const match = description.match(/^\d+\s*[×x]\s*(.+)$/i);
  return (match ? match[1] : description).trim();
};

const chip = (active: boolean) =>
  cn(
    'h-9 shrink-0 rounded-md px-3.5 font-brand text-[11px] font-bold tracking-[0.12em] uppercase transition',
    active ? 'bg-leaf-600 text-parchment' : 'bg-parchment text-ink/60 ring-1 ring-cream-200',
  );

export function InsightsPage({ openCustomer }: AdminPageProps) {
  const { db, isOwner, branch } = useApp();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [scope, setScope] = useState<string>('all');
  const activeScope = isOwner ? scope : branch;

  const data = useMemo(() => {
    const today = startOfDay(Date.now());
    const since = today - (days - 1) * DAY;
    const prevSince = since - days * DAY;
    const customers = db.users.filter((u) => u.role === 'customer' && (activeScope === 'all' || u.branchId === activeScope));
    const ids = new Set(customers.map((u) => u.id));
    const mine = db.transactions.filter((t) => ids.has(t.userId));
    const at = (t: { createdAt: string }) => new Date(t.createdAt).getTime();
    const current = mine.filter((t) => at(t) >= since);
    const previous = mine.filter((t) => at(t) >= prevSince && at(t) < since);
    const buy = current.filter((t) => t.type === 'purchase');
    const prevBuy = previous.filter((t) => t.type === 'purchase');
    const sum = (list: typeof buy) => list.reduce((n, t) => n + (t.amount ?? 0), 0);

    const sales = sum(buy);
    const prevSales = sum(prevBuy);
    const perUser = new Map<string, { orders: number; spent: number }>();
    for (const t of buy) {
      const row = perUser.get(t.userId) ?? { orders: 0, spent: 0 };
      row.orders += 1;
      row.spent += t.amount ?? 0;
      perUser.set(t.userId, row);
    }
    const repeaters = [...perUser.values()].filter((r) => r.orders >= 2).length;

    const bucketSize = days === 90 ? 7 : 1;
    const bucketCount = Math.ceil(days / bucketSize);
    const buckets = Array.from({ length: bucketCount }, (_, i) => {
      const from = since + i * bucketSize * DAY;
      return { from, label: new Date(from).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }), sales: 0, orders: 0 };
    });
    const hours = HOURS.map(() => 0);
    const items = new Map<string, number>();
    for (const t of buy) {
      const index = Math.min(bucketCount - 1, Math.floor((at(t) - since) / (bucketSize * DAY)));
      if (index >= 0) {
        buckets[index].sales += t.amount ?? 0;
        buckets[index].orders += 1;
      }
      hours[new Date(t.createdAt).getHours()] += 1;
      const name = itemName(t.description);
      const qty = Number(t.description.match(/^(\d+)/)?.[1] ?? 1);
      items.set(name, (items.get(name) ?? 0) + qty);
    }

    const top = [...perUser.entries()]
      .map(([id, r]) => ({ user: customers.find((u) => u.id === id), ...r }))
      .filter((r): r is { user: NonNullable<typeof r.user>; orders: number; spent: number } => !!r.user)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5);

    const rows = BRANCHES.map((b) => {
      const branchCustomers = db.users.filter((u) => u.role === 'customer' && u.branchId === b.id);
      const branchIds = new Set(branchCustomers.map((u) => u.id));
      const own = db.transactions.filter((t) => branchIds.has(t.userId) && at(t) >= since);
      const purchases = own.filter((t) => t.type === 'purchase');
      const total = sum(purchases);
      return {
        ...b,
        customers: branchCustomers.length,
        sales: total,
        orders: purchases.length,
        average: purchases.length ? total / purchases.length : 0,
        redemptions: own.filter((t) => t.type === 'redeem').length,
      };
    }).sort((a, b) => b.sales - a.sales);

    return {
      sales,
      prevSales,
      orders: buy.length,
      average: buy.length ? sales / buy.length : 0,
      active: perUser.size,
      repeatRate: perUser.size ? Math.round((repeaters / perUser.size) * 100) : 0,
      joined: customers.filter((u) => new Date(u.joinedAt).getTime() >= since).length,
      buckets,
      hours,
      peak: Math.max(0, ...hours),
      items: [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
      top,
      rows,
    };
  }, [db.users, db.transactions, days, activeScope]);

  const maxSales = Math.max(1, ...data.buckets.map((b) => b.sales));
  const maxItem = Math.max(1, ...data.items.map(([, n]) => n));
  const maxBranch = Math.max(1, ...data.rows.map((r) => r.sales));
  const peakHour = data.peak > 0 ? data.hours.indexOf(data.peak) : -1;
  const title = activeScope === 'all' ? 'Across every branch' : branchName(activeScope);

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title={title}
        subtitle={`Sales, customers and busy hours for the last ${days} days.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Branch" className="input h-9 w-auto min-w-44 py-0">
                <option value="all">All branches</option>
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {b.city}
                  </option>
                ))}
              </select>
            )}
            <div className="flex gap-1.5">
              {RANGES.map((r) => (
                <button key={r} onClick={() => setDays(r)} className={chip(days === r)} aria-pressed={days === r}>
                  {r} days
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales" value={formatPeso(data.sales)} hint={change(data.sales, data.prevSales) ?? `${data.orders} orders`} icon={<Receipt className="size-4.5" />} tone="gold" />
        <StatCard label="Average order" value={formatPeso(Math.round(data.average))} hint={`${data.orders} order${data.orders === 1 ? '' : 's'}`} icon={<ShoppingBag className="size-4.5" />} />
        <StatCard label="Repeat customers" value={`${data.repeatRate}%`} hint={`${data.active} bought something`} icon={<Repeat className="size-4.5" />} tone="lavender" />
        <StatCard label="New members" value={data.joined} hint={`joined in ${days} days`} icon={<UserPlus className="size-4.5" />} tone="sky" />
      </div>

      <section className="card relative mt-5 overflow-hidden p-5 sm:p-6">
        <Chamomile className="pointer-events-none absolute -top-2 right-2 h-28 w-auto opacity-30" />
        <h2 className="font-display text-2xl font-semibold text-leaf-800">Sales · {days === 90 ? 'by week' : 'by day'}</h2>
        <div className="mt-5 flex h-40 items-end gap-px sm:gap-1" role="img" aria-label="Sales over time">
          {data.buckets.map((b) => (
            <div key={b.from} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <div
                className="rounded-t-sm bg-leaf-400 transition-colors group-hover:bg-leaf-600"
                style={{ height: `${Math.max(b.sales ? 5 : 2, (b.sales / maxSales) * 100)}%`, opacity: b.sales ? 1 : 0.25 }}
              />
              <span className="pointer-events-none absolute -top-12 left-1/2 z-10 hidden -translate-x-1/2 rounded-md bg-noir px-2 py-1 text-center font-mono text-[10px] whitespace-nowrap text-parchment group-hover:block">
                {b.label}
                <br />
                {formatPeso(b.sales)} · {b.orders}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[10px] text-sepia">
          <span>{data.buckets[0]?.label}</span>
          <span>today</span>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-leaf-800">Busy hours</h2>
          <p className="mt-1 text-sm text-ink/55">{peakHour >= 0 ? `Busiest around ${hourLabel(peakHour)}.` : 'No purchases in this period yet.'}</p>
          <div className="mt-5 flex h-28 items-end gap-0.5" role="img" aria-label="Purchases by hour of day">
            {HOURS.slice(6, 23).map((h) => (
              <div key={h} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                <div
                  className={cn('rounded-t-sm transition-colors', h === peakHour ? 'bg-gold-600' : 'bg-gold-200 group-hover:bg-gold-400')}
                  style={{ height: `${Math.max(data.hours[h] ? 8 : 3, (data.hours[h] / Math.max(1, data.peak)) * 100)}%` }}
                />
                <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 rounded-md bg-noir px-2 py-1 font-mono text-[10px] whitespace-nowrap text-parchment group-hover:block">
                  {hourLabel(h)} · {data.hours[h]}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[10px] text-sepia">
            <span>6am</span>
            <span>12pm</span>
            <span>10pm</span>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-2xl font-semibold text-leaf-800">Favourite drinks</h2>
          {data.items.length === 0 ? (
            <EmptyState icon={<ShoppingBag className="size-7" />} title="No orders yet" message="Popular items appear after the first purchases." />
          ) : (
            <ul className="mt-4 space-y-3">
              {data.items.map(([name, qty]) => (
                <li key={name}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-semibold">{name}</span>
                    <span className="font-mono text-xs text-ink/55">{qty} sold</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200">
                    <div className="h-full rounded-full bg-leaf-400" style={{ width: `${(qty / maxItem) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <h2 className="font-display text-2xl font-semibold text-leaf-800">Top customers</h2>
          <p className="mt-1 text-sm text-ink/55">By spend in the last {days} days.</p>
        </div>
        {data.top.length === 0 ? (
          <EmptyState icon={<UserPlus className="size-7" />} title="No spending yet" message="Your best customers will show up here." />
        ) : (
          <ul className="mt-3 divide-y divide-cream-200">
            {data.top.map((r, i) => (
              <li key={r.user.id}>
                <button onClick={() => openCustomer(r.user.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-cream/60 sm:px-6">
                  <span className="w-5 font-mono text-xs text-sepia">{i + 1}</span>
                  <Avatar name={r.user.name} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.user.name}</span>
                    <span className="block font-mono text-xs text-ink/50">
                      {r.orders} order{r.orders === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="font-display text-lg font-semibold">{formatPeso(r.spent)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isOwner && scope === 'all' && (
        <section className="card mt-5 overflow-hidden">
          <div className="px-5 pt-5 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-leaf-800">Branch leaderboard</h2>
            <p className="mt-1 text-sm text-ink/55">Tap a branch to see only its numbers.</p>
          </div>
          <ul className="mt-3 divide-y divide-cream-200">
            {data.rows.map((r, i) => (
              <li key={r.id}>
                <button onClick={() => setScope(r.id)} className="block w-full px-5 py-3.5 text-left transition hover:bg-cream/60 sm:px-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-semibold">
                      <span className="mr-2 font-mono text-xs text-sepia">{i + 1}</span>
                      {r.name} <span className="font-normal text-ink/50">· {r.city}</span>
                    </span>
                    <span className="font-display text-lg font-semibold">{formatPeso(r.sales)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cream-200">
                    <div className="h-full rounded-full bg-leaf-400" style={{ width: `${(r.sales / maxBranch) * 100}%` }} />
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-ink/50">
                    {r.orders} orders · avg {formatPeso(Math.round(r.average))} · {r.customers} members · {r.redemptions} redeemed
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
