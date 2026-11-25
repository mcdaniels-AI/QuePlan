/**
 * Candidate de-duplication and insertion.
 * Ingestion never writes to `items`: every result becomes a pending candidate
 * that a human must approve in the admin panel.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { classifyDuplicate, distanceMeters, similarity } from './dedupe.ts';

export interface CandidateData {
  name: string;
  description?: string;
  type: 'food' | 'place' | 'event';
  categorySlug?: string;
  lat?: number;
  lng?: number;
  address?: string;
  phone?: string;
  website?: string;
  imageUrl?: string;
  sourceUrl?: string;
  startsAt?: string;
  endsAt?: string;
  priceText?: string;
  raw?: Record<string, unknown>;
}

export type IngestionSource = 'google_places' | 'osm' | 'event_source' | 'instagram' | 'manual';

export interface DedupeResult {
  status: 'new' | 'duplicate' | 'possible_duplicate';
  matchedItemId: string | null;
}

export async function findDuplicate(
  db: SupabaseClient,
  cityId: string,
  data: CandidateData,
): Promise<DedupeResult> {
  if (data.lat == null || data.lng == null) {
    return { status: 'new', matchedItemId: null };
  }

  // Search a small bounding box first, then compare names/distances in memory.
  const delta = 0.02; // ~2 km
  const { data: rows, error } = await db
    .from('items')
    .select('id,name,lat,lng')
    .eq('city_id', cityId)
    .gte('lat', data.lat - delta)
    .lte('lat', data.lat + delta)
    .gte('lng', data.lng - delta)
    .lte('lng', data.lng + delta)
    .limit(200);

  if (error) throw error;

  let best: { id: string; score: number; meters: number } | null = null;
  for (const row of (rows ?? []) as {
    id: string;
    name: { es?: string };
    lat: number;
    lng: number;
  }[]) {
    const name = row.name?.es ?? '';
    const meters = distanceMeters(
      { lat: data.lat, lng: data.lng },
      { lat: Number(row.lat), lng: Number(row.lng) },
    );
    const score = similarity(data.name, name);
    if (!best || score > best.score) best = { id: row.id, score, meters };
  }

  if (!best) return { status: 'new', matchedItemId: null };
  return { status: classifyDuplicate(best.score, best.meters), matchedItemId: best.id };
}

export interface InsertResult {
  inserted: boolean;
  id?: string;
  duplicateSourceRef?: boolean;
}

export async function insertCandidate(
  db: SupabaseClient,
  input: {
    source: IngestionSource;
    sourceRef: string | null;
    data: CandidateData;
    runId?: string | null;
    cityId: string;
  },
): Promise<InsertResult> {
  const dedupe = await findDuplicate(db, input.cityId, input.data);

  const { data, error } = await db
    .from('ingestion_candidates')
    .insert({
      run_id: input.runId ?? null,
      source: input.source,
      source_ref: input.sourceRef,
      data: input.data,
      status: 'pending',
      dedupe_status: dedupe.status,
      matched_item_id: dedupe.matchedItemId,
    })
    .select('id')
    .single();

  if (error) {
    // Unique (source, source_ref): the candidate already exists.
    if (error.code === '23505') return { inserted: false, duplicateSourceRef: true };
    throw error;
  }
  return { inserted: true, id: data.id as string };
}

export async function startRun(
  db: SupabaseClient,
  source: IngestionSource,
  cityId: string,
): Promise<string> {
  const { data, error } = await db
    .from('ingestion_runs')
    .insert({ source, city_id: cityId, status: 'running' })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function finishRun(
  db: SupabaseClient,
  runId: string,
  stats: { found: number; created: number; updated?: number; errors?: string[] },
): Promise<void> {
  await db
    .from('ingestion_runs')
    .update({
      status: (stats.errors?.length ?? 0) > 0 && stats.created === 0 ? 'failed' : 'completed',
      found: stats.found,
      created: stats.created,
      updated: stats.updated ?? 0,
      errors: stats.errors ?? [],
      finished_at: new Date().toISOString(),
    })
    .eq('id', runId);
}

export function photoProxyUrl(photoName: string): string {
  const base = Deno.env.get('SUPABASE_URL') ?? '';
  return `${base}/functions/v1/photo-proxy?google=${encodeURIComponent(photoName)}&w=1200`;
}
