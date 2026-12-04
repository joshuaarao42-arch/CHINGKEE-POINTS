import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { MILESTONES } from '../lib/rewards';
import type { Milestone, MilestoneId } from '../lib/types';
import { cn, formatDate } from '../lib/utils';
import { Chamomile, Fern, VineDivider } from './Botanical';
import { Button, Modal } from './ui';

/** Vintage wax-seal style rosette for customer milestones. */
export function MilestoneSeal({ id, className }: { id: MilestoneId; className?: string }) {
  const m = MILESTONES[id];
  const gold = id === 'hundredth';
  const petals = 16;
  return (
    <svg viewBox="0 0 120 120" className={cn('drop-shadow-sm', className)} role="img" aria-label={`${m.title} badge`}>
      <g transform="translate(60 60)">
        {Array.from({ length: petals }, (_, i) => (
          <ellipse
            key={i}
            rx="9"
            ry="20"
            transform={`rotate(${(360 / petals) * i}) translate(0 -36)`}
            fill={gold ? '#c9a45c' : '#7d978b'}
            opacity="0.9"
          />
        ))}
        <circle r="40" fill={gold ? '#b08a3e' : '#5c766b'} />
        <circle r="34" fill="none" stroke="#f8f2e4" strokeWidth="1" strokeDasharray="2 3" opacity="0.8" />
        <text y="-12" textAnchor="middle" fill="#f8f2e4" fontFamily="Courier Prime, monospace" fontSize="8" fontWeight="700" letterSpacing="2">
          MEMBER
        </text>
        <text y="14" textAnchor="middle" fill="#f8f2e4" fontFamily="Cormorant Garamond, serif" fontSize={gold ? 26 : 30} fontWeight="700" fontStyle="italic">
          {m.short}
        </text>
        <text y="27" textAnchor="middle" fill="#f8f2e4" fontFamily="Courier Prime, monospace" fontSize="6" letterSpacing="1.5" opacity="0.85">
          TEA ROOM
        </text>
      </g>
    </svg>
  );
}

/** Compact inline chip, e.g. next to a customer's name. */
export function MilestoneChip({ id, className }: { id: MilestoneId; className?: string }) {
  const gold = id === 'hundredth';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase',
        gold ? 'border-gold-300 bg-gold-50 text-gold-700' : 'border-leaf-300 bg-mint-50 text-leaf-700',
        className,
      )}
    >
      ✿ {MILESTONES[id].title}
    </span>
  );
}

/** Shows once to the customer who reached a milestone, until dismissed. */
export function MilestoneCelebration() {
  const { db, currentUser, acknowledgeMilestone } = useApp();
  const pending: Milestone | undefined = currentUser
    ? db.milestones.find((m) => m.userId === currentUser.id && !m.celebrated)
    : undefined;
  if (!currentUser) return null;
  const meta = pending ? MILESTONES[pending.id] : null;

  return (
    <Modal open={!!pending} onClose={() => pending && acknowledgeMilestone(pending.id)} size="sm">
      {pending && meta && (
        <div className="relative text-center">
          <Fern className="pointer-events-none absolute -top-6 -left-8 h-36 w-auto -rotate-12 opacity-40" />
          <Chamomile className="pointer-events-none absolute -top-4 -right-4 h-28 w-auto rotate-12 opacity-50" />
          <motion.div
            initial={{ scale: 0.4, rotate: -30, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 160, damping: 12 }}
            className="relative mx-auto size-36"
          >
            <MilestoneSeal id={pending.id} className="size-36" />
          </motion.div>
          <p className="eyebrow mt-3">A little milestone</p>
          <h2 className="mt-1 font-display text-4xl font-semibold text-leaf-800">You&apos;re our {meta.title}!</h2>
          <p className="font-script text-2xl text-sepia">thank you for being part of our story</p>
          <VineDivider className="mx-auto my-3 h-5 w-48" />
          <p className="text-sm text-ink/65">
            {meta.blurb} Your badge is now on your profile. Joined {formatDate(pending.reachedAt)}.
          </p>
          <Button className="mt-5 w-full" onClick={() => acknowledgeMilestone(pending.id)}>
            Lovely, thank you
          </Button>
        </div>
      )}
    </Modal>
  );
}
