import type { LoyaltyApi } from './api';
import { createHttpApi } from './http/httpApi';
import { createLocalApi } from './local/localApi';

/**
 * Which backend the app talks to.
 *   VITE_API_MODE=local (default) → demo data in this browser's localStorage
 *   VITE_API_MODE=http            → real server at VITE_API_BASE_URL
 */
export const API_MODE: 'local' | 'http' = import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'local';

/** True when demo-only tools (reset data, sample customers, demo accounts) should be shown. */
export const IS_DEMO = API_MODE === 'local';

export const api: LoyaltyApi = API_MODE === 'http' ? createHttpApi() : createLocalApi();

export type { AdjustInput, LoyaltyApi, ProfileInput, PurchaseInput, RedeemInput, RegisterInput, StaffInput } from './api';
