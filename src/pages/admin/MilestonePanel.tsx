import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, FlaskConical, X } from 'lucide-react';
import { useState } from 'react';
import { MilestoneSeal } from '../../components/Milestone';
import { Button, Modal, ProgressBar } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { MILESTONES } from '../../lib/rewards';
import type { MilestoneId } from '../../lib/types';
import { formatDate } from '../../lib/utils';

/**
 * Customer milestone recognition. Assigned automatically at sign-up
 * (member No. 1 and No. 100); staff only see them here.
 */
export function MilestonePanel() {
  const { db, markMilestonesSeen, addSampleCustomers } = useApp();
  const { notify } = useToast();
  const [confirmFill, setConfirmFill] = useState(false);
  const [filling, setFilling] = useState(false);
  const unseen = db.milestones.filter((m) => !m.staffSeen);
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? 'Unknown';
  const toHundred = 100 - db.memberSeq;
  const fillCount = 99 - db.memberSeq;

  const fill = async () => {
    if (!addSampleCustomers) return;
    setFilling(true);
    const res = await addSampleCustomers(fillCount);
    setFilling(false);
    setConfirmFill(false);
    if (res.ok) notify('info', `${res.data} sample customers added`, 'The next sign-up will be customer No. 100.');
    else notify('error', 'Could not add sample customers', res.error);
  };

  return (
    <>
      <AnimatePresence>
        {unseen.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            className="mb-5 flex items-start gap-3 rounded-lg border border-gold-300 bg-gold-50 p-4"
          >
            <BellRing className="mt-0.5 size-5 shrink-0 text-gold-700" />
            <div className="min-w-0 flex-1 text-sm text-ink">
              {unseen.map((m) => (
                <p key={m.id}>
                  <strong>Milestone reached:</strong> {nameOf(m.userId)} just became our {MILESTONES[m.id].title.toLowerCase()} (
                  {formatDate(m.reachedAt)}). Their badge was added automatically.
                </p>
              ))}
            </div>
            <button onClick={markMilestonesSeen} className="rounded p-1 text-gold-700 hover:bg-gold-100" aria-label="Dismiss milestone notice">
              <X className="size-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="card mb-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Customer recognition</p>
            <h2 className="font-display text-2xl font-semibold text-leaf-800">Milestone members</h2>
          </div>
          <p className="font-mono text-[11px] text-sepia">Assigned automatically · each can only be awarded once</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(Object.keys(MILESTONES) as MilestoneId[]).map((id) => {
            const meta = MILESTONES[id];
            const m = db.milestones.find((x) => x.id === id);
            return (
              <div key={id} className="flex items-center gap-4 rounded-lg border border-dashed border-kraft bg-[#fffaf0] p-4">
                <MilestoneSeal id={id} className={m ? 'size-20 shrink-0' : 'size-20 shrink-0 opacity-30 grayscale'} />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] font-bold tracking-widest text-sepia uppercase">{meta.title}</p>
                  {m ? (
                    <>
                      <p className="truncate font-display text-2xl font-semibold text-ink">{nameOf(m.userId)}</p>
                      <p className="text-xs text-ink/55">Member No. {m.memberNo} · joined {formatDate(m.reachedAt)}</p>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-xl font-semibold text-ink/60">Not yet reached</p>
                      <p className="text-xs text-ink/55">
                        {toHundred > 0 ? `${toHundred} more sign-up${toHundred === 1 ? '' : 's'} to go` : 'Awaiting next sign-up'}
                      </p>
                      <ProgressBar value={db.memberSeq} max={meta.memberNo} className="mt-2 h-1.5" tone="leaf" />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {addSampleCustomers && fillCount > 0 && !db.milestones.some((m) => m.id === 'hundredth') && (
          <button
            onClick={() => setConfirmFill(true)}
            className="mt-3 flex items-center gap-1.5 font-brand text-[10px] font-bold tracking-[0.12em] uppercase text-lavender-600 hover:text-lavender-700"
          >
            <FlaskConical className="size-3.5" /> Demo tool: add {fillCount} sample sign-ups so you can test the 100th
          </button>
        )}
      </section>

      <Modal open={confirmFill} onClose={() => !filling && setConfirmFill(false)} title="Add sample customers?" size="sm" dismissible={!filling}>
        <p className="text-sm text-ink/65">
          This demo tool registers {fillCount} placeholder accounts (“Sample Guest …”) in this browser, so the next real sign-up
          becomes customer No. 100. They count as registered customers. Use “Reset demo data” to remove them.
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setConfirmFill(false)} disabled={filling}>
            Cancel
          </Button>
          <Button className="flex-1" loading={filling} onClick={fill}>
            Add {fillCount}
          </Button>
        </div>
      </Modal>
    </>
  );
}
