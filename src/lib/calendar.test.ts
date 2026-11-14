import { describe, expect, it } from 'vitest';
import { buildIcs } from './calendar';
import { demoItems } from '@/lib/demo/seed';

const eventItem = demoItems.find((item) => item.type === 'event');

describe('buildIcs', () => {
  it('returns null for non-event items', () => {
    const food = demoItems.find((item) => item.type === 'food');
    expect(food).toBeDefined();
    expect(buildIcs(food!)).toBeNull();
  });

  it('builds a valid VCALENDAR for an event', () => {
    expect(eventItem).toBeDefined();
    const ics = buildIcs(eventItem!);
    expect(ics).not.toBeNull();
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain(`UID:${eventItem!.id}@queplan.app`);
    expect(ics).toContain('DTSTART:');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics?.endsWith('\r\n')).toBe(true);
  });

  it('escapes commas and semicolons in text fields', () => {
    const ics = buildIcs({
      ...eventItem!,
      name: { es: 'Feria, arte; música' },
      description: { es: 'Entrada libre, cupos limitados; llega temprano' },
    });
    expect(ics).toContain('SUMMARY:Feria\\, arte\\; música');
    expect(ics).toContain('DESCRIPTION:Entrada libre\\, cupos limitados\\; llega temprano');
  });
});
