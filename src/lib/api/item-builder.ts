import { slugify } from '@/lib/utils';
import type { Category, Dish, Item, LocalizedText } from '@/types';
import type { ItemInput } from './types';

export function parseDishes(text: string | undefined): Dish[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawName = '', rawPrice = '0'] = line.split('|').map((part) => part.trim());
      const price = Number(rawPrice.replace(/[^\d.]/g, ''));
      return {
        name: { es: rawName || line } as LocalizedText,
        price: Number.isFinite(price) ? price : 0,
      };
    });
}

function normalizeIso(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function uniqueSlug(base: string, existingSlugs: Set<string>): string {
  const clean = slugify(base) || 'item';
  if (!existingSlugs.has(clean)) return clean;
  let suffix = 2;
  while (existingSlugs.has(`${clean}-${suffix}`)) suffix += 1;
  return `${clean}-${suffix}`;
}

export interface BuildItemOptions {
  categories: Category[];
  existing?: Item | null;
  cityId: string;
  citySlug: string;
  takenSlugs?: string[];
  now?: Date;
}

/** Shared by the admin form, CSV import, candidate approval and remote adapter. */
export function buildItemFromInput(input: ItemInput, options: BuildItemOptions): Item {
  const now = options.now ?? new Date();
  const existing = options.existing ?? null;
  const takenSlugs = new Set(options.takenSlugs ?? []);
  if (existing) takenSlugs.delete(existing.slug);

  const categories = options.categories.filter((category) =>
    input.categoryIds.includes(category.id),
  );

  const item: Item = {
    id: input.id ?? crypto.randomUUID(),
    type: input.type,
    cityId: options.cityId,
    citySlug: options.citySlug,
    slug: input.slug?.trim()
      ? uniqueSlug(input.slug, takenSlugs)
      : uniqueSlug(input.nameEs, takenSlugs),
    name: input.nameEn?.trim() ? { es: input.nameEs, en: input.nameEn } : { es: input.nameEs },
    description: input.descriptionEn?.trim()
      ? { es: input.descriptionEs, en: input.descriptionEn }
      : { es: input.descriptionEs },
    categoryIds: input.categoryIds,
    categories,
    tags: existing?.tags ?? [],
    lat: input.lat,
    lng: input.lng,
    address: input.address,
    phone: input.phone,
    whatsapp: input.whatsapp,
    website: input.website,
    instagram: input.instagram,
    facebook: input.facebook,
    tiktok: input.tiktok,
    priceMin: input.priceMin ?? null,
    priceMax: input.priceMax ?? null,
    priceLevel: existing?.priceLevel ?? null,
    currencyCode: existing?.currencyCode ?? 'BOB',
    isFree: input.isFree,
    openingHours: existing?.openingHours ?? null,
    status: input.status,
    isFeatured: existing?.isFeatured ?? false,
    featuredUntil: existing?.featuredUntil ?? null,
    isVolunteer: existing?.isVolunteer ?? false,
    bombonesReward: existing?.bombonesReward,
    sourceName: input.sourceName ?? existing?.sourceName ?? 'manual',
    sourceUrl: input.sourceUrl ?? existing?.sourceUrl ?? null,
    verifiedAt: existing?.verifiedAt ?? now.toISOString(),
    createdAt: existing?.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
    images:
      input.images.length > 0
        ? input.images.map((image, index) => ({
            id: crypto.randomUUID(),
            url: image.url,
            alt: image.alt ?? input.nameEs,
            attribution: image.attribution,
            isCover: index === 0,
            sortOrder: index,
          }))
        : (existing?.images ?? []),
    foodDetails:
      input.type === 'food'
        ? {
            dishes:
              input.dishesText !== undefined
                ? parseDishes(input.dishesText)
                : (existing?.foodDetails?.dishes ?? []),
            dietaryTags: existing?.foodDetails?.dietaryTags ?? [],
            delivery: existing?.foodDetails?.delivery ?? false,
            takeaway: existing?.foodDetails?.takeaway ?? false,
            dineIn: existing?.foodDetails?.dineIn ?? true,
          }
        : null,
    placeDetails:
      input.type === 'place'
        ? {
            isPaid: input.isPaid ?? existing?.placeDetails?.isPaid ?? false,
            entryPrice: input.entryPrice ?? existing?.placeDetails?.entryPrice ?? null,
            howToGetThere: existing?.placeDetails?.howToGetThere,
            transitLines: existing?.placeDetails?.transitLines ?? [],
            tips: existing?.placeDetails?.tips,
            visitDurationMin: existing?.placeDetails?.visitDurationMin ?? null,
            accessibility: existing?.placeDetails?.accessibility,
          }
        : null,
    eventDetails:
      input.type === 'event'
        ? {
            venueName: input.venueName ?? existing?.eventDetails?.venueName,
            startsAt:
              normalizeIso(input.startsAt) ?? existing?.eventDetails?.startsAt ?? now.toISOString(),
            endsAt: normalizeIso(input.endsAt) ?? existing?.eventDetails?.endsAt ?? null,
            isRecurring: existing?.eventDetails?.isRecurring ?? false,
            recurrenceRule: existing?.eventDetails?.recurrenceRule,
            organizer: input.organizer ?? existing?.eventDetails?.organizer,
            ticketUrl: input.ticketUrl ?? existing?.eventDetails?.ticketUrl,
          }
        : null,
    distanceKm: null,
    rating: existing?.rating ?? null,
  };

  return item;
}
