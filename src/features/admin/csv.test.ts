import { describe, expect, it } from 'vitest';
import { CSV_COLUMNS, csvTemplate, parseCsv } from './csv';
import { demoCategories } from '@/lib/demo/seed';

function row(overrides: Record<string, string> = {}): string {
  const values: Record<string, string> = {
    type: 'food',
    name_es: 'Pique macho',
    description_es: 'Plato para compartir',
    lat: '-17.3895',
    lng: '-66.1568',
    category_slug: 'traditional',
    ...overrides,
  };
  return CSV_COLUMNS.map((column) => values[column] ?? '').join(',');
}

function csv(...rows: string[]): string {
  return `${CSV_COLUMNS.join(',')}\n${rows.join('\n')}\n`;
}

describe('CSV import', () => {
  it('exports a template containing every column', () => {
    const template = csvTemplate();
    for (const column of CSV_COLUMNS) expect(template).toContain(column);
  });

  it('parses a valid row into an ItemInput', () => {
    const result = parseCsv(csv(row()), demoCategories);
    expect(result.fatal).toBe(false);
    expect(result.rows).toHaveLength(1);
    const parsed = result.rows[0];
    expect(parsed?.issues).toEqual([]);
    expect(parsed?.input?.nameEs).toBe('Pique macho');
    expect(parsed?.input?.categoryIds).toHaveLength(1);
  });

  it('flags an unknown item type', () => {
    const result = parseCsv(csv(row({ type: 'museum' })), demoCategories);
    expect(result.rows[0]?.issues).toContainEqual({ field: 'type', code: 'invalidType' });
    expect(result.rows[0]?.input).toBeNull();
  });

  it('flags invalid coordinates', () => {
    const result = parseCsv(csv(row({ lat: '200' })), demoCategories);
    expect(result.rows[0]?.issues).toContainEqual({ field: 'lat', code: 'invalidLat' });
  });

  it('flags duplicate slugs inside one file', () => {
    const result = parseCsv(
      csv(row({ slug: 'duplicado' }), row({ slug: 'duplicado' })),
      demoCategories,
    );
    expect(result.rows[1]?.issues).toContainEqual({ field: 'slug', code: 'duplicateSlug' });
  });

  it('flags categories that do not match the item type', () => {
    const result = parseCsv(csv(row({ type: 'place' })), demoCategories);
    expect(result.rows[0]?.issues).toContainEqual({
      field: 'category_slug',
      code: 'unknownCategory',
    });
  });

  it('requires a start date for events', () => {
    const result = parseCsv(csv(row({ type: 'event', category_slug: 'music' })), demoCategories);
    expect(result.rows[0]?.issues).toContainEqual({ field: 'starts_at', code: 'required' });
  });

  it('detects malformed CSV', () => {
    const result = parseCsv('a,b\n1,2,3,4', demoCategories);
    expect(result.fatal).toBe(true);
  });
});
