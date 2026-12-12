import { KeyRound, MapPin, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Button, EmptyState, Field, Modal, PageHeader } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { BRANCHES } from '../../lib/constants';
import type { User } from '../../lib/types';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const generatePassword = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
};

type Panel = { kind: 'add'; branchId: string } | { kind: 'reset'; staff: User } | { kind: 'remove'; staff: User } | null;

export function StaffPage() {
  const { db, currentUser, createStaff, resetStaffPassword, removeStaff } = useApp();
  const { notify } = useToast();
  const [panel, setPanel] = useState<Panel>(null);
  const [form, setForm] = useState({ name: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const admins = db.users.filter((u) => u.role === 'admin');
  const owner = admins.filter((u) => !u.branchId);

  const open = (next: Panel) => {
    setForm({ name: '', username: '', password: next?.kind === 'reset' ? generatePassword() : '' });
    setError('');
    setPanel(next);
  };

  const close = () => setPanel(null);

  const submit = async () => {
    if (!panel) return;
    setBusy(true);
    setError('');
    if (panel.kind === 'add') {
      const res = await createStaff({ ...form, branchId: panel.branchId });
      setBusy(false);
      if (!res.ok) return setError(res.error);
      notify('success', 'Branch admin added', `${form.name.trim()} can now sign in as @${form.username.trim().toLowerCase()}.`);
    } else if (panel.kind === 'reset') {
      const res = await resetStaffPassword(panel.staff.id, form.password);
      setBusy(false);
      if (!res.ok) return setError(res.error);
      notify('success', 'Password updated', `Share the new password with ${panel.staff.name} privately.`);
    } else {
      const res = await removeStaff(panel.staff.id);
      setBusy(false);
      if (!res.ok) return setError(res.error);
      notify('info', 'Branch admin removed', panel.staff.name);
    }
    close();
  };

  const input = (key: keyof typeof form) => ({
    id: `staff-${key}`,
    className: 'input',
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setError('');
    },
  });

  const passwordField = (
    <Field label="Password" htmlFor="staff-password">
      <div className="flex gap-2">
        <input {...input('password')} className="input font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} />
        <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))}>
          Generate
        </Button>
      </div>
    </Field>
  );

  return (
    <>
      <PageHeader eyebrow="Staff" title="Branch admins" subtitle="Each branch admin only sees the customers, sales and insights of their own branch." />

      {owner.map((o) => (
        <section key={o.id} className="card mb-5 flex flex-wrap items-center gap-3 p-4 sm:p-5">
          <span className="grid size-10 place-items-center rounded-full bg-mint-100 text-leaf-600">
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{o.name}</p>
            <p className="font-mono text-xs text-ink/50">@{o.username} · all branches</p>
          </div>
          {o.id === currentUser?.id && (
            <Button variant="outline" size="sm" icon={<KeyRound className="size-4" />} onClick={() => open({ kind: 'reset', staff: o })}>
              Change password
            </Button>
          )}
        </section>
      ))}

      <div className="space-y-4">
        {BRANCHES.map((b) => {
          const list = admins.filter((u) => u.branchId === b.id);
          return (
            <section key={b.id} className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 sm:px-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate font-display text-xl font-semibold text-leaf-800">
                    <MapPin className="size-4 shrink-0 text-sepia" />
                    {b.name}
                  </p>
                  <p className="font-mono text-[11px] text-ink/50">{b.city}</p>
                </div>
                <Button variant="soft" size="sm" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'add', branchId: b.id })}>
                  Add admin
                </Button>
              </div>
              {list.length === 0 ? (
                <p className="border-t border-cream-200 px-5 py-4 text-sm text-ink/50 sm:px-6">No admin yet. Nobody can run this branch's counter.</p>
              ) : (
                <ul className="divide-y divide-cream-200 border-t border-cream-200">
                  {list.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                      <Avatar name={u.name} className="size-10" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{u.name}</p>
                        <p className="font-mono text-xs text-ink/50">@{u.username}</p>
                      </div>
                      <Button variant="outline" size="sm" icon={<KeyRound className="size-4" />} onClick={() => open({ kind: 'reset', staff: u })}>
                        Reset password
                      </Button>
                      <button
                        onClick={() => open({ kind: 'remove', staff: u })}
                        className="grid size-9 place-items-center rounded-md text-rose-700 transition hover:bg-rose-100"
                        aria-label={`Remove ${u.name}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {admins.length === 0 && <EmptyState icon={<ShieldCheck className="size-7" />} title="No staff" message="Staff accounts will appear here." />}

      <Modal open={panel?.kind === 'add'} onClose={close} title="Add branch admin" size="sm">
        <div className="space-y-4">
          <Field label="Full name" htmlFor="staff-name">
            <input {...input('name')} placeholder="Juan Dela Cruz" autoComplete="off" />
          </Field>
          <Field label="Username" htmlFor="staff-username">
            <input {...input('username')} placeholder="e.g. juan.velez" autoComplete="off" autoCapitalize="none" />
          </Field>
          {passwordField}
          {error && <p className="text-sm text-rose-700">{error}</p>}
        </div>
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} onClick={submit}>
            Add admin
          </Button>
        </div>
      </Modal>

      <Modal open={panel?.kind === 'reset'} onClose={close} title="Set a new password" size="sm">
        <p className="mb-4 text-sm text-ink/65">{panel?.kind === 'reset' ? `For ${panel.staff.name} (@${panel.staff.username}). This also clears any login lockout.` : ''}</p>
        {passwordField}
        {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} onClick={submit}>
            Save password
          </Button>
        </div>
      </Modal>

      <Modal open={panel?.kind === 'remove'} onClose={close} title="Remove this admin?" size="sm">
        <p className="text-sm text-ink/65">
          {panel?.kind === 'remove' ? `${panel.staff.name} will be signed out and can no longer use the counter. Past transactions keep their name.` : ''}
        </p>
        {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" loading={busy} onClick={submit}>
            Remove
          </Button>
        </div>
      </Modal>
    </>
  );
}
