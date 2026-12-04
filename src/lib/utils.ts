export const cn = (...classes: Array<string | false | null | undefined>): string =>
  classes.filter(Boolean).join(' ');

const randomInt = (max: number): number => {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
};

export const uid = (prefix = 'id'): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}${randomInt(1e9).toString(36)}`;
};

// No 0/O/1/I to keep codes easy to read aloud at the counter.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomChunk = (len: number): string =>
  Array.from({ length: len }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

/** Generates a redemption reference like CKT-25-7KQ4-M9XA, unique against `existing`. */
export const generateRefCode = (discount: number | string, existing: ReadonlySet<string>): string => {
  for (let i = 0; i < 50; i++) {
    const code = `CKT-${discount}-${randomChunk(4)}-${randomChunk(4)}`;
    if (!existing.has(code)) return code;
  }
  // Practically unreachable; fall back to a timestamp-salted code.
  return `CKT-${discount}-${Date.now().toString(36).toUpperCase()}`;
};

const pesoFmt = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
});

export const formatPeso = (value: number): string => pesoFmt.format(value);

export const formatNumber = (value: number): string => new Intl.NumberFormat('en-PH').format(value);

/** Points are kept to 2 decimal places (₱1 = 0.01 pt at ₱100 per point). */
export const POINT_DECIMALS = 2;

/** Rounds to 2 decimals and removes float noise (0.1 + 0.2 → 0.3). Use after every points calculation. */
export const roundPts = (value: number): number => Math.round(value * 100) / 100;

const ptsWhole = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 });
const ptsFraction = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Display a point value: whole numbers stay plain (12), fractions show 2 decimals (12.50). */
export const formatPoints = (value: number): string => {
  const r = roundPts(value);
  return Number.isInteger(r) ? ptsWhole.format(r) : ptsFraction.format(r);
};

/** "pt" or "pts" for a point value. */
export const ptsLabel = (value: number): string => (roundPts(Math.abs(value)) === 1 ? 'pt' : 'pts');

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });

export const relativeTime = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 7) return `${day}d ago`;
  return formatDate(iso);
};

export const greeting = (date = new Date()): string => {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export const dayKey = (iso: string): string => new Date(iso).toDateString();

export const dayLabel = (iso: string): string => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });
};
