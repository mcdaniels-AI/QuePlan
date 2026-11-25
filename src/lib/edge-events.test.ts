import { describe, expect, it } from 'vitest';
import {
  extractJsonLdEvents,
  extractPageTitle,
  normalizeEvent,
  shortHash,
} from '../../supabase/functions/_shared/events';

describe('edge event helpers', () => {
  it('hashes deterministically and returns 8 hex characters', () => {
    expect(shortHash('abc')).toBe(shortHash('abc'));
    expect(shortHash('abc')).toMatch(/^[0-9a-f]{8}$/);
    expect(shortHash('abc')).not.toBe(shortHash('abd'));
  });

  it('extracts events from JSON-LD including @graph and ignores malformed blocks', () => {
    const html = `<html><head>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Event","name":"Concierto","startDate":"2026-12-01T20:00:00"}]}</script>
      <script type="application/ld+json">{broken json</script>
    </head></html>`;
    const events = extractJsonLdEvents(html);
    expect(events).toHaveLength(1);
    expect(events[0]?.name).toBe('Concierto');
  });

  it('normalizes a complete event with safe URLs and price text', () => {
    const normalized = normalizeEvent(
      {
        '@type': 'Event',
        name: '  Airbag <b>en vivo</b>  ',
        description: 'Rock &amp; roll',
        startDate: '2026-11-28T20:00:00-04:00',
        endDate: '2026-11-28T23:00:00-04:00',
        url: 'https://www.todotix.com/ticket/1698-airbag-cbba',
        location: {
          '@type': 'Place',
          name: 'Fexco Arena',
          address: 'Campo Ferial, Cochabamba',
        },
        offers: { '@type': 'Offer', price: '650', priceCurrency: 'BOB' },
      },
      'https://example.org/agenda',
    );
    expect(normalized).not.toBeNull();
    expect(normalized?.name).toBe('Airbag en vivo');
    expect(normalized?.description).toBe('Rock & roll');
    expect(normalized?.venueName).toBe('Fexco Arena');
    expect(normalized?.address).toContain('Cochabamba');
    expect(normalized?.priceText).toContain('650');
    expect(normalized?.sourceUrl).toContain('todotix.com');
  });

  it('rejects events without a name or a valid date', () => {
    expect(
      normalizeEvent({ '@type': 'Event', startDate: 'not-a-date' }, 'https://a.test'),
    ).toBeNull();
    expect(normalizeEvent({ '@type': 'Event', name: 'Sin fecha' }, 'https://a.test')).toBeNull();
  });

  it('reads a plain HTML title as a fallback', () => {
    expect(extractPageTitle('<html><title> Agenda &amp; Eventos </title></html>')).toBe(
      'Agenda & Eventos',
    );
    expect(extractPageTitle('<html></html>')).toBeUndefined();
  });
});
