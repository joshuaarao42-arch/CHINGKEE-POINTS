import { ArrowRight, Gift, Receipt, ScanLine, Sprout, Users } from 'lucide-react';
import { useMemo } from 'react';
import { ActivityItem } from '../../components/ActivityItem';
import { Chamomile } from '../../components/Botanical';
import { Avatar, Button, EmptyState, PageHeader, StatCard } from '../../components/ui';
import { BranchBreakdown } from './BranchBreakdown';
import { branchName } from '../../lib/constants';
import { MilestonePanel } from './MilestonePanel';
import { useApp } from '../../context/AppContext';
import { BRAND_TAGLINE } from '../../lib/constants';
import { formatPeso, formatPoints } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

const DAYS = 14;

export function OverviewPage({ go, openCustomer }: AdminPageProps) {
  const { db, settings, isOwner, branch } = useApp();
  const customers = db.users.filter((u) => u.role === 'customer');
  const purchases = db.transactions.filter((t) => t.type === 'purchase');
  const sales = purchases.reduce((s, t) => s + (t.amount ?? 0), 0);
  const pointsIssued = purchases.reduce((s, t) => s + t.points, 0);
  const outstanding = customers.reduce((s, c) => s + c.points, 0);
  const redeemed = db.transactions.filter((t) => t.type === 'redeem');
  const pointsRedeemed = redeemed.reduce((s, t) => s + Math.abs(t.points), 0);
  const today = new Date().toDateString();
  const todayCount = purchases.filter((t) => new Date(t.createdAt).toDateString() === today).length;
  const top = [...customers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5);
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? 'Unknown';

  // Points issued per day, last 14 days
  const daily = useMemo(() => {
    const out: Array<{ label: string; pts: number; sales: number }> = [];
    for (let i = DAYS - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toDateString();
      const dayTx = purchases.filter((t) => new Date(t.createdAt).toDateString() === key);
      out.push({
        label: d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }),
        pts: dayTx.reduce((s, t) => s + t.points, 0),
        sales: dayTx.reduce((s, t) => s + (t.amount ?? 0), 0),
      });
    }
    return out;
  }, [purchases]);
  const maxPts = Math.max(1, ...daily.map((d) => d.pts));

  return (
    <div>
      <PageHeader
        eyebrow={`Overview · ${BRAND_TAGLINE}`}
        title={isOwner ? 'Chingkeetea at a glance' : `${branchName(branch)} at a glance`}
        subtitle={`Points are earned automatically at ${formatPeso(settings.pesosPerPoint)} per point from completed purchases.`}
        action={
          <Button onClick={() => go('counter')} icon={<ScanLine className="size-4" />}>
            Open counter
          </Button>
        }
      />

      {isOwner && <MilestonePanel />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registered customers" value={customers.length} hint={isOwner ? `${db.memberSeq} member numbers issued` : 'registered at your branch'} icon={<Users className="size-4.5" />} />
        <StatCard label="Total sales" value={formatPeso(sales)} hint={`${purchases.length} purchases · ${todayCount} today`} icon={<Receipt className="size-4.5" />} tone="gold" />
        <StatCard label="Points issued" value={formatPoints(pointsIssued)} hint={`${formatPoints(outstanding)} still held by customers`} icon={<Sprout className="size-4.5" />} tone="lavender" />
        <StatCard
          label="Points redeemed"
          value={formatPoints(pointsRedeemed)}
          hint={`${redeemed.length} redemption${redeemed.length === 1 ? '' : 's'}`}
          icon={<Gift className="size-4.5" />}
          tone="sky"
        />
      </div>

      {/* Daily chart */}
      <section className="card relative mt-5 overflow-hidden p-5 sm:p-6">
        <Chamomile className="pointer-events-none absolute -top-2 right-2 h-32 w-auto opacity-30" />
        <h2 className="font-display text-2xl font-semibold text-leaf-800">Points issued · last {DAYS} days</h2>
        <div className="mt-5 flex h-36 items-end gap-1.5 sm:gap-2" role="img" aria-label={`Points issued per day for the last ${DAYS} days`}>
          {daily.map((d) => (
            <div key={d.label} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="rounded-t-sm bg-leaf-400 transition-colors group-hover:bg-leaf-600"
                style={{ height: `${Math.max(d.pts ? 6 : 2, (d.pts / maxPts) * 100)}%`, opacity: d.pts ? 1 : 0.25 }}
              />
              <span className="pointer-events-none absolute -top-12 left-1/2 z-10 hidden -translate-x-1/2 rounded-md bg-noir px-2 py-1 text-center font-mono text-[10px] whitespace-nowrap text-parchment group-hover:block">
                {d.label}
                <br />
                {formatPoints(d.pts)} pts · {formatPeso(d.sales)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[10px] text-sepia">
          <span>{daily[0]?.label}</span>
          <span>today</span>
        </div>
      </section>

      <BranchBreakdown />

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-display text-2xl font-semibold text-leaf-800">Latest purchases</h2>
            <button onClick={() => go('transactions')} className="flex items-center gap-1 font-brand text-[11px] font-bold tracking-[0.14em] uppercase text-leaf-600 hover:text-leaf-800">
              All <ArrowRight className="size-4" />
            </button>
          </div>
          {purchases.length === 0 ? (
            <EmptyState icon={<Receipt className="size-7" />} title="No purchases yet" message="Completed purchases will appear here." />
          ) : (
            <ul className="mt-2 divide-y divide-dashed divide-cream-200">
              {purchases.slice(0, 6).map((t) => (
                <ActivityItem key={t.id} txn={t} who={nameOf(t.userId)} />
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-leaf-800">Top customers</h2>
              <p className="font-mono text-[11px] text-sepia">by total spend</p>
            </div>
            <button onClick={() => go('customers')} className="flex items-center gap-1 font-brand text-[11px] font-bold tracking-[0.14em] uppercase text-leaf-600 hover:text-leaf-800">
              All <ArrowRight className="size-4" />
            </button>
          </div>
          <ul className="mt-3 space-y-1">
            {top.map((c, i) => (
              <li key={c.id}>
                <button onClick={() => openCustomer(c.id)} className="flex w-full items-center gap-3 rounded-md p-2 text-left transition hover:bg-mint-50">
                  <span className="w-4 font-display text-lg text-sepia italic">{i + 1}</span>
                  <Avatar name={c.name} className="size-9 text-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                    <span className="block font-mono text-xs text-ink/50">{formatPeso(c.totalSpent)} spent</span>
                  </span>
                  <span className="kraft rounded-sm px-2 py-0.5 font-mono text-xs font-bold text-ink">{formatPoints(c.points)} pts</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
