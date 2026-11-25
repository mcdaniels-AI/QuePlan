import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readActions, readSavedFilters, writeSavedFilters } from './local-store';
import { storageKeys } from '@/lib/env';
import { defaultFilters } from '@/types';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('tampered localStorage', () => {
  it('ignores malformed and out-of-range saved filters', () => {
    store.set(storageKeys.filters, '{not json');
    expect(readSavedFilters()).toBeNull();
    store.set(
      storageKeys.filters,
      JSON.stringify({ ...defaultFilters, radiusKm: -5, types: 'food' }),
    );
    expect(readSavedFilters()).toBeNull();
    store.set(storageKeys.filters, JSON.stringify({ ...defaultFilters, radiusKm: 999 }));
    expect(readSavedFilters()).toBeNull();
  });

  it('round-trips a valid filter set', () => {
    writeSavedFilters(defaultFilters);
    expect(readSavedFilters()).toEqual(defaultFilters);
  });

  it('drops forged action kinds instead of trusting the stored shape', () => {
    store.set(
      storageKeys.actions,
      JSON.stringify({
        item: { itemId: 'item', action: 'admin', createdAt: new Date().toISOString() },
      }),
    );
    expect(readActions()).toEqual({});
  });
});
