import { AtSign, CalendarDays, CupSoda, Hash, LogOut, Mail, Pencil, Phone, Save } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Paper, RoseBud, VineDivider } from '../../components/Botanical';
import { MilestoneSeal } from '../../components/Milestone';
import { MILESTONES } from '../../lib/rewards';
import { Avatar, Button, DemoNotice, Field, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { MENU, MENU_CATEGORIES } from '../../lib/constants';
import { formatDate, formatPeso, formatPoints } from '../../lib/utils';
import type { CustomerPageProps } from './CustomerApp';

export function ProfilePage({ go }: CustomerPageProps) {
  const { currentUser, updateProfile, logout, db } = useApp();
  const { notify } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(() => ({
    name: currentUser?.name ?? '',
    email: currentUser?.email ?? '',
    phone: currentUser?.phone ?? '',
    favoriteDrink: currentUser?.favoriteDrink ?? '',
  }));
  if (!currentUser) return null;
  const milestone = db.milestones.find((m) => m.userId === currentUser.id);

  const startEdit = () => {
    setForm({ name: currentUser.name, email: currentUser.email, phone: currentUser.phone, favoriteDrink: currentUser.favoriteDrink });
    setError(null);
    setEditing(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfile(form);
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditing(false);
    notify('success', 'Profile updated');
  };

  return (
    <div>
      <PageHeader eyebrow="My profile" title="Your account" />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-5">
          <Paper tape="top" className="px-6 pt-8 pb-6 text-center">
            <RoseBud className="pointer-events-none absolute -top-4 -left-3 h-32 w-auto -rotate-12 opacity-80" />
            <Avatar name={currentUser.name} className="mx-auto size-20 text-3xl" />
            <p className="mt-3 font-display text-3xl font-semibold text-leaf-800">{currentUser.name}</p>
            <p className="font-mono text-sm text-sepia">
              Member No. {currentUser.memberNo ?? '—'} · @{currentUser.username}
            </p>
            <VineDivider className="mx-auto my-3 h-5 w-48" />
            <p className="eyebrow">Current balance</p>
            <p className="font-display text-6xl leading-none font-semibold text-leaf-700">
              {formatPoints(currentUser.points)} <span className="text-2xl text-sepia italic">pts</span>
            </p>
            <Button variant="soft" size="sm" className="mt-4" onClick={() => go('points')}>
              View my points
            </Button>
          </Paper>
          {milestone && (
            <div className="card relative flex items-center gap-4 overflow-hidden p-5">
              <MilestoneSeal id={milestone.id} className="size-24 shrink-0" />
              <div>
                <p className="eyebrow">Milestone badge</p>
                <p className="font-display text-2xl font-semibold text-leaf-800">{MILESTONES[milestone.id].title}</p>
                <p className="text-sm text-ink/60">{MILESTONES[milestone.id].blurb}</p>
              </div>
            </div>
          )}
          <DemoNotice />
        </div>

        <div className="card p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-leaf-800">Profile information</h2>
            {!editing && (
              <Button variant="outline" size="sm" onClick={startEdit} icon={<Pencil className="size-3.5" />}>
                Edit
              </Button>
            )}
          </div>

          {editing ? (
            <form onSubmit={save} className="space-y-4" noValidate>
              <Field label="Full name" htmlFor="p-name">
                <input id="p-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Email" htmlFor="p-email">
                <input id="p-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="Mobile number" htmlFor="p-phone">
                <input id="p-phone" className="input" value={form.phone} placeholder="09xx xxx xxxx" onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
              <Field label="Favorite drink" htmlFor="p-fav">
                <select id="p-fav" className="input" value={form.favoriteDrink} onChange={(e) => setForm({ ...form, favoriteDrink: e.target.value })}>
                  <option value="">Not set</option>
                  {MENU_CATEGORIES.map((c) => (
                    <optgroup key={c.id} label={c.label}>
                      {MENU.filter((m) => m.category === c.id).map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
              {error && <p className="rounded-lg bg-rose-100 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving} icon={!saving && <Save className="size-4" />}>
                  Save changes
                </Button>
              </div>
            </form>
          ) : (
            <dl className="divide-y divide-dashed divide-cream-200">
              <Info icon={<AtSign className="size-4" />} label="Username" value={`@${currentUser.username}`} />
              <Info icon={<Mail className="size-4" />} label="Email" value={currentUser.email || '—'} />
              <Info icon={<Phone className="size-4" />} label="Mobile" value={currentUser.phone || 'Not set'} />
              <Info icon={<CupSoda className="size-4" />} label="Favorite drink" value={currentUser.favoriteDrink || 'Not set'} />
              <Info icon={<Hash className="size-4" />} label="Member number" value={currentUser.memberNo ? `No. ${currentUser.memberNo}` : '—'} />
              <Info icon={<CalendarDays className="size-4" />} label="Member since" value={formatDate(currentUser.joinedAt)} />
            </dl>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-mint-100 p-4">
              <p className="font-mono text-[11px] tracking-wider text-sepia uppercase">Total earned</p>
              <p className="font-display text-3xl font-semibold text-leaf-700">{formatPoints(currentUser.totalEarned)} pts</p>
            </div>
            <div className="rounded-lg bg-gold-100 p-4">
              <p className="font-mono text-[11px] tracking-wider text-sepia uppercase">Total spent</p>
              <p className="font-display text-3xl font-semibold text-gold-700">{formatPeso(currentUser.totalSpent)}</p>
            </div>
          </div>

          <Button variant="ghost" className="mt-6 w-full" onClick={logout} icon={<LogOut className="size-4" />}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

function Info({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-3.5">
      <span className="grid size-9 place-items-center rounded-xl bg-mint-100 text-leaf-600">{icon}</span>
      <dt className="w-32 shrink-0 text-sm text-ink/55">{label}</dt>
      <dd className="min-w-0 truncate text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}
