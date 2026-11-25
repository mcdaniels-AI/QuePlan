import { getSessionId } from '@/lib/session';
import { storageKeys } from '@/lib/env';
import { blobToDataUrl, processImageFile } from '@/lib/image';
import { extractEventFromCaption } from '@/lib/instagram-extract';
import { haversineKm } from '@/lib/utils';
import { applyFilters } from '@/features/filters/filtering';
import { rankDeck } from '@/features/swipe/ranking';
import {
  demoBusinessLeads,
  demoCandidates,
  demoCategories,
  demoCities,
  demoEventSources,
  demoFeatureFlags,
  demoItems,
  demoReports,
} from '@/lib/demo/seed';
import {
  emptyTastePreferences,
  itemSchema,
  type ActionMap,
  type AdminAnalytics,
  type AnalyticsEvent,
  type AnalyticsEventName,
  type BusinessLead,
  type City,
  type FeatureFlags,
  type Filters,
  type IngestionCandidate,
  type Item,
  type Profile,
  type Report,
  type TastePreferences,
  type UserAction,
  type UserActionKind,
} from '@/types';
import { buildItemFromInput } from './item-builder';
import { candidateToItemInput } from './candidates';
import { ApiError } from './errors';
import {
  appendAnalytics,
  readActions,
  readAnalytics,
  readJson,
  readProfile,
  readSavedFilters,
  writeActions,
  writeJson,
  writeProfile,
  writeSavedFilters,
} from './local-store';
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

interface LocalItemStore {
  created: Item[];
  overrides: Record<string, Item>;
}

const ITEM_STORE_KEY = storageKeys.localItems;
const REPORT_LOG_KEY = `${storageKeys.reports}.log`;
const REPORT_RATE_LIMIT = 5;
const REPORT_WINDOW_MS = 60 * 60 * 1000;

function readItemStore(): LocalItemStore {
  return readJson<LocalItemStore>(ITEM_STORE_KEY, { created: [], overrides: {} });
}

function writeItemStore(store: LocalItemStore): void {
  writeJson(ITEM_STORE_KEY, store);
}

function withCategories(item: Item): Item {
  const categories = demoCategories.filter((category) => item.categoryIds.includes(category.id));
  return { ...item, categories };
}

function allItems(): Item[] {
  const store = readItemStore();
  return [
    ...demoItems.map((item) => withCategories(store.overrides[item.id] ?? item)),
    ...store.created.map(withCategories),
  ];
}

function findCity(cityId: string): City {
  return demoCities.find((city) => city.id === cityId) ?? demoCities[0]!;
}

function readReports(): Report[] {
  return readJson<Report[]>(storageKeys.reports, demoReports);
}

function writeReports(reports: Report[]): void {
  writeJson(storageKeys.reports, reports);
}

function readCandidates(): IngestionCandidate[] {
  return readJson<IngestionCandidate[]>(storageKeys.candidates, demoCandidates);
}

function writeCandidates(candidates: IngestionCandidate[]): void {
  writeJson(storageKeys.candidates, candidates);
}

function readFlags(): FeatureFlags {
  return readJson<FeatureFlags>(storageKeys.flags, demoFeatureFlags);
}

function makeAnalyticsEvent(
  eventName: AnalyticsEventName,
  itemId: string | null,
  cityId: string | null,
  meta: Record<string, string | number | boolean>,
): AnalyticsEvent {
  return {
    id: crypto.randomUUID(),
    sessionId: getSessionId(),
    userId: readProfile()?.id ?? null,
    eventName,
    itemId,
    cityId,
    meta,
    createdAt: new Date().toISOString(),
  };
}

function countEvents(events: AnalyticsEvent[], name: AnalyticsEventName): number {
  return events.filter((event) => event.eventName === name).length;
}

function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const localApi: QuePlanApi = {
  mode: 'demo',

  async getCities() {
    return demoCities;
  },

  async getCategories() {
    return demoCategories;
  },

  async getDeck(query: DeckQuery) {
    const city = findCity(query.cityId);
    let items = applyFilters(allItems(), query.filters, {
      lat: query.lat,
      lng: query.lng,
      timeZone: city.timezone,
    });
    const exclude = new Set(query.excludeIds ?? []);
    items = items.filter((item) => !exclude.has(item.id));
    const flags = readFlags();
    const ranked = rankDeck(items, {
      lat: query.lat,
      lng: query.lng,
      now: new Date(),
      sponsoredEnabled: flags.sponsoredEnabled,
      tastePreferences: query.tastes,
    });
    return ranked.slice(0, query.limit ?? 30);
  },

  async getMapItems(query) {
    const city = findCity(query.cityId);
    const items = applyFilters(allItems(), query.filters, {
      lat: query.lat,
      lng: query.lng,
      timeZone: city.timezone,
    });
    return [...items]
      .sort(
        (a, b) =>
          (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY),
      )
      .slice(0, 100);
  },

  async getItemBySlug(slug: string) {
    return allItems().find((item) => item.slug === slug && item.status === 'published') ?? null;
  },

  async getItemsByIds(ids: string[]) {
    const items = allItems();
    return ids
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is Item => Boolean(item));
  },

  async getActions() {
    return readActions();
  },

  async setAction(itemId: string, action: UserActionKind) {
    const actions = readActions();
    actions[itemId] = { itemId, action, createdAt: new Date().toISOString() };
    writeActions(actions);
  },

  async removeAction(itemId: string) {
    const actions = readActions();
    delete actions[itemId];
    writeActions(actions);
  },

  async clearActions(action?: UserActionKind) {
    if (!action) {
      writeActions({});
      return;
    }
    const actions = readActions();
    for (const [itemId, value] of Object.entries(actions)) {
      if (value.action === action) delete actions[itemId];
    }
    writeActions(actions);
  },

  async mergeActions(incoming: ActionMap) {
    const current = readActions();
    for (const [itemId, value] of Object.entries(incoming)) {
      const existing = current[itemId];
      if (
        !existing ||
        new Date(value.createdAt).getTime() > new Date(existing.createdAt).getTime()
      ) {
        current[itemId] = value;
      }
    }
    writeActions(current);
  },

  async getProfile() {
    return readProfile();
  },

  async updateProfile(patch: ProfileUpdate) {
    const existing = readProfile();
    const profile: Profile = {
      id: existing?.id ?? 'demo-profile',
      email: existing?.email ?? 'demo@queplan.app',
      preferredLocale: patch.preferredLocale ?? existing?.preferredLocale ?? 'es',
      theme: patch.theme ?? existing?.theme ?? 'system',
      tastePreferences: patch.tastePreferences ??
        existing?.tastePreferences ?? { ...emptyTastePreferences },
      defaultCityId: patch.defaultCityId ?? existing?.defaultCityId ?? 'city-cochabamba',
      savedFilters: patch.savedFilters ?? existing?.savedFilters ?? null,
    };
    writeProfile(profile);
    if (patch.savedFilters !== undefined) {
      if (patch.savedFilters) writeSavedFilters(patch.savedFilters);
    }
  },

  async submitReport(input: ReportInput) {
    const log = readJson<string[]>(REPORT_LOG_KEY, []);
    const cutoff = Date.now() - REPORT_WINDOW_MS;
    const recent = log.filter((timestamp) => new Date(timestamp).getTime() > cutoff);
    if (recent.length >= REPORT_RATE_LIMIT) {
      throw new ApiError('rate_limited');
    }
    recent.push(new Date().toISOString());
    writeJson(REPORT_LOG_KEY, recent);

    const item = allItems().find((candidate) => candidate.id === input.itemId);
    const reports = readReports();
    reports.unshift({
      id: crypto.randomUUID(),
      itemId: input.itemId,
      itemName: item?.name.es,
      reason: input.reason,
      note: input.note,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    writeReports(reports);
  },

  async getReports() {
    return readReports().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async updateReportStatus(id: string, status: Report['status']) {
    const reports = readReports().map((report) =>
      report.id === id ? { ...report, status } : report,
    );
    writeReports(reports);
  },

  async track(payload: AnalyticsPayload) {
    appendAnalytics(
      makeAnalyticsEvent(
        payload.eventName,
        payload.itemId ?? null,
        payload.cityId ?? null,
        payload.meta ?? {},
      ),
    );
  },

  async getAdminAnalytics() {
    const events = readAnalytics();
    const items = allItems();
    const likesById = new Map<string, number>();
    for (const event of events) {
      if (event.eventName === 'swipe_like' && event.itemId) {
        likesById.set(event.itemId, (likesById.get(event.itemId) ?? 0) + 1);
      }
    }

    const topLiked = [...likesById.entries()]
      .map(([itemId, likes]) => {
        const item = items.find((candidate) => candidate.id === itemId);
        return item ? { itemId, name: item.name, likes } : null;
      })
      .filter((value): value is NonNullable<typeof value> => value !== null)
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 5);

    const dailyActiveSessions: AdminAnalytics['dailyActiveSessions'] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = dayKey(date);
      const sessions = new Set(
        events.filter((event) => dayKey(new Date(event.createdAt)) === key).map((e) => e.sessionId),
      );
      dailyActiveSessions.push({ date: key, sessions: sessions.size });
    }

    const likes = countEvents(events, 'swipe_like');
    const skips = countEvents(events, 'swipe_skip');
    const saves = countEvents(events, 'save');

    return {
      topLiked,
      whatsappClicks: countEvents(events, 'whatsapp_click'),
      mapsClicks: countEvents(events, 'maps_click'),
      filterApplications: countEvents(events, 'filter_apply'),
      dailyActiveSessions,
      totals: {
        likes,
        skips,
        saves,
        reports: readReports().length,
      },
    };
  },

  async getFeatureFlags() {
    return readFlags();
  },

  async setFeatureFlag(key: keyof FeatureFlags, value: boolean) {
    const flags = { ...readFlags(), [key]: value };
    writeJson(storageKeys.flags, flags);
  },

  async getCandidates() {
    return [...readCandidates()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async reviewCandidate(id: string, decision: 'approve' | 'reject') {
    const candidates = readCandidates();
    const candidate = candidates.find((entry) => entry.id === id);
    if (!candidate) throw new ApiError('not_found');

    if (decision === 'approve') {
      const city = findCity('city-cochabamba');
      await localApi.saveItem(
        candidateToItemInput(candidate, demoCategories, { lat: city.lat, lng: city.lng }),
      );
    }

    writeCandidates(
      candidates.map((entry) =>
        entry.id === id
          ? { ...entry, status: decision === 'approve' ? 'approved' : 'rejected' }
          : entry,
      ),
    );
  },

  async getEventSources() {
    return demoEventSources;
  },

  async createCandidateFromCaption(input: CaptionCandidateInput) {
    const extracted = extractEventFromCaption(input.caption);
    const candidate: IngestionCandidate = {
      id: crypto.randomUUID(),
      runId: null,
      source: input.source ?? 'instagram',
      sourceRef: input.sourceUrl,
      data: {
        ...extracted.data,
        sourceUrl: input.sourceUrl,
      },
      status: 'pending',
      dedupeStatus: 'new',
      matchedItemId: null,
      createdAt: new Date().toISOString(),
    };
    writeCandidates([candidate, ...readCandidates()]);
    return candidate;
  },

  async getBusinessLeads() {
    return readJson<BusinessLead[]>(storageKeys.businessLeads, demoBusinessLeads);
  },

  async createBusinessLead(input: BusinessLeadInput) {
    const leads = readJson<BusinessLead[]>(storageKeys.businessLeads, demoBusinessLeads);
    leads.unshift({
      id: crypto.randomUUID(),
      name: input.name,
      whatsapp: input.whatsapp,
      cityId: input.cityId,
      socialUrl: input.socialUrl,
      status: 'new',
      createdAt: new Date().toISOString(),
    });
    writeJson(storageKeys.businessLeads, leads);
  },

  async adminListItems() {
    return [...allItems()].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  },

  async saveItem(input: ItemInput) {
    const all = allItems();
    const existing = input.id ? (all.find((item) => item.id === input.id) ?? null) : null;
    const city = findCity(input.cityId ?? existing?.cityId ?? 'city-cochabamba');
    const built = buildItemFromInput(input, {
      categories: demoCategories,
      existing,
      cityId: city.id,
      citySlug: city.slug,
      takenSlugs: all.filter((item) => item.id !== input.id).map((item) => item.slug),
    });
    const parsed = itemSchema.safeParse(withCategories(built));
    if (!parsed.success) {
      throw new ApiError('validation', parsed.error.issues[0]?.message ?? 'Invalid item');
    }

    const store = readItemStore();
    const isSeed = demoItems.some((item) => item.id === parsed.data.id);
    const isCreated = store.created.some((item) => item.id === parsed.data.id);
    if (isSeed) {
      store.overrides[parsed.data.id] = parsed.data;
    } else if (isCreated) {
      store.created = store.created.map((item) =>
        item.id === parsed.data.id ? parsed.data : item,
      );
    } else {
      store.created.unshift(parsed.data);
    }
    writeItemStore(store);
    return parsed.data;
  },

  async archiveItem(id: string) {
    const item = allItems().find((candidate) => candidate.id === id);
    if (!item) throw new ApiError('not_found');
    const store = readItemStore();
    const archived: Item = { ...item, status: 'archived', updatedAt: new Date().toISOString() };
    if (demoItems.some((demo) => demo.id === id)) store.overrides[id] = archived;
    else
      store.created = store.created.map((candidate) =>
        candidate.id === id ? archived : candidate,
      );
    writeItemStore(store);
  },

  async verifyItem(id: string) {
    const item = allItems().find((candidate) => candidate.id === id);
    if (!item) throw new ApiError('not_found');
    const store = readItemStore();
    const verified: Item = {
      ...item,
      verifiedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (demoItems.some((demo) => demo.id === id)) store.overrides[id] = verified;
    else
      store.created = store.created.map((candidate) =>
        candidate.id === id ? verified : candidate,
      );
    writeItemStore(store);
  },

  async featureItem(id: string, days: number) {
    const item = allItems().find((candidate) => candidate.id === id);
    if (!item) throw new ApiError('not_found');
    const until = new Date();
    until.setDate(until.getDate() + days);
    const store = readItemStore();
    const featured: Item = {
      ...item,
      isFeatured: true,
      featuredUntil: until.toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (demoItems.some((demo) => demo.id === id)) store.overrides[id] = featured;
    else
      store.created = store.created.map((candidate) =>
        candidate.id === id ? featured : candidate,
      );
    writeItemStore(store);
  },

  async uploadImage(file: File) {
    const processed = await processImageFile(file);
    const dataUrl = await blobToDataUrl(processed.blob);
    URL.revokeObjectURL(processed.previewUrl);
    return {
      url: dataUrl,
      path: null,
      width: processed.width,
      height: processed.height,
    } satisfies UploadedImage;
  },
};

/** Local distance helper used by map mini-cards/tests. */
export function localDistance(from: { lat: number; lng: number }, item: Item): number {
  return haversineKm(from, { lat: item.lat, lng: item.lng });
}

/** Exposed for the demo profile card. */
export function localSavedFilters(): Filters | null {
  return readSavedFilters();
}

export function localTastePreferences(): TastePreferences {
  return readProfile()?.tastePreferences ?? { ...emptyTastePreferences };
}

export function localActionsList(): UserAction[] {
  return Object.values(readActions());
}
