/**
 * OpenStreetMap / Overpass → ingestion candidates.
 *
 * POST { cityId: string, radiusKm?: number, limit?: number }
 * Admin/editor JWT or x-cron-secret required.
 *
 * Data © OpenStreetMap contributors, ODbL. Candidates remain pending until a
 * human reviews them and confirms licensing/attribution in the admin panel.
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

interface Body {
  cityId?: string;
  radiusKm?: number;
  limit?: number;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

const FOOD_AMENITIES = new Set([
  'restaurant',
  'cafe',
  'fast_food',
  'bar',
  'pub',
  'food_court',
  'ice_cream',
]);

function categoryFor(tags: Record<string, string>): string {
  const amenity = tags.amenity ?? '';
  const tourism = tags.tourism ?? '';
  const leisure = tags.leisure ?? '';
  const cuisine = (tags.cuisine ?? '').toLowerCase();

  if (amenity === 'cafe' || amenity === 'ice_cream') return 'desserts';
  if (cuisine.includes('vegetarian') || cuisine.includes('vegan')) return 'vegetarian';
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'food_court') {
    return 'traditional';
  }
  if (amenity === 'bar' || amenity === 'pub') return 'nightlife';
  if (tourism === 'museum' || tourism === 'gallery') return 'museums';
  if (tourism === 'viewpoint') return 'parks';
  if (tourism === 'attraction' || tourism === 'artwork') return 'historical';
  if (leisure === 'park' || leisure === 'garden') return 'parks';
  if (leisure === 'nature_reserve') return 'nature';
  return 'nature';
}

function addressFrom(tags: Record<string, string>): string | undefined {
  const street = tags['addr:street'];
  const number = tags['addr:housenumber'];
  const area = tags['addr:suburb'] ?? tags['addr:city'];
  if (!street && !area) return undefined;
  return [street && `${street}${number ? ` #${number}` : ''}`, area].filter(Boolean).join(', ');
}

function localizedName(tags: Record<string, string>, fallback: string): string {
  return tags['name:es'] ?? tags.name ?? tags['name:en'] ?? tags.operator ?? fallback;
}

function safeImage(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!/^https?:\/\//i.test(value)) return undefined;
  return value;
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'POST');
    const db = serviceClient();
    await requireAdminOrCron(req, db);

    const body = await readJson<Body>(req);
    const cityId = body.cityId?.trim() || 'city-cochabamba';
    const radiusKm = Math.min(Math.max(body.radiusKm ?? 8, 1), 20);
    const limit = Math.min(Math.max(body.limit ?? 40, 1), 100);

    const { data: city, error: cityError } = await db
      .from('cities')
      .select('id,name,lat,lng')
      .eq('id', cityId)
      .single();
    if (cityError || !city) throw new HttpError('City not found', 404);

    const lat = Number(city.lat);
    const lng = Number(city.lng);
    const radius = Math.round(radiusKm * 1000);
    const cityName = (city.name as { es?: string }).es ?? 'Cochabamba';

    const around = `(around:${radius},${lat},${lng})`;
    const query = `[out:json][timeout:25];
(
  node${around}["amenity"~"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$"];
  way${around}["amenity"~"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$"];
  node${around}["tourism"~"^(attraction|museum|viewpoint|artwork|gallery|zoo|theme_park)$"];
  way${around}["tourism"~"^(attraction|museum|viewpoint|artwork|gallery|zoo|theme_park)$"];
  node${around}["leisure"~"^(park|garden|nature_reserve)$"];
  way${around}["leisure"~"^(park|garden|nature_reserve)$"];
);
out center tags ${limit};`;

    const runId = await startRun(db, 'osm', cityId);
    const errors: string[] = [];
    let found = 0;
    let created = 0;

    try {
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'QuePlan/1.0 (https://queplan.app; hola@queplan.app)',
          Accept: '*/*',
        },
        body: new URLSearchParams({ data: query }).toString(),
      });

      if (!response.ok) {
        throw new HttpError(`Overpass error (${response.status})`, 502);
      }

      const payload = (await response.json()) as { elements?: OverpassElement[] };
      const elements = (payload.elements ?? []).filter((element) => element.tags?.name);
      found = elements.length;

      for (const element of elements) {
        const tags = element.tags ?? {};
        const elementLat = element.lat ?? element.center?.lat;
        const elementLng = element.lon ?? element.center?.lon;
        if (elementLat == null || elementLng == null) continue;

        const isFood = FOOD_AMENITIES.has(tags.amenity ?? '');
        const type: 'food' | 'place' = isFood ? 'food' : 'place';
        const name = localizedName(tags, `${type === 'food' ? 'Comida' : 'Lugar'} en ${cityName}`);
        const sourceRef = `osm:${element.type}/${element.id}`;

        const data: CandidateData = {
          name,
          description: tags.description ?? tags['description:es'],
          type,
          categorySlug: categoryFor(tags),
          lat: elementLat,
          lng: elementLng,
          address: addressFrom(tags),
          phone: tags.phone ?? tags['contact:phone'],
          website: tags.website ?? tags['contact:website'],
          imageUrl: safeImage(tags.image),
          sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
          raw: {
            osm_type: element.type,
            osm_id: element.id,
            tags,
            license: 'ODbL © OpenStreetMap contributors',
          },
        };

        const result = await insertCandidate(db, {
          source: 'osm',
          sourceRef,
          data,
          runId,
          cityId,
        });
        if (result.inserted) created += 1;
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }

    await finishRun(db, runId, { found, created, errors });

    return json({
      runId,
      found,
      created,
      skipped: found - created,
      errors,
      attribution: '© OpenStreetMap contributors (ODbL)',
    });
  } catch (error) {
    return errorResponse(error, 'OSM ingestion failed');
  }
});
