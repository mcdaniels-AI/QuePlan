/**
 * Candidate de-duplication and insertion.
 * Ingestion never writes to `items`: every result becomes a pending candidate
 * that a human must approve in the admin panel.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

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

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Dice coefficient over character bigrams; cheap and dependency-free. */
export function similarity(a: string, b: string): number {
  const left = normalize(a).replace(/\s+/g, '');
  const right = normalize(b).replace(/\s+/g, '');
  if (left === right) return 1;
  if (left.length < 2 || right.length < 2) return 0;

  const bigrams = new Map<string, number>();
  for (let i = 0; i < left.length - 1; i += 1) {
    const gram = left.slice(i, i + 2);
    bigrams.set(gram, (bigrams.get(gram) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < right.length - 1; i += 1) {
    const gram = right.slice(i, i + 2);
    const count = bigrams.get(gram) ?? 0;
    if (count > 0) {
      bigrams.set(gram, count - 1);
      overlap += 1;
    }
  }
  return (2 * overlap) / (left.length - 1 + right.length - 1);
}

export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const earth = 6_371_000;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(h)));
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
  if (best.meters < 60 && best.score > 0.82) {
    return { status: 'duplicate', matchedItemId: best.id };
  }
  if (best.meters < 250 && best.score > 0.55) {
    return { status: 'possible_duplicate', matchedItemId: best.id };
  }
  return { status: 'new', matchedItemId: null };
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
