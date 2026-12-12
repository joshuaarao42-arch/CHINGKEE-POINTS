import { ATTEMPTS_KEY, ATTEMPT_WINDOW_MS, BASE_LOCK_MS, MAX_LOCK_MS, MAX_LOGIN_ATTEMPTS } from '../../lib/constants';

interface Entry {
  count: number;
  first: number;
  lockedUntil: number;
}

type Table = Record<string, Entry>;

const load = (): Table => {
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Table) : {};
  } catch {
    return {};
  }
};

const persist = (table: Table, now: number): void => {
  const live: Table = {};
  for (const [key, entry] of Object.entries(table)) {
    if (entry.lockedUntil > now || now - entry.first < ATTEMPT_WINDOW_MS) live[key] = entry;
  }
  try {
    if (Object.keys(live).length) localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(live));
    else localStorage.removeItem(ATTEMPTS_KEY);
  } catch {
    return;
  }
};

export const lockSecondsLeft = (username: string, now = Date.now()): number => {
  const entry = load()[username];
  if (!entry || entry.lockedUntil <= now) return 0;
  return Math.ceil((entry.lockedUntil - now) / 1000);
};

export const recordFailure = (username: string, now = Date.now()): void => {
  const table = load();
  const current = table[username];
  const fresh = !current || now - current.first >= ATTEMPT_WINDOW_MS;
  const count = fresh ? 1 : current.count + 1;
  const first = fresh ? now : current.first;
  const over = count - MAX_LOGIN_ATTEMPTS;
  const lockedUntil = over >= 0 ? now + Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** over) : 0;
  table[username] = { count, first, lockedUntil };
  persist(table, now);
};

export const clearFailures = (username: string): void => {
  const table = load();
  if (!(username in table)) return;
  delete table[username];
  persist(table, Date.now());
};
