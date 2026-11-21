/**
 * Event source ingestion (schema.org JSON-LD) → ingestion candidates.
 *
 * POST { cityId?: string, sourceId?: string, limit?: number }
 * Admin/editor JWT or x-cron-secret required.
 *
 * Only `event_sources.type = 'website'` rows are fetched. Instagram sources
 * cannot be scraped; use the admin caption workflow (`extract-event`) instead.
 * Nothing is published: every event lands in `ingestion_candidates` as pending.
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
import { finishRun, insertCandidate, startRun, type CandidateData } from '../_shared/candidates.ts';
import {
  extractJsonLdEvents,
  normalizeEvent,
  shortHash,
  type NormalizedEvent,
} from '../_shared/events.ts';

interface Body {
  cityId?: string;
  sourceId?: string;
  limit?: number;
}

interface EventSourceRow {
  id: string;
  url: string;
  name: string;
  type: 'website' | 'instagram';
  city_id: string;
  parser: 'generic' | 'manual';
  is_active: boolean;
}

const FETCH_TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 2_000_000;

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  if (host.startsWith('[') || host.includes(':')) return true;
  return false;
}

function validateSourceUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError('Invalid source URL', 422);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HttpError('Source URL must use http or https', 422);
  }
  if (isPrivateHost(url.hostname)) {
    throw new HttpError('Source URL points to a private host', 422);
  }
  return url;
}

async function fetchHtml(url: string): Promise<string> {
  const target = validateSourceUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(target.toString(), {
      headers: {
        'User-Agent': 'QuePlanBot/1.0 (+https://queplan.app; hola@queplan.app)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-BO,es;q=0.9,en;q=0.6',
      },
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new HttpError(`Source responded ${response.status}`, 502);
    }
    const finalUrl = new URL(response.url);
    if (isPrivateHost(finalUrl.hostname)) {
      throw new HttpError('Source redirected to a private host', 403);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('html')) {
      throw new HttpError(`Unexpected content type: ${contentType || 'unknown'}`, 415);
    }
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_HTML_BYTES) {
      throw new HttpError('Source page is too large', 413);
    }
    return new TextDecoder('utf-8').decode(buffer);
  } finally {
    clearTimeout(timer);
  }
}

function eventToCandidate(event: NormalizedEvent, source: EventSourceRow): CandidateData {
  const categorySlug = (() => {
    const text = `${event.name} ${event.description ?? ''}`.toLowerCase();
    if (/(gastronom|comida|mercado|salteñ|feria gastronómica)/.test(text)) return 'gastronomy';
    if (/(concierto|música|musica|banda|dj|sinfónic)/.test(text)) return 'music';
    if (/(carrera|deporte|torneo|fútbol|futbol|maratón|maraton)/.test(text)) return 'sports';
    if (/(feria|artesan|expo|mercado)/.test(text)) return 'fairs';
    if (/(religios|procesión|procesion|fiesta patronal)/.test(text)) return 'religious';
    return 'culture';
  })();

  return {
    name: event.name,
    description: event.description,
    type: 'event',
    categorySlug,
    lat: typeof event.raw.lat === 'number' ? event.raw.lat : undefined,
    lng: typeof event.raw.lng === 'number' ? event.raw.lng : undefined,
    address: event.address ?? event.venueName,
    imageUrl: event.imageUrl,
    sourceUrl: event.sourceUrl ?? source.url,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    priceText: event.priceText,
    raw: {
      ...event.raw,
      event_source_id: source.id,
      event_source_name: source.name,
      organizer: event.organizer,
      venue_name: event.venueName,
    },
  };
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'POST');
    const db = serviceClient();
    const user = await requireAdminOrCron(req, db);

    const body = await readJson<Body>(req).catch(() => ({}) as Body);
    const limitPerSource = Math.min(Math.max(body.limit ?? 40, 1), 100);

    let query = db
      .from('event_sources')
      .select('id,url,name,type,city_id,parser,is_active')
      .eq('is_active', true)
      .eq('type', 'website');
    if (body.sourceId) query = query.eq('id', body.sourceId);
    if (body.cityId) query = query.eq('city_id', body.cityId);

    const { data: sourceRows, error: sourceError } = await query;
    if (sourceError) throw new HttpError(sourceError.message, 500);
    const sources = (sourceRows ?? []) as EventSourceRow[];

    if (sources.length === 0) {
      return json({
        sources: 0,
        found: 0,
        created: 0,
        errors: [],
        message: 'No active website event sources matched the request',
      });
    }

    // Ingestion runs are keyed by city; group sources so stats stay meaningful.
    const byCity = new Map<string, EventSourceRow[]>();
    for (const source of sources) {
      const list = byCity.get(source.city_id) ?? [];
      list.push(source);
      byCity.set(source.city_id, list);
    }

    const results: Array<{
      sourceId: string;
      sourceName: string;
      runId: string;
      found: number;
      created: number;
      skipped: number;
      errors: string[];
    }> = [];

    for (const [cityId, citySources] of byCity) {
      const runId = await startRun(db, 'event_source', cityId);
      let found = 0;
      let created = 0;
      const errors: string[] = [];

      for (const source of citySources) {
        let sourceFound = 0;
        let sourceCreated = 0;
        const sourceErrors: string[] = [];

        try {
          const html = await fetchHtml(source.url);
          const events = extractJsonLdEvents(html)
            .map((event) => normalizeEvent(event, source.url))
            .filter((event): event is NormalizedEvent => event !== null)
            .filter(
              (event) => new Date(event.startsAt).getTime() > Date.now() - 24 * 60 * 60 * 1000,
            )
            .slice(0, limitPerSource);

          sourceFound = events.length;
          found += sourceFound;

          for (const event of events) {
            const data = eventToCandidate(event, source);
            const result = await insertCandidate(db, {
              source: 'event_source',
              sourceRef: `${source.id}:${shortHash(`${event.name}|${event.startsAt}`)}`,
              data,
              runId,
              cityId,
            });
            if (result.inserted) {
              sourceCreated += 1;
              created += 1;
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          sourceErrors.push(`${source.name}: ${message}`);
          errors.push(`${source.name}: ${message}`);
        } finally {
          await db
            .from('event_sources')
            .update({ last_run_at: new Date().toISOString() })
            .eq('id', source.id);
        }

        results.push({
          sourceId: source.id,
          sourceName: source.name,
          runId,
          found: sourceFound,
          created: sourceCreated,
          skipped: sourceFound - sourceCreated,
          errors: sourceErrors,
        });
      }

      await finishRun(db, runId, { found, created, errors });
    }

    const found = results.reduce((total, entry) => total + entry.found, 0);
    const created = results.reduce((total, entry) => total + entry.created, 0);

    return json({
      sources: results.length,
      found,
      created,
      skipped: found - created,
      errors: results.flatMap((entry) => entry.errors),
      runs: results,
      runBy: user?.email ?? 'cron',
    });
  } catch (error) {
    return errorResponse(error, 'Event ingestion failed');
  }
});
