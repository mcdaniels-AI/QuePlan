import { describe, expect, it } from 'vitest';
import { haversineKm, slugify, formatPriceRange } from './utils';
import { countActiveFilters, defaultFilters } from '@/types';
import { demoItems } from '@/lib/demo/seed';

describe('haversineKm', () => {
  it('returns zero for the same point', () => {
    expect(haversineKm({ lat: -17.39, lng: -66.16 }, { lat: -17.39, lng: -66.16 })).toBe(0);
  });

  it('is symmetric and uses kilometres', () => {
    const a = { lat: -17.3895, lng: -66.1568 };
    const b = { lat: -17.4, lng: -66.2 };
    const forward = haversineKm(a, b);
    const backward = haversineKm(b, a);
    expect(forward).toBeCloseTo(backward, 6);
    expect(forward).toBeGreaterThan(4);
    expect(forward).toBeLessThan(6);
  });
});

describe('slugify', () => {
  it('normalizes accents and spaces', () => {
    expect(slugify('Salteña de pollo')).toBe('saltena-de-pollo');
    expect(slugify('  ¿Qué plan?  ')).toBe('que-plan');
    expect(slugify('Café—Central')).toBe('cafe-central');
  });
});

describe('countActiveFilters', () => {
  it('counts zero for defaults', () => {
    expect(countActiveFilters(defaultFilters)).toBe(0);
  });

  it('counts each custom dimension once', () => {
    expect(
      countActiveFilters({
        ...defaultFilters,
        types: ['food'],
        freeOnly: true,
        radiusKm: 10,
        eventDate: 'weekend',
      }),
    ).toBe(4);
  });
});

describe('formatPriceRange', () => {
  const item = demoItems.find((entry) => entry.type === 'food');
  it('formats a price range for paid items', () => {
    expect(item).toBeDefined();
    expect(
      formatPriceRange({ ...item!, isFree: false, priceMin: 20, priceMax: 40 }, 'es'),
    ).toContain('–');
  });

  it('returns an empty string for free items', () => {
    expect(formatPriceRange({ ...item!, isFree: true }, 'es')).toBe('');
  });
});
