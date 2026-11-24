const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
const rawGoogleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

export const env = {
  supabaseUrl: rawUrl,
  supabaseAnonKey: rawKey,
  isSupabaseConfigured: rawUrl.length > 0 && rawKey.length > 0,
  googleMapsApiKey: rawGoogleMapsKey,
  isGoogleMapsConfigured: rawGoogleMapsKey.length > 0,
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL?.trim() || 'hola@queplan.app',
} as const;

export function getSiteUrl(): string {
  if (typeof window === 'undefined') return 'https://queplan.app';
  return window.location.origin;
}

export const STORAGE_PREFIX = 'queplan';

export const storageKeys = {
  actions: `${STORAGE_PREFIX}.actions.v1`,
  filters: `${STORAGE_PREFIX}.filters.v1`,
  city: `${STORAGE_PREFIX}.city.v1`,
  theme: `${STORAGE_PREFIX}.theme.v1`,
  language: `${STORAGE_PREFIX}.lang`,
  session: `${STORAGE_PREFIX}.session.v1`,
  demoUser: `${STORAGE_PREFIX}.demo-user.v1`,
  consent: `${STORAGE_PREFIX}.consent.v1`,
  reports: `${STORAGE_PREFIX}.reports.v1`,
  candidates: `${STORAGE_PREFIX}.candidates.v1`,
  localItems: `${STORAGE_PREFIX}.items.v1`,
  businessLeads: `${STORAGE_PREFIX}.leads.v1`,
  hintSeen: `${STORAGE_PREFIX}.hint-seen.v1`,
  installDismissed: `${STORAGE_PREFIX}.install-dismissed.v1`,
  analytics: `${STORAGE_PREFIX}.analytics.v1`,
  savedFiltersPrompt: `${STORAGE_PREFIX}.filters-prompt.v1`,
  profile: `${STORAGE_PREFIX}.profile.v1`,
  flags: `${STORAGE_PREFIX}.flags.v1`,
} as const;
