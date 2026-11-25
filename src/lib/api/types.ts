import type {
  ActionMap,
  AdminAnalytics,
  AnalyticsEventName,
  BusinessLead,
  Category,
  City,
  EventSource,
  FeatureFlags,
  Filters,
  IngestionCandidate,
  IngestionSource,
  Item,
  ItemStatus,
  ItemType,
  Locale,
  Profile,
  Report,
  ReportReason,
  TastePreferences,
  ThemePreference,
  UserActionKind,
} from '@/types';

export interface ApiMode {
  mode: 'demo' | 'cloud';
}

export interface DeckQuery {
  cityId: string;
  citySlug: string;
  filters: Filters;
  lat?: number | null;
  lng?: number | null;
  excludeIds?: string[];
  tastes?: TastePreferences;
  limit?: number;
}

export interface ItemInput {
  id?: string;
  cityId?: string;
  slug?: string;
  type: ItemType;
  nameEs: string;
  nameEn?: string;
  descriptionEs: string;
  descriptionEn?: string;
  categoryIds: string[];
  address?: string;
  lat: number;
  lng: number;
  phone?: string;
  whatsapp?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  priceMin?: number | null;
  priceMax?: number | null;
  isFree: boolean;
  status: ItemStatus;
  sourceName?: string;
  sourceUrl?: string;
  images: { url: string; alt?: string; attribution?: string }[];
  /* Type-specific fields kept intentionally small for the MVP admin form. */
  startsAt?: string;
  endsAt?: string;
  venueName?: string;
  organizer?: string;
  ticketUrl?: string;
  isPaid?: boolean;
  entryPrice?: number;
  dishesText?: string;
}

export interface ReportInput {
  itemId: string;
  reason: ReportReason;
  note?: string;
}

export interface BusinessLeadInput {
  name: string;
  whatsapp: string;
  cityId: string;
  socialUrl: string;
}

export interface ProfileUpdate {
  preferredLocale?: Locale;
  theme?: ThemePreference;
  tastePreferences?: TastePreferences;
  defaultCityId?: string | null;
  savedFilters?: Filters | null;
}

export interface CaptionCandidateInput {
  caption: string;
  cityId: string;
  sourceUrl: string;
  source?: IngestionSource;
}

export interface AnalyticsPayload {
  eventName: AnalyticsEventName;
  itemId?: string | null;
  cityId?: string | null;
  meta?: Record<string, string | number | boolean>;
}

export interface UploadedImage {
  url: string;
  path: string | null;
  width: number;
  height: number;
}

export interface QuePlanApi {
  mode: 'demo' | 'cloud';

  /* Catalogue */
  getCities(): Promise<City[]>;
  getCategories(): Promise<Category[]>;
  getDeck(query: DeckQuery): Promise<Item[]>;
  getMapItems(query: Omit<DeckQuery, 'excludeIds' | 'limit'>): Promise<Item[]>;
  getItemBySlug(slug: string): Promise<Item | null>;
  getItemsByIds(ids: string[]): Promise<Item[]>;

  /* Actions & profile */
  getActions(): Promise<ActionMap>;
  setAction(itemId: string, action: UserActionKind): Promise<void>;
  removeAction(itemId: string): Promise<void>;
  clearActions(action?: UserActionKind): Promise<void>;
  mergeActions(actions: ActionMap): Promise<void>;
  getProfile(): Promise<Profile | null>;
  updateProfile(patch: ProfileUpdate): Promise<void>;

  /* Reports & analytics */
  submitReport(input: ReportInput): Promise<void>;
  getReports(): Promise<Report[]>;
  updateReportStatus(id: string, status: Report['status']): Promise<void>;
  track(payload: AnalyticsPayload): Promise<void>;
  getAdminAnalytics(): Promise<AdminAnalytics>;

  /* Feature flags */
  getFeatureFlags(): Promise<FeatureFlags>;
  setFeatureFlag(key: keyof FeatureFlags, value: boolean): Promise<void>;

  /* Ingestion */
  getCandidates(): Promise<IngestionCandidate[]>;
  reviewCandidate(id: string, decision: 'approve' | 'reject'): Promise<void>;
  getEventSources(): Promise<EventSource[]>;
  createCandidateFromCaption(input: CaptionCandidateInput): Promise<IngestionCandidate>;
  getBusinessLeads(): Promise<BusinessLead[]>;
  createBusinessLead(input: BusinessLeadInput): Promise<void>;

  /* Admin content */
  adminListItems(): Promise<Item[]>;
  saveItem(input: ItemInput): Promise<Item>;
  archiveItem(id: string): Promise<void>;
  verifyItem(id: string): Promise<void>;
  featureItem(id: string, days: number): Promise<void>;
  uploadImage(file: File): Promise<UploadedImage>;
}
