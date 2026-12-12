import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Fern, Lavender, Paper, Postmark, Specimen, VineDivider } from '../components/Botanical';
import { Logo } from '../components/Brand';
import { Button, DemoNotice, Field } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { BRAND_TAGLINE } from '../lib/constants';
import { IS_DEMO } from '../services';
import { formatPeso } from '../lib/utils';
import { cn } from '../lib/utils';
import { MILESTONES } from '../lib/rewards';

import { BRANCHES } from '../lib/constants';

type Mode = 'login' | 'register';

const DEMO_ACCOUNTS = [
  { label: 'Customer', username: 'bea', password: 'demo123' },
  { label: 'New customer', username: 'ana', password: 'demo123' },
  { label: 'Owner', username: 'admin', password: 'admin123' },
  { label: 'Branch admin', username: 'velez', password: 'branch123' },
];

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
});

export function AuthPage() {
  const { login, register, settings } = useApp();
  const { notify } = useToast();
  const [mode, setMode] = useState<Mode>('login');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' });
  const [branchId, setBranchId] = useState<string>(BRANCHES[0].id);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form | 'form', string>>>({});

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined, form: undefined }));
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setErrors({});
  };

  const validate = (): boolean => {
    const er: typeof errors = {};
    if (!form.username.trim()) er.username = 'Username is required.';
    if (!form.password) er.password = 'Password is required.';
    if (mode === 'register') {
      if (form.name.trim().length < 2) er.name = 'Please enter your full name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) er.email = 'Enter a valid email.';
      if (form.username && !/^[a-z0-9._]{3,20}$/i.test(form.username.trim())) er.username = '3–20 letters, numbers, . or _';
      if (form.password && form.password.length < 6) er.password = 'At least 6 characters.';
    }
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    const res = mode === 'login' ? await login(form.username, form.password) : await register({ ...form, branchId });
    setLoading(false);
    if (!res.ok) {
      setErrors({ form: res.error });
      notify('error', mode === 'login' ? 'Sign in failed' : 'Could not create account', res.error);
      return;
    }
    if ('milestone' in res.data) {
      const { user, milestone } = res.data;
      if (milestone) notify('success', `You're our ${MILESTONES[milestone.id].title.toLowerCase()}!`, `Member No. ${user.memberNo} — a special badge is on your profile.`);
      else notify('success', 'Welcome to the Tea Room', `Member No. ${user.memberNo}. Earn points with your first purchase.`);
    } else {
      notify('success', `Welcome back, ${res.data.name.split(' ')[0]}!`);
    }
  };

  const fillDemo = (u: string, p: string) => {
    setMode('login');
    setForm((f) => ({ ...f, username: u, password: p }));
    setErrors({});
  };

  return (
    <div
      className="relative min-h-dvh overflow-hidden bg-noir text-parchment"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 .95 0 0 0 0 .85 0 0 0 .05 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\"), radial-gradient(ellipse at 30% 20%, #2b2a24 0%, #1c1b17 60%)",
      }}
    >
      {/* Mobile-only corner botanicals */}
      <Fern className="pointer-events-none absolute -bottom-6 -left-8 h-64 w-auto -rotate-12 opacity-50 lg:hidden" />
      <Lavender className="pointer-events-none absolute -right-6 -bottom-4 h-56 w-auto rotate-12 opacity-50 lg:hidden" />

      <div className="relative mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        {/* ── Collage (desktop) / compact header (mobile) ── */}
        <div className="relative">
          <motion.div {...fadeUp(0)}>
            <Paper tape="top" rotate={-1.5} className="mx-auto w-full max-w-[20rem] px-8 pt-8 pb-6 text-center lg:max-w-sm">
              <Logo className="mx-auto h-32 w-32 sm:h-40 sm:w-40" />
              <p className="-mt-1 font-brand text-[15px] font-extrabold tracking-[0.2em] text-leaf-700 uppercase">{BRAND_TAGLINE}</p>
              <p className="font-script text-2xl text-sepia">and every visit, a little bloom</p>
              <VineDivider className="mx-auto my-2 h-5 w-48" />
              <p className="font-brand text-[10px] font-bold tracking-[0.28em] text-ink/60 uppercase">Loyalty Card · Authentic Taiwanese Tea</p>
            </Paper>
          </motion.div>

          <div className="mt-10 hidden grid-cols-4 items-end gap-4 lg:grid">
            <motion.div {...fadeUp(0.15)}>
              <Specimen name="Fern" caption="Filix" rotate={-4} className="h-60" tape="corner" />
            </motion.div>
            <motion.div {...fadeUp(0.25)}>
              <Specimen name="Lavender" caption="Lavandula" rotate={3} tone="sage" className="h-48" />
            </motion.div>
            <motion.div {...fadeUp(0.35)}>
              <Paper tone="kraft" rotate={-3} className="h-44">
                <div className="flex h-full flex-col items-center justify-center px-2 text-center">
                  <span className="mb-3 size-4 rounded-full border-2 border-sepia/50 bg-noir/80" />
                  <p className="font-display text-4xl leading-none font-semibold text-ink">1 pt</p>
                  <p className="mt-1 font-mono text-[11px] text-ink/70">every {formatPeso(settings.pesosPerPoint)}</p>
                  <p className="mt-2 font-script text-lg text-sepia">keep growing</p>
                </div>
              </Paper>
            </motion.div>
            <motion.div {...fadeUp(0.45)}>
              <Specimen name="TeaSprig" caption="Camellia" rotate={4} className="h-56" tape="top" />
            </motion.div>
          </div>
          <Postmark className="absolute -top-4 right-2 hidden size-28 rotate-12 opacity-70 invert lg:block" />
        </div>

        {/* ── Form sheet ── */}
        <motion.div {...fadeUp(0.1)} className="w-full">
          <Paper tape="corner" rotate={0.6} className="mx-auto w-full max-w-md px-6 py-8 text-ink sm:px-9 sm:py-10">
            <div className="text-center">
              <p className="eyebrow">{mode === 'login' ? 'Members' : 'New member'}</p>
              <h1 className="mt-1 font-display text-5xl leading-none font-semibold text-leaf-800">
                {mode === 'login' ? 'Welcome back' : 'Join us'}
              </h1>
              <p className="mt-2 font-script text-2xl text-sepia">
                {mode === 'login' ? 'your tea has missed you' : 'start your loyalty card'}
              </p>
            </div>

            <div className="relative mt-6 grid grid-cols-2 border-b border-sepia/20">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => switchMode(m)}
                  className={cn(
                    'relative h-11 font-brand text-[11px] font-bold tracking-[0.16em] uppercaser uppercase transition-colors',
                    mode === m ? 'text-leaf-700' : 'text-ink/40 hover:text-ink/70',
                  )}
                >
                  {m === 'login' ? 'Sign in' : 'Sign up'}
                  {mode === m && (
                    <motion.span layoutId="authTab" className="absolute inset-x-6 -bottom-px h-[3px] rounded-full bg-leaf-500" />
                  )}
                </button>
              ))}
            </div>

            <form onSubmit={submit} noValidate className="mt-6 space-y-4">
              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    key="reg"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <Field label="Full name" htmlFor="name" error={errors.name}>
                      <input id="name" className="input" value={form.name} onChange={set('name')} placeholder="Juan Dela Cruz" autoComplete="name" />
                    </Field>
                    <Field label="Email" htmlFor="email" error={errors.email}>
                      <input id="email" type="email" className="input" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
                    </Field>
                    <Field label="Your branch" htmlFor="branch">
                      <select id="branch" className="input" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                        {BRANCHES.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} · {b.city}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </motion.div>
                )}
              </AnimatePresence>
              <Field label="Username" htmlFor="username" error={errors.username}>
                <input id="username" className="input" value={form.username} onChange={set('username')} placeholder="e.g. bea" autoComplete="username" autoCapitalize="none" />
              </Field>
              <Field label="Password" htmlFor="password" error={errors.password}>
                <div className="relative">
                  <input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    className="input pr-12"
                    value={form.password}
                    onChange={set('password')}
                    placeholder="••••••"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1.5 text-ink/45 hover:text-ink"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                  </button>
                </div>
              </Field>

              {errors.form && <p className="rounded-lg bg-rose-100 px-4 py-3 text-sm font-medium text-rose-700">{errors.form}</p>}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={loading}
                icon={!loading && (mode === 'login' ? <LogIn className="size-4" /> : <UserPlus className="size-4" />)}
              >
                {loading ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create my card'}
              </Button>
            </form>

            {/* Demo accounts as kraft tags (local demo mode only) */}
            {IS_DEMO && (
            <div className="mt-7">
              <p className="eyebrow mb-2.5 text-center">Demo accounts · tap to fill</p>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((a, i) => (
                  <button
                    key={a.username}
                    onClick={() => fillDemo(a.username, a.password)}
                    className="kraft group relative rounded-sm px-2 pt-5 pb-2.5 text-center shadow-soft transition hover:-translate-y-0.5"
                    style={{ transform: `rotate(${[-2, 1, -1][i]}deg)` }}
                  >
                    <span className="absolute top-1.5 left-1/2 size-2.5 -translate-x-1/2 rounded-full border border-sepia/50 bg-parchment" />
                    <span className="block font-display text-lg leading-tight font-semibold text-ink">{a.label}</span>
                    <span className="block font-mono text-[10px] text-ink/65">
                      {a.username} / {a.password}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            )}

            <DemoNotice className="mt-6" />
          </Paper>
        </motion.div>
      </div>
    </div>
  );
}
