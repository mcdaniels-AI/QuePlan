import { hasAnalyticsConsent } from '@/lib/session';
import type { AnalyticsEventName, AppUser } from '@/types';
import { env } from '@/lib/env';
import { localApi } from './local';
import { remoteApi } from './remote';
import type { QuePlanApi } from './types';

export * from './types';
export { ApiError, isApiError } from './errors';

/**
 * Content API: Supabase when configured, local seed otherwise.
 * The demo layer keeps every screen usable before any credentials exist.
 */
export const api: QuePlanApi = env.isSupabaseConfigured ? remoteApi : localApi;

/**
 * User-scoped API. Anonymous users get local persistence even in cloud mode;
 * their data is merged into Supabase on sign-in (see AuthProvider).
 */
export function userApi(user: AppUser | null): QuePlanApi {
  if (env.isSupabaseConfigured && user && !user.isDemo) return remoteApi;
  return localApi;
}

export function isCloudMode(): boolean {
  return env.isSupabaseConfigured;
}

export interface TrackOptions {
  itemId?: string | null;
  cityId?: string | null;
  meta?: Record<string, string | number | boolean>;
}

/** Fire-and-forget analytics that respects consent and never blocks the UI. */
export function track(eventName: AnalyticsEventName, options: TrackOptions = {}): void {
  if (!hasAnalyticsConsent()) return;
  void api
    .track({
      eventName,
      itemId: options.itemId ?? null,
      cityId: options.cityId ?? null,
      meta: options.meta ?? {},
    })
    .catch(() => {
      /* analytics must never break the experience */
    });
}
