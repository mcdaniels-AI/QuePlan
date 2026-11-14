/**
 * Supabase clients + authorization for admin-only ingestion functions.
 */
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    throw new HttpError('Supabase service credentials are not configured', 500);
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function hasCronSecret(req: Request): boolean {
  const expected = Deno.env.get('CRON_SECRET');
  if (!expected) return false;
  const provided = req.headers.get('x-cron-secret');
  return Boolean(provided) && provided === expected;
}

/**
 * Accepts either a signed-in admin/editor bearer token or the cron secret.
 * Returns the user when a JWT was used (null for cron runs).
 */
export async function requireAdminOrCron(
  req: Request,
  db: SupabaseClient = serviceClient(),
): Promise<User | null> {
  if (hasCronSecret(req)) return null;

  const header = req.headers.get('Authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new HttpError('Missing bearer token', 401);

  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError('Invalid session', 401);

  const { data: roles, error: roleError } = await db
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id);

  if (roleError) throw new HttpError('Could not verify role', 500);
  const allowed = (roles ?? []).some(
    (row: { role: string }) => row.role === 'admin' || row.role === 'editor',
  );
  if (!allowed) throw new HttpError('Admin role required', 403);

  return data.user;
}
