import { motion } from 'framer-motion';
import { Plus, RotateCcw, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Lavender } from '../../components/Botanical';
import { Button, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_REDEMPTION, KIND_LABEL, rateHealth, returnRate } from '../../lib/rewards';
import type { RedemptionSettings, RewardKind, RewardTier } from '../../lib/types';
import { cn, formatPeso, uid } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

type DraftReward = Omit<RewardTier, 'points' | 'value'> & { points: string; value: string };
interface Draft {
  minPoints: string;
  maxPerDay: string;
  rewards: DraftReward[];
}

const toDraft = (s: RedemptionSettings): Draft => ({
  minPoints: String(s.minPoints),
  maxPerDay: String(s.maxPerDay),
  rewards: s.rewards.map((r) => ({ ...r, points: String(r.points), value: String(r.value) })),
});
const fromDraft = (d: Draft): RedemptionSettings => ({
  minPoints: Number(d.minPoints),
  maxPerDay: Number(d.maxPerDay),
  rewards: d.rewards.map((r) => ({ ...r, points: Number(r.points), value: Number(r.value) })),
});

const HEALTH = {
  safe: { label: 'Sustainable', cls: 'border-leaf-300 bg-mint-50 text-leaf-700' },
  watch: { label: 'Watch margin', cls: 'border-gold-300 bg-gold-50 text-gold-700' },
  risky: { label: 'Too generous', cls: 'border-rose-300 bg-rose-100 text-rose-700' },
} as const;

const numeric = (v: string) => v.replace(/[^\d]/g, '').slice(0, 6);

export function RewardSettingsPage(_: AdminPageProps) {
  const { redemption, settings, updateRedemption } = useApp();
  const { notify } = useToast();
  const [draft, setDraft] = useState<Draft>(() => toDraft(redemption));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rate = settings.pesosPerPoint;

  useEffect(() => setDraft(toDraft(redemption)), [redemption]);
  const dirty = JSON.stringify(fromDraft(draft)) !== JSON.stringify(redemption);

  const avgReturn = useMemo(() => {
    const on = fromDraft(draft).rewards.filter((r) => r.enabled && r.points > 0);
    if (!on.length) return 0;
    return on.reduce((s, r) => s + returnRate(r, rate), 0) / on.length;
  }, [draft, rate]);

  const setReward = (i: number, patch: Partial<DraftReward>) =>
    setDraft((d) => ({ ...d, rewards: d.rewards.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const addReward = () =>
    setDraft((d) => ({
      ...d,
      rewards: [
        ...d.rewards,
        { id: uid('rw'), name: '', description: '', kind: 'discount', points: String(Math.max(Number(d.minPoints) || 10, 20)), value: '30', enabled: true },
      ],
    }));

  const save = async () => {
    setSaving(true);
    setError(null);
    const res = await updateRedemption(fromDraft(draft));
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      notify('error', 'Reward settings not saved', res.error);
      return;
    }
    notify('success', 'Reward settings saved', 'The counter uses the new rewards right away.');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Reward settings"
        title="What points can be redeemed for"
        subtitle="Keep rewards modest so loyalty stays sustainable. Values are shown as a share of what a customer must spend to earn them."
      />

      {/* Profit guide */}
      <div className="card relative mb-5 overflow-hidden p-5 sm:p-6">
        <Lavender className="pointer-events-none absolute -right-4 -bottom-6 h-40 w-auto rotate-12 opacity-30" />
        <div className="relative grid gap-5 sm:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" /> Margin guide
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-leaf-800">
              Average return: {(avgReturn * 100).toFixed(1)}% of spend
            </p>
            <p className="mt-1 text-sm text-ink/60">
              At {formatPeso(rate)} per point, a reward worth ₱V that costs P points gives back V ÷ (P × {formatPeso(rate)}). Aim for
              3% or less; free items cost the shop less than their menu price.
            </p>
          </div>
          <ul className="space-y-1.5 self-center font-mono text-[12px]">
            <li className={cn('rounded-sm border px-2 py-1', HEALTH.safe.cls)}>≤ 3% · {HEALTH.safe.label}</li>
            <li className={cn('rounded-sm border px-2 py-1', HEALTH.watch.cls)}>3–5% · {HEALTH.watch.label}</li>
            <li className={cn('rounded-sm border px-2 py-1', HEALTH.risky.cls)}>&gt; 5% · {HEALTH.risky.label}</li>
          </ul>
        </div>
      </div>

      {/* Global limits */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <label className="card block p-5">
          <span className="label">Minimum points to redeem</span>
          <input className="input font-mono" inputMode="numeric" value={draft.minPoints} onChange={(e) => setDraft({ ...draft, minPoints: numeric(e.target.value) })} />
          <span className="mt-1.5 block text-xs text-ink/55">
            Customers can&apos;t redeem anything until they reach this balance (≈ {formatPeso((Number(draft.minPoints) || 0) * rate)} spent).
          </span>
        </label>
        <label className="card block p-5">
          <span className="label">Redemptions per customer per day</span>
          <input className="input font-mono" inputMode="numeric" value={draft.maxPerDay} onChange={(e) => setDraft({ ...draft, maxPerDay: numeric(e.target.value).slice(0, 2) })} />
          <span className="mt-1.5 block text-xs text-ink/55">0 = no limit. A limit of 1 keeps rewards from stacking on a single visit.</span>
        </label>
      </div>

      <div className="mb-3 flex items-end justify-between">
        <p className="eyebrow">Reward catalog · {draft.rewards.length}</p>
        <Button size="sm" variant="outline" icon={<Plus className="size-3.5" />} onClick={addReward} disabled={draft.rewards.length >= 12}>
          Add reward
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {draft.rewards.map((r, i) => {
          const pts = Number(r.points) || 0;
          const val = Number(r.value) || 0;
          const ret = returnRate({ points: pts, value: val }, rate);
          const health = HEALTH[rateHealth(ret)];
          return (
            <motion.div key={r.id} layout className={cn('card p-5 transition-opacity', !r.enabled && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <input
                  className="input flex-1 font-display text-lg font-semibold"
                  placeholder="Reward name"
                  aria-label="Reward name"
                  maxLength={40}
                  value={r.name}
                  onChange={(e) => setReward(i, { name: e.target.value })}
                />
                <button
                  role="switch"
                  aria-checked={r.enabled}
                  aria-label={`${r.name || 'Reward'} ${r.enabled ? 'on' : 'off'}`}
                  onClick={() => setReward(i, { enabled: !r.enabled })}
                  className={cn('relative mt-2 h-7 w-12 shrink-0 rounded-full transition-colors', r.enabled ? 'bg-leaf-600' : 'bg-ink/15')}
                >
                  <motion.span layout className={cn('absolute top-1 size-5 rounded-full bg-parchment shadow', r.enabled ? 'right-1' : 'left-1')} />
                </button>
              </div>
              <input
                className="input mt-2 text-sm"
                placeholder="Short description shown to customers"
                aria-label="Description"
                maxLength={90}
                value={r.description}
                onChange={(e) => setReward(i, { description: e.target.value })}
              />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <label>
                  <span className="label">Type</span>
                  <select className="input text-sm" value={r.kind} onChange={(e) => setReward(i, { kind: e.target.value as RewardKind })}>
                    {(Object.keys(KIND_LABEL) as RewardKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">Points</span>
                  <input className="input font-mono" inputMode="numeric" value={r.points} onChange={(e) => setReward(i, { points: numeric(e.target.value) })} />
                </label>
                <label>
                  <span className="label">Value ₱</span>
                  <input className="input font-mono" inputMode="numeric" value={r.value} onChange={(e) => setReward(i, { value: numeric(e.target.value) })} />
                </label>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className={cn('rounded-sm border px-2 py-0.5 font-mono text-[11px]', health.cls)}>
                  {(ret * 100).toFixed(1)}% · {health.label}
                </span>
                <span className="font-mono text-[11px] text-sepia">earned after {formatPeso(pts * rate)}</span>
                <button
                  onClick={() => setDraft((d) => ({ ...d, rewards: d.rewards.filter((_, j) => j !== i) }))}
                  className="rounded-md p-1.5 text-ink/40 hover:bg-rose-100 hover:text-rose-700"
                  aria-label={`Remove ${r.name || 'reward'}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {error && <p className="mt-4 rounded-md border border-rose-300 bg-rose-100 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}

      <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-kraft bg-parchment/95 p-3 pl-5 shadow-lift backdrop-blur">
        <p className="text-sm text-ink/60">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" icon={<RotateCcw className="size-3.5" />} onClick={() => setDraft(toDraft(DEFAULT_REDEMPTION))}>
            Defaults
          </Button>
          <Button variant="outline" size="sm" disabled={!dirty || saving} onClick={() => setDraft(toDraft(redemption))}>
            Discard
          </Button>
          <Button size="sm" loading={saving} disabled={!dirty} icon={!saving && <Save className="size-3.5" />} onClick={save}>
            Save rewards
          </Button>
        </div>
      </div>
    </div>
  );
}
