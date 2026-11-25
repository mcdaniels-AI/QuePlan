import { z } from 'zod';
import { storageKeys } from '@/lib/env';
import { safeJsonParse } from '@/lib/utils';
import {
  filtersSchema,
  type ActionMap,
  type AnalyticsEvent,
  type Category,
  type City,
  type FeatureFlags,
  type Filters,
  type Profile,
  type UserAction,
} from '@/types';

/** localStorage helpers that never throw (Safari private mode, quota, corrupted JSON). */

export function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    return safeJsonParse(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('[QuePlan] Could not persist local data', error);
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

export function readCities(): City[] {
  return readJson<City[]>(`${storageKeys.city}.catalogue`, []);
}

export function writeCities(cities: City[]): void {
  writeJson(`${storageKeys.city}.catalogue`, cities);
}

export function readCategories(): Category[] {
  return readJson<Category[]>(`${storageKeys.city}.categories`, []);
}

export function writeCategories(categories: Category[]): void {
  writeJson(`${storageKeys.city}.categories`, categories);
}

export function readActions(): ActionMap {
  const raw = readJson<unknown>(storageKeys.actions, {});
  const schema = z.record(
    z.object({
      itemId: z.string(),
      action: z.enum(['like', 'skip', 'save']),
      createdAt: z.string(),
    }),
  );
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return {};
}

export function writeActions(actions: ActionMap): void {
  writeJson(storageKeys.actions, actions);
}

export function readProfile(): Profile | null {
  return readJson<Profile | null>(storageKeys.profile, null);
}

export function writeProfile(profile: Profile): void {
  writeJson(storageKeys.profile, profile);
}

export function readFlags(defaults: FeatureFlags): FeatureFlags {
  return readJson<FeatureFlags>(storageKeys.flags, defaults);
}

export function writeFlags(flags: FeatureFlags): void {
  writeJson(storageKeys.flags, flags);
}

export function readAnalytics(): AnalyticsEvent[] {
  return readJson<AnalyticsEvent[]>(storageKeys.analytics, []);
}

export function appendAnalytics(event: AnalyticsEvent): void {
  const events = readAnalytics();
  events.push(event);
  // Keep the demo store bounded.
  writeJson(storageKeys.analytics, events.slice(-2000));
}

export function readSavedFilters(): Filters | null {
  const parsed = filtersSchema.safeParse(readJson<unknown>(storageKeys.filters, null));
  return parsed.success ? parsed.data : null;
}

export function writeSavedFilters(filters: Filters): void {
  writeJson(storageKeys.filters, filters);
}

export function readActionList(actions: ActionMap): UserAction[] {
  return Object.values(actions).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
