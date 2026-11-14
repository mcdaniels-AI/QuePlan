import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Filters, Item, LocalizedText, Locale, OpeningHours, Weekday } from '@/types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getLocalized(
  text: LocalizedText | string | null | undefined,
  locale: Locale,
): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return text[locale] ?? text.es ?? '';
}

export function hasEnglish(text: LocalizedText | null | undefined): boolean {
  return Boolean(text?.en && text.en.trim().length > 0);
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function normalizeName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/* ── Distance ────────────────────────────────────────────────────────────── */

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number, locale: Locale): string {
  if (km < 1) {
    const meters = Math.round((km * 1000) / 50) * 50;
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'meter',
      maximumFractionDigits: 0,
    }).format(Math.max(meters, 10));
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'kilometer',
    maximumFractionDigits: km < 10 ? 1 : 0,
  }).format(km);
}

/* ── Money ───────────────────────────────────────────────────────────────── */

export function formatMoney(amount: number, currencyCode: string, locale: Locale): string {
  try {
    return new Intl.NumberFormat(locale === 'es' ? 'es-BO' : 'en-US', {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${amount}`;
  }
}

export function formatPriceRange(item: Item, locale: Locale): string {
  if (item.isFree) return '';
  if (item.priceMin != null && item.priceMax != null && item.priceMin !== item.priceMax) {
    return `${formatMoney(item.priceMin, item.currencyCode, locale)} – ${formatMoney(
      item.priceMax,
      item.currencyCode,
      locale,
    )}`;
  }
  const single = item.priceMin ?? item.priceMax;
  return single != null ? formatMoney(single, item.currencyCode, locale) : '';
}

/* ── Dates & opening hours ───────────────────────────────────────────────── */

export function formatDateTime(
  iso: string,
  locale: Locale,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string {
  try {
    return new Intl.DateTimeFormat(locale === 'es' ? 'es-BO' : 'en-US', {
      ...options,
      timeZone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

export function formatDate(
  iso: string | Date,
  locale: Locale,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return new Intl.DateTimeFormat(locale === 'es' ? 'es-BO' : 'en-US', {
      ...options,
      timeZone,
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function formatTime(iso: string, locale: Locale, timeZone: string): string {
  return formatDateTime(iso, locale, timeZone, { timeStyle: 'short' });
}

export function parseTimeToMinutes(value: string): number {
  const [hours = '0', minutes = '0'] = value.split(':');
  return Number(hours) * 60 + Number(minutes);
}

const WEEKDAY_LOOKUP: Record<string, Weekday> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

/** Returns the weekday and minutes-since-midnight in the given IANA timezone. */
export function zonedTimeParts(
  date: Date,
  timeZone: string,
): { weekday: Weekday; minutes: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
  } catch {
    return {
      weekday: WEEKDAY_LOOKUP[date.toLocaleDateString('en-US', { weekday: 'short' })] ?? 'mon',
      minutes: date.getHours() * 60 + date.getMinutes(),
    };
  }
  const weekdayName = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return {
    weekday: WEEKDAY_LOOKUP[weekdayName] ?? 'mon',
    minutes: (hour % 24) * 60 + minute,
  };
}

export type OpenStatus = 'open' | 'closed' | 'unknown';

export function getOpenStatus(
  openingHours: OpeningHours | null | undefined,
  timeZone: string,
  now: Date = new Date(),
): OpenStatus {
  if (!openingHours || Object.keys(openingHours).length === 0) return 'unknown';
  const { weekday, minutes } = zonedTimeParts(now, timeZone);
  const today = openingHours[weekday] ?? [];
  for (const range of today) {
    const open = parseTimeToMinutes(range.open);
    const close = parseTimeToMinutes(range.close);
    if (close > open && minutes >= open && minutes < close) return 'open';
    if (close <= open && minutes >= open) return 'open';
  }
  // Check overnight ranges from the previous day.
  const index = Object.keys(WEEKDAY_LOOKUP).findIndex((d) => WEEKDAY_LOOKUP[d] === weekday);
  const previous = Object.keys(WEEKDAY_LOOKUP)[(index + 6) % 7] ?? 'Mon';
  const previousDay = openingHours[WEEKDAY_LOOKUP[previous] ?? 'mon'] ?? [];
  for (const range of previousDay) {
    const open = parseTimeToMinutes(range.open);
    const close = parseTimeToMinutes(range.close);
    if (close <= open && minutes < close) return 'open';
  }
  return 'closed';
}

export function isEventExpired(item: Item, now: Date = new Date()): boolean {
  if (item.type !== 'event' || !item.eventDetails) return false;
  const end = item.eventDetails.endsAt ?? item.eventDetails.startsAt;
  return new Date(end).getTime() < now.getTime();
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function endOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/* ── Phone & links ───────────────────────────────────────────────────────── */

export function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '');
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${digitsOnly(phone)}?text=${encodeURIComponent(message)}`;
}

export function mapsLink(
  lat: number,
  lng: number,
  name?: string,
  mode?: 'search' | 'transit',
): string {
  if (mode === 'transit') {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=transit`;
  }
  const query = name ? `${name} ${lat},${lng}` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function socialUrl(platform: 'instagram' | 'facebook' | 'tiktok', handle: string): string {
  const clean = handle.replace(/^@/, '').trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  switch (platform) {
    case 'instagram':
      return `https://instagram.com/${clean}`;
    case 'facebook':
      return `https://facebook.com/${clean}`;
    case 'tiktok':
      return `https://tiktok.com/@${clean}`;
  }
}

export function isProbablyUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

export function isFilterEmpty(filters: Filters): boolean {
  return (
    filters.types.length === 0 ||
    (filters.foodCategories.length === 0 &&
      filters.placeCategories.length === 0 &&
      filters.eventCategories.length === 0 &&
      filters.priceMin === 0 &&
      filters.priceMax === 400 &&
      !filters.freeOnly &&
      filters.radiusKm === null &&
      !filters.openNow &&
      filters.eventDate === 'any')
  );
}
