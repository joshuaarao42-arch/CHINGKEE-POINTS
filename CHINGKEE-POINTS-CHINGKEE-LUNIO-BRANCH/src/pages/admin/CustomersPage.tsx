import { ChevronRight, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MilestoneChip } from '../../components/Milestone';
import { Avatar, EmptyState, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { cn, formatDate, formatPeso, formatPoints } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

type Sort = 'name' | 'points' | 'spent' | 'recent';

export function CustomersPage({ openCustomer }: AdminPageProps) {
  const { db } = useApp();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('points');

  const customers = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = db.users.filter(
      (u) =>
        u.role === 'customer' &&
        (!term ||
          u.name.toLowerCase().includes(term) ||
          u.username.includes(term) ||
          String(u.memberNo ?? '') === term.replace(/^#/, '') ||
          u.email.toLowerCase().includes(term) ||
          u.phone.replace(/\s/g, '').includes(term.replace(/\s/g, ''))),
    );
    return list.sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : sort === 'points'
          ? b.points - a.points
          : sort === 'spent'
            ? b.totalSpent - a.totalSpent
            : (b.memberNo ?? 0) - (a.memberNo ?? 0),
    );
  }, [db.users, q, sort]);
  const milestoneOf = (id: string) => db.milestones.find((m) => m.userId === id)?.id;

  return (
    <div>
      <PageHeader eyebrow="Customers" title="Customer list" subtitle="Loyalty balances and spending records for every registered customer." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, username, email or phone" className="input pl-10" aria-label="Search customers" />
        </label>
        <div className="flex gap-1 rounded-lg bg-parchment p-1 ring-1 ring-cream-200">
          {(['points', 'spent', 'name', 'recent'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={cn('h-9 rounded-md px-3.5 font-brand text-[11px] font-bold tracking-[0.12em] uppercase capitalize transition', sort === s ? 'bg-leaf-600 text-parchment' : 'text-ink/60 hover:text-ink')}
            >
              {s === 'recent' ? 'Newest' : s}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 px-1 text-xs text-ink/50">
        {customers.length} customer{customers.length === 1 ? '' : 's'}
      </p>

      <div className="card overflow-hidden">
        {customers.length === 0 ? (
          <EmptyState icon={<Users className="size-7" />} title="No customers found" message={q ? `Nothing matches “${q}”.` : 'Registered customers will appear here.'} />
        ) : (
          <>
            {/* table (md+) */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="border-b border-cream-200 bg-cream/60 font-brand text-[10px] tracking-[0.14em] text-sepia uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">No.</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Balance</th>
                  <th className="px-5 py-3 font-semibold">Earned</th>
                  <th className="px-5 py-3 font-semibold">Redeemed</th>
                  <th className="px-5 py-3 font-semibold">Spent</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-cream-200">
                {customers.map((c) => (
                  <tr key={c.id} onClick={() => openCustomer(c.id)} className="cursor-pointer transition hover:bg-mint-50">
                    <td className="px-5 py-3.5 font-mono text-xs text-sepia">{c.memberNo ?? '—'}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} className="size-9 text-xs" />
                        <div>
                          <p className="font-semibold text-ink">{c.name}</p>
                          <p className="font-mono text-xs text-ink/50">@{c.username}</p>
                          {milestoneOf(c.id) && <MilestoneChip id={milestoneOf(c.id)!} className="mt-1" />}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="kraft rounded-sm px-2 py-0.5 font-mono text-xs font-bold text-ink">{formatPoints(c.points)} pts</span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-ink/70">{c.totalEarned}</td>
                    <td className="px-5 py-3.5 font-mono text-ink/70">{c.totalRedeemed}</td>
                    <td className="px-5 py-3.5 font-mono text-ink/70">{formatPeso(c.totalSpent)}</td>
                    <td className="px-5 py-3.5 text-ink/60">{formatDate(c.joinedAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <ChevronRight className="ml-auto size-4 text-ink/30" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* cards (mobile) */}
            <ul className="divide-y divide-cream-200 md:hidden">
              {customers.map((c) => (
                <li key={c.id}>
                  <button onClick={() => openCustomer(c.id)} className="flex w-full items-center gap-3 p-4 text-left">
                    <Avatar name={c.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{c.name}</span>
                      <span className="block font-mono text-xs text-ink/50">
                        @{c.username} · {formatPeso(c.totalSpent)} spent
                      </span>
                    </span>
                    <span className="kraft rounded-sm px-2 py-0.5 font-mono text-xs font-bold text-ink">{formatPoints(c.points)} pts</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
