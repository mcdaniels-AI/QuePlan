import { describe, expect, it } from 'vitest';
import { extractEventFromCaption } from './instagram-extract';

describe('extractEventFromCaption', () => {
  it('extracts a title, venue, date, price and category', () => {
    const result = extractEventFromCaption(
      [
        '🎶 Concierto de invierno',
        'Sábado 14 de diciembre a las 20:30',
        '📍 Plaza Principal',
        'Bs 50',
      ].join('\n'),
    );
    expect(result.data.name).toBe('Concierto de invierno');
    expect(result.data.type).toBe('event');
    expect(result.data.categorySlug).toBe('music');
    expect(result.data.address).toContain('Plaza Principal');
    expect(result.data.priceText).toBe('Bs 50');
    expect(result.data.startsAt).toBeDefined();
    expect(new Date(result.data.startsAt!).getMonth()).toBe(11);
  });

  it('marks free events', () => {
    const result = extractEventFromCaption('Feria artesanal\ngratis\n📍 Parque');
    expect(result.data.priceText).toBe('Free');
    expect(result.data.categorySlug).toBe('fairs');
  });

  it('falls back to a generic title for emoji-only captions', () => {
    const result = extractEventFromCaption('🎉🎉\n#evento');
    expect(result.data.name).toBe('Evento sin título');
    expect(result.data.categorySlug).toBe('culture');
  });

  it('parses numeric dates', () => {
    const result = extractEventFromCaption('Torneo de fútbol\n25/12/2027 18:00');
    expect(result.data.categorySlug).toBe('sports');
    expect(result.data.startsAt).toBeDefined();
    expect(new Date(result.data.startsAt!).getFullYear()).toBe(2027);
  });
});
