import { storageKeys } from './env';
import { readJson, removeKey, writeJson } from './api/local-store';

export type ConsentState = 'accepted' | 'essential' | null;

interface SessionRecord {
  date: string;
  id: string;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Anonymous analytics session id, rotated daily. No personal data. */
export function getSessionId(): string {
  const record = readJson<SessionRecord | null>(storageKeys.session, null);
  if (record?.date === todayKey() && record.id) return record.id;
  const id = crypto.randomUUID();
  writeJson(storageKeys.session, { date: todayKey(), id } satisfies SessionRecord);
  return id;
}

export function getConsent(): ConsentState {
  return readJson<ConsentState>(storageKeys.consent, null);
}

export function setConsent(state: Exclude<ConsentState, null>): void {
  writeJson(storageKeys.consent, state);
}

export function hasAnalyticsConsent(): boolean {
  return getConsent() === 'accepted';
}

export function resetSession(): void {
  try {
    window.localStorage.removeItem(storageKeys.session);
  } catch {
    /* noop */
  }
}

/** Removes every QuePlan key from this browser (favourites, filters, prefs, cache). */
export function clearLocalData(): void {
  for (const key of Object.values(storageKeys)) removeKey(key);
  removeKey('queplan.coords.v1');
  removeKey(`${storageKeys.city}.catalogue`);
  removeKey(`${storageKeys.city}.categories`);
}
