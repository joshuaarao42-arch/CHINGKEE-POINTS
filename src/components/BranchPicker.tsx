import { MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRANCHES, branchName } from '../lib/constants';
import { cn } from '../lib/utils';

const CITIES = [...new Set(BRANCHES.map((b) => b.city))];

/** Which branch this staff device records purchases and redemptions for. */
export function BranchPicker({ className, dark }: { className?: string; dark?: boolean }) {
  const { branch, setBranch, branches, branchLocked } = useApp();
  if (branchLocked) {
    return (
      <div className={cn('block', className)}>
        <span className={cn('mb-1 flex items-center gap-1 font-brand text-[10px] font-bold tracking-[0.16em] uppercase', dark ? 'text-parchment/55' : 'text-sepia')}>
          <MapPin className="size-3" /> Your branch
        </span>
        <p className={cn('flex h-9 items-center rounded-md border px-2.5 text-sm font-semibold', dark ? 'border-white/15 bg-white/5 text-parchment' : 'border-kraft bg-parchment text-ink')}>
          {branchName(branch)}
        </p>
      </div>
    );
  }
  return (
    <label className={cn('block', className)}>
      <span className={cn('mb-1 flex items-center gap-1 font-brand text-[10px] font-bold tracking-[0.16em] uppercase', dark ? 'text-parchment/55' : 'text-sepia')}>
        <MapPin className="size-3" /> Working at
      </span>
      <select
        value={branch}
        onChange={(e) => setBranch(e.target.value)}
        aria-label="Branch"
        className={cn(
          'h-9 w-full rounded-md border px-2.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-leaf-400',
          dark ? 'border-white/15 bg-white/5 text-parchment [&>optgroup]:text-ink [&_option]:text-ink' : 'border-kraft bg-parchment text-ink',
        )}
      >
        {CITIES.map((city) => (
          <optgroup key={city} label={city}>
            {branches.filter((b) => b.city === city).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
