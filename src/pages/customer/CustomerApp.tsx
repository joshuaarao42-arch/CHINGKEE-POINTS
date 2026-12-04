import { AnimatePresence, motion } from 'framer-motion';
import { Gift, History, Home, LogOut, Sprout, User as UserIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Fern } from '../../components/Botanical';
import { Logo, LogoMark } from '../../components/Brand';
import { MilestoneCelebration } from '../../components/Milestone';
import { Avatar } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { useHashRoute } from '../../lib/useHashRoute';
import { cn, formatPoints } from '../../lib/utils';
import { ActivityPage } from './ActivityPage';
import { HomePage } from './HomePage';
import { PointsPage } from './PointsPage';
import { ProfilePage } from './ProfilePage';
import { RewardsPage } from './RewardsPage';

const ROUTES = ['home', 'points', 'rewards', 'activity', 'profile'] as const;
export type CustomerRoute = (typeof ROUTES)[number];

const NAV: Array<{ id: CustomerRoute; label: string; icon: ReactNode }> = [
  { id: 'home', label: 'Home', icon: <Home className="size-5" /> },
  { id: 'points', label: 'My Points', icon: <Sprout className="size-5" /> },
  { id: 'rewards', label: 'Rewards', icon: <Gift className="size-5" /> },
  { id: 'activity', label: 'Activity', icon: <History className="size-5" /> },
  { id: 'profile', label: 'Profile', icon: <UserIcon className="size-5" /> },
];

export interface CustomerPageProps {
  go: (r: CustomerRoute) => void;
}

export function CustomerApp() {
  const { currentUser, logout } = useApp();
  const { notify } = useToast();
  const [route, go] = useHashRoute(ROUTES, 'home');

  if (!currentUser) return null;

  const props: CustomerPageProps = { go };
  const signOut = () => {
    logout();
    notify('info', 'Signed out', 'See you at the Tea Room!');
  };

  return (
    <div className="relative min-h-dvh pb-28 md:pb-16">
      {/* Background botanical, very faint */}
      <Fern className="pointer-events-none fixed -right-10 bottom-0 hidden h-[70vh] w-auto rotate-[-14deg] opacity-[0.07] lg:block" />

      <header className="sticky top-0 z-40 border-b border-cream-200 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6">
          <button onClick={() => go('home')} className="flex items-center gap-3" aria-label="Go home">
            <Logo className="hidden h-16 w-16 sm:block" />
            <LogoMark className="size-10 sm:hidden" />
            <span className="hidden border-l border-sepia/25 pl-3 text-left lg:block">
              <span className="block font-display text-xl leading-none font-semibold text-leaf-800">The Tea Room</span>
              <span className="block font-mono text-[10px] tracking-[0.24em] text-sepia uppercase">Loyalty card</span>
            </span>
          </button>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => go(n.id)}
                className={cn(
                  'relative flex h-10 items-center gap-2 px-2.5 font-brand whitespace-nowrap lg:px-3.5 text-[11px] font-bold tracking-[0.16em] uppercase transition-colors',
                  route === n.id ? 'text-leaf-700' : 'text-ink/50 hover:text-ink',
                )}
              >
                <span className="hidden lg:inline">{n.icon}</span>
                {n.label}
                {route === n.id && (
                  <motion.span layoutId="custNav" className="absolute inset-x-3 -bottom-0.5 h-[3px] rounded-full bg-leaf-500" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <motion.button
              key={currentUser.points}
              initial={{ scale: 1.15 }}
              animate={{ scale: 1 }}
              onClick={() => go('points')}
              className="kraft flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-sm font-bold text-ink shadow-soft"
            >
              <Sprout className="size-4 text-leaf-600" />
              {formatPoints(currentUser.points)} pts
            </motion.button>
            <Avatar name={currentUser.name} className="hidden sm:inline-grid" />
            <button
              onClick={signOut}
              className="grid size-10 place-items-center rounded-md text-ink/55 transition hover:bg-ink/5 hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {route === 'home' && <HomePage {...props} />}
            {route === 'points' && <PointsPage {...props} />}
            {route === 'rewards' && <RewardsPage {...props} />}
            {route === 'activity' && <ActivityPage {...props} />}
            {route === 'profile' && <ProfilePage {...props} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile bottom nav */}
      <nav
        className="card fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 p-1.5 shadow-lift md:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => go(n.id)}
            className={cn(
              'relative flex flex-col items-center gap-0.5 rounded-lg py-2 text-[11px] font-semibold transition-colors',
              route === n.id ? 'text-leaf-700' : 'text-ink/45',
            )}
          >
            {route === n.id && (
              <motion.span layoutId="mobNav" className="absolute inset-0 rounded-lg bg-mint-100" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
            )}
            <span className="relative">{n.icon}</span>
            <span className="relative">{n.label}</span>
          </button>
        ))}
      </nav>

      <MilestoneCelebration />
    </div>
  );
}
