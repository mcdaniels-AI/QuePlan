import {
  addDays,
  endOfDay,
  getOpenStatus,
  haversineKm,
  isEventExpired,
  startOfDay,
} from '@/lib/utils';
import type { Filters, Item } from '@/types';

export interface FilterContext {
  lat?: number | null;
  lng?: number | null;
  timeZone: string;
  now?: Date;
}

export interface EventDateRange {
  start: Date;
  end: Date;
}

function parseLocalDate(value: string | null): Date | null {
  if (!value) return null;
  const parts = value.split('-').map(Number);
  if (parts.length !== 3) return null;
  const [year, month, day] = parts;
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Resolve the active event date preset into an inclusive date range. */
export function resolveEventDateRange(filters: Filters, now: Date): EventDateRange | null {
  switch (filters.eventDate) {
    case 'any':
      return null;
    case 'today':
      return { start: startOfDay(now), end: endOfDay(now) };
    case 'next7':
      return { start: startOfDay(now), end: endOfDay(addDays(now, 7)) };
    case 'month': {
      const start = startOfDay(now);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case 'weekend': {
      const day = now.getDay(); // 0 Sunday … 6 Saturday
      const saturday = addDays(now, day === 0 ? -1 : 6 - day);
      return { start: startOfDay(saturday), end: endOfDay(addDays(saturday, 1)) };
    }
    case 'custom': {
      const start = parseLocalDate(filters.customDateFrom);
      const end = parseLocalDate(filters.customDateTo);
      if (!start && !end) return null;
      return {
        start: start ? startOfDay(start) : startOfDay(now),
        end: end ? endOfDay(end) : endOfDay(addDays(now, 30)),
      };
    }
    default:
      return null;
  }
}

function matchesCategory(item: Item, filters: Filters): boolean {
  const selected =
    item.type === 'food'
      ? filters.foodCategories
      : item.type === 'place'
        ? filters.placeCategories
        : filters.eventCategories;
  if (selected.length === 0) return true;
  return selected.some((id) => item.categoryIds.includes(id));
}

function matchesPrice(item: Item, filters: Filters): boolean {
  if (filters.freeOnly) return item.isFree;
  const min = item.priceMin;
  const max = item.priceMax ?? item.priceMin;
  if (min == null && max == null) return true; // unknown price stays visible
  const itemMin = min ?? 0;
  const itemMax = max ?? itemMin;
  return itemMax >= filters.priceMin && itemMin <= filters.priceMax;
}

function matchesEventDate(item: Item, filters: Filters, now: Date): boolean {
  if (item.type !== 'event' || !item.eventDetails) return true;
  const range = resolveEventDateRange(filters, now);
  if (!range) return true;
  const start = new Date(item.eventDetails.startsAt).getTime();
  const end = new Date(item.eventDetails.endsAt ?? item.eventDetails.startsAt).getTime();
  return start <= range.end.getTime() && end >= range.start.getTime();
}

/**
 * Pure filter pipeline shared by the swipe deck, map and saved screens.
 * Distance is attached when coordinates are available.
 */
export function applyFilters(items: Item[], filters: Filters, context: FilterContext): Item[] {
  const now = context.now ?? new Date();
  return items
    .filter((item) => item.status === 'published')
    .filter((item) => filters.types.includes(item.type))
    .filter((item) => !isEventExpired(item, now))
    .filter((item) => matchesCategory(item, filters))
    .filter((item) => matchesPrice(item, filters))
    .filter((item) => matchesEventDate(item, filters, now))
    .filter((item) => {
      if (filters.openNow && (item.type === 'food' || item.type === 'place')) {
        const status = getOpenStatus(item.openingHours, context.timeZone, now);
        return status !== 'closed';
      }
      return true;
    })
    .map((item) => {
      if (context.lat == null || context.lng == null) return item;
      const distanceKm = haversineKm(
        { lat: context.lat, lng: context.lng },
        { lat: item.lat, lng: item.lng },
      );
      return { ...item, distanceKm };
    })
    .filter((item) => {
      if (filters.radiusKm == null || context.lat == null || context.lng == null) return true;
      return (item.distanceKm ?? Number.POSITIVE_INFINITY) <= filters.radiusKm;
    });
}
