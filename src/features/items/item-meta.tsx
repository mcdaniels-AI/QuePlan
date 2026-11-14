import { useTranslation } from 'react-i18next';
import { Clock, MapPin, Star } from 'lucide-react';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import {
  formatDateTime,
  formatDistance,
  formatPriceRange,
  getLocalized,
  getOpenStatus,
  isEventExpired,
} from '@/lib/utils';
import type { Item } from '@/types';
import { cn } from '@/lib/utils';

export function useItemTimeZone(item: Item): string {
  const { cities, city } = useCity();
  if (item.cityId === city?.id && city?.timezone) return city.timezone;
  const match = cities.find((entry) => entry.id === item.cityId);
  return match?.timezone ?? 'America/La_Paz';
}

export function OpenStatusBadge({ item, className }: { item: Item; className?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const timeZone = useItemTimeZone(item);
  if (item.type === 'event' || !item.openingHours) return null;
  const status = getOpenStatus(item.openingHours, timeZone);
  if (status === 'unknown') return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
        status === 'open'
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'bg-muted text-muted-foreground',
        className,
      )}
    >
      <Clock className="size-3" aria-hidden="true" />
      {status === 'open' ? t('common.open') : t('common.closed')}
      <span className="sr-only">
        · {formatDateTime(new Date().toISOString(), locale, timeZone, { timeStyle: 'short' })}
      </span>
    </span>
  );
}

export function PriceLabel({ item, className }: { item: Item; className?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  if (item.isFree) {
    return (
      <span className={cn('font-semibold text-emerald-600 dark:text-emerald-400', className)}>
        {t('common.free')}
      </span>
    );
  }
  const price = formatPriceRange(item, locale);
  if (!price) return null;
  return <span className={className}>{price}</span>;
}

export function DistanceLabel({ item, className }: { item: Item; className?: string }) {
  const locale = useLocale();
  if (item.distanceKm == null) return null;
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <MapPin className="size-3.5" aria-hidden="true" />
      {formatDistance(item.distanceKm, locale)}
    </span>
  );
}

export function RatingLabel({ item, className }: { item: Item; className?: string }) {
  if (item.rating == null) return null;
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
      {item.rating.toFixed(1)}
    </span>
  );
}

export function EventTimeBadge({ item, className }: { item: Item; className?: string }) {
  const locale = useLocale();
  const timeZone = useItemTimeZone(item);
  if (item.type !== 'event' || !item.eventDetails || isEventExpired(item)) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300',
        className,
      )}
    >
      <Clock className="size-3" aria-hidden="true" />
      {formatDateTime(item.eventDetails.startsAt, locale, timeZone, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}
    </span>
  );
}

/** Primary category name in the active locale. */
export function CategoryLabel({ item }: { item: Item }) {
  const locale = useLocale();
  const category = item.categories[0];
  if (!category) return null;
  return <span>{getLocalized(category.name, locale)}</span>;
}
