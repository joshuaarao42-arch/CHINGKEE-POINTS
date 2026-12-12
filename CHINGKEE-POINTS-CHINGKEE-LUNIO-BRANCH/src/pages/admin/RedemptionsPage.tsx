import { Gift, Percent, Search, Sprout, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, EmptyState, PageHeader, StatCard } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { branchName } from '../../lib/constants';
import { formatDateTime, formatPeso, formatPoints } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

const PAGE = 25;

export function RedemptionsPage({ go, openCustomer }: AdminPageProps) {
  const { db, branches } = useApp();
  const [q, setQ] = useState('');
  const [br, setBr] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const users = useMemo(() => new Map(db.users.map((u) => [u.id, u])), [db.users]);

  const all = useMemo(() => db.transactions.filter((t) => t.type === 'redeem'), [db.transactions]);
  const sales = db.transactions.reduce((s, t) => s + (t.type === 'purchase' ? (t.amount ?? 0) : 0), 0);
  const ptsRedeemed = all.reduce((s, t) => s + Math.abs(t.points), 0);
  const value = all.reduce((s, t) => s + (t.rewardValue ?? 0), 0);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const inBranch = br === 'all' ? all : all.filter((t) => t.branch === br);
    if (!term) return inBranch;
    return inBranch.filter((t) => {
      const u = users.get(t.userId);
      return (
        t.refCode?.toLowerCase().includes(term) ||
        t.rewardName?.toLowerCase().includes(term) ||
        u?.name.toLowerCase().includes(term) ||
        u?.username.includes(term)
      );
    });
  }, [all, q, users, br]);

  return (
    <div>
      <PageHeader
        eyebrow="Redemptions"
        title="Redemption history"
        subtitle="Every reward redeemed at the counter, with its reference number."
        action={
          <Button onClick={() => go('counter')} icon={<Gift className="size-4" />}>
            Redeem at counter
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Redemptions" value={all.length} icon={<Gift className="size-4.5" />} />
        <StatCard label="Points redeemed" value={formatPoints(ptsRedeemed)} icon={<Sprout className="size-4.5" />} tone="lavender" />
        <StatCard label="Reward value" value={formatPeso(value)} hint="At retail value" icon={<Wallet className="size-4.5" />} tone="gold" />
        <StatCard
          label="Cost vs sales"
          value={sales > 0 ? `${((value / sales) * 100).toFixed(1)}%` : '—'}
          hint={`of ${formatPeso(sales)} total sales`}
          icon={<Percent className="size-4.5" />}
          tone="sky"
        />
      </div>

      <label className="relative mb-4 block">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(PAGE);
          }}
          placeholder="Search reference number, reward or customer"
          className="input pl-10"
          aria-label="Search redemptions"
        />
      </label>

      <select
        value={br}
        onChange={(e) => {
          setBr(e.target.value);
          setLimit(PAGE);
        }}
        aria-label="Filter by branch"
        className="input mb-3 sm:w-72"
        hidden={branches.length < 2}
      >
        <option value="all">All branches</option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} · {b.city}
          </option>
        ))}
      </select>
      <div className="card overflow-hidden">
        {list.length === 0 ? (
          <EmptyState icon={<Gift className="size-7" />} title="No redemptions" message={q ? 'Nothing matches that search.' : 'Redeemed rewards will appear here.'} />
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="border-b border-cream-200 bg-cream/60 font-brand text-[10px] tracking-[0.14em] text-sepia uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Reward</th>
                  <th className="px-5 py-3 font-semibold">Points</th>
                  <th className="px-5 py-3 font-semibold">Value</th>
                  <th className="px-5 py-3 font-semibold">Branch</th>
                  <th className="px-5 py-3 font-semibold">Date · staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-cream-200">
                {list.slice(0, limit).map((t) => (
                  <tr key={t.id} onClick={() => openCustomer(t.userId)} className="cursor-pointer transition hover:bg-mint-50">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold tracking-wide text-ink">{t.refCode}</td>
                    <td className="px-5 py-3.5 font-semibold text-ink">{users.get(t.userId)?.name ?? 'Unknown'}</td>
                    <td className="px-5 py-3.5 text-ink/75">{t.rewardName ?? t.description}</td>
                    <td className="px-5 py-3.5 font-mono text-rose-700">{t.points}</td>
                    <td className="px-5 py-3.5 font-mono text-ink/70">{formatPeso(t.rewardValue ?? 0)}</td>
                    <td className="px-5 py-3.5 text-xs text-ink/65">{branchName(t.branch)}</td>
                    <td className="px-5 py-3.5 text-xs text-ink/55">
                      {formatDateTime(t.createdAt)}
                      {t.staff && ` · ${t.staff}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-dashed divide-cream-200 md:hidden">
              {list.slice(0, limit).map((t) => (
                <li key={t.id}>
                  <button onClick={() => openCustomer(t.userId)} className="w-full p-4 text-left">
                    <div className="flex justify-between gap-3">
                      <span className="font-semibold text-ink">{t.rewardName}</span>
                      <span className="font-mono text-sm font-bold text-rose-700">{formatPoints(t.points)} pts</span>
                    </div>
                    <p className="text-xs text-ink/55">
                      {users.get(t.userId)?.name} · {formatDateTime(t.createdAt)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-bold text-sepia">{t.refCode}</p>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {list.length > limit && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
            Show more ({list.length - limit} left)
          </Button>
        </div>
      )}
    </div>
  );
}
