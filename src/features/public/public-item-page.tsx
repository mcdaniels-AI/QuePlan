import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Compass,
  ExternalLink,
  MapPin,
  Share2,
  Star,
  Ticket,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicLayout } from '@/components/layout/public-layout';
import { ImageCarousel } from '@/components/common/image-carousel';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { useItemBySlug } from '@/lib/api/hooks';
import { useLocale } from '@/features/i18n/use-locale';
import { useItemTimeZone } from '@/features/items/item-meta';
import { itemShareUrl, shareLink } from '@/lib/share';
import {
  formatDateTime,
  formatMoney,
  formatPriceRange,
  getLocalized,
  getOpenStatus,
  isEventExpired,
  mapsLink,
} from '@/lib/utils';
import type { Item } from '@/types';

/** Shareable public item page (`/p/:slug`). Works fully logged out. */
export function PublicItemPage() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const query = useItemBySlug(slug);

  if (query.isLoading) {
    return (
      <PublicLayout
        title="QuePlan"
        description={t('publicItem.descriptionFallback')}
        path={`/p/${slug ?? ''}`}
        noIndex
      >
        <PublicItemSkeleton />
      </PublicLayout>
    );
  }

  if (query.isError) {
    return (
      <PublicLayout
        title="QuePlan"
        description={t('publicItem.descriptionFallback')}
        path={`/p/${slug ?? ''}`}
        noIndex
      >
        <ErrorState title={t('common.errorTitle')} onRetry={() => void query.refetch()} />
      </PublicLayout>
    );
  }

  if (!query.data) {
    return (
      <PublicLayout
        title={t('publicItem.notFoundTitle')}
        description={t('publicItem.notFoundBody')}
        path={`/p/${slug ?? ''}`}
        noIndex
      >
        <EmptyState
          icon={<Compass className="size-6" aria-hidden="true" />}
          title={t('publicItem.notFoundTitle')}
          description={t('publicItem.notFoundBody')}
          action={
            <Button asChild>
              <Link to="/">{t('publicItem.openInApp')}</Link>
            </Button>
          }
        />
      </PublicLayout>
    );
  }

  return <PublicItem item={query.data} />;
}

function PublicItem({ item }: { item: Item }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const timeZone = useItemTimeZone(item);
  const name = getLocalized(item.name, locale);
  const description = getLocalized(item.description, locale);
  const cover = item.images.find((image) => image.isCover) ?? item.images[0];
  const price = formatPriceRange(item, locale);
  const openStatus = item.type === 'event' ? 'unknown' : getOpenStatus(item.openingHours, timeZone);
  const eventExpired = isEventExpired(item);

  const handleShare = async () => {
    const result = await shareLink({
      title: t('publicItem.shareTitle'),
      text: name,
      url: itemShareUrl(item.slug),
    });
    if (result === 'copied') toast.success(t('detail.shareCopied'));
    if (result === 'failed') toast.error(t('errors.generic'));
  };

  return (
    <PublicLayout
      title={`${name} — QuePlan`}
      description={description}
      path={`/p/${item.slug}`}
      image={cover?.url}
    >
      <article className="mx-auto max-w-3xl space-y-6">
        <div className="overflow-hidden rounded-card border shadow-card">
          <ImageCarousel
            item={item}
            className="aspect-[16/10] w-full"
            priority
            sizes="(min-width: 768px) 768px, 100vw"
          />
        </div>

        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>
              {item.type === 'food' ? '🍽️' : item.type === 'place' ? '📍' : '🎟️'}{' '}
              {t(`types.${item.type}`)}
            </Badge>
            {openStatus !== 'unknown' && (
              <Badge variant={openStatus === 'open' ? 'success' : 'secondary'}>
                {openStatus === 'open' ? t('detail.openNow') : t('detail.closedNow')}
              </Badge>
            )}
            {item.isFeatured && <Badge variant="warning">{t('detail.sponsored')}</Badge>}
          </div>
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {item.categories.length > 0 && (
              <span>
                {item.categories.map((category) => getLocalized(category.name, locale)).join(' · ')}
              </span>
            )}
            {item.rating != null && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            )}
            {item.isFree ? (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {t('common.free')}
              </span>
            ) : (
              price && <span>{price}</span>
            )}
          </div>
          <p className="text-pretty text-base leading-relaxed">{description}</p>
        </header>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to={`/?item=${encodeURIComponent(item.slug)}`}>
              {t('publicItem.openInApp')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          {item.type === 'event' && item.eventDetails?.ticketUrl && !eventExpired && (
            <Button asChild variant="outline">
              <a href={item.eventDetails.ticketUrl} target="_blank" rel="noreferrer noopener">
                <Ticket className="size-4" aria-hidden="true" />
                {t('detail.tickets')}
              </a>
            </Button>
          )}
          <Button variant="outline" onClick={() => void handleShare()}>
            <Share2 className="size-4" aria-hidden="true" />
            {t('detail.share')}
          </Button>
          <Button asChild variant="outline">
            <a href={mapsLink(item.lat, item.lng, name)} target="_blank" rel="noreferrer noopener">
              <MapPin className="size-4" aria-hidden="true" />
              {t('detail.openInMaps')}
            </a>
          </Button>
        </div>

        <Separator />

        {item.type === 'event' && item.eventDetails && (
          <section className="space-y-2 rounded-card border border-violet-500/25 bg-violet-500/5 p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t('types.event')}
            </h2>
            <p className="flex items-center gap-1.5 text-sm">
              <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
              {formatDateTime(item.eventDetails.startsAt, locale, timeZone, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            {item.eventDetails.venueName && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" />
                {item.eventDetails.venueName}
              </p>
            )}
            {item.eventDetails.organizer && (
              <p className="text-xs text-muted-foreground">
                {t('detail.organizer')}: {item.eventDetails.organizer}
              </p>
            )}
          </section>
        )}

        {item.type === 'food' && item.foodDetails?.dishes.length ? (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t('detail.dishes')}
            </h2>
            <ul className="divide-y rounded-card border">
              {item.foodDetails.dishes.slice(0, 6).map((dish, index) => (
                <li
                  key={`${getLocalized(dish.name, locale)}-${index}`}
                  className="flex items-start justify-between gap-3 p-3"
                >
                  <span className="text-sm">{getLocalized(dish.name, locale)}</span>
                  <span className="shrink-0 text-sm font-semibold">
                    {formatMoney(dish.price, item.currencyCode, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {item.type === 'place' && item.placeDetails && (
          <section className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-card border p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('detail.price')}
              </p>
              <p className="text-sm font-semibold">
                {item.placeDetails.isPaid
                  ? item.placeDetails.entryPrice != null
                    ? formatMoney(item.placeDetails.entryPrice, item.currencyCode, locale)
                    : t('common.paid')
                  : t('detail.freeEntry')}
              </p>
            </div>
            {item.placeDetails.visitDurationMin != null && (
              <div className="rounded-card border p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('detail.visitDuration')}
                </p>
                <p className="text-sm font-semibold">
                  {item.placeDetails.visitDurationMin >= 60
                    ? t('detail.durationHours', {
                        count: Math.round((item.placeDetails.visitDurationMin / 60) * 10) / 10,
                      })
                    : t('detail.durationMinutes', { count: item.placeDetails.visitDurationMin })}
                </p>
              </div>
            )}
            {item.placeDetails.howToGetThere && (
              <div className="rounded-card border p-4 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('detail.howToGetThere')}
                </p>
                <p className="text-sm">{getLocalized(item.placeDetails.howToGetThere, locale)}</p>
              </div>
            )}
          </section>
        )}

        {item.address && (
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {item.address}
          </p>
        )}

        {(item.sourceName || item.sourceUrl) && (
          <section className="space-y-1 rounded-card bg-secondary/60 p-3 text-xs text-muted-foreground">
            <p>
              {t('detail.source')}: {item.sourceName ?? item.sourceUrl}
            </p>
            {item.sourceUrl && (
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                {item.sourceUrl}
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            )}
            {item.sourceName === 'seed' && <p>{t('detail.seedNote')}</p>}
          </section>
        )}

        <footer className="flex flex-col items-start justify-between gap-3 border-t pt-5 sm:flex-row sm:items-center">
          <p className="text-sm font-medium">{t('publicItem.callToAction')}</p>
          <Button asChild>
            <Link to="/">
              <Compass className="size-4" aria-hidden="true" />
              {t('publicItem.discover')}
            </Link>
          </Button>
        </footer>
      </article>
    </PublicLayout>
  );
}

function PublicItemSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6" aria-busy="true">
      <Skeleton className="aspect-[16/10] w-full rounded-card" />
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-10 w-36 rounded-full" />
          <Skeleton className="h-10 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}
