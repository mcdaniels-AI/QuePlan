import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { getSessionId } from '@/lib/session';
import { processImageFile } from '@/lib/image';
import { extractEventFromCaption } from '@/lib/instagram-extract';
import { rankDeck } from '@/features/swipe/ranking';
import {
  candidateDataSchema,
  emptyTastePreferences,
  filtersSchema,
  itemSchema,
  localizedTextSchema,
  tastePreferencesSchema,
  type ActionMap,
  type AdminAnalytics,
  type BusinessLead,
  type Category,
  type City,
  type EventSource,
  type FeatureFlags,
  type IngestionCandidate,
  type Item,
  type Report,
  type UserActionKind,
} from '@/types';
import { ApiError } from './errors';
import { buildItemFromInput } from './item-builder';
import { candidateToItemInput } from './candidates';
import type {
  AnalyticsPayload,
  BusinessLeadInput,
  CaptionCandidateInput,
  DeckQuery,
  ItemInput,
  ProfileUpdate,
  QuePlanApi,
  ReportInput,
  UploadedImage,
} from './types';

const ITEM_SELECT =
  'id,type,city_id,slug,name,description,category_ids,tags,lat,lng,address,phone,whatsapp,website,instagram,facebook,tiktok,price_min,price_max,price_level,currency_code,is_free,opening_hours,status,is_featured,featured_until,is_volunteer,bombones_reward,source_name,source_url,verified_at,created_at,updated_at,rating,item_images(*),food_details(*),place_details(*),event_details(*)';

interface DbImageRow {
  id: string;
  url: string;
  alt: string | null;
  storage_path: string | null;
  source_url: string | null;
  attribution: string | null;
  license_note: string | null;
  is_cover: boolean;
  sort_order: number;
  width: number | null;
  height: number | null;
}

interface DbFoodRow {
  dishes: unknown;
  dietary_tags: string[] | null;
  delivery: boolean;
  takeaway: boolean;
  dine_in: boolean;
}

interface DbPlaceRow {
  is_paid: boolean;
  entry_price: number | null;
  how_to_get_there: unknown;
  transit_lines: unknown;
  tips: unknown;
  visit_duration_min: number | null;
  accessibility: unknown;
}

interface DbEventRow {
  venue_name: string | null;
  starts_at: string;
  ends_at: string | null;
  is_recurring: boolean;
  recurrence_rule: string | null;
  organizer: string | null;
  ticket_url: string | null;
}

interface DbItemRow {
  id: string;
  type: Item['type'];
  city_id: string;
  slug: string;
  name: unknown;
  description: unknown;
  category_ids: string[] | null;
  tags: string[] | null;
  lat: number;
  lng: number;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  price_min: number | null;
  price_max: number | null;
  price_level: number | null;
  currency_code: string;
  is_free: boolean;
  opening_hours: unknown;
  status: Item['status'];
  is_featured: boolean;
  featured_until: string | null;
  is_volunteer: boolean | null;
  bombones_reward: number | null;
  source_name: string | null;
  source_url: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  rating: number | null;
  item_images: DbImageRow[] | null;
  food_details: DbFoodRow | DbFoodRow[] | null;
  place_details: DbPlaceRow | DbPlaceRow[] | null;
  event_details: DbEventRow | DbEventRow[] | null;
}

interface DbCityRow {
  id: string;
  country_id: string;
  slug: string;
  name: unknown;
  lat: number;
  lng: number;
  timezone: string;
  currency_code: string;
  is_active: boolean;
  countries: { code: string } | { code: string }[] | null;
}

interface DbCategoryRow {
  id: string;
  type: Category['type'];
  slug: string;
  name: unknown;
  icon: string | null;
  sort_order: number;
}

interface DbProfileRow {
  id: string;
  email: string | null;
  preferred_locale: string | null;
  theme: string | null;
  taste_preferences: unknown;
  default_city_id: string | null;
  saved_filters: unknown;
}

interface DbReportRow {
  id: string;
  item_id: string;
  reason: Report['reason'];
  note: string | null;
  status: Report['status'];
  created_at: string;
  items: { name: unknown } | { name: unknown }[] | null;
}

interface DbCandidateRow {
  id: string;
  run_id: string | null;
  source: IngestionCandidate['source'];
  source_ref: string | null;
  data: unknown;
  status: IngestionCandidate['status'];
  dedupe_status: IngestionCandidate['dedupeStatus'];
  matched_item_id: string | null;
  created_at: string;
}

interface DbEventSourceRow {
  id: string;
  url: string;
  name: string;
  type: EventSource['type'];
  city_id: string;
  parser: EventSource['parser'];
  is_active: boolean;
  last_run_at: string | null;
}

interface DbLeadRow {
  id: string;
  name: string;
  whatsapp: string;
  city_id: string;
  social_url: string;
  status: BusinessLead['status'];
  created_at: string;
}

function db() {
  if (!supabase) throw new ApiError('unknown', 'Supabase is not configured');
  return supabase;
}

async function requireUser() {
  const { data, error } = await db().auth.getUser();
  if (error || !data.user) throw new ApiError('auth_required');
  return data.user;
}

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function optional<T>(value: T | null | undefined): T | undefined {
  return value == null ? undefined : value;
}

function mapCity(row: DbCityRow): City {
  const country = first(row.countries);
  return {
    id: row.id,
    countryId: row.country_id,
    countryCode: country?.code ?? 'BO',
    slug: row.slug,
    name: localizedTextSchema.parse(row.name),
    lat: Number(row.lat),
    lng: Number(row.lng),
    timezone: row.timezone,
    currencyCode: row.currency_code,
    isActive: row.is_active,
  };
}

function mapCategory(row: DbCategoryRow): Category {
  return {
    id: row.id,
    type: row.type,
    slug: row.slug,
    name: localizedTextSchema.parse(row.name),
    icon: optional(row.icon),
    sortOrder: row.sort_order,
  };
}

function mapDbItem(row: DbItemRow, categories: Category[]): Item | null {
  const images = (row.item_images ?? []).map((image) => ({
    id: image.id,
    url: image.url,
    alt: optional(image.alt),
    storagePath: optional(image.storage_path),
    sourceUrl: optional(image.source_url),
    attribution: optional(image.attribution),
    licenseNote: optional(image.license_note),
    isCover: image.is_cover,
    sortOrder: image.sort_order,
    width: optional(image.width),
    height: optional(image.height),
  }));

  const food = first(row.food_details);
  const place = first(row.place_details);
  const event = first(row.event_details);
  const categoryIds = row.category_ids ?? [];

  const candidate = {
    id: row.id,
    type: row.type,
    cityId: row.city_id,
    citySlug: 'cochabamba',
    slug: row.slug,
    name: row.name,
    description: row.description,
    categoryIds,
    categories: categories.filter((category) => categoryIds.includes(category.id)),
    tags: row.tags ?? [],
    lat: Number(row.lat),
    lng: Number(row.lng),
    address: optional(row.address),
    phone: optional(row.phone),
    whatsapp: optional(row.whatsapp),
    website: optional(row.website),
    instagram: optional(row.instagram),
    facebook: optional(row.facebook),
    tiktok: optional(row.tiktok),
    priceMin: row.price_min,
    priceMax: row.price_max,
    priceLevel: row.price_level,
    currencyCode: row.currency_code,
    isFree: row.is_free,
    openingHours: optional(row.opening_hours),
    status: row.status,
    isFeatured: row.is_featured,
    featuredUntil: optional(row.featured_until),
    isVolunteer: row.is_volunteer ?? false,
    bombonesReward: optional(row.bombones_reward),
    sourceName: optional(row.source_name),
    sourceUrl: optional(row.source_url),
    verifiedAt: optional(row.verified_at),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images,
    foodDetails: food
      ? {
          dishes: Array.isArray(food.dishes) ? food.dishes : [],
          dietaryTags: food.dietary_tags ?? [],
          delivery: food.delivery,
          takeaway: food.takeaway,
          dineIn: food.dine_in,
        }
      : undefined,
    placeDetails: place
      ? {
          isPaid: place.is_paid,
          entryPrice: place.entry_price,
          howToGetThere: optional(place.how_to_get_there),
          transitLines: Array.isArray(place.transit_lines) ? place.transit_lines : [],
          tips: optional(place.tips),
          visitDurationMin: place.visit_duration_min,
          accessibility: optional(place.accessibility),
        }
      : undefined,
    eventDetails: event
      ? {
          venueName: optional(event.venue_name),
          startsAt: event.starts_at,
          endsAt: event.ends_at,
          isRecurring: event.is_recurring,
          recurrenceRule: optional(event.recurrence_rule),
          organizer: optional(event.organizer),
          ticketUrl: optional(event.ticket_url),
        }
      : undefined,
    rating: row.rating,
  };

  const parsed = itemSchema.safeParse(candidate);
  if (!parsed.success) {
    console.warn('[QuePlan] Skipping invalid remote item', row.id, parsed.error.issues[0]);
    return null;
  }
  return parsed.data;
}

async function fetchCities(): Promise<City[]> {
  const { data, error } = await db()
    .from('cities')
    .select('*, countries(code)')
    .order('is_active', { ascending: false })
    .order('slug');
  if (error) throw new ApiError('network', error.message);
  return ((data ?? []) as unknown as DbCityRow[]).map(mapCity);
}

async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await db().from('categories').select('*').order('sort_order');
  if (error) throw new ApiError('network', error.message);
  return ((data ?? []) as unknown as DbCategoryRow[]).map(mapCategory);
}

async function mapRows(rows: DbItemRow[]): Promise<Item[]> {
  const [categories, cities] = await Promise.all([fetchCategories(), fetchCities()]);
  const citySlugs = new Map(cities.map((city) => [city.id, city.slug]));
  return rows
    .map((row) => {
      const item = mapDbItem(row, categories);
      if (!item) return null;
      return { ...item, citySlug: citySlugs.get(item.cityId) ?? 'cochabamba' };
    })
    .filter((item): item is Item => item !== null);
}

function parseDeckItems(data: unknown, categories: Category[]): Item[] {
  if (!Array.isArray(data)) return [];
  const parsed: Item[] = [];
  for (const entry of data) {
    const result = itemSchema.safeParse(entry);
    if (result.success) {
      parsed.push({
        ...result.data,
        categories: categories.filter((category) => result.data.categoryIds.includes(category.id)),
      });
    } else {
      console.warn('[QuePlan] Skipping invalid deck item', result.error.issues[0]);
    }
  }
  return parsed;
}

function itemRowFromItem(item: Item) {
  return {
    id: item.id,
    type: item.type,
    city_id: item.cityId,
    slug: item.slug,
    name: item.name,
    description: item.description,
    category_ids: item.categoryIds,
    tags: item.tags,
    lat: item.lat,
    lng: item.lng,
    address: item.address ?? null,
    phone: item.phone ?? null,
    whatsapp: item.whatsapp ?? null,
    website: item.website ?? null,
    instagram: item.instagram ?? null,
    facebook: item.facebook ?? null,
    tiktok: item.tiktok ?? null,
    price_min: item.priceMin ?? null,
    price_max: item.priceMax ?? null,
    price_level: item.priceLevel ?? null,
    currency_code: item.currencyCode,
    is_free: item.isFree,
    opening_hours: item.openingHours ?? null,
    status: item.status,
    is_featured: item.isFeatured,
    featured_until: item.featuredUntil ?? null,
    is_volunteer: item.isVolunteer ?? false,
    bombones_reward: item.bombonesReward ?? null,
    source_name: item.sourceName ?? null,
    source_url: item.sourceUrl ?? null,
    verified_at: item.verifiedAt ?? null,
    rating: item.rating ?? null,
    updated_at: item.updatedAt,
  };
}

const adminAnalyticsSchema = z.object({
  topLiked: z
    .array(
      z.object({
        itemId: z.string(),
        name: localizedTextSchema,
        likes: z.number(),
      }),
    )
    .default([]),
  whatsappClicks: z.number().default(0),
  mapsClicks: z.number().default(0),
  filterApplications: z.number().default(0),
  dailyActiveSessions: z.array(z.object({ date: z.string(), sessions: z.number() })).default([]),
  totals: z
    .object({
      likes: z.number().default(0),
      skips: z.number().default(0),
      saves: z.number().default(0),
      reports: z.number().default(0),
    })
    .default({ likes: 0, skips: 0, saves: 0, reports: 0 }),
});

export const remoteApi: QuePlanApi = {
  mode: 'cloud',

  getCities: fetchCities,
  getCategories: fetchCategories,

  async getDeck(query: DeckQuery) {
    const categories = await fetchCategories();
    const { data, error } = await db().rpc('get_deck', {
      p_city_id: query.cityId,
      p_filters: query.filters,
      p_lat: query.lat ?? null,
      p_lng: query.lng ?? null,
      p_limit: Math.max(query.limit ?? 30, 60),
      p_exclude_ids: query.excludeIds ?? [],
    });
    if (error) throw new ApiError('network', error.message);
    const items = parseDeckItems(data, categories);
    const flags = await remoteApi.getFeatureFlags();
    return rankDeck(items, {
      lat: query.lat,
      lng: query.lng,
      now: new Date(),
      sponsoredEnabled: flags.sponsoredEnabled,
      tastePreferences: query.tastes,
    }).slice(0, query.limit ?? 30);
  },

  async getMapItems(query) {
    const categories = await fetchCategories();
    const { data, error } = await db().rpc('get_deck', {
      p_city_id: query.cityId,
      p_filters: query.filters,
      p_lat: query.lat ?? null,
      p_lng: query.lng ?? null,
      p_limit: 100,
      p_exclude_ids: [],
    });
    if (error) throw new ApiError('network', error.message);
    return parseDeckItems(data, categories)
      .sort(
        (a, b) =>
          (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY),
      )
      .slice(0, 100);
  },

  async getItemBySlug(slug: string) {
    const { data, error } = await db()
      .from('items')
      .select(ITEM_SELECT)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (error) throw new ApiError('network', error.message);
    if (!data) return null;
    const items = await mapRows([data as unknown as DbItemRow]);
    return items[0] ?? null;
  },

  async getItemsByIds(ids: string[]) {
    if (ids.length === 0) return [];
    const { data, error } = await db().from('items').select(ITEM_SELECT).in('id', ids);
    if (error) throw new ApiError('network', error.message);
    const items = await mapRows((data ?? []) as unknown as DbItemRow[]);
    const byId = new Map(items.map((item) => [item.id, item]));
    return ids.map((id) => byId.get(id)).filter((item): item is Item => Boolean(item));
  },

  async getActions() {
    const user = await requireUser();
    const { data, error } = await db()
      .from('user_item_actions')
      .select('item_id, action, created_at')
      .eq('user_id', user.id);
    if (error) throw new ApiError('network', error.message);
    const actions: ActionMap = {};
    for (const row of (data ?? []) as unknown as {
      item_id: string;
      action: UserActionKind;
      created_at: string;
    }[]) {
      actions[row.item_id] = {
        itemId: row.item_id,
        action: row.action,
        createdAt: row.created_at,
      };
    }
    return actions;
  },

  async setAction(itemId: string, action: UserActionKind) {
    const user = await requireUser();
    const { error } = await db()
      .from('user_item_actions')
      .upsert({ user_id: user.id, item_id: itemId, action }, { onConflict: 'user_id,item_id' });
    if (error) throw new ApiError('network', error.message);
  },

  async removeAction(itemId: string) {
    const user = await requireUser();
    const { error } = await db()
      .from('user_item_actions')
      .delete()
      .eq('user_id', user.id)
      .eq('item_id', itemId);
    if (error) throw new ApiError('network', error.message);
  },

  async clearActions(action?: UserActionKind) {
    const user = await requireUser();
    let query = db().from('user_item_actions').delete().eq('user_id', user.id);
    if (action) query = query.eq('action', action);
    const { error } = await query;
    if (error) throw new ApiError('network', error.message);
  },

  async mergeActions(actions: ActionMap) {
    const user = await requireUser();
    const rows = Object.values(actions).map((action) => ({
      user_id: user.id,
      item_id: action.itemId,
      action: action.action,
      created_at: action.createdAt,
    }));
    if (rows.length === 0) return;
    const { error } = await db()
      .from('user_item_actions')
      .upsert(rows, { onConflict: 'user_id,item_id' });
    if (error) throw new ApiError('network', error.message);
  },

  async getProfile() {
    const user = await requireUser();
    const { data, error } = await db().from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw new ApiError('network', error.message);
    if (!data) return null;
    const row = data as unknown as DbProfileRow;
    const savedFilters = filtersSchema.safeParse(row.saved_filters);
    const tastes = tastePreferencesSchema.safeParse(row.taste_preferences);
    return {
      id: row.id,
      email: row.email ?? user.email ?? '',
      preferredLocale: row.preferred_locale === 'en' ? 'en' : 'es',
      theme:
        row.theme === 'dark' || row.theme === 'light' || row.theme === 'system'
          ? row.theme
          : 'system',
      tastePreferences: tastes.success ? tastes.data : { ...emptyTastePreferences },
      defaultCityId: row.default_city_id,
      savedFilters: savedFilters.success ? savedFilters.data : null,
    };
  },

  async updateProfile(patch: ProfileUpdate) {
    const user = await requireUser();
    const payload: Record<string, unknown> = {
      id: user.id,
      email: user.email ?? null,
    };
    if (patch.preferredLocale !== undefined) payload.preferred_locale = patch.preferredLocale;
    if (patch.theme !== undefined) payload.theme = patch.theme;
    if (patch.tastePreferences !== undefined) payload.taste_preferences = patch.tastePreferences;
    if (patch.defaultCityId !== undefined) payload.default_city_id = patch.defaultCityId;
    if (patch.savedFilters !== undefined) payload.saved_filters = patch.savedFilters;
    const { error } = await db().from('profiles').upsert(payload, { onConflict: 'id' });
    if (error) throw new ApiError('network', error.message);
  },

  async submitReport(input: ReportInput) {
    const { data: session } = await db().auth.getSession();
    const { error } = await db()
      .from('reports')
      .insert({
        item_id: input.itemId,
        reason: input.reason,
        note: input.note ?? null,
        status: 'open',
        session_id: getSessionId(),
        user_id: session.session?.user.id ?? null,
      });
    if (error) {
      if (/rate/i.test(error.message)) throw new ApiError('rate_limited');
      throw new ApiError('network', error.message);
    }
  },

  async getReports() {
    const { data, error } = await db()
      .from('reports')
      .select('*, items(name)')
      .order('created_at', { ascending: false });
    if (error) throw new ApiError('network', error.message);
    return ((data ?? []) as unknown as DbReportRow[]).map((row) => {
      const item = first(row.items);
      const name = item ? localizedTextSchema.safeParse(item.name) : null;
      return {
        id: row.id,
        itemId: row.item_id,
        itemName: name?.success ? name.data.es : undefined,
        reason: row.reason,
        note: optional(row.note),
        status: row.status,
        createdAt: row.created_at,
      } satisfies Report;
    });
  },

  async updateReportStatus(id: string, status: Report['status']) {
    const { error } = await db().from('reports').update({ status }).eq('id', id);
    if (error) throw new ApiError('network', error.message);
  },

  async track(payload: AnalyticsPayload) {
    const { data: session } = await db().auth.getSession();
    const { error } = await db()
      .from('analytics_events')
      .insert({
        session_id: getSessionId(),
        user_id: session.session?.user.id ?? null,
        event_name: payload.eventName,
        item_id: payload.itemId ?? null,
        city_id: payload.cityId ?? null,
        meta: payload.meta ?? {},
      });
    if (error) throw new ApiError('network', error.message);
  },

  async getAdminAnalytics(): Promise<AdminAnalytics> {
    const { data, error } = await db().rpc('admin_analytics');
    if (error) throw new ApiError('network', error.message);
    const parsed = adminAnalyticsSchema.safeParse(data);
    if (!parsed.success) throw new ApiError('validation', 'Invalid analytics response');
    return parsed.data;
  },

  async getFeatureFlags() {
    const { data, error } = await db().from('feature_flags').select('key, enabled');
    if (error) throw new ApiError('network', error.message);
    const map = new Map(
      ((data ?? []) as unknown as { key: string; enabled: boolean }[]).map((row) => [
        row.key,
        row.enabled,
      ]),
    );
    return {
      sponsoredEnabled: map.get('sponsored_enabled') ?? false,
      analyticsEnabled: map.get('analytics_enabled') ?? true,
    };
  },

  async setFeatureFlag(key: keyof FeatureFlags, value: boolean) {
    const dbKey = key === 'sponsoredEnabled' ? 'sponsored_enabled' : 'analytics_enabled';
    const { error } = await db()
      .from('feature_flags')
      .upsert({ key: dbKey, enabled: value }, { onConflict: 'key' });
    if (error) throw new ApiError('network', error.message);
  },

  async getCandidates() {
    const { data, error } = await db()
      .from('ingestion_candidates')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new ApiError('network', error.message);
    const rows = (data ?? []) as unknown as DbCandidateRow[];
    return rows
      .map((row) => {
        const parsed = candidateDataSchema.safeParse(row.data);
        if (!parsed.success) return null;
        return {
          id: row.id,
          runId: row.run_id,
          source: row.source,
          sourceRef: row.source_ref,
          data: parsed.data,
          status: row.status,
          dedupeStatus: row.dedupe_status,
          matchedItemId: row.matched_item_id,
          createdAt: row.created_at,
        } satisfies IngestionCandidate;
      })
      .filter((candidate): candidate is IngestionCandidate => candidate !== null);
  },

  async reviewCandidate(id: string, decision: 'approve' | 'reject') {
    const { data, error } = await db()
      .from('ingestion_candidates')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new ApiError('network', error.message);
    if (!data) throw new ApiError('not_found');
    const row = data as unknown as DbCandidateRow;
    if (decision === 'approve') {
      const parsed = candidateDataSchema.safeParse(row.data);
      if (!parsed.success) throw new ApiError('validation', 'Invalid candidate data');
      const [candidates, cities, categories] = await Promise.all([
        remoteApi.getCandidates(),
        fetchCities(),
        fetchCategories(),
      ]);
      const candidate = candidates.find((entry) => entry.id === id);
      if (!candidate) throw new ApiError('not_found');
      const city = cities.find((entry) => entry.isActive) ?? cities[0];
      if (!city) throw new ApiError('not_found');
      await remoteApi.saveItem(
        candidateToItemInput(candidate, categories, { lat: city.lat, lng: city.lng }),
      );
    }
    const { error: updateError } = await db()
      .from('ingestion_candidates')
      .update({ status: decision === 'approve' ? 'approved' : 'rejected' })
      .eq('id', id);
    if (updateError) throw new ApiError('network', updateError.message);
  },

  async getEventSources() {
    const { data, error } = await db().from('event_sources').select('*').order('name');
    if (error) throw new ApiError('network', error.message);
    return ((data ?? []) as unknown as DbEventSourceRow[]).map((row) => ({
      id: row.id,
      url: row.url,
      name: row.name,
      type: row.type,
      cityId: row.city_id,
      parser: row.parser,
      isActive: row.is_active,
      lastRunAt: row.last_run_at,
    }));
  },

  async createCandidateFromCaption(input: CaptionCandidateInput) {
    const extracted = extractEventFromCaption(input.caption);
    const payload = {
      source: input.source ?? 'instagram',
      source_ref: input.sourceUrl,
      status: 'pending',
      dedupe_status: 'new',
      data: {
        ...extracted.data,
        sourceUrl: input.sourceUrl,
      },
    };
    const { data, error } = await db()
      .from('ingestion_candidates')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw new ApiError('network', error.message);
    const row = data as unknown as DbCandidateRow;
    return {
      id: row.id,
      runId: row.run_id,
      source: row.source,
      sourceRef: row.source_ref,
      data: candidateDataSchema.parse(row.data),
      status: row.status,
      dedupeStatus: row.dedupe_status,
      matchedItemId: row.matched_item_id,
      createdAt: row.created_at,
    };
  },

  async getBusinessLeads() {
    const { data, error } = await db()
      .from('business_leads')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new ApiError('network', error.message);
    return ((data ?? []) as unknown as DbLeadRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      whatsapp: row.whatsapp,
      cityId: row.city_id,
      socialUrl: row.social_url,
      status: row.status,
      createdAt: row.created_at,
    }));
  },

  async createBusinessLead(input: BusinessLeadInput) {
    const { error } = await db().from('business_leads').insert({
      name: input.name,
      whatsapp: input.whatsapp,
      city_id: input.cityId,
      social_url: input.socialUrl,
    });
    if (error) throw new ApiError('network', error.message);
  },

  async adminListItems() {
    const { data, error } = await db()
      .from('items')
      .select(ITEM_SELECT)
      .order('updated_at', { ascending: false });
    if (error) throw new ApiError('network', error.message);
    return mapRows((data ?? []) as unknown as DbItemRow[]);
  },

  async saveItem(input: ItemInput) {
    const [cities, categories] = await Promise.all([fetchCities(), fetchCategories()]);
    const existing = input.id ? ((await remoteApi.getItemsByIds([input.id]))[0] ?? null) : null;
    const preferredCityId = input.cityId ?? existing?.cityId;
    const city =
      cities.find((entry) => entry.id === preferredCityId) ??
      cities.find((entry) => entry.isActive) ??
      cities[0];
    if (!city) throw new ApiError('not_found', 'No city configured');
    const built = buildItemFromInput(input, {
      categories,
      existing,
      cityId: city.id,
      citySlug: city.slug,
      takenSlugs: [],
    });

    const { error } = await db().from('items').upsert(itemRowFromItem(built), { onConflict: 'id' });
    if (error) throw new ApiError('network', error.message);

    const imageRows = built.images.map((image) => ({
      item_id: built.id,
      url: image.url,
      alt: image.alt ?? built.name.es,
      storage_path: image.storagePath ?? null,
      source_url: image.sourceUrl ?? null,
      attribution: image.attribution ?? null,
      license_note: image.licenseNote ?? null,
      is_cover: image.isCover,
      sort_order: image.sortOrder,
      width: image.width ?? null,
      height: image.height ?? null,
    }));
    await db().from('item_images').delete().eq('item_id', built.id);
    if (imageRows.length > 0) {
      const { error: imageError } = await db().from('item_images').insert(imageRows);
      if (imageError) throw new ApiError('network', imageError.message);
    }

    for (const table of ['food_details', 'place_details', 'event_details'] as const) {
      await db().from(table).delete().eq('item_id', built.id);
    }
    if (built.foodDetails) {
      const { error: detailError } = await db().from('food_details').insert({
        item_id: built.id,
        dishes: built.foodDetails.dishes,
        dietary_tags: built.foodDetails.dietaryTags,
        delivery: built.foodDetails.delivery,
        takeaway: built.foodDetails.takeaway,
        dine_in: built.foodDetails.dineIn,
      });
      if (detailError) throw new ApiError('network', detailError.message);
    }
    if (built.placeDetails) {
      const { error: detailError } = await db()
        .from('place_details')
        .insert({
          item_id: built.id,
          is_paid: built.placeDetails.isPaid,
          entry_price: built.placeDetails.entryPrice ?? null,
          how_to_get_there: built.placeDetails.howToGetThere ?? null,
          transit_lines: built.placeDetails.transitLines,
          tips: built.placeDetails.tips ?? null,
          visit_duration_min: built.placeDetails.visitDurationMin ?? null,
          accessibility: built.placeDetails.accessibility ?? null,
        });
      if (detailError) throw new ApiError('network', detailError.message);
    }
    if (built.eventDetails) {
      const { error: detailError } = await db()
        .from('event_details')
        .insert({
          item_id: built.id,
          venue_name: built.eventDetails.venueName ?? null,
          starts_at: built.eventDetails.startsAt,
          ends_at: built.eventDetails.endsAt ?? null,
          is_recurring: built.eventDetails.isRecurring,
          recurrence_rule: built.eventDetails.recurrenceRule ?? null,
          organizer: built.eventDetails.organizer ?? null,
          ticket_url: built.eventDetails.ticketUrl ?? null,
        });
      if (detailError) throw new ApiError('network', detailError.message);
    }

    return built;
  },

  async archiveItem(id: string) {
    const { error } = await db()
      .from('items')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw new ApiError('network', error.message);
  },

  async verifyItem(id: string) {
    const { error } = await db()
      .from('items')
      .update({ verified_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw new ApiError('network', error.message);
  },

  async featureItem(id: string, days: number) {
    const until = new Date();
    until.setDate(until.getDate() + days);
    const { error } = await db()
      .from('items')
      .update({
        is_featured: true,
        featured_until: until.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new ApiError('network', error.message);
  },

  async uploadImage(file: File): Promise<UploadedImage> {
    const user = await requireUser();
    const processed = await processImageFile(file);
    const id = crypto.randomUUID();
    const mainPath = `${user.id}/${id}.webp`;
    const thumbPath = `${user.id}/${id}-thumb.webp`;
    const main = await db().storage.from('item-images').upload(mainPath, processed.blob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });
    if (main.error) throw new ApiError('network', main.error.message);
    const thumb = await db().storage.from('item-images').upload(thumbPath, processed.thumbnail, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });
    if (thumb.error) throw new ApiError('network', thumb.error.message);
    const { data } = db().storage.from('item-images').getPublicUrl(mainPath);
    URL.revokeObjectURL(processed.previewUrl);
    return {
      url: data.publicUrl,
      path: mainPath,
      width: processed.width,
      height: processed.height,
    };
  },
};
