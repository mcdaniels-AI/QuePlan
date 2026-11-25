import { z } from 'zod';

/* ── Locales & localized content ─────────────────────────────────────────── */

export const locales = ['es', 'en'] as const;
export type Locale = (typeof locales)[number];

export const localizedTextSchema = z.object({
  es: z.string().min(1),
  en: z.string().optional(),
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;

/* ── Items ───────────────────────────────────────────────────────────────── */

export const itemTypes = ['food', 'place', 'event'] as const;
export type ItemType = (typeof itemTypes)[number];

export const itemStatuses = ['draft', 'published', 'archived'] as const;
export type ItemStatus = (typeof itemStatuses)[number];

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof weekdays)[number];

export const openingRangeSchema = z.object({
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
});
export type OpeningRange = z.infer<typeof openingRangeSchema>;

export const openingHoursSchema = z.object({
  mon: z.array(openingRangeSchema).optional(),
  tue: z.array(openingRangeSchema).optional(),
  wed: z.array(openingRangeSchema).optional(),
  thu: z.array(openingRangeSchema).optional(),
  fri: z.array(openingRangeSchema).optional(),
  sat: z.array(openingRangeSchema).optional(),
  sun: z.array(openingRangeSchema).optional(),
});
export type OpeningHours = z.infer<typeof openingHoursSchema>;

export const categorySchema = z.object({
  id: z.string(),
  type: z.enum(itemTypes),
  slug: z.string(),
  name: localizedTextSchema,
  icon: z.string().optional(),
  sortOrder: z.number().int().default(0),
});
export type Category = z.infer<typeof categorySchema>;

export const dishSchema = z.object({
  name: localizedTextSchema,
  description: localizedTextSchema.optional(),
  price: z.number().nonnegative(),
  imageUrl: z.string().url().optional(),
});
export type Dish = z.infer<typeof dishSchema>;

export const foodDetailsSchema = z.object({
  dishes: z.array(dishSchema).default([]),
  dietaryTags: z.array(z.string()).default([]),
  delivery: z.boolean().default(false),
  takeaway: z.boolean().default(false),
  dineIn: z.boolean().default(true),
});
export type FoodDetails = z.infer<typeof foodDetailsSchema>;

export const transitLineSchema = z.object({
  label: z.string(),
  detail: localizedTextSchema,
});
export type TransitLine = z.infer<typeof transitLineSchema>;

export const placeDetailsSchema = z.object({
  isPaid: z.boolean().default(false),
  entryPrice: z.number().nonnegative().nullable().optional(),
  howToGetThere: localizedTextSchema.optional(),
  transitLines: z.array(transitLineSchema).default([]),
  tips: z
    .object({
      bestTime: localizedTextSchema.optional(),
      bring: localizedTextSchema.optional(),
      safety: localizedTextSchema.optional(),
    })
    .optional(),
  visitDurationMin: z.number().int().positive().nullable().optional(),
  accessibility: localizedTextSchema.optional(),
});
export type PlaceDetails = z.infer<typeof placeDetailsSchema>;

export const eventDetailsSchema = z.object({
  venueName: z.string().optional(),
  startsAt: z.string(),
  endsAt: z.string().nullable().optional(),
  isRecurring: z.boolean().default(false),
  recurrenceRule: z.string().optional(),
  organizer: z.string().optional(),
  ticketUrl: z.string().url().optional(),
});
export type EventDetails = z.infer<typeof eventDetailsSchema>;

export const itemImageSchema = z.object({
  id: z.string(),
  url: z.string().min(1),
  alt: z.string().optional(),
  storagePath: z.string().optional(),
  sourceUrl: z.string().optional(),
  attribution: z.string().optional(),
  licenseNote: z.string().optional(),
  isCover: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});
export type ItemImage = z.infer<typeof itemImageSchema>;

export const itemSchema = z.object({
  id: z.string(),
  type: z.enum(itemTypes),
  cityId: z.string(),
  citySlug: z.string().default('cochabamba'),
  slug: z.string(),
  name: localizedTextSchema,
  description: localizedTextSchema,
  categoryIds: z.array(z.string()).default([]),
  categories: z.array(categorySchema).default([]),
  tags: z.array(z.string()).default([]),
  lat: z.number(),
  lng: z.number(),
  address: z.string().optional(),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  website: z.string().optional(),
  instagram: z.string().optional(),
  facebook: z.string().optional(),
  tiktok: z.string().optional(),
  priceMin: z.number().nonnegative().nullable().optional(),
  priceMax: z.number().nonnegative().nullable().optional(),
  priceLevel: z.number().int().min(1).max(4).nullable().optional(),
  currencyCode: z.string().default('BOB'),
  isFree: z.boolean().default(false),
  openingHours: openingHoursSchema.nullable().optional(),
  status: z.enum(itemStatuses).default('published'),
  isFeatured: z.boolean().default(false),
  featuredUntil: z.string().nullable().optional(),
  isVolunteer: z.boolean().optional(),
  bombonesReward: z.number().int().nonnegative().optional(),
  sourceName: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  verifiedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  images: z.array(itemImageSchema).default([]),
  foodDetails: foodDetailsSchema.nullable().optional(),
  placeDetails: placeDetailsSchema.nullable().optional(),
  eventDetails: eventDetailsSchema.nullable().optional(),
  distanceKm: z.number().nonnegative().nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
});
export type Item = z.infer<typeof itemSchema>;

/* ── Cities & profile ────────────────────────────────────────────────────── */

export const citySchema = z.object({
  id: z.string(),
  countryId: z.string(),
  countryCode: z.string(),
  slug: z.string(),
  name: localizedTextSchema,
  lat: z.number(),
  lng: z.number(),
  timezone: z.string(),
  currencyCode: z.string().default('BOB'),
  isActive: z.boolean().default(true),
});
export type City = z.infer<typeof citySchema>;

export const themePreferences = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof themePreferences)[number];

export const tastePreferencesSchema = z.object({
  meats: z.boolean().default(false),
  savory: z.boolean().default(false),
  sweet: z.boolean().default(false),
  vegetarian: z.boolean().default(false),
  fitness: z.boolean().default(false),
  popular: z.boolean().default(false),
});
export type TastePreferences = z.infer<typeof tastePreferencesSchema>;

export interface Profile {
  id: string;
  email: string;
  preferredLocale: Locale;
  theme: ThemePreference;
  tastePreferences: TastePreferences;
  defaultCityId: string | null;
  savedFilters: Filters | null;
}

export const emptyTastePreferences: TastePreferences = {
  meats: false,
  savory: false,
  sweet: false,
  vegetarian: false,
  fitness: false,
  popular: false,
};

/* ── Filters ─────────────────────────────────────────────────────────────── */

export const eventDatePresets = ['any', 'today', 'weekend', 'next7', 'month', 'custom'] as const;
export type EventDatePreset = (typeof eventDatePresets)[number];

export const filtersSchema = z.object({
  types: z.array(z.enum(itemTypes)),
  foodCategories: z.array(z.string()),
  placeCategories: z.array(z.string()),
  eventCategories: z.array(z.string()),
  priceMin: z.number().min(0),
  priceMax: z.number().min(0),
  freeOnly: z.boolean(),
  radiusKm: z.number().min(1).max(50).nullable(),
  openNow: z.boolean(),
  eventDate: z.enum(eventDatePresets),
  customDateFrom: z.string().nullable(),
  customDateTo: z.string().nullable(),
});
export type Filters = z.infer<typeof filtersSchema>;

export const PRICE_FLOOR = 0;
export const PRICE_CEILING = 1000;

export const defaultFilters: Filters = {
  types: ['food', 'place', 'event'],
  foodCategories: [],
  placeCategories: [],
  eventCategories: [],
  priceMin: PRICE_FLOOR,
  priceMax: PRICE_CEILING,
  freeOnly: false,
  radiusKm: null,
  openNow: false,
  eventDate: 'any',
  customDateFrom: null,
  customDateTo: null,
};

/** Number of non-default, user-visible filter values. */
export function countActiveFilters(filters: Filters): number {
  let count = 0;
  if (filters.types.length !== itemTypes.length) count += 1;
  count += filters.foodCategories.length;
  count += filters.placeCategories.length;
  count += filters.eventCategories.length;
  if (filters.priceMin !== PRICE_FLOOR || filters.priceMax !== PRICE_CEILING) count += 1;
  if (filters.freeOnly) count += 1;
  if (filters.radiusKm !== null) count += 1;
  if (filters.openNow) count += 1;
  if (filters.eventDate !== 'any') count += 1;
  return count;
}

/* ── User actions, reports, analytics ────────────────────────────────────── */

export const userActions = ['like', 'skip', 'save'] as const;
export type UserActionKind = (typeof userActions)[number];

export const userActionSchema = z.object({
  itemId: z.string(),
  action: z.enum(userActions),
  createdAt: z.string(),
});
export type UserAction = z.infer<typeof userActionSchema>;

export type ActionMap = Record<string, UserAction>;

export const reportReasons = [
  'closed_permanently',
  'wrong_price',
  'wrong_phone',
  'wrong_photo',
  'other',
] as const;
export type ReportReason = (typeof reportReasons)[number];

export const reportSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  itemName: z.string().optional(),
  reason: z.enum(reportReasons),
  note: z.string().max(1000).optional(),
  status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']).default('open'),
  createdAt: z.string(),
});
export type Report = z.infer<typeof reportSchema>;

export const analyticsEventNames = [
  'swipe_like',
  'swipe_skip',
  'detail_open',
  'whatsapp_click',
  'maps_click',
  'call_click',
  'share',
  'filter_apply',
  'report_submit',
  'save',
  'deck_reset',
  'city_change',
  'language_change',
  'install_prompt',
] as const;
export type AnalyticsEventName = (typeof analyticsEventNames)[number];

export interface AnalyticsEvent {
  id: string;
  sessionId: string;
  userId: string | null;
  eventName: AnalyticsEventName;
  itemId: string | null;
  cityId: string | null;
  meta: Record<string, string | number | boolean>;
  createdAt: string;
}

/* ── Ingestion & admin ───────────────────────────────────────────────────── */

export const ingestionSources = [
  'google_places',
  'osm',
  'event_source',
  'instagram',
  'manual',
] as const;
export type IngestionSource = (typeof ingestionSources)[number];

export const candidateDataSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(itemTypes),
  cityId: z.string().optional(),
  categorySlug: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  website: z.string().optional(),
  imageUrl: z.string().optional(),
  sourceUrl: z.string().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  priceText: z.string().optional(),
  raw: z.record(z.unknown()).optional(),
});
export type CandidateData = z.infer<typeof candidateDataSchema>;

export interface IngestionCandidate {
  id: string;
  runId: string | null;
  source: IngestionSource;
  sourceRef: string | null;
  data: CandidateData;
  status: 'pending' | 'approved' | 'rejected';
  dedupeStatus: 'new' | 'duplicate' | 'possible_duplicate';
  matchedItemId: string | null;
  createdAt: string;
}

export interface EventSource {
  id: string;
  url: string;
  name: string;
  type: 'website' | 'instagram';
  cityId: string;
  parser: 'generic' | 'manual';
  isActive: boolean;
  lastRunAt: string | null;
}

export interface BusinessLead {
  id: string;
  name: string;
  whatsapp: string;
  cityId: string;
  socialUrl: string;
  status: 'new' | 'contacted' | 'listed';
  createdAt: string;
}

export interface IngestionRun {
  id: string;
  source: IngestionSource;
  cityId: string;
  status: 'running' | 'completed' | 'failed';
  found: number;
  created: number;
  updated: number;
  errors: string[];
  startedAt: string;
  finishedAt: string | null;
}

export interface FeatureFlags {
  sponsoredEnabled: boolean;
  analyticsEnabled: boolean;
}

export interface AdminAnalytics {
  topLiked: { itemId: string; name: LocalizedText; likes: number }[];
  whatsappClicks: number;
  mapsClicks: number;
  filterApplications: number;
  dailyActiveSessions: { date: string; sessions: number }[];
  totals: { likes: number; skips: number; saves: number; reports: number };
}

/* ── Auth ────────────────────────────────────────────────────────────────── */

export interface AppUser {
  id: string;
  email: string;
  role: 'user' | 'admin' | 'editor';
  isDemo: boolean;
}

export const deckRequestSchema = z.object({
  cityId: z.string(),
  citySlug: z.string(),
  limit: z.number().int().min(1).max(100).default(30),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  excludeIds: z.array(z.string()).default([]),
  filters: filtersSchema,
  tastes: tastePreferencesSchema.optional(),
});
export type DeckRequest = z.infer<typeof deckRequestSchema>;

export type MapProviderName = 'osm' | 'esri-dark' | 'google';

export interface MapProvider {
  name: MapProviderName;
  tileUrl: string;
  attribution: string;
}
