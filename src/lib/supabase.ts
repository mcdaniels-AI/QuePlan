import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

/**
 * The browser client is only created when both env vars are present.
 * The app otherwise runs against the local demo data layer (see lib/api).
 * RLS protects all data; the anon key is safe to ship.
 */
export const supabase: SupabaseClient | null = env.isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      global: { headers: { 'x-client-info': 'queplan-web' } },
    })
  : null;
