import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Gift, History, Minus, Plus, Receipt, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ActivityItem } from '../../components/ActivityItem';
import { MilestoneChip } from '../../components/Milestone';
import { PurchaseModal } from '../../components/PurchaseModal';
import { RedeemModal } from '../../components/RedeemModal';
import { Avatar, Button, EmptyState, Field } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { Fern } from '../../components/Botanical';
import { cn, formatDate, formatPeso, formatPoints, roundPts } from '../../lib/utils';

type Mode = 'add' | 'deduct';

export function CustomerDrawer({ customerId, onClose }: { customerId: string | null; onClose: () => void }) {
  const { db, adjustPoints, transactionsFor } = useApp();
  const { notify } = useToast();
  const customer = db.users.find((u) => u.id === customerId) ?? null;
  const [mode, setMode] = useState<Mode>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({});
  const [saving, setSaving] = useState(false);
  const [buying, setBuying] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    setMode('add');
    setAmount('');
    setReason('');
    setErrors({});
    setFixOpen(false);
  }, [customerId]);

  useEffect(() => {
    if (!customerId || buying || redeeming) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customerId, onClose, buying, redeeming]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    const n = Number(amount);
    const er: typeof errors = {};
    if (!amount || !Number.isFinite(n) || n <= 0 || roundPts(n) !== n) er.amount = 'Enter points greater than 0, up to 2 decimals.';
    else if (mode === 'deduct' && n > customer.points) er.amount = `Balance is only ${formatPoints(customer.points)} pts.`;
    if (reason.trim().length < 3) er.reason = 'Add a short reason (min 3 characters).';
    setErrors(er);
    if (Object.keys(er).length) return;

    setSaving(true);
    const res = await adjustPoints(customer.id, mode === 'add' ? n : -n, reason);
    setSaving(false);
    if (!res.ok) {
      notify('error', 'Adjustment failed', res.error);
      return;
    }
    notify('success', `${mode === 'add' ? 'Added' : 'Deducted'} ${formatPoints(n)} pts`, `${customer.name} now has ${formatPoints(res.data.balanceAfter)} pts.`);
    setAmount('');
    setReason('');
  };

  const history = customer ? transactionsFor(customer.id) : [];
  const milestone = customer ? db.milestones.find((m) => m.userId === customer.id) : undefined;

  return (
    <AnimatePresence>
      {customer && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-noir/50 backdrop-blur-[2px]" onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${customer.name} details`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-cream shadow-lift"
          >
            <div className="relative flex items-start justify-between overflow-hidden border-b border-dashed border-kraft bg-parchment p-6">
              <Fern className="pointer-events-none absolute -right-4 -bottom-10 h-40 w-auto rotate-[20deg] opacity-40" />
              <div className="relative flex items-center gap-4">
                <Avatar name={customer.name} className="size-14 text-lg" />
                <div>
                  <p className="font-display text-2xl font-semibold text-leaf-800">{customer.name}</p>
                  <p className="font-mono text-sm text-leaf-600">
                    No. {customer.memberNo ?? '—'} · @{customer.username}
                  </p>
                  {milestone && <MilestoneChip id={milestone.id} className="my-1" />}
                  <p className="font-mono text-[11px] text-sepia">
                    {customer.email} · joined {formatDate(customer.joinedAt)}
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="relative rounded-md p-2 text-ink/50 hover:bg-cream hover:text-ink" aria-label="Close">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Balance', formatPoints(customer.points), 'text-leaf-700'],
                  ['Earned', formatPoints(customer.totalEarned), 'text-gold-700'],
                  ['Spent', formatPeso(customer.totalSpent), 'text-ink'],
                ].map(([l, v, c]) => (
                  <div key={l as string} className="card p-3.5 text-center">
                    <p className="font-mono text-[10px] font-bold tracking-widest text-sepia uppercase">{l}</p>
                    <motion.p key={String(v)} initial={{ scale: 1.2 }} animate={{ scale: 1 }} className={cn('font-display text-2xl font-semibold', c as string)}>
                      {v}
                    </motion.p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button size="lg" onClick={() => setBuying(true)} icon={<Receipt className="size-4" />}>
                  Record purchase
                </Button>
                <Button size="lg" variant="gold" onClick={() => setRedeeming(true)} icon={<Gift className="size-4" />}>
                  Redeem reward
                </Button>
              </div>
              <p className="mt-1.5 text-center text-xs text-ink/50">Points are calculated and deducted automatically.</p>

              <button
                type="button"
                onClick={() => setFixOpen((o) => !o)}
                aria-expanded={fixOpen}
                className="mt-6 flex w-full items-center justify-between rounded-md border border-dashed border-kraft px-4 py-2.5 text-left font-mono text-xs font-bold text-sepia transition hover:bg-parchment"
              >
                Corrections (manual adjust)
                <ChevronDown className={cn('size-4 transition', fixOpen && 'rotate-180')} />
              </button>
              {fixOpen && (

              <form onSubmit={submit} noValidate className="card mt-2 p-5">
                <p className="text-xs text-ink/60">Only for fixing mistakes. Normal purchases should be recorded above so points are calculated automatically.</p>
                <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-cream p-1">
                  {(['add', 'deduct'] as const).map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => {
                        setMode(m);
                        setErrors({});
                      }}
                      className={cn(
                        'flex h-9 items-center justify-center gap-1.5 rounded-md font-mono text-xs font-bold transition',
                        mode === m ? (m === 'add' ? 'bg-leaf-600 text-parchment' : 'bg-rose-700 text-parchment') : 'text-ink/60',
                      )}
                    >
                      {m === 'add' ? <Plus className="size-4" /> : <Minus className="size-4" />}
                      {m === 'add' ? 'Add' : 'Deduct'}
                    </button>
                  ))}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-[120px_1fr]">
                  <Field label="Points" htmlFor="adj-amt" error={errors.amount}>
                    <input id="adj-amt" inputMode="decimal" className="input" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').replace(/^(\d*\.?\d{0,2}).*$/, '$1'))} placeholder="0.00" />
                  </Field>
                  <Field label="Reason" htmlFor="adj-reason" error={errors.reason}>
                    <input id="adj-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={mode === 'add' ? 'e.g. Missed purchase from yesterday' : 'e.g. Duplicate entry'} />
                  </Field>
                </div>
                <Button type="submit" variant={mode === 'add' ? 'primary' : 'danger'} className="mt-4 w-full" loading={saving}>
                  {mode === 'add' ? 'Add points' : 'Deduct points'}
                </Button>
              </form>
              )}

              <p className="mt-7 mb-2 font-display text-2xl font-semibold text-leaf-800">Transaction history</p>
              <div className="card overflow-hidden">
                {history.length === 0 ? (
                  <EmptyState icon={<History className="size-7" />} title="No transactions" message="This customer has no activity yet." />
                ) : (
                  <ul className="divide-y divide-dashed divide-cream-200">
                    {history.map((t) => (
                      <ActivityItem key={t.id} txn={t} />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </motion.aside>
          <PurchaseModal open={buying} onClose={() => setBuying(false)} userId={customer.id} />
          <RedeemModal open={redeeming} onClose={() => setRedeeming(false)} userId={customer.id} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
