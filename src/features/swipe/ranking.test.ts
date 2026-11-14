import { describe, expect, it } from 'vitest';
import { isSponsoredActive, rankDeck } from './ranking';
import { demoItems } from '@/lib/demo/seed';

const now = new Date();
const unfeatured = demoItems.map((item) => ({
  ...item,
  isFeatured: false,
  featuredUntil: null,
}));
const featured = {
  ...unfeatured[0]!,
  id: 'sponsored-item',
  isFeatured: true,
  featuredUntil: new Date(now.getTime() + 86_400_000).toISOString(),
};

describe('rankDeck', () => {
  it('drops expired events', () => {
    const expired = {
      ...demoItems[0]!,
      id: 'expired-event',
      type: 'event' as const,
      eventDetails: {
        startsAt: '2020-01-01T12:00:00.000Z',
        isRecurring: false,
      },
    };
    const ranked = rankDeck([expired, ...demoItems], {
      now,
      sponsoredEnabled: false,
      random: () => 0,
    });
    expect(ranked.some((item) => item.id === 'expired-event')).toBe(false);
  });

  it('keeps the deck stable for a deterministic random source', () => {
    const first = rankDeck(demoItems, { now, sponsoredEnabled: false, random: () => 0.5 });
    const second = rankDeck(demoItems, { now, sponsoredEnabled: false, random: () => 0.5 });
    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
  });

  it('does not inject sponsored cards when the flag is off', () => {
    const ranked = rankDeck([featured, ...unfeatured], {
      now,
      sponsoredEnabled: false,
      random: () => 0,
    });
    expect(isSponsoredActive(featured, false, now)).toBe(false);
    expect(ranked[7]?.id).not.toBe('sponsored-item');
  });

  it('injects an active sponsored card after the seventh card', () => {
    const ranked = rankDeck([featured, ...unfeatured], {
      now,
      sponsoredEnabled: true,
      random: () => 0,
    });
    expect(ranked[7]?.id).toBe('sponsored-item');
  });

  it('treats an expired sponsorship as inactive', () => {
    const stale = {
      ...featured,
      featuredUntil: '2020-01-01T00:00:00.000Z',
    };
    expect(isSponsoredActive(stale, true, now)).toBe(false);
  });
});
