import { MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { BRANCHES } from '../../lib/constants';
import { cn, formatPeso, formatPoints } from '../../lib/utils';

/** Sales, points and redemptions per branch. */
export function BranchBreakdown() {
  const { db, branch } = useApp();
  const rows = useMemo(() => {
    const map = new Map(BRANCHES.map((b) => [b.id, { sales: 0, orders: 0, pts: 0, redeemed: 0, redemptions: 0 }]));
    for (const t of db.transactions) {
      const r = t.branch ? map.get(t.branch) : undefined;
      if (!r) continue;
      if (t.type === 'purchase') {
        r.sales += t.amount ?? 0;
        r.orders += 1;
        r.pts += t.points;
      } else if (t.type === 'redeem') {
        r.redeemed += Math.abs(t.points);
        r.redemptions += 1;
      }
    }
    return BRANCHES.map((b) => ({ ...b, ...map.get(b.id)! }));
  }, [db.transactions]);
  const max = Math.max(1, ...rows.map((r) => r.sales));

  return (
    <section className="card mt-5 overflow-hidden">
      <div className="px-5 pt-5">
        <p className="eyebrow">By location</p>
        <h2 className="font-display text-2xl font-semibold text-leaf-800">Branches</h2>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-y border-cream-200 bg-cream/60 font-brand text-[10px] tracking-[0.14em] text-sepia uppercase">
            <tr>
              <th className="px-5 py-2.5 font-bold">Branch</th>
              <th className="px-5 py-2.5 font-bold">Sales</th>
              <th className="px-5 py-2.5 font-bold">Orders</th>
              <th className="px-5 py-2.5 font-bold">Pts issued</th>
              <th className="px-5 py-2.5 font-bold">Redeemed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-cream-200">
            {rows.map((r) => (
              <tr key={r.id} className={cn(r.id === branch && 'bg-mint-50/70')}>
                <td className="px-5 py-3">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    {r.id === branch && <MapPin className="size-3.5 text-leaf-600" aria-label="This device's branch" />}
                    {r.name}
                  </p>
                  <p className="text-xs text-ink/50">{r.city}</p>
                </td>
                <td className="px-5 py-3">
                  <p className="font-mono text-ink">{formatPeso(r.sales)}</p>
                  <div className="mt-1 h-1.5 w-28 rounded-full bg-cream-200">
                    <div className="h-full rounded-full bg-leaf-400" style={{ width: `${(r.sales / max) * 100}%` }} />
                  </div>
                </td>
                <td className="px-5 py-3 font-mono text-ink/70">{r.orders}</td>
                <td className="px-5 py-3 font-mono text-ink/70">{formatPoints(r.pts)}</td>
                <td className="px-5 py-3 font-mono text-ink/70">
                  {formatPoints(r.redeemed)} pts <span className="text-ink/40">· {r.redemptions}×</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
