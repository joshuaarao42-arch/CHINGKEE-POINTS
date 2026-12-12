import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Gift, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { branchName } from '../lib/constants';
import { KIND_LABEL, redemptionsToday, rewardStatus, sortedRewards } from '../lib/rewards';
import type { RewardTier, Transaction } from '../lib/types';
import { cn, formatDateTime, formatPeso, formatPoints } from '../lib/utils';
import { Lavender, VineDivider } from './Botanical';
import { Button, Modal, ProgressBar } from './ui';

type Step = 'choose' | 'confirm' | 'done';

/**
 * Staff-only redemption flow. Staff never type a number of points: they pick a
 * reward the customer qualifies for, confirm, and its points are deducted.
 */
export function RedeemModal({ open, onClose, userId }: { open: boolean; onClose: () => void; userId: string }) {
  const { db, redemption, redeemReward, branch } = useApp();
  const { notify } = useToast();
  const [step, setStep] = useState<Step>('choose');
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Transaction | null>(null);
  const customer = db.users.find((u) => u.id === userId);

  useEffect(() => {
    if (open) {
      setStep('choose');
      setSelected(null);
      setError(null);
      setDone(null);
    }
  }, [open]);

  if (!customer) return null;
  const usedToday = redemptionsToday(userId, db.transactions);
  const rewards = sortedRewards(redemption).filter((r) => r.enabled);
  const statuses = new Map(rewards.map((r) => [r.id, rewardStatus(customer, r, redemption, usedToday)]));
  const available = rewards.filter((r) => statuses.get(r.id)?.state === 'available');
  const reward: RewardTier | undefined = rewards.find((r) => r.id === selected);
  const limitHit = redemption.maxPerDay > 0 && usedToday >= redemption.maxPerDay;
  const belowMin = customer.points < redemption.minPoints;

  const confirm = async () => {
    if (!reward) return;
    setLoading(true);
    setError(null);
    const res = await redeemReward(userId, reward.id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      notify('error', 'Redemption failed', res.error);
      return;
    }
    notify('success', `${reward.name} redeemed`, `Ref ${res.data.refCode} · −${reward.points} pts`);
    setDone(res.data);
    setStep('done');
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('info', 'Reference copied');
    } catch {
      notify('error', 'Could not copy', 'Select the code and copy it manually.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 'choose' ? 'Redeem a reward' : step === 'confirm' ? 'Confirm redemption' : undefined}
      size="md"
      dismissible={!loading}
    >
      <AnimatePresence mode="wait">
        {step === 'choose' && (
          <motion.div key="choose" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -20 }}>
            {/* Customer balance */}
            <div className="kraft -mt-2 flex items-center justify-between rounded-lg px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-display text-xl font-semibold text-ink">{customer.name}</p>
                <p className="font-mono text-[11px] text-sepia">
                  @{customer.username}
                  {redemption.maxPerDay > 0 && ` · ${usedToday}/${redemption.maxPerDay} redeemed today`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] tracking-widest text-sepia uppercase">Available</p>
                <p className="font-display text-4xl leading-none font-semibold text-leaf-700">{customer.points}</p>
              </div>
            </div>

            {(belowMin || limitHit) && (
              <p className="mt-3 flex items-start gap-2 rounded-md border border-dashed border-rose-300 bg-rose-100/60 px-3 py-2 text-xs text-rose-700">
                <Lock className="mt-0.5 size-3.5 shrink-0" />
                {limitHit
                  ? `Daily limit reached: ${redemption.maxPerDay} redemption${redemption.maxPerDay === 1 ? '' : 's'} per customer per day.`
                  : `Needs at least ${redemption.minPoints} pts before any reward can be redeemed (${formatPoints(redemption.minPoints - customer.points)} more).`}
              </p>
            )}

            <p className="mt-4 mb-2 font-brand text-[10px] font-bold tracking-[0.16em] text-sepia uppercase">
              {available.length > 0 ? `Qualifies for ${available.length} of ${rewards.length}` : 'Rewards'}
            </p>
            <ul className="space-y-2" role="radiogroup" aria-label="Rewards">
              {rewards.map((r) => {
                const st = statuses.get(r.id)!;
                const ok = st.state === 'available';
                const on = selected === r.id;
                return (
                  <li key={r.id}>
                    <button
                      role="radio"
                      aria-checked={on}
                      disabled={!ok}
                      onClick={() => setSelected(r.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg border p-3 text-left transition',
                        on
                          ? 'border-leaf-600 bg-mint-50 ring-2 ring-leaf-500/30'
                          : ok
                            ? 'border-kraft bg-[#fffaf0] hover:border-leaf-300'
                            : 'cursor-not-allowed border-dashed border-cream-200 bg-cream/40 opacity-70',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-11 shrink-0 place-items-center rounded-full border border-dashed font-mono text-sm font-bold',
                          ok ? 'border-leaf-500 text-leaf-700' : 'border-kraft text-sepia',
                        )}
                      >
                        {r.points}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{r.name}</span>
                        <span className="block truncate text-xs text-ink/55">{r.description}</span>
                        {!ok && st.state !== 'off' && (
                          <span className="mt-1 block">
                            {(st.state === 'short' || st.state === 'belowMin') && (
                              <ProgressBar value={customer.points} max={r.points} className="h-1.5" />
                            )}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right font-mono text-[11px]">
                        {ok ? (
                          <span className={cn('font-bold', on ? 'text-leaf-700' : 'text-leaf-600')}>{on ? '✓ selected' : 'eligible'}</span>
                        ) : st.state === 'short' ? (
                          <span className="text-sepia">{formatPoints(st.need)} more pts</span>
                        ) : st.state === 'belowMin' ? (
                          <span className="text-sepia">{formatPoints(Math.max(st.need, r.points - customer.points))} more pts</span>
                        ) : (
                          <span className="text-sepia">limit reached</span>
                        )}
                        <span className="block text-ink/40">
                          {KIND_LABEL[r.kind]} · {formatPeso(r.value)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <Button className="mt-5 w-full" size="lg" disabled={!reward} onClick={() => setStep('confirm')} icon={<Gift className="size-4" />}>
              {reward ? `Continue with ${reward.name}` : 'Select a reward'}
            </Button>
          </motion.div>
        )}

        {step === 'confirm' && reward && (
          <motion.div key="confirm" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="-mt-2 text-sm text-ink/60">Check the details with the customer, then confirm.</p>
            <div className="card mt-4 p-5">
              <p className="eyebrow">{KIND_LABEL[reward.kind]}</p>
              <p className="font-display text-3xl font-semibold text-leaf-800">{reward.name}</p>
              <p className="text-sm text-ink/60">{reward.description}</p>
              <VineDivider className="my-3 h-4 w-full" />
              <ul className="space-y-1.5 font-mono text-[13px] text-ink/75">
                <li className="flex justify-between">
                  <span>Customer</span>
                  <span className="font-bold text-ink">{customer.name}</span>
                </li>
                <li className="flex justify-between">
                  <span>Current balance</span>
                  <span>{formatPoints(customer.points)} pts</span>
                </li>
                <li className="flex justify-between text-rose-700">
                  <span>Points to deduct</span>
                  <span className="font-bold">−{reward.points} pts</span>
                </li>
                <li className="flex justify-between border-t border-dashed border-sepia/30 pt-1.5 font-bold text-leaf-700">
                  <span>Balance after</span>
                  <span>{formatPoints(customer.points - reward.points)} pts</span>
                </li>
                <li className="flex justify-between">
                  <span>Branch</span>
                  <span>{branchName(branch)}</span>
                </li>
                <li className="flex justify-between text-sepia">
                  <span>Reward value</span>
                  <span>{formatPeso(reward.value)}</span>
                </li>
              </ul>
            </div>
            {error && <p className="mt-3 rounded-lg bg-rose-100 px-4 py-2.5 text-sm font-medium text-rose-700">{error}</p>}
            <div className="mt-5 flex gap-2">
              <Button variant="outline" onClick={() => setStep('choose')} disabled={loading} icon={<ArrowLeft className="size-4" />}>
                Back
              </Button>
              <Button className="flex-1" size="lg" loading={loading} onClick={confirm} icon={!loading && <Check className="size-4" />}>
                {loading ? 'Redeeming…' : `Confirm & deduct ${reward.points} pts`}
              </Button>
            </div>
          </motion.div>
        )}

        {step === 'done' && done && (
          <motion.div key="done" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="relative text-center">
            <Lavender className="pointer-events-none absolute -top-4 right-0 h-32 w-auto rotate-12 opacity-50" />
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 14 }}
              className="mx-auto grid size-16 place-items-center rounded-full bg-gold-100 text-gold-700"
            >
              <Gift className="size-7" />
            </motion.div>
            <p className="eyebrow mt-3">Reward redeemed</p>
            <h2 className="mt-1 font-display text-4xl font-semibold text-leaf-800">{done.rewardName}</h2>
            <p className="font-script text-2xl text-sepia">enjoy, {customer.name.split(' ')[0]}</p>

            <div className="kraft mx-auto mt-4 rounded-lg px-4 py-3">
              <p className="font-mono text-[10px] tracking-widest text-sepia uppercase">Reference number</p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <p className="font-mono text-xl font-bold tracking-wider text-ink select-all">{done.refCode}</p>
                <button onClick={() => copy(done.refCode ?? '')} className="rounded p-1.5 text-sepia hover:bg-black/5" aria-label="Copy reference">
                  <Copy className="size-4" />
                </button>
              </div>
            </div>

            <ul className="card mt-3 space-y-1.5 p-4 text-left font-mono text-[12px] text-ink/70">
              <li className="flex justify-between">
                <span>Date</span>
                <span>{formatDateTime(done.createdAt)}</span>
              </li>
              <li className="flex justify-between">
                <span>Points deducted</span>
                <span className="text-rose-700">{done.points} pts</span>
              </li>
              <li className="flex justify-between">
                <span>Value</span>
                <span>{formatPeso(done.rewardValue ?? 0)}</span>
              </li>
              <li className="flex justify-between">
                <span>Branch</span>
                <span>{branchName(done.branch)}</span>
              </li>
              <li className="flex justify-between">
                <span>Processed by</span>
                <span>{done.staff}</span>
              </li>
              <li className="flex justify-between border-t border-dashed border-sepia/30 pt-1.5 font-bold text-leaf-700">
                <span>New balance</span>
                <span>{done.balanceAfter} pts</span>
              </li>
            </ul>
            <Button className="mt-5 w-full" onClick={onClose}>
              Done
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
