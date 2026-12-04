import { useCallback, useEffect, useState } from 'react';

/** Tiny hash router so the current page survives a refresh without extra deps. */
export function useHashRoute<T extends string>(allowed: readonly T[], fallback: T) {
  const read = useCallback((): T => {
    const raw = window.location.hash.replace(/^#\/?/, '') as T;
    return allowed.includes(raw) ? raw : fallback;
  }, [allowed, fallback]);

  const [route, setRoute] = useState<T>(read);

  useEffect(() => {
    const onHash = () => setRoute(read());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [read]);

  const navigate = useCallback((to: T) => {
    if (window.location.hash !== `#/${to}`) window.location.hash = `/${to}`;
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return [route, navigate] as const;
}
