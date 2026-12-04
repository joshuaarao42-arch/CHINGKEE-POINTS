import { cn } from '../lib/utils';

const LOGO_SRC = '/chingkeetea-logo.png';

/** The original ChingkeeTea logo (leaf + wordmark), unmodified. */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src={LOGO_SRC}
      alt="chingkeetea"
      draggable={false}
      // multiply drops the logo's white backdrop onto light surfaces without altering the mark
      className={cn('select-none mix-blend-multiply', className)}
    />
  );
}

/** Leaf-only crop of the original logo file, for compact spots (nav, avatars). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="chingkeetea leaf"
      className={cn('inline-block rounded-2xl bg-white bg-no-repeat shadow-soft', className)}
      style={{
        backgroundImage: `url(${LOGO_SRC})`,
        backgroundSize: '330%',
        backgroundPosition: '41.5% 35%',
      }}
    />
  );
}

