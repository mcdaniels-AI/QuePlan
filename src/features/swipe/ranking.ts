import { isEventExpired } from '@/lib/utils';
import type { Item, TastePreferences } from '@/types';

export interface RankingContext {
  lat?: number | null;
  lng?: number | null;
  now: Date;
  sponsoredEnabled: boolean;
  tastePreferences?: TastePreferences;
  random?: () => number;
}

const TASTE_TAGS: Record<keyof TastePreferences, string[]> = {
  meats: ['meats', 'parrilla', 'traditional'],
  savory: ['traditional', 'meats', 'soup'],
  sweet: ['desserts', 'sweet', 'coffee'],
  vegetarian: ['vegetarian', 'vegan', 'healthy'],
  fitness: ['sports', 'nature', 'outdoors', 'healthy'],
  popular: ['popular', 'landmark', 'viewpoint'],
};

export function isSponsoredActive(
  item: Item,
  sponsoredEnabled: boolean,
  now: Date = new Date(),
): boolean {
  if (!sponsoredEnabled || !item.isFeatured) return false;
  if (!item.featuredUntil) return true;
  return new Date(item.featuredUntil).getTime() > now.getTime();
}

function tasteBoost(item: Item, preferences?: TastePreferences): number {
  if (!preferences) return 0;
  const itemTags = new Set([
    ...item.tags.map((tag) => tag.toLowerCase()),
    ...item.categories.map((category) => category.slug.toLowerCase()),
  ]);
  let matches = 0;
  for (const [preference, tags] of Object.entries(TASTE_TAGS) as [
    keyof TastePreferences,
    string[],
  ][]) {
    if (!preferences[preference]) continue;
    if (tags.some((tag) => itemTags.has(tag))) matches += 1;
  }
  return Math.min(matches * 0.17, 0.5);
}

function eventUrgency(item: Item, now: Date): number {
  if (item.type !== 'event' || !item.eventDetails) return 0;
  const starts = new Date(item.eventDetails.startsAt).getTime();
  const diffHours = (starts - now.getTime()) / (1000 * 60 * 60);
  if (diffHours < 0) return 0.1;
  if (diffHours <= 48) return 0.65;
  if (diffHours <= 24 * 7) return 0.35;
  return 0.1;
}

function scoreItem(item: Item, context: RankingContext): number {
  const random = context.random ?? Math.random;
  let score = 1;

  if (item.distanceKm != null) {
    score += 0.6 / (1 + item.distanceKm / 3);
  }

  score += eventUrgency(item, context.now);
  score += tasteBoost(item, context.tastePreferences);
  if (item.rating != null) score += (item.rating / 5) * 0.15;

  if (isSponsoredActive(item, context.sponsoredEnabled, context.now)) {
    score += 1.2;
  }

  // Small deterministic jitter for variety without ever dominating relevance.
  score += random() * 0.18;
  return score;
}

/**
 * Rank the deck:
 * 1. already-filtered items are sorted by relevance, proximity and a small jitter;
 * 2. sponsored items are injected at most once every 8 cards, only if the flag is on.
 */
export function rankDeck(items: Item[], context: RankingContext): Item[] {
  const now = context.now;
  const candidates = items.filter((item) => !isEventExpired(item, now));
  const ranked = [...candidates]
    .map((item) => ({ item, score: scoreItem(item, context) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (
        (a.item.distanceKm ?? Number.POSITIVE_INFINITY) -
        (b.item.distanceKm ?? Number.POSITIVE_INFINITY)
      );
    })
    .map(({ item }) => item);

  if (!context.sponsoredEnabled) return ranked;

  const sponsored = ranked.filter((item) => isSponsoredActive(item, true, now));
  if (sponsored.length === 0) return ranked;

  const base = ranked.filter((item) => !isSponsoredActive(item, true, now));
  const result = [...base];
  const maxSponsored = Math.min(sponsored.length, Math.max(1, Math.floor(ranked.length / 8)), 3);

  for (let index = 0; index < maxSponsored; index += 1) {
    const position = Math.min(7 + index * 8, result.length);
    const item = sponsored[index];
    if (item) result.splice(position, 0, item);
  }
  return result;
}
