import { ListOrdered, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActivityItem } from '../../components/ActivityItem';
import { Button, EmptyState, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { TransactionType } from '../../lib/types';
import { BRANCHES } from '../../lib/constants';
import { cn } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

const TYPES: Array<{ id: 'all' | TransactionType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'purchase', label: 'Purchases' },
  { id: 'redeem', label: 'Redemptions' },
  { id: 'admin_add', label: 'Corrections +' },
  { id: 'admin_deduct', label: 'Corrections −' },
];

const PAGE = 25;

export function TransactionsPage({ openCustomer }: AdminPageProps) {
  const { db } = useApp();
  const [type, setType] = useState<'all' | TransactionType>('all');
  const [q, setQ] = useState('');
  const [br, setBr] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const users = useMemo(() => new Map(db.users.map((u) => [u.id, u])), [db.users]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.transactions.filter((t) => {
      if (type !== 'all' && t.type !== type) return false;
      if (br !== 'all' && t.branch !== br) return false;
      if (!term) return true;
      const u = users.get(t.userId);
      return (
        t.description.toLowerCase().includes(term) ||
        String(t.amount ?? '').includes(term) ||
        t.refCode?.toLowerCase().includes(term) ||
        u?.name.toLowerCase().includes(term) ||
        u?.username.includes(term)
      );
    });
  }, [db.transactions, type, q, users, br]);

  return (
    <div>
      <PageHeader eyebrow="Transactions" title="Transaction history" subtitle={`${db.transactions.length} transactions recorded in this browser.`} />

      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(PAGE);
          }}
          placeholder="Search customer, description, amount or reference"
          className="input pl-10"
          aria-label="Search transactions"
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
      >
        <option value="all">All branches</option>
        {BRANCHES.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} · {b.city}
          </option>
        ))}
      </select>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setType(t.id);
              setLimit(PAGE);
            }}
            className={cn('h-9 shrink-0 rounded-md px-4 font-brand text-[11px] font-bold tracking-[0.12em] uppercase transition', type === t.id ? 'bg-leaf-600 text-parchment' : 'bg-parchment text-ink/60 ring-1 ring-cream-200 hover:text-ink')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        {list.length === 0 ? (
          <EmptyState icon={<ListOrdered className="size-7" />} title="No transactions" message="Nothing matches these filters." />
        ) : (
          <ul className="divide-y divide-dashed divide-cream-200">
            {list.slice(0, limit).map((t) => (
              <li key={t.id} className="cursor-pointer transition hover:bg-mint-50" onClick={() => openCustomer(t.userId)}>
                <ul>
                  <ActivityItem txn={t} who={users.get(t.userId)?.name ?? 'Unknown'} />
                </ul>
              </li>
            ))}
          </ul>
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
