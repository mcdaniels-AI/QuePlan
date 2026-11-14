/**
 * JSON-LD event extraction shared by the event-ingest function.
 * Schema.org Event: https://schema.org/Event
 */

export interface JsonLdEvent {
  '@type'?: string | string[];
  '@id'?: string;
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  url?: string;
  image?: string | string[] | { url?: string };
  location?: unknown;
  offers?: unknown;
  organizer?: unknown;
  eventStatus?: string;
  eventAttendanceMode?: string;
}

export interface NormalizedEvent {
  name: string;
  description?: string;
  startsAt: string;
  endsAt?: string;
  address?: string;
  venueName?: string;
  imageUrl?: string;
  sourceUrl?: string;
  priceText?: string;
  organizer?: string;
  raw: Record<string, unknown>;
}

/** FNV-1a 32-bit hash; keeps candidate source_refs short and stable. */
export function shortHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function typeIncludes(type: JsonLdEvent['@type'], expected: string): boolean {
  if (!type) return false;
  const values = Array.isArray(type) ? type : [type];
  return values.some((value) => value === expected || value.endsWith(`/${expected}`));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (typeof value === 'number') return String(value);
  return undefined;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(value: string): string {
  return decodeEntities(value.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function collectEvents(node: unknown, output: JsonLdEvent[], depth = 0): void {
  if (depth > 6 || node == null) return;
  if (Array.isArray(node)) {
    for (const entry of node) collectEvents(entry, output, depth + 1);
    return;
  }
  const record = asRecord(node);
  if (!record) return;

  if (typeIncludes(record['@type'] as JsonLdEvent['@type'], 'Event')) {
    output.push(record as JsonLdEvent);
  }
  if (record['@graph']) collectEvents(record['@graph'], output, depth + 1);
  if (record.mainEntity) collectEvents(record.mainEntity, output, depth + 1);
  if (record.itemListElement) collectEvents(record.itemListElement, output, depth + 1);
}

/** Extract every schema.org Event found in JSON-LD script tags. */
export function extractJsonLdEvents(html: string): JsonLdEvent[] {
  const events: JsonLdEvent[] = [];
  const pattern =
    /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const raw = (match[1] ?? '').trim().replace(/^<!--/, '').replace(/-->$/, '');
    if (!raw) continue;
    try {
      collectEvents(JSON.parse(raw), events);
    } catch {
      // Malformed structured data is common; skip the block, keep the rest.
    }
  }
  return events;
}

function locationData(location: unknown): {
  address?: string;
  venueName?: string;
  lat?: number;
  lng?: number;
} {
  const entries = Array.isArray(location) ? location : [location];
  for (const entry of entries) {
    const record = asRecord(entry);
    if (!record) continue;
    const venueName = asText(record.name);
    const addressNode = record.address;
    let address: string | undefined;
    if (typeof addressNode === 'string') {
      address = addressNode;
    } else {
      const addressRecord = asRecord(addressNode);
      if (addressRecord) {
        address = [
          asText(addressRecord.streetAddress),
          asText(addressRecord.addressLocality),
          asText(addressRecord.addressRegion),
        ]
          .filter(Boolean)
          .join(', ');
      }
    }
    const geo = asRecord(record.geo);
    const lat = geo ? Number(asText(geo.latitude) ?? NaN) : Number.NaN;
    const lng = geo ? Number(asText(geo.longitude) ?? NaN) : Number.NaN;
    if (venueName || address) {
      return {
        venueName,
        address: address || venueName,
        lat: Number.isFinite(lat) ? lat : undefined,
        lng: Number.isFinite(lng) ? lng : undefined,
      };
    }
  }
  return {};
}

function imageUrlFrom(image: JsonLdEvent['image']): string | undefined {
  if (typeof image === 'string') return image;
  if (Array.isArray(image)) {
    for (const entry of image) {
      const url = imageUrlFrom(entry);
      if (url) return url;
    }
    return undefined;
  }
  const record = asRecord(image);
  return record ? asText(record.url) : undefined;
}

function priceFrom(offers: unknown): string | undefined {
  const entries = Array.isArray(offers) ? offers : [offers];
  for (const entry of entries) {
    const record = asRecord(entry);
    if (!record) continue;
    const price = asText(record.price);
    const currency = asText(record.priceCurrency) ?? 'BOB';
    if (price) return `${currency} ${price}`;
    if (typeof record.lowPrice === 'string' || typeof record.lowPrice === 'number') {
      return `${currency} ${String(record.lowPrice)}`;
    }
  }
  return undefined;
}

function organizerName(organizer: unknown): string | undefined {
  const entries = Array.isArray(organizer) ? organizer : [organizer];
  for (const entry of entries) {
    const record = asRecord(entry);
    const name = record ? asText(record.name) : asText(entry);
    if (name) return name;
  }
  return undefined;
}

/** Absolute URLs only; ignores javascript:, data: and malformed values. */
function safeUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, base);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function normalizeEvent(event: JsonLdEvent, pageUrl: string): NormalizedEvent | null {
  const name = event.name ? stripTags(event.name) : '';
  const startsAt = asText(event.startDate);
  if (!name || !startsAt) return null;

  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return null;

  const endRaw = asText(event.endDate);
  const end = endRaw ? new Date(endRaw) : null;
  const location = locationData(event.location);

  return {
    name: name.slice(0, 200),
    description: event.description ? stripTags(event.description).slice(0, 2000) : undefined,
    startsAt: start.toISOString(),
    endsAt: end && !Number.isNaN(end.getTime()) ? end.toISOString() : undefined,
    address: location.address?.slice(0, 300),
    venueName: location.venueName?.slice(0, 200),
    imageUrl: safeUrl(imageUrlFrom(event.image), pageUrl),
    sourceUrl: safeUrl(asText(event.url), pageUrl) ?? pageUrl,
    priceText: priceFrom(event.offers),
    organizer: organizerName(event.organizer),
    raw: {
      jsonld_id: event['@id'],
      event_status: event.eventStatus,
      attendance_mode: event.eventAttendanceMode,
      lat: location.lat,
      lng: location.lng,
      location: event.location,
      offers: event.offers,
    },
  };
}

/** Very small HTML text fallback when a page has no JSON-LD. */
export function extractPageTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match?.[1] ? stripTags(match[1]) : '';
  return title ? title.slice(0, 200) : undefined;
}
