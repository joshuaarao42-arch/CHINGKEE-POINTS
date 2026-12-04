import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { Info, Loader2, X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn, initials } from '../lib/utils';
import { IS_DEMO } from '../services';

/* ───────────── Button ───────────── */

type Variant = 'primary' | 'gold' | 'soft' | 'ghost' | 'outline' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-leaf-600 text-parchment hover:bg-leaf-700 shadow-[0_8px_18px_-10px_#2f3d37]',
  gold: 'bg-gold-300 text-ink hover:bg-gold-200 shadow-[0_8px_18px_-10px_#86642a]',
  soft: 'bg-mint-100 text-leaf-700 hover:bg-mint-200',
  ghost: 'text-ink/70 hover:bg-ink/5 hover:text-ink',
  outline: 'border border-kraft bg-parchment text-ink hover:border-leaf-300 hover:bg-mint-50',
  danger: 'bg-[#b5524a] text-white hover:bg-[#9e463f]',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[11px] rounded-md gap-1.5',
  md: 'h-11 px-5 text-[12px] rounded-lg gap-2',
  lg: 'h-13 px-6 text-[13px] rounded-lg gap-2',
};

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <motion.button
      type={type}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-brand font-bold tracking-[0.1em] uppercase whitespace-nowrap transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </motion.button>
  );
}

/* ───────────── Modal ───────────── */

export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissible?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => panelRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose, dismissible]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-noir/50 backdrop-blur-[2px]"
            onClick={dismissible ? onClose : undefined}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={cn(
              'card relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl rounded-b-none p-6 shadow-lift outline-none sm:rounded-xl sm:p-8',
              size === 'sm' && 'sm:max-w-md',
              size === 'md' && 'sm:max-w-lg',
              size === 'lg' && 'sm:max-w-2xl',
            )}
          >
            {dismissible && (
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink"
              >
                <X className="size-4.5" />
              </button>
            )}
            {title && (
              <h2 id={titleId} className="mb-5 pr-8 font-display text-3xl font-semibold text-leaf-800">
                {title}
              </h2>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────── Progress ───────────── */

export function ProgressBar({
  value,
  max,
  className,
  tone = 'gold',
}: {
  value: number;
  max: number;
  className?: string;
  tone?: 'gold' | 'leaf';
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      className={cn('h-3 overflow-hidden rounded-full bg-[#fffaf0]/80 ring-1 ring-sepia/15', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      <motion.div
        className={cn(
          'relative h-full rounded-full',
          tone === 'gold'
            ? 'bg-gradient-to-r from-gold-300 to-gold-500'
            : 'bg-gradient-to-r from-leaf-300 to-leaf-500',
        )}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgb(255_255_255/0.45)_50%,transparent_70%)] bg-[length:200%_100%] [animation:shine_2.4s_ease-in-out_infinite]" />
      </motion.div>
      <style>{`@keyframes shine{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
    </div>
  );
}

export function ProgressRing({
  value,
  max,
  size = 132,
  stroke = 10,
  children,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#fffaf0cc" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGold)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
        <defs>
          <linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D6B366" />
            <stop offset="100%" stopColor="#86642A" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/* ───────────── Misc ───────────── */

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-grid size-10 shrink-0 place-items-center rounded-full bg-lavender-100 font-display text-base font-bold text-lavender-600 ring-2 ring-parchment',
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-full border border-dashed border-sepia/40 bg-mint-50 text-leaf-500">{icon}</div>
      <p className="font-display text-xl font-semibold text-leaf-800">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-ink/60">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shown only in local demo mode (VITE_API_MODE=local). */
export function DemoNotice({ className, children }: { className?: string; children?: ReactNode }) {
  if (!IS_DEMO) return null;
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-lg border border-dashed border-lavender-300 bg-lavender-50/80 px-4 py-3 text-[13px] leading-relaxed text-lavender-600',
        className,
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0" />
      <p>
        {children ?? (
          <>
            <strong className="font-semibold">Frontend demo.</strong> Accounts, points and history are
            stored only in this browser&apos;s localStorage. Login here is not secure and must not be
            used with real passwords.
          </>
        )}
      </p>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-4xl leading-[1.05] font-semibold text-leaf-800 sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-[15px] text-ink/60">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'mint',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: 'mint' | 'gold' | 'lavender' | 'sky';
}) {
  const tones = {
    mint: 'bg-mint-100 text-leaf-600',
    gold: 'bg-gold-100 text-gold-600',
    lavender: 'bg-lavender-100 text-lavender-600',
    sky: 'bg-rose-100 text-rose-700',
  } as const;
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="font-brand text-[10px] font-bold tracking-[0.16em] text-sepia uppercase">{label}</p>
        <span className={cn('grid size-9 place-items-center rounded-full', tones[tone])}>{icon}</span>
      </div>
      <p className="mt-2 font-display text-4xl font-semibold text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

export function Field({
  label,
  error,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 text-xs font-medium text-[#b5524a]"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
