import { Gift, MinusCircle, PlusCircle, Receipt } from 'lucide-react';
import type { ReactNode } from 'react';
import { BRANCHES } from '../lib/constants';
import type { Transaction, TransactionType } from '../lib/types';
import { cn, formatDateTime, formatPeso, formatPoints, ptsLabel } from '../lib/utils';

const meta: Record<TransactionType, { icon: ReactNode; label: string; tone: string }> = {
  purchase: { icon: <Receipt className="size-4.5" />, label: 'Purchase', tone: 'bg-mint-100 text-leaf-600' },
  redeem: { icon: <Gift className="size-4.5" />, label: 'Reward redeemed', tone: 'bg-gold-100 text-gold-700' },
  admin_add: { icon: <PlusCircle className="size-4.5" />, label: 'Staff correction', tone: 'bg-lavender-100 text-lavender-600' },
  admin_deduct: { icon: <MinusCircle className="size-4.5" />, label: 'Staff correction', tone: 'bg-rose-100 text-rose-700' },
};

export const typeLabel = (t: TransactionType): string => meta[t].label;

export function ActivityItem({ txn, who }: { txn: Transaction; who?: string }) {
  const m = meta[txn.type];
  const positive = txn.points > 0;
  const isPurchase = txn.type === 'purchase';
  return (
    <li className="flex items-start gap-3.5 px-4 py-4 sm:px-5">
      <span className={cn('mt-0.5 grid size-10 shrink-0 place-items-center rounded-full', m.tone)}>{m.icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">
              {isPurchase && txn.amount !== undefined ? `${formatPeso(txn.amount)} · ` : ''}
              {txn.description}
            </p>
            <p className="mt-0.5 text-xs text-ink/50">
              {who && <span className="font-medium text-ink/70">{who} · </span>}
              {m.label} · {formatDateTime(txn.createdAt)}
              {txn.branch && ` · ${BRANCHES.find((b) => b.id === txn.branch)?.name ?? ''}`}
              {txn.staff && ` · by ${txn.staff}`}
            </p>
          </div>
          <span
            className={cn(
              'shrink-0 font-mono text-[15px] font-bold',
              positive ? 'text-leaf-600' : txn.points < 0 ? 'text-rose-700' : 'text-ink/40',
            )}
          >
            {positive ? '+' : txn.points < 0 ? '−' : ''}
            {formatPoints(Math.abs(txn.points))} {ptsLabel(txn.points)}
          </span>
        </div>
        {txn.type === 'redeem' && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            {txn.refCode && (
              <span className="kraft rounded-sm px-1.5 py-0.5 font-bold tracking-wide text-ink">Ref {txn.refCode}</span>
            )}
            {txn.rewardValue !== undefined && <span className="text-sepia/80">worth {formatPeso(txn.rewardValue)}</span>}
          </div>
        )}
        {isPurchase && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            {txn.basePoints !== undefined && (
              <span className="rounded-sm border border-mint-300 bg-mint-50 px-1.5 py-0.5 text-leaf-700">
                spend +{formatPoints(txn.basePoints)}
              </span>
            )}
            {(txn.bonuses ?? []).map((b) => (
              <span key={b.id} className="rounded-sm border border-gold-200 bg-gold-50 px-1.5 py-0.5 text-gold-700">
                ✿ {b.label} +{b.points}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
