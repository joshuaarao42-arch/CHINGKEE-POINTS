/**
 * HTTP implementation of LoyaltyApi — starting point for the real backend.
 *
 * Enable with VITE_API_MODE=http and VITE_API_BASE_URL=https://api.example.com
 * The endpoint list and payloads are documented in docs/API.md.
 *
 * Assumptions (change if your backend differs):
 *  - Session is an HttpOnly, Secure, SameSite cookie → `credentials: 'include'`.
 *  - Successful responses: 2xx with JSON body = the `data` value.
 *  - Errors: non-2xx with JSON `{ "error": "Human readable message" }`.
 *  - Mutating requests send the CSRF token from the `csrf_token` cookie as `X-CSRF-Token`
 *    (remove if you use bearer tokens instead of cookies).
 */
import type { Result, Snapshot } from '../../lib/types';
import type { LoyaltyApi } from '../api';

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

const csrfToken = (): string | undefined =>
  document.cookie
    .split('; ')
    .find((c) => c.startsWith('csrf_token='))
    ?.split('=')[1];

async function request<T>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = method !== 'GET' ? csrfToken() : undefined;
    if (token) headers['X-CSRF-Token'] = decodeURIComponent(token);

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const json: unknown = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const message = (json as { error?: string } | null)?.error;
      if (res.status === 401) return { ok: false, error: message ?? 'Please sign in again.' };
      if (res.status === 403) return { ok: false, error: message ?? 'You do not have permission to do that.' };
      if (res.status === 429) return { ok: false, error: message ?? 'Too many attempts. Please wait a moment.' };
      return { ok: false, error: message ?? `Request failed (${res.status}).` };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: 'Cannot reach the server. Check your connection and try again.' };
  }
}

const EMPTY_SNAPSHOT: Snapshot = {
  me: null,
  users: [],
  transactions: [],
  milestones: [],
  settings: { pesosPerPoint: 100, rules: [] },
  redemption: { minPoints: 10, maxPerDay: 1, rewards: [] },
  memberSeq: 0,
  totalOrders: 0,
};

export function createHttpApi(): LoyaltyApi {
  return {
    login: (username, password) => request('POST', '/api/auth/login', { username, password }),
    register: (input) => request('POST', '/api/auth/register', input),
    logout: async () => {
      await request('POST', '/api/auth/logout');
    },

    getSnapshot: async () => {
      const res = await request<Snapshot>('GET', '/api/snapshot');
      return res.ok ? res.data : EMPTY_SNAPSHOT;
    },

    updateProfile: (input) => request('PATCH', '/api/me', input),
    acknowledgeMilestone: async (id) => {
      await request('POST', `/api/me/milestones/${encodeURIComponent(id)}/ack`);
    },

    recordPurchase: (input) => request('POST', '/api/purchases', input),
    redeemReward: (input) => request('POST', '/api/redemptions', input),
    adjustPoints: (input) => request('POST', '/api/adjustments', input),
    updateEarningSettings: (next) => request('PUT', '/api/settings/earning', next),
    updateRedemptionSettings: (next) => request('PUT', '/api/settings/redemption', next),
    markMilestonesSeen: async () => {
      await request('POST', '/api/milestones/seen');
    },

    // No demo tools in production. Optionally add polling/websocket via `subscribe`.
  };
}
