import { describe, expect, it } from 'vitest';
import { applyFilters } from './filtering';
import { defaultFilters } from '@/types';
import { demoItems } from '@/lib/demo/seed';

const context = { timeZone: 'America/La_Paz', now: new Date() };

describe('applyFilters', () => {
  it('keeps only published items of the selected types', () => {
    const result = applyFilters(demoItems, { ...defaultFilters, types: ['food'] }, context);
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((item) => item.type === 'food')).toBe(true);
  });

  it('returns nothing when no types are selected', () => {
    const result = applyFilters(demoItems, { ...defaultFilters, types: [] }, context);
    expect(result).toHaveLength(0);
  });

  it('applies the free-only filter', () => {
    const result = applyFilters(
      demoItems,
      { ...defaultFilters, types: ['place'], freeOnly: true },
      context,
    );
    expect(result.every((item) => item.isFree)).toBe(true);
  });

  it('attaches distance and honours the radius', () => {
    const origin = demoItems[0];
    if (!origin) throw new Error('demo seed is empty');
    const result = applyFilters(
      demoItems,
      { ...defaultFilters, radiusKm: 5 },
      { ...context, lat: origin.lat, lng: origin.lng },
    );
    expect(result.length).toBeGreaterThan(0);
    for (const item of result) {
      expect(item.distanceKm).toBeTypeOf('number');
      expect(item.distanceKm ?? 0).toBeLessThanOrEqual(5);
    }
  });

  it('excludes expired events', () => {
    const expired = {
      ...demoItems[0]!,
      id: 'expired-event',
      type: 'event' as const,
      eventDetails: {
        startsAt: '2020-01-01T12:00:00.000Z',
        endsAt: '2020-01-01T14:00:00.000Z',
        isRecurring: false,
      },
    };
    const result = applyFilters([expired], defaultFilters, context);
    expect(result).toHaveLength(0);
  });
});
