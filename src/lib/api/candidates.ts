import { emptyTastePreferences, type Category, type IngestionCandidate } from '@/types';
import type { ItemInput } from './types';

/**
 * Convert an ingestion candidate into draft item input.
 * Shared by the demo layer and the Cloud admin approval flow.
 */
export function candidateToItemInput(
  candidate: IngestionCandidate,
  categories: Category[],
  fallbackCoordinates: { lat: number; lng: number },
): ItemInput {
  const matching = categories.filter(
    (category) =>
      category.type === candidate.data.type &&
      (!candidate.data.categorySlug || category.slug === candidate.data.categorySlug),
  );
  const categoryIds =
    matching.length > 0
      ? [matching[0]!.id]
      : categories
          .filter((category) => category.type === candidate.data.type)
          .slice(0, 1)
          .map((category) => category.id);

  const priceMatch = candidate.data.priceText?.match(/Bs[.\s]*(\d+)/i);
  const isFree = Boolean(
    candidate.data.priceText && /(libre|gratis|free)/i.test(candidate.data.priceText),
  );

  return {
    type: candidate.data.type,
    cityId: candidate.data.cityId,
    nameEs: candidate.data.name,
    descriptionEs: candidate.data.description ?? candidate.data.name,
    categoryIds,
    address: candidate.data.address,
    lat: candidate.data.lat ?? fallbackCoordinates.lat,
    lng: candidate.data.lng ?? fallbackCoordinates.lng,
    phone: candidate.data.phone,
    website: candidate.data.website,
    priceMin: isFree ? 0 : priceMatch ? Number(priceMatch[1]) : null,
    priceMax: isFree ? 0 : priceMatch ? Number(priceMatch[1]) : null,
    isFree,
    status: 'draft',
    sourceName: candidate.source,
    sourceUrl: candidate.data.sourceUrl,
    images: candidate.data.imageUrl
      ? [
          {
            url: candidate.data.imageUrl,
            alt: candidate.data.name,
            attribution: candidate.source,
          },
        ]
      : [],
    startsAt: candidate.data.startsAt,
    endsAt: candidate.data.endsAt,
    venueName: candidate.data.address,
  };
}

/** Taste defaults kept here so the profile screen and ranking agree. */
export const defaultTastes = { ...emptyTastePreferences };
