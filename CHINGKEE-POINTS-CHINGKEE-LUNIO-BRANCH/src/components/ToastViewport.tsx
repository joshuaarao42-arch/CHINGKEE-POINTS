import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

const icons = {
  success: <CheckCircle2 className="size-5 text-leaf-500" />,
  error: <XCircle className="size-5 text-[#b5524a]" />,
  info: <Info className="size-5 text-lavender-400" />,
};

export function ToastViewport() {
  const { toasts, dismiss } = useToast();
  return (
    <div
      aria-live="polite"
      className="toast-viewport pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4 sm:top-5 sm:right-5 sm:left-auto sm:items-end"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-white/95 p-4 shadow-lift backdrop-blur',
              t.tone === 'error' ? 'border-[#e9c7c3]' : 'border-cream-200',
            )}
          >
            <span className="mt-0.5">{icons[t.tone]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.message && <p className="mt-0.5 text-[13px] text-ink/60">{t.message}</p>}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="rounded-lg p-1 text-ink/40 hover:bg-ink/5 hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="size-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
