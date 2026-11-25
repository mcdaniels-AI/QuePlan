/**
 * Pure candidate de-duplication helpers.
 *
 * No Deno or Supabase imports so the scoring rules can be unit-tested and
 * shared between Edge Functions and client-side tooling.
 */

export type DedupeStatus = 'new' | 'duplicate' | 'possible_duplicate';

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

/** Same venue close by is a duplicate; a similar name nearby needs review. */
export function classifyDuplicate(score: number, meters: number): DedupeStatus {
  if (meters < 60 && score > 0.82) return 'duplicate';
  if (meters < 250 && score > 0.55) return 'possible_duplicate';
  return 'new';
}
