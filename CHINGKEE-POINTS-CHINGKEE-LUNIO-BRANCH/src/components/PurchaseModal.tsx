import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Receipt, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { MAX_PURCHASE, MENU, MENU_CATEGORIES, branchName } from '../lib/constants';
import { computeEarning } from '../lib/earning';
import type { Transaction } from '../lib/types';
import type { MenuItem } from '../lib/types';
import { cn, formatPeso, formatPoints, ptsLabel } from '../lib/utils';
import { Chamomile, VineDivider } from './Botanical';
import { Button, Modal } from './ui';

/**
 * Staff-only: records a completed purchase. Staff enter the
 * purchase total — points (to 2 decimals) and bonuses are calculated automatically.
 */
export function PurchaseModal({
  open,
  onClose,
  userId,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
}) {
  const { db, settings, recordPurchase, branch } = useApp();
  const { notify } = useToast();
  const [amountText, setAmountText] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [cat, setCat] = useState<MenuItem['category']>('milk');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Transaction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const customer = db.users.find((u) => u.id === userId);

  useEffect(() => {
    if (open) {
      setAmountText('');
      setItems([]);
      setNote('');
      setDone(null);
      setError(null);
    }
  }, [open]);

  const amount = Number(amountText) || 0;
  const rate = settings.pesosPerPoint;

  const preview = useMemo(
    () =>
      computeEarning({
        userId,
        amount,
        carry: customer?.spendCarry ?? 0,
        at: new Date(),
        transactions: db.transactions,
        settings,
      }),
    [userId, amount, customer?.spendCarry, db.transactions, settings],
  );

  const addItem = (id: string) => {
    const item = MENU.find((m) => m.id === id);
    if (!item) return;
    setItems((list) => [...list, id]);
    setAmountText(String(amount + item.price));
    setError(null);
  };
  const clearItems = () => {
    setItems([]);
    setAmountText('');
  };

  const description = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of items) counts.set(id, (counts.get(id) ?? 0) + 1);
    const parts = [...counts].map(([id, n]) => `${n}× ${MENU.find((m) => m.id === id)?.name}`);
    if (note.trim()) parts.push(note.trim());
    return parts.join(', ');
  }, [items, note]);

  const submit = async () => {
    if (!Number.isInteger(amount) || amount <= 0) {
      setError('Enter the purchase total in whole pesos.');
      return;
    }
    setLoading(true);
    const res = await recordPurchase(userId, amount, description);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      notify('error', 'Purchase not recorded', res.error);
      return;
    }
    notify('success', `+${formatPoints(res.data.points)} ${ptsLabel(res.data.points)} earned`, `${formatPeso(amount)} purchase completed.`);
    setDone(res.data);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={done ? undefined : 'Record a purchase'}
      size="md"
      dismissible={!loading}
    >
      <AnimatePresence mode="wait">
        {!done ? (
          <motion.div key="form" exit={{ opacity: 0, x: -20 }}>
            <p className="-mt-3 mb-5 text-sm text-ink/60">
                  For <strong className="text-ink">{customer?.name}</strong> at {branchName(branch)}. Enter the receipt
                  total — points are calculated for you.
                
            </p>

            <label htmlFor="pm-amount" className="label">
              Purchase total
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-display text-2xl text-sepia">₱</span>
              <input
                id="pm-amount"
                autoFocus
                inputMode="numeric"
                placeholder="0"
                value={amountText}
                onChange={(e) => {
                  setAmountText(e.target.value.replace(/[^\d]/g, '').slice(0, 6));
                  setError(null);
                }}
                onKeyDown={(e) => e.key === 'Enter' && amount > 0 && !loading && submit()}
                className="input h-16 pl-11 font-display text-3xl font-semibold"
              />
            </div>

            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-brand text-[10px] font-bold tracking-[0.16em] text-sepia uppercase">Quick add</p>
                {items.length > 0 && (
                  <button onClick={clearItems} className="flex items-center gap-1 text-xs text-ink/50 hover:text-ink">
                    <X className="size-3" /> clear
                  </button>
                )}
              </div>
              <div className="mb-2 flex gap-1" role="tablist" aria-label="Menu category">
                {MENU_CATEGORIES.map((c) => {
                  const n = items.filter((id) => MENU.find((m) => m.id === id)?.category === c.id).length;
                  return (
                    <button
                      key={c.id}
                      role="tab"
                      aria-selected={cat === c.id}
                      onClick={() => setCat(c.id)}
                      className={cn(
                        'rounded-md px-2.5 py-1 font-brand text-[10px] font-bold tracking-[0.14em] uppercase transition',
                        cat === c.id ? 'bg-leaf-600 text-parchment' : 'text-ink/55 hover:bg-cream hover:text-ink',
                      )}
                    >
                      {c.label}
                      {n > 0 && <span className="ml-1 opacity-70">· {n}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {MENU.filter((m) => m.category === cat).map((m) => {
                  const n = items.filter((i) => i === m.id).length;
                  return (
                    <button
                      key={m.id}
                      onClick={() => addItem(m.id)}
                      className="flex items-center gap-1 rounded-md border border-kraft bg-[#fffaf0] px-2.5 py-1.5 text-xs text-ink/75 transition hover:border-leaf-300 hover:bg-mint-50"
                    >
                      {n > 0 ? <span className="font-mono font-bold text-leaf-600">{n}×</span> : <Plus className="size-3" />}
                      {m.name} <span className="text-ink/40">{formatPeso(m.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label htmlFor="pm-note" className="label mt-4">
              Note <span className="font-normal text-ink/40">(optional)</span>
            </label>
            <input
              id="pm-note"
              className="input"
              placeholder="e.g. Receipt #1042"
              maxLength={80}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            {/* Live calculation */}
            <div className="kraft mt-5 rounded-lg p-4">
              <div className="flex items-end justify-between">
                <p className="eyebrow">Points for this purchase</p>
                <p className="font-display text-4xl leading-none font-semibold text-leaf-700">+{amount > 0 ? formatPoints(preview.total) : 0}</p>
              </div>
              <VineDivider className="my-2 h-4 w-full" />
              <ul className="space-y-1 font-mono text-[12px] text-ink/75">
                <li className="flex justify-between">
                  <span>
                    {formatPeso(amount)} ÷ {formatPeso(rate)} per point
                  </span>
                  <span>+{amount > 0 ? formatPoints(preview.basePoints) : 0}</span>
                </li>
                <AnimatePresence initial={false}>
                  {amount > 0 &&
                    preview.bonuses.map((b) => (
                      <motion.li
                        key={b.id}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex justify-between font-bold text-gold-700"
                      >
                        <span>✿ {b.label}</span>
                        <span>+{b.points}</span>
                      </motion.li>
                    ))}
                </AnimatePresence>
                <li className="flex justify-between border-t border-dashed border-sepia/30 pt-1 text-sepia">
                  <span>Counted to 2 decimals · every peso counts</span>
                </li>
              </ul>
            </div>

            {error && <p className="mt-3 rounded-lg bg-rose-100 px-4 py-2.5 text-sm font-medium text-rose-700">{error}</p>}

            <Button
              className="mt-5 w-full"
              size="lg"
              onClick={submit}
              loading={loading}
              disabled={amount <= 0 || amount > MAX_PURCHASE}
              icon={!loading && <Check className="size-4" />}
            >
              {loading ? 'Completing…' : 'Complete purchase'}
            </Button>
            <p className="mt-2 text-center text-[11px] text-ink/45">Points are only added once the purchase is completed.</p>
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="text-center">
            <motion.div
              initial={{ scale: 0.6, rotate: -8, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 180, damping: 14 }}
              className="mx-auto h-28 w-16"
            >
              <Chamomile className="h-28 w-16" />
            </motion.div>
            <p className="eyebrow mt-1">Purchase completed · {formatPeso(done.amount ?? 0)}</p>
            <h2 className="mt-1 font-display text-5xl font-semibold text-leaf-800">
              +{formatPoints(done.points)} <span className="text-3xl">{done.points === 1 ? 'point' : 'points'}</span>
            </h2>
            <p className="mt-1 font-script text-2xl text-sepia">thank you for growing with us</p>

            <ul className="card mt-5 space-y-2 p-4 text-left font-mono text-[13px]">
              <li className="flex justify-between text-ink/70">
                <span>Spend points</span>
                <span>+{formatPoints(done.basePoints ?? 0)}</span>
              </li>
              {(done.bonuses ?? []).map((b, i) => (
                <motion.li
                  key={b.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.1 }}
                  className="flex justify-between font-bold text-gold-700"
                >
                  <span>✿ {b.label}</span>
                  <span>+{b.points}</span>
                </motion.li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-mint-100 px-5 py-3.5">
              <span className="flex items-center gap-2 text-sm font-semibold text-ink/65">
                <Receipt className="size-4" /> New balance
              </span>
              <span className="font-display text-3xl font-semibold text-leaf-700">{formatPoints(done.balanceAfter)} pts</span>
            </div>
            <Button className="mt-5 w-full" onClick={onClose}>
              Done
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
