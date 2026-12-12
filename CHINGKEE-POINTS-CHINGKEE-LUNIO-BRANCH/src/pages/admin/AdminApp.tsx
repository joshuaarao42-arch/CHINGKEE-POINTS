import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Gift, LayoutDashboard, ListOrdered, LogOut, RotateCcw, ScanLine, ShieldAlert, SlidersHorizontal, Sprout, UserCog, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { BranchPicker } from '../../components/BranchPicker';
import { Fern, Lavender, Paper } from '../../components/Botanical';
import { Logo, LogoMark } from '../../components/Brand';
import { Button, Modal } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { useHashRoute } from '../../lib/useHashRoute';
import { IS_DEMO } from '../../services';
import { cn } from '../../lib/utils';
import { CounterPage } from './CounterPage';
import { CustomerDrawer } from './CustomerDrawer';
import { CustomersPage } from './CustomersPage';
import { EarningRulesPage } from './EarningRulesPage';
import { InsightsPage } from './InsightsPage';
import { OverviewPage } from './OverviewPage';
import { RedemptionsPage } from './RedemptionsPage';
import { RewardSettingsPage } from './RewardSettingsPage';
import { StaffPage } from './StaffPage';
import { TransactionsPage } from './TransactionsPage';

const ROUTES = ['overview', 'counter', 'customers', 'transactions', 'redemptions', 'insights', 'earning', 'rewards', 'staff'] as const;
export type AdminRoute = (typeof ROUTES)[number];

const NAV: Array<{ id: AdminRoute; label: string; icon: ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="size-4.5" /> },
  { id: 'counter', label: 'Counter', icon: <ScanLine className="size-4.5" /> },
  { id: 'customers', label: 'Customers', icon: <Users className="size-4.5" /> },
  { id: 'transactions', label: 'Transactions', icon: <ListOrdered className="size-4.5" /> },
  { id: 'redemptions', label: 'Redemptions', icon: <Gift className="size-4.5" /> },
  { id: 'insights', label: 'Insights', icon: <BarChart3 className="size-4.5" /> },
  { id: 'earning', label: 'Earning rules', icon: <Sprout className="size-4.5" /> },
  { id: 'rewards', label: 'Reward settings', icon: <SlidersHorizontal className="size-4.5" /> },
  { id: 'staff', label: 'Branch admins', icon: <UserCog className="size-4.5" /> },
];

export interface AdminPageProps {
  go: (r: AdminRoute) => void;
  openCustomer: (id: string) => void;
}

export function AdminApp() {
  const { currentUser, logout, resetDemo, isOwner } = useApp();
  const { notify } = useToast();
  const [route, go] = useHashRoute(ROUTES, 'overview');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!currentUser) return null;

  const nav = isOwner ? NAV : NAV.filter((n) => n.id !== 'earning' && n.id !== 'rewards' && n.id !== 'staff');
  const view: AdminRoute = nav.some((n) => n.id === route) ? route : 'overview';

  const props: AdminPageProps = { go, openCustomer: setCustomerId };
  const signOut = () => {
    setCustomerId(null);
    logout();
    notify('info', 'Signed out', 'Staff session ended on this device.');
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      {/* Sidebar (desktop) */}
      {/* Header + footer are fixed; only the nav scrolls, so Sign out is always reachable on short screens. */}
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-hidden bg-noir px-5 py-4 text-parchment lg:flex">
        <Fern className="pointer-events-none absolute -bottom-6 -left-10 h-80 w-auto rotate-[-8deg] opacity-25" />
        <Lavender className="pointer-events-none absolute right-[-30px] bottom-24 h-56 w-auto rotate-12 opacity-20" />
        <Paper tape="top" rotate={-1.5} className="flex shrink-0 items-center gap-2 px-3 py-2">
          <Logo className="h-14 w-14 shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight font-semibold text-leaf-800">Chingkeetea</p>
            <p className="font-brand text-[9px] font-bold tracking-[0.2em] text-sepia uppercase">{isOwner ? 'Owner console' : 'Branch console'}</p>
          </div>
        </Paper>
        <BranchPicker dark className="relative mt-4 shrink-0" />
        <nav className="no-scrollbar relative mt-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Staff navigation">
          {nav.map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className={cn(
                'relative flex h-10 w-full items-center gap-3 rounded-md px-3.5 font-brand text-[11px] font-bold tracking-[0.16em] uppercase transition-colors',
                view === n.id ? 'text-ink' : 'text-parchment/65 hover:bg-white/5 hover:text-parchment',
              )}
            >
              {view === n.id && (
                <motion.span layoutId="adminNav" className="kraft absolute inset-0 rounded-md" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
              )}
              <span className="relative flex items-center gap-3">
                {n.icon}
                {n.label}
              </span>
            </button>
          ))}
        </nav>
        <div className="relative mt-3 shrink-0 space-y-2 border-t border-white/10 pt-3">
          {IS_DEMO && (
            <p className="flex items-center gap-1.5 text-[11px] leading-snug text-gold-100/80" title="Staff tools edit this browser's localStorage. No server, no real security.">
              <ShieldAlert className="size-3.5 shrink-0 text-gold-200" /> Frontend demo · not secure
            </p>
          )}
          <div className="rounded-md bg-white/5 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{currentUser.name}</p>
              <p className="font-mono text-xs text-white/50">@{currentUser.username}</p>
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-1.5">
              <button
                onClick={signOut}
                className="flex h-9 items-center justify-center gap-2 rounded-md bg-parchment font-brand text-[11px] font-bold tracking-[0.14em] text-ink uppercase transition hover:bg-white"
              >
                <LogOut className="size-4" /> Sign out
              </button>
              {resetDemo && (
              <button
                onClick={() => setConfirmReset(true)}
                className="grid size-9 place-items-center rounded-md text-parchment/60 transition hover:bg-white/10 hover:text-parchment"
                aria-label="Reset demo data"
                title="Reset demo data"
              >
                <RotateCcw className="size-4" />
              </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile / tablet header */}
        <header className="sticky top-0 z-30 border-b border-cream-200 bg-cream/90 backdrop-blur-lg lg:hidden">
          <div className="flex h-16 items-center justify-between px-4">
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-10" />
              <div>
                <p className="font-display text-base leading-tight font-semibold text-leaf-800">{isOwner ? 'Owner console' : 'Branch console'}</p>
                {IS_DEMO && <p className="font-mono text-[10px] text-ink/50">frontend demo</p>}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {resetDemo && (
                <button onClick={() => setConfirmReset(true)} className="rounded-xl p-2.5 text-ink/55 hover:bg-ink/5" aria-label="Reset demo data">
                  <RotateCcw className="size-4.5" />
                </button>
              )}
              <button
                onClick={signOut}
                className="flex h-10 items-center gap-1.5 rounded-md px-3 font-brand text-[11px] font-bold tracking-[0.12em] text-ink/70 uppercase hover:bg-ink/5 hover:text-ink"
              >
                <LogOut className="size-4.5" /> Sign out
              </button>
            </div>
          </div>
          <BranchPicker className="px-4 pb-2" />
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2.5">
            {nav.map((n) => (
              <button
                key={n.id}
                onClick={() => go(n.id)}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3.5 font-brand text-[11px] font-bold tracking-[0.12em] uppercase transition',
                  view === n.id ? 'bg-leaf-600 text-parchment' : 'bg-parchment text-ink/60 ring-1 ring-cream-200',
                )}
              >
                {n.icon}
                {n.label}
              </button>
            ))}
          </nav>
        </header>

        {IS_DEMO && (
          <div className="border-b border-dashed border-lavender-300 bg-lavender-50/70 px-4 py-2 text-center font-mono text-[11px] text-lavender-600 sm:px-8">
            Demo mode — every change is stored locally in this browser and is not production-secure.
          </div>
        )}

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
            >
              {view === 'overview' && <OverviewPage {...props} />}
              {view === 'counter' && <CounterPage {...props} />}
              {view === 'customers' && <CustomersPage {...props} />}
              {view === 'redemptions' && <RedemptionsPage {...props} />}
              {view === 'rewards' && <RewardSettingsPage {...props} />}
              {view === 'transactions' && <TransactionsPage {...props} />}
              {view === 'earning' && <EarningRulesPage {...props} />}
              {view === 'insights' && <InsightsPage {...props} />}
              {view === 'staff' && <StaffPage />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CustomerDrawer customerId={customerId} onClose={() => setCustomerId(null)} />

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset demo data?" size="sm">
        <p className="text-sm text-ink/65">
          This replaces all accounts, points and transactions in this browser with the original sample data and signs
          you out. New accounts you registered will be removed.
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={() => {
              void resetDemo?.();
              setConfirmReset(false);
              notify('info', 'Demo data reset');
            }}
          >
            Reset
          </Button>
        </div>
      </Modal>
    </div>
  );
}
