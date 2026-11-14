/**
 * Google Places (New) → ingestion candidates.
 *
 * POST { cityId: string, query?: string, type?: 'food'|'place', limit?: number }
 * Admin/editor JWT or x-cron-secret required.
 *
 * Nothing is published: results land in `ingestion_candidates` as `pending`.
 * Set secrets: supabase secrets set GOOGLE_PLACES_API_KEY=...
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
import {
  finishRun,
  insertCandidate,
  photoProxyUrl,
  startRun,
  type CandidateData,
} from '../_shared/candidates.ts';

interface Body {
  cityId?: string;
  query?: string;
  type?: 'food' | 'place';
  limit?: number;
}

interface PlaceResult {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  websiteUri?: string;
  nationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  primaryType?: string;
  types?: string[];
  editorialSummary?: { text?: string };
  photos?: { name?: string }[];
}

const FOOD_TYPES = new Set([
  'restaurant',
  'cafe',
  'bakery',
  'bar',
  'meal_takeaway',
  'meal_delivery',
  'food',
]);

function categoryFor(place: PlaceResult, fallback: 'food' | 'place'): string {
  const types = [place.primaryType, ...(place.types ?? [])].filter(Boolean) as string[];
  if (types.some((type) => type.includes('cafe') || type.includes('coffee'))) return 'desserts';
  if (types.some((type) => type.includes('vegetarian') || type.includes('vegan'))) {
    return 'vegetarian';
  }
  if (types.some((type) => type.includes('museum'))) return 'museums';
  if (types.some((type) => type.includes('park') || type.includes('garden'))) return 'parks';
  if (
    types.some(
      (type) => type.includes('church') || type.includes('hindu_temple') || type.includes('mosque'),
    )
  ) {
    return 'historical';
  }
  if (fallback === 'food') return 'traditional';
  return 'nature';
}

function priceText(level: string | undefined): string | undefined {
  switch (level) {
    case 'PRICE_LEVEL_INEXPENSIVE':
      return 'Bs 10–40';
    case 'PRICE_LEVEL_MODERATE':
      return 'Bs 40–100';
    case 'PRICE_LEVEL_EXPENSIVE':
      return 'Bs 100–200';
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
      return 'Bs 200+';
    default:
      return undefined;
  }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'POST');
    const db = serviceClient();
    const user = await requireAdminOrCron(req, db);

    const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
    if (!apiKey) throw new HttpError('GOOGLE_PLACES_API_KEY is not configured', 500);

    const body = await readJson<Body>(req);
    const cityId = body.cityId?.trim() || 'city-cochabamba';
    const limit = Math.min(Math.max(body.limit ?? 20, 1), 40);

    const { data: city, error: cityError } = await db
      .from('cities')
      .select('id,name,lat,lng')
      .eq('id', cityId)
      .single();
    if (cityError || !city) throw new HttpError('City not found', 404);

    const cityName = (city.name as { es?: string }).es ?? 'Cochabamba';
    const query =
      body.query?.trim() ||
      (body.type === 'food'
        ? `restaurantes y cafés en ${cityName}, Bolivia`
        : `lugares turísticos y atracciones en ${cityName}, Bolivia`);

    const runId = await startRun(db, 'google_places', cityId);
    const errors: string[] = [];
    let found = 0;
    let created = 0;

    try {
      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': [
            'places.id',
            'places.displayName',
            'places.formattedAddress',
            'places.location',
            'places.websiteUri',
            'places.nationalPhoneNumber',
            'places.rating',
            'places.userRatingCount',
            'places.priceLevel',
            'places.primaryType',
            'places.types',
            'places.editorialSummary',
            'places.photos',
          ].join(','),
        },
        body: JSON.stringify({
          textQuery: query,
          languageCode: Deno.env.get('GOOGLE_PLACES_LANGUAGE_CODE') ?? 'es',
          regionCode: Deno.env.get('GOOGLE_PLACES_REGION_CODE') ?? 'BO',
          maxResultCount: limit,
          locationBias: {
            circle: {
              center: { latitude: Number(city.lat), longitude: Number(city.lng) },
              radius: 15_000,
            },
          },
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new HttpError(
          `Google Places error (${response.status}): ${detail.slice(0, 400)}`,
          502,
        );
      }

      const payload = (await response.json()) as { places?: PlaceResult[] };
      const places = payload.places ?? [];
      found = places.length;

      for (const place of places) {
        const name = place.displayName?.text?.trim();
        const lat = place.location?.latitude;
        const lng = place.location?.longitude;
        if (!name || lat == null || lng == null) continue;

        const isFood = (place.types ?? []).some((type) => FOOD_TYPES.has(type));
        const type: 'food' | 'place' = isFood ? 'food' : 'place';
        const photoName = place.photos?.[0]?.name;

        const data: CandidateData = {
          name,
          description: place.editorialSummary?.text,
          type,
          categorySlug: categoryFor(place, type),
          lat,
          lng,
          address: place.formattedAddress,
          phone: place.nationalPhoneNumber,
          website: place.websiteUri,
          imageUrl: photoName ? photoProxyUrl(photoName) : undefined,
          sourceUrl: place.id
            ? `https://www.google.com/maps/place/?q=place_id:${place.id}`
            : undefined,
          priceText: priceText(place.priceLevel),
          raw: {
            google_place_id: place.id,
            rating: place.rating,
            user_rating_count: place.userRatingCount,
            primary_type: place.primaryType,
            types: place.types,
            photo_name: photoName,
          },
        };

        const result = await insertCandidate(db, {
          source: 'google_places',
          sourceRef: place.id ?? null,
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
      runBy: user?.email ?? 'cron',
    });
  } catch (error) {
    return errorResponse(error, 'Google Places ingestion failed');
  }
});
