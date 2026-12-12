import { BRANCHES, MAX_PURCHASE } from '../../lib/constants';
import type { Result, Snapshot, User } from '../../lib/types';
import { roundPts, uid } from '../../lib/utils';
import type { LoyaltyApi } from '../api';

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

const positive = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const TIMEOUT_MS = positive(import.meta.env.VITE_API_TIMEOUT_MS, 15000);
const POLL_MS = positive(import.meta.env.VITE_API_POLL_MS, 30000);
const MAX_RETRIES = 2;

const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Reply<T> = Result<T> & { status: number };

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const failure = (error: string): Result<never> => ({ ok: false, error });

const csrfToken = (): string | undefined =>
  document.cookie
    .split('; ')
    .find((c) => c.startsWith('csrf_token='))
    ?.split('=')[1];

const parseBody = (text: string): unknown => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const messageFor = (status: number, message?: string): string => {
  if (message) return message;
  if (status === 401) return 'Please sign in again.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'That could not be found.';
  if (status === 409) return 'That conflicts with existing data.';
  if (status === 422) return 'Please check the details and try again.';
  if (status === 429) return 'Too many attempts. Please wait a moment.';
  if (status >= 500) return 'The server had a problem. Please try again shortly.';
  return `Request failed (${status}).`;
};

let lastSnapshot: Snapshot | null = null;

async function send<T>(method: string, path: string, body?: unknown): Promise<Reply<T>> {
  const safe = method === 'GET';
  const idempotencyKey = safe ? undefined : uid('req');
  const attempts = safe ? MAX_RETRIES + 1 : 1;
  let message = 'Cannot reach the server. Check your connection and try again.';

  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) await wait(300 * 2 ** (attempt - 1));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
      const token = safe ? undefined : csrfToken();
      if (token) headers['X-CSRF-Token'] = decodeURIComponent(token);

      const res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        credentials: 'include',
        signal: controller.signal,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = parseBody(await res.text());

      if (res.ok) {
        if (json === undefined) return { ok: false, error: 'The server sent an unexpected response.', status: res.status };
        return { ok: true, data: json as T, status: res.status };
      }
      const serverMessage = (json as { error?: unknown } | null | undefined)?.error;
      message = messageFor(res.status, typeof serverMessage === 'string' ? serverMessage : undefined);
      if (res.status >= 500 && attempt < attempts - 1) continue;
      return { ok: false, error: message, status: res.status };
    } catch (error) {
      message =
        (error as Error).name === 'AbortError'
          ? 'The server took too long to respond. Please try again.'
          : 'Cannot reach the server. Check your connection and try again.';
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, error: message, status: 0 };
}

const request = async <T>(method: string, path: string, body?: unknown): Promise<Result<T>> => {
  const { status: _status, ...result } = await send<T>(method, path, body);
  return result as Result<T>;
};

const emptySnapshot = (): Snapshot => ({
  me: null,
  users: [],
  transactions: [],
  milestones: [],
  settings: { pesosPerPoint: 100, rules: [] },
  redemption: { minPoints: 10, maxPerDay: 1, rewards: [] },
  memberSeq: 0,
  totalOrders: 0,
});

const validBranch = (id: string): boolean => BRANCHES.some((b) => b.id === id);

export function createHttpApi(): LoyaltyApi {
  return {
    login: async (username, password) => {
      const uname = username.trim().toLowerCase();
      if (!uname || !password) return failure('Incorrect username or password.');
      const res = await request<User>('POST', '/api/auth/login', { username: uname, password });
      lastSnapshot = null;
      return res;
    },

    register: async (input) => {
      const name = input.name.trim().replace(/\s+/g, ' ');
      const username = input.username.trim().toLowerCase();
      const email = input.email.trim();
      if (name.length < 2) return failure('Please enter your full name.');
      if (!USERNAME_RE.test(username)) return failure('Username: 3–20 lowercase letters, numbers, . or _');
      if (!EMAIL_RE.test(email)) return failure('Please enter a valid email.');
      if (input.password.length < 6) return failure('Password must be at least 6 characters.');
      if (input.password.length > 128) return failure('Password must be 128 characters or fewer.');
      lastSnapshot = null;
      return request('POST', '/api/auth/register', { name, username, email, password: input.password, branchId: input.branchId });
    },

    logout: async () => {
      await request('POST', '/api/auth/logout');
      lastSnapshot = null;
    },

    getSnapshot: async () => {
      const res = await send<Snapshot>('GET', '/api/snapshot');
      if (res.ok) {
        lastSnapshot = res.data;
        return res.data;
      }
      if (res.status === 401) {
        lastSnapshot = null;
        return emptySnapshot();
      }
      return lastSnapshot ?? emptySnapshot();
    },

    updateProfile: async (input) => {
      const name = input.name.trim().replace(/\s+/g, ' ');
      const email = input.email.trim();
      if (name.length < 2) return failure('Please enter your full name.');
      if (!EMAIL_RE.test(email)) return failure('Please enter a valid email.');
      return request('PATCH', '/api/me', {
        name,
        email,
        phone: input.phone.trim().slice(0, 20),
        favoriteDrink: input.favoriteDrink.trim().slice(0, 60),
      });
    },

    acknowledgeMilestone: async (id) => {
      await request('POST', `/api/me/milestones/${encodeURIComponent(id)}/ack`);
    },

    recordPurchase: async (input) => {
      if (!validBranch(input.branchId)) return failure('Choose a valid branch first.');
      if (!Number.isInteger(input.amount) || input.amount <= 0) return failure('Enter the purchase total in whole pesos.');
      if (input.amount > MAX_PURCHASE) return failure(`That looks too large (max ₱${MAX_PURCHASE.toLocaleString('en-PH')}).`);
      return request('POST', '/api/purchases', { ...input, description: input.description.trim().slice(0, 200) });
    },

    redeemReward: async (input) => {
      if (!validBranch(input.branchId)) return failure('Choose a valid branch first.');
      return request('POST', '/api/redemptions', input);
    },

    adjustPoints: async (input) => {
      if (!validBranch(input.branchId)) return failure('Choose a valid branch first.');
      if (!Number.isFinite(input.delta) || input.delta === 0 || roundPts(input.delta) !== input.delta) {
        return failure('Enter points with at most 2 decimals, e.g. 1.25.');
      }
      if (input.reason.trim().length < 3) return failure('Please add a short reason.');
      return request('POST', '/api/adjustments', { ...input, reason: input.reason.trim().slice(0, 200) });
    },

    updateEarningSettings: (next) => request('PUT', '/api/settings/earning', next),
    updateRedemptionSettings: (next) => request('PUT', '/api/settings/redemption', next),

    markMilestonesSeen: async () => {
      await request('POST', '/api/milestones/seen');
    },

    createStaff: (input) => {
      const name = input.name.trim().replace(/\s+/g, ' ');
      const username = input.username.trim().toLowerCase();
      if (name.length < 2) return Promise.resolve(failure('Please enter the full name.'));
      if (!USERNAME_RE.test(username)) return Promise.resolve(failure('Username: 3–20 lowercase letters, numbers, . or _'));
      if (!validBranch(input.branchId)) return Promise.resolve(failure('Choose a branch.'));
      if (input.password.length < 6 || input.password.length > 128) return Promise.resolve(failure('Password must be 6–128 characters.'));
      return request('POST', '/api/staff', { name, username, password: input.password, branchId: input.branchId });
    },

    resetStaffPassword: ({ staffId, password }) => {
      if (password.length < 6 || password.length > 128) return Promise.resolve(failure('Password must be 6–128 characters.'));
      return request('PUT', `/api/staff/${encodeURIComponent(staffId)}/password`, { password });
    },

    removeStaff: (staffId) => request('DELETE', `/api/staff/${encodeURIComponent(staffId)}`),

    subscribe: (onChange) => {
      const tick = () => {
        if (document.visibilityState === 'visible' && lastSnapshot?.me) onChange();
      };
      const timer = window.setInterval(tick, POLL_MS);
      document.addEventListener('visibilitychange', tick);
      window.addEventListener('online', tick);
      return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', tick);
        window.removeEventListener('online', tick);
      };
    },
  };
}
