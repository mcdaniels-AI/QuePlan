/**
 * Data freshness job.
 *
 * POST { graceDays?: number, staleDays?: number, archive?: boolean }
 * Admin/editor JWT or x-cron-secret required. Designed for a daily cron:
 *
 *   curl -X POST "$SUPABASE_URL/functions/v1/freshness" \
 *     -H "x-cron-secret: $CRON_SECRET"
 *
 * Archives long-finished events, lists published items that need
 * re-verification and summarizes recent ingestion runs.
 */
import {
  errorResponse,
  handleOptions,
  HttpError,
  json,
  readJson,
  requireMethod,
} from '../_shared/http.ts';
import { requireAdminOrCron, serviceClient } from '../_shared/supabase.ts';

interface Body {
  graceDays?: number;
  staleDays?: number;
  archive?: boolean;
}

interface StaleItemRow {
  item_id: string;
  slug: string;
  name: { es?: string; en?: string } | null;
  type: 'food' | 'place' | 'event';
  verified_at: string | null;
}

function clampDays(value: number | undefined, fallback: number, max = 365): number {
  if (value == null || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.round(value), 0), max);
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'POST');
    const db = serviceClient();
    const user = await requireAdminOrCron(req, db);

    const body = await readJson<Body>(req).catch(() => ({}) as Body);
    const graceDays = clampDays(body.graceDays, 30);
    const staleDays = clampDays(body.staleDays, 90);
    const shouldArchive = body.archive !== false;

    let archived = 0;
    if (shouldArchive) {
      const { data, error } = await db.rpc('admin_archive_past_events', {
        p_grace_days: graceDays,
      });
      if (error) throw new HttpError(error.message, 500);
      archived = typeof data === 'number' ? data : 0;
    }

    const { data: staleRows, error: staleError } = await db.rpc('admin_stale_items', {
      p_days: staleDays,
    });
    if (staleError) throw new HttpError(staleError.message, 500);
    const stale = (staleRows ?? []) as unknown as StaleItemRow[];

    const { data: runRows, error: runError } = await db
      .from('ingestion_runs')
      .select('id,source,city_id,status,found,created,updated,errors,started_at,finished_at')
      .order('started_at', { ascending: false })
      .limit(10);
    if (runError) throw new HttpError(runError.message, 500);

    return json({
      archived,
      archivedGraceDays: shouldArchive ? graceDays : null,
      staleDays,
      staleCount: stale.length,
      stale: stale.slice(0, 50).map((row) => ({
        itemId: row.item_id,
        slug: row.slug,
        name: row.name,
        type: row.type,
        verifiedAt: row.verified_at,
      })),
      ingestionRuns: runRows ?? [],
      runBy: user?.email ?? 'cron',
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    return errorResponse(error, 'Freshness job failed');
  }
});
