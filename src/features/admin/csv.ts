import Papa from 'papaparse';
import { itemStatuses, itemTypes, type Category, type ItemStatus, type ItemType } from '@/types';
import type { ItemInput } from '@/lib/api/types';

/**
 * CSV import pipeline. Parsing and validation are pure so they can be unit
 * tested without a browser; the admin UI only renders issues and calls saveItem.
 */

export type CsvErrorCode =
  | 'required'
  | 'invalidType'
  | 'invalidLat'
  | 'invalidLng'
  | 'invalidPrice'
  | 'invalidUrl'
  | 'invalidStatus'
  | 'duplicateSlug'
  | 'unknownCategory';

export interface CsvRowIssue {
  field: string;
  code: CsvErrorCode;
}

export interface CsvRow {
  /** 1-based line number in the source file (header is line 1). */
  line: number;
  input: ItemInput | null;
  issues: CsvRowIssue[];
}

export interface CsvParseResult {
  rows: CsvRow[];
  fatal: boolean;
}

export const CSV_COLUMNS = [
  'type',
  'name_es',
  'name_en',
  'description_es',
  'description_en',
  'slug',
  'category_slug',
  'address',
  'lat',
  'lng',
  'phone',
  'whatsapp',
  'website',
  'instagram',
  'facebook',
  'tiktok',
  'price_min',
  'price_max',
  'is_free',
  'status',
  'image_url',
  'source_name',
  'source_url',
  'starts_at',
  'ends_at',
  'venue_name',
  'ticket_url',
] as const;

const TEMPLATE_ROW = [
  'food',
  'Pique macho',
  'Pique macho',
  'Plato cochabambino para compartir.',
  '',
  'pique-macho-demo',
  'comida-tipica',
  'Av. Heroínas 123',
  '-17.3895',
  '-66.1568',
  '+59170000000',
  '+59170000000',
  '',
  '@ejemplo',
  '',
  '',
  '35',
  '65',
  'false',
  'published',
  'https://images.unsplash.com/photo-example',
  'csv',
  '',
  '',
  '',
  '',
  '',
];

export function csvTemplate(): string {
  return `${CSV_COLUMNS.join(',')}\n${TEMPLATE_ROW.join(',')}\n`;
}

function text(record: Record<string, string | undefined>, key: string): string {
  return (record[key] ?? '').trim();
}

function optionalNumber(value: string): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseIsFree(value: string): boolean {
  return ['true', '1', 'yes', 'si', 'sí'].includes(value.toLowerCase());
}

function parseStatus(value: string): { status: ItemStatus; valid: boolean } {
  if (!value) return { status: 'published', valid: true };
  return itemStatuses.includes(value as ItemStatus)
    ? { status: value as ItemStatus, valid: true }
    : { status: 'published', valid: false };
}

export function parseCsv(csv: string, categories: Category[]): CsvParseResult {
  const result = Papa.parse<Record<string, string | undefined>>(csv, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  if (result.errors.length > 0) {
    return { rows: [], fatal: true };
  }

  const seenSlugs = new Set<string>();
  const rows: CsvRow[] = result.data.map((record, index) => {
    const line = index + 2;
    const issues: CsvRowIssue[] = [];

    const rawType = text(record, 'type').toLowerCase();
    const typeValid = itemTypes.includes(rawType as ItemType);
    if (!rawType) issues.push({ field: 'type', code: 'required' });
    else if (!typeValid) issues.push({ field: 'type', code: 'invalidType' });
    const type = (typeValid ? rawType : 'food') as ItemType;

    const nameEs = text(record, 'name_es');
    const descriptionEs = text(record, 'description_es');
    if (!nameEs) issues.push({ field: 'name_es', code: 'required' });
    if (!descriptionEs) issues.push({ field: 'description_es', code: 'required' });

    const rawLat = text(record, 'lat');
    const rawLng = text(record, 'lng');
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!rawLat) issues.push({ field: 'lat', code: 'required' });
    else if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      issues.push({ field: 'lat', code: 'invalidLat' });
    }
    if (!rawLng) issues.push({ field: 'lng', code: 'required' });
    else if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      issues.push({ field: 'lng', code: 'invalidLng' });
    }

    const rawPriceMin = text(record, 'price_min');
    const rawPriceMax = text(record, 'price_max');
    const priceMin = optionalNumber(rawPriceMin);
    const priceMax = optionalNumber(rawPriceMax);
    if (rawPriceMin && (priceMin === undefined || priceMin < 0)) {
      issues.push({ field: 'price_min', code: 'invalidPrice' });
    }
    if (rawPriceMax && (priceMax === undefined || priceMax < 0)) {
      issues.push({ field: 'price_max', code: 'invalidPrice' });
    }

    for (const field of ['website', 'image_url', 'source_url', 'ticket_url'] as const) {
      const value = text(record, field);
      if (value && !isHttpUrl(value)) issues.push({ field, code: 'invalidUrl' });
    }

    const parsedStatus = parseStatus(text(record, 'status'));
    if (!parsedStatus.valid) issues.push({ field: 'status', code: 'invalidStatus' });

    const categorySlug = text(record, 'category_slug');
    const category = categorySlug
      ? categories.find((entry) => entry.slug === categorySlug && entry.type === type)
      : undefined;
    if (categorySlug && !category) {
      issues.push({ field: 'category_slug', code: 'unknownCategory' });
    }

    const slug = text(record, 'slug') || text(record, 'name_es').toLowerCase().replace(/\s+/g, '-');
    if (slug) {
      const normalized = slug.trim().toLowerCase();
      if (seenSlugs.has(normalized)) issues.push({ field: 'slug', code: 'duplicateSlug' });
      seenSlugs.add(normalized);
    }

    const startsAt = text(record, 'starts_at');
    if (type === 'event' && !startsAt) issues.push({ field: 'starts_at', code: 'required' });

    const imageUrl = text(record, 'image_url');
    const input: ItemInput = {
      type,
      nameEs,
      nameEn: text(record, 'name_en') || undefined,
      descriptionEs,
      descriptionEn: text(record, 'description_en') || undefined,
      slug: text(record, 'slug') || undefined,
      categoryIds: category ? [category.id] : [],
      address: text(record, 'address') || undefined,
      lat: Number.isFinite(lat) ? lat : 0,
      lng: Number.isFinite(lng) ? lng : 0,
      phone: text(record, 'phone') || undefined,
      whatsapp: text(record, 'whatsapp') || undefined,
      website: text(record, 'website') || undefined,
      instagram: text(record, 'instagram') || undefined,
      facebook: text(record, 'facebook') || undefined,
      tiktok: text(record, 'tiktok') || undefined,
      priceMin: priceMin ?? null,
      priceMax: priceMax ?? null,
      isFree: parseIsFree(text(record, 'is_free')),
      status: parsedStatus.status,
      sourceName: text(record, 'source_name') || 'csv',
      sourceUrl: text(record, 'source_url') || undefined,
      images: imageUrl ? [{ url: imageUrl, alt: nameEs }] : [],
      startsAt: startsAt || undefined,
      endsAt: text(record, 'ends_at') || undefined,
      venueName: text(record, 'venue_name') || undefined,
      ticketUrl: text(record, 'ticket_url') || undefined,
    };

    return { line, input: issues.length === 0 ? input : null, issues };
  });

  return { rows, fatal: false };
}
