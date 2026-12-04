import { AnimatePresence, motion } from 'framer-motion';
import { PaperDefs } from './components/Botanical';
import { LogoMark } from './components/Brand';
import { ToastViewport } from './components/ToastViewport';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import { AuthPage } from './pages/AuthPage';
import { AdminApp } from './pages/admin/AdminApp';
import { CustomerApp } from './pages/customer/CustomerApp';

function Root() {
  const { currentUser, ready } = useApp();
  if (!ready) {
    // First snapshot still loading (instant in local mode, a network call in http mode).
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="size-16 animate-pulse" />
          <p className="font-brand text-[11px] font-bold tracking-[0.18em] text-ink/55 uppercase">Loading…</p>
        </div>
      </div>
    );
  }
  const view = !currentUser ? 'auth' : currentUser.role === 'admin' ? 'admin' : 'customer';
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={view + (currentUser?.id ?? '')}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        {view === 'auth' && <AuthPage />}
        {view === 'customer' && <CustomerApp />}
        {view === 'admin' && <AdminApp />}
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <PaperDefs />
        <Root />
        <ToastViewport />
      </AppProvider>
    </ToastProvider>
  );
}
