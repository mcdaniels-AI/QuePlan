import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimMission, getBombonesBalance } from './bombones';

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

describe('local bombones ledger', () => {
  it('treats a negative or non-numeric stored balance as zero', () => {
    store.set('queplan.bombones.v1', JSON.stringify(-250));
    expect(getBombonesBalance()).toBe(0);
    store.set('queplan.bombones.v1', JSON.stringify('250'));
    expect(getBombonesBalance()).toBe(0);
  });

  it('does not let a forged negative balance suppress a legitimate claim', () => {
    store.set('queplan.bombones.v1', JSON.stringify(-500));
    expect(claimMission('mission-1', 120)).toEqual({ claimed: true, balance: 120 });
    expect(claimMission('mission-1', 120)).toEqual({ claimed: false, balance: 120 });
  });

  it('ignores a forged claim list with non-string ids', () => {
    store.set('queplan.bombones.claimed.v1', JSON.stringify([42, null, true]));
    expect(claimMission('mission-2', 50)).toEqual({ claimed: true, balance: 50 });
  });
});
