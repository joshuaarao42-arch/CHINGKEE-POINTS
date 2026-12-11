import { motion } from 'framer-motion';
import { Clover, RotateCcw, Save, Sparkles, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button, PageHeader, StatCard } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_SETTINGS, RULE_META, convertSpend, luckyCounter } from '../../lib/earning';
import { Fern } from '../../components/Botanical';
import type { BonusRule, EarningSettings } from '../../lib/types';
import { cn, formatPeso, formatPoints, ptsLabel } from '../../lib/utils';
import type { AdminPageProps } from './AdminApp';

/** Form state keeps numbers as strings so fields can be cleared while typing. */
interface Draft {
  pesosPerPoint: string;
  rules: Array<Omit<BonusRule, 'points' | 'param'> & { points: string; param: string }>;
}

const toDraft = (s: EarningSettings): Draft => ({
  pesosPerPoint: String(s.pesosPerPoint),
  rules: s.rules.map((r) => ({ ...r, points: String(r.points), param: r.param === undefined ? '' : String(r.param) })),
});

const fromDraft = (d: Draft): EarningSettings => ({
  pesosPerPoint: Number(d.pesosPerPoint),
  rules: d.rules.map((r) => ({
    id: r.id,
    enabled: r.enabled,
    points: Number(r.points),
    ...(RULE_META[r.id].param ? { param: Number(r.param) } : {}),
  })),
});

export function EarningRulesPage(_: AdminPageProps) {
  const { db, settings, updateSettings } = useApp();
  const { notify } = useToast();
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setDraft(toDraft(settings)), [settings]);

  const dirty = JSON.stringify(fromDraft(draft)) !== JSON.stringify(settings);

  const stats = useMemo(() => {
    const purchases = db.transactions.filter((t) => t.type === 'purchase');
    const today = new Date().toDateString();
    const bonusPts = purchases.reduce((s, t) => s + (t.bonuses ?? []).reduce((a, b) => a + b.points, 0), 0);
    const counts = new Map<string, number>();
    for (const t of purchases) for (const b of t.bonuses ?? []) counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
    return {
      orders: purchases.length,
      today: purchases.filter((t) => new Date(t.createdAt).toDateString() === today).length,
      bonusPts,
      counts,
    };
  }, [db.transactions]);

  const lucky = settings.rules.find((r) => r.id === 'luckyOrder');
  const every = lucky?.param ?? 100;
  const counter = luckyCounter(stats.orders, every);

  const setRule = (i: number, patch: Partial<Draft['rules'][number]>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const save = async () => {
    setSaving(true);
    setError(null);
    const res = await updateSettings(fromDraft(draft));
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      notify('error', 'Rules not saved', res.error);
      return;
    }
    notify('success', 'Earning settings saved', 'They apply to the next purchase.');
  };

  const numeric = (v: string) => v.replace(/[^\d]/g, '').slice(0, 5);

  return (
    <div>
      <PageHeader
        eyebrow="Earning settings"
        title="How customers earn points"
        subtitle="Points are calculated automatically from each completed purchase. Points are kept to 2 decimals, so every peso counts (₱150 = 1.50 pts at ₱100/pt). Changes apply to new purchases only."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Orders so far" value={stats.orders} hint={`${stats.today} today`} icon={<Sparkles className="size-4.5" />} />
        <StatCard
          label="Lucky counter"
          value={lucky?.enabled ? `${counter.current}/${counter.every}` : 'Off'}
          hint={
            lucky?.enabled
              ? `${counter.remaining === 1 ? 'Next customer wins!' : `${counter.remaining} customers to the next winner`} · ${counter.winners} winner${counter.winners === 1 ? '' : 's'} so far`
              : 'Rule disabled'
          }
          icon={<Clover className="size-4.5" />}
          tone="gold"
        />
        <StatCard label="Bonus points given" value={stats.bonusPts} icon={<Sparkles className="size-4.5" />} tone="lavender" />
        <StatCard label="Early birds" value={stats.counts.get('earlyBird') ?? 0} hint="First customer of a day" icon={<Sun className="size-4.5" />} tone="sky" />
      </div>

      {/* Base rate */}
      <div className="card relative mb-4 overflow-hidden p-5 sm:p-6">
        <Fern className="pointer-events-none absolute -right-3 -bottom-8 h-40 w-auto rotate-[15deg] opacity-30" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">Plate No. 0</p>
          <p className="font-display text-2xl font-semibold text-leaf-800">Earning rate</p>
          <p className="text-sm text-ink/60">Customers earn 1 point for every this many pesos spent, counted to 2 decimals.</p>
        </div>
        <label className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-sepia">1 pt per</span>
          <span className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink/50">₱</span>
            <input
              className="input w-28 pl-8 font-mono"
              inputMode="numeric"
              aria-label="Pesos per point"
              value={draft.pesosPerPoint}
              onChange={(e) => setDraft({ ...draft, pesosPerPoint: numeric(e.target.value) })}
            />
          </span>
        </label>
        </div>
        {Number(draft.pesosPerPoint) > 0 && (
          <div className="relative mt-4 flex flex-wrap gap-2 border-t border-dashed border-kraft pt-4">
            {[1, 2.5, 5, 10].map((m) => {
              const rate = Number(draft.pesosPerPoint);
              const amt = Math.round(rate * m);
              const r = convertSpend(amt, 0, rate);
              return (
                <span key={m} className="kraft rounded-sm px-2.5 py-1 font-mono text-xs text-ink">
                  {formatPeso(amt)} → {formatPoints(r.points)} {ptsLabel(r.points)}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Bonus rules */}
      <p className="eyebrow mt-8 mb-3">Bonus plates · stack on top of spend points</p>
      <div className="grid gap-3 md:grid-cols-2">
        {draft.rules.map((r, i) => {
          const meta = RULE_META[r.id];
          const preview: BonusRule = { id: r.id, enabled: r.enabled, points: Number(r.points), param: Number(r.param) };
          return (
            <motion.div
              key={r.id}
              layout
              className={cn(
                'card p-5 transition-opacity',
                !r.enabled && 'opacity-60',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn('grid size-11 shrink-0 place-items-center rounded-full border border-dashed font-display text-lg font-semibold italic', r.enabled ? 'border-leaf-500 text-leaf-700' : 'border-kraft text-sepia')}
                  aria-hidden
                >
                  {meta.plate}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('font-display text-xl font-semibold', r.enabled ? 'text-ink' : 'text-ink/50')}>{meta.name}</p>
                  <p className="text-[13px] text-ink/55">{meta.describe(preview)}</p>
                  <p className="mt-1 font-mono text-[11px] text-ink/40">
                    Awarded {stats.counts.get(r.id) ?? 0}×
                  </p>
                </div>
                <button
                  role="switch"
                  aria-checked={r.enabled}
                  aria-label={`${meta.name} ${r.enabled ? 'on' : 'off'}`}
                  onClick={() => setRule(i, { enabled: !r.enabled })}
                  className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', r.enabled ? 'bg-leaf-600' : 'bg-ink/15')}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    className={cn('absolute top-1 size-5 rounded-full bg-parchment shadow', r.enabled ? 'right-1' : 'left-1')}
                  />
                </button>
              </div>

              <div className={cn('mt-4 grid gap-3', meta.param ? 'grid-cols-2' : 'grid-cols-1')}>
                <label>
                  <span className="label">Bonus points</span>
                  <input
                    className="input font-mono"
                    inputMode="numeric"
                    disabled={!r.enabled}
                    value={r.points}
                    onChange={(e) => setRule(i, { points: numeric(e.target.value) })}
                  />
                </label>
                {meta.param && (
                  <label>
                    <span className="label">{meta.param.label}</span>
                    <span className="relative block">
                      {meta.param.prefix && (
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink/50">
                          {meta.param.prefix}
                        </span>
                      )}
                      <input
                        className={cn('input font-mono', meta.param.prefix && 'pl-8')}
                        inputMode="numeric"
                        disabled={!r.enabled}
                        value={r.param}
                        onChange={(e) => setRule(i, { param: numeric(e.target.value) })}
                      />
                    </span>
                  </label>
                )}
              </div>
              {r.id === 'luckyOrder' && r.enabled && Number(r.param) > 1 && (
                <p className="mt-2 text-xs text-ink/50">
                  Every order counts. When the counter hits {Number(r.param)}, that customer wins and it resets to 0. Tip:
                  set it to 5 to try it in the demo.
                </p>
              )}
              {r.id === 'bigOrder' && r.enabled && Number(r.param) > 0 && (
                <p className="mt-2 text-xs text-ink/50">e.g. a {formatPeso(Number(r.param))} order also earns its normal spend points.</p>
              )}
              {r.id === 'happyHour' && r.enabled && (
                <p className="mt-2 text-xs text-ink/50">24-hour clock, e.g. 14 = 2 PM. The window lasts 3 hours.</p>
              )}
            </motion.div>
          );
        })}
      </div>

      {error && <p className="mt-4 rounded-md border border-rose-300 bg-rose-100 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}

      {/* Save bar */}
      <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-kraft bg-parchment/95 p-3 pl-5 shadow-lift backdrop-blur">
        <p className="text-sm text-ink/60">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="size-3.5" />}
            onClick={() => setDraft(toDraft(DEFAULT_SETTINGS))}
          >
            Defaults
          </Button>
          <Button variant="outline" size="sm" disabled={!dirty || saving} onClick={() => setDraft(toDraft(settings))}>
            Discard
          </Button>
          <Button size="sm" loading={saving} disabled={!dirty} icon={!saving && <Save className="size-3.5" />} onClick={save}>
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}
