import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bookmark,
  CalendarPlus,
  Clock,
  ExternalLink,
  Facebook,
  Flag,
  Globe2,
  Heart,
  Instagram,
  Info,
  MapPin,
  Music2,
  Navigation,
  Phone,
  Share2,
  Star,
  Ticket,
} from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ImageCarousel } from '@/components/common/image-carousel';
import { ReportDialog } from './report-dialog';
import { useDetail } from './detail-context';
import { useActions, useRemoveAction, useSetAction } from '@/lib/api/hooks';
import { track } from '@/lib/api';
import { useLocale } from '@/features/i18n/use-locale';
import { useItemTimeZone } from '@/features/items/item-meta';
import {
  formatDate,
  formatDateTime,
  formatDistance,
  formatMoney,
  formatPriceRange,
  getLocalized,
  getOpenStatus,
  isEventExpired,
  mapsLink,
  socialUrl,
  whatsappLink,
} from '@/lib/utils';
import { claimMission, hasClaimedMission } from '@/lib/bombones';
import { weekdays, type Weekday } from '@/types';
import { shareLink, itemShareUrl } from '@/lib/share';
import { downloadIcs } from '@/lib/calendar';
import { useCity } from '@/hooks/use-city';
import type { Item } from '@/types';
import { cn } from '@/lib/utils';

/** Type-aware detail sheet: every plan exposes the actions relevant to its type. */
export function DetailSheet() {
  const { t } = useTranslation();
  const { item, isOpen, closeDetail } = useDetail();
  const locale = useLocale();
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!isOpen || !item) return;
    track('detail_open', { itemId: item.id, cityId: item.cityId });
  }, [isOpen, item]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? undefined : closeDetail())}>
      <SheetContent
        side="bottom"
        hideClose
        className="mx-auto flex max-h-[94dvh] w-full flex-col overflow-hidden p-0 sm:max-w-2xl"
      >
        {item ? (
          <DetailBody item={item} onClose={closeDetail} onReport={() => setReportOpen(true)} />
        ) : null}
        <SheetTitle className="sr-only">
          {item ? getLocalized(item.name, locale) : t('detail.about')}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {item ? getLocalized(item.description, locale) : undefined}
        </SheetDescription>
      </SheetContent>
      <ReportDialog item={item} open={reportOpen} onOpenChange={setReportOpen} />
    </Sheet>
  );
}

function DetailBody({
  item,
  onClose,
  onReport,
}: {
  item: Item;
  onClose: () => void;
  onReport: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const timeZone = useItemTimeZone(item);
  const { data: actions = {} } = useActions();
  const setAction = useSetAction();
  const removeAction = useRemoveAction();
  const currentAction = actions[item.id]?.action;
  const [missionClaimed, setMissionClaimed] = useState(() => hasClaimedMission(item.id));

  const name = getLocalized(item.name, locale);
  const description = getLocalized(item.description, locale);
  const openStatus = item.type === 'event' ? 'unknown' : getOpenStatus(item.openingHours, timeZone);

  const toggleAction = (action: 'like' | 'save') => {
    if (currentAction === action) {
      removeAction.mutate(item.id);
      return;
    }
    setAction.mutate({
      itemId: item.id,
      action,
      eventName: action === 'like' ? 'swipe_like' : 'save',
      cityId: item.cityId,
    });
    toast.success(action === 'like' ? t('swipe.likeToast') : t('swipe.saveToast'));
  };

  const handleShare = async () => {
    const result = await shareLink({
      title: t('detail.shareTitle'),
      text: name,
      url: itemShareUrl(item.slug),
    });
    if (result === 'shared' || result === 'copied') {
      track('share', { itemId: item.id, cityId: item.cityId, meta: { result } });
    }
    if (result === 'copied') toast.success(t('detail.shareCopied'));
    if (result === 'failed') toast.error(t('errors.generic'));
  };

  const handleCalendar = () => {
    if (downloadIcs(item)) toast.success(t('detail.calendarDownloaded'));
    else toast.error(t('errors.generic'));
  };

  const mapsHref = mapsLink(item.lat, item.lng, name);
  const whatsappHref = item.whatsapp
    ? whatsappLink(item.whatsapp, t('detail.whatsappMessage', { name }))
    : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative shrink-0">
        <ImageCarousel
          item={item}
          className="aspect-[16/10] w-full sm:aspect-[2/1]"
          priority
          sizes="(min-width: 672px) 672px, 100vw"
        />
        <div className="pointer-events-none absolute inset-x-0 top-3 flex items-start justify-between px-3">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="glass">
              {item.type === 'food' ? '🍽️' : item.type === 'place' ? '📍' : '🎟️'}{' '}
              {t(`types.${item.type}`)}
            </Badge>
            {openStatus !== 'unknown' && (
              <Badge
                variant="glass"
                className={cn(openStatus === 'open' ? 'text-emerald-200' : 'text-white/80')}
              >
                <Clock className="size-3" aria-hidden="true" />
                {openStatus === 'open' ? t('detail.openNow') : t('detail.closedNow')}
              </Badge>
            )}
            {item.isFeatured && <Badge variant="glass">{t('detail.sponsored')}</Badge>}
            {item.isVolunteer && (
              <Badge variant="glass" className="bg-amber-500/80 text-white">
                🤝 {t('detail.volunteerMission')}
              </Badge>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
            aria-label={t('common.close')}
          >
            <span aria-hidden="true" className="text-lg leading-none">
              ×
            </span>
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="space-y-5 p-4 sm:p-5">
          <header className="space-y-2">
            <h2 className="text-balance text-2xl font-bold leading-tight">{name}</h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {item.categories.length > 0 && (
                <span>
                  {item.categories
                    .map((category) => getLocalized(category.name, locale))
                    .join(' · ')}
                </span>
              )}
              {item.rating != null && (
                <span className="inline-flex items-center gap-1">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {item.rating.toFixed(1)}
                </span>
              )}
              {item.distanceKm != null && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {formatDistance(item.distanceKm, locale)}
                </span>
              )}
              <PriceInline item={item} />
            </div>
            <p className="text-xs text-muted-foreground">
              {item.verifiedAt
                ? t('detail.lastVerified', {
                    date: formatDate(item.verifiedAt, locale, timeZone),
                  })
                : t('detail.neverVerified')}
            </p>
          </header>

          <div className="grid grid-cols-4 gap-2">
            <ActionTile
              icon={
                <Heart
                  className={cn('size-5', currentAction === 'like' && 'fill-current')}
                  aria-hidden="true"
                />
              }
              label={t('detail.likeAction')}
              active={currentAction === 'like'}
              onClick={() => toggleAction('like')}
            />
            <ActionTile
              icon={
                <Bookmark
                  className={cn('size-5', currentAction === 'save' && 'fill-current')}
                  aria-hidden="true"
                />
              }
              label={currentAction === 'save' ? t('detail.savedAction') : t('detail.saveAction')}
              active={currentAction === 'save'}
              onClick={() => toggleAction('save')}
            />
            <ActionTile
              icon={<Share2 className="size-5" aria-hidden="true" />}
              label={t('detail.share')}
              onClick={() => void handleShare()}
            />
            <ActionTile
              icon={<Flag className="size-5" aria-hidden="true" />}
              label={t('common.report')}
              onClick={onReport}
            />
            {item.isVolunteer && (item.bombonesReward ?? 0) > 0 && (
              <ActionTile
                icon={<span aria-hidden="true">🍫</span>}
                label={
                  missionClaimed
                    ? t('detail.missionClaimed')
                    : t('detail.claimMission', { amount: item.bombonesReward })
                }
                active={missionClaimed}
                onClick={() => {
                  if (missionClaimed) return;
                  const result = claimMission(item.id, item.bombonesReward ?? 0);
                  if (result.claimed) {
                    setMissionClaimed(true);
                    toast.success(
                      t('detail.missionReward', {
                        amount: item.bombonesReward,
                        balance: result.balance,
                      }),
                    );
                  }
                }}
              />
            )}
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t('detail.about')}
            </h3>
            <p className="text-pretty text-sm leading-relaxed">{description}</p>
            {item.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </section>

          {item.type === 'food' && item.foodDetails && <FoodSection item={item} />}
          {item.type === 'place' && item.placeDetails && <PlaceSection item={item} />}
          {item.type === 'event' && item.eventDetails && (
            <EventSection item={item} onCalendar={handleCalendar} />
          )}

          <Separator />

          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t('detail.website')}
            </h3>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() => track('maps_click', { itemId: item.id, cityId: item.cityId })}
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  {t('detail.openInMaps')}
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a
                  href={mapsLink(item.lat, item.lng, name, 'transit')}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() =>
                    track('maps_click', {
                      itemId: item.id,
                      cityId: item.cityId,
                      meta: { mode: 'transit' },
                    })
                  }
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  {t('detail.directionsTransit')}
                </a>
              </Button>
              {item.phone && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                    onClick={() => track('call_click', { itemId: item.id, cityId: item.cityId })}
                  >
                    <Phone className="size-4" aria-hidden="true" />
                    {t('detail.call')}
                  </a>
                </Button>
              )}
              {whatsappHref && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={() =>
                      track('whatsapp_click', { itemId: item.id, cityId: item.cityId })
                    }
                  >
                    <Phone className="size-4" aria-hidden="true" />
                    {t('detail.whatsapp')}
                  </a>
                </Button>
              )}
              {item.website && (
                <Button asChild variant="outline" size="sm">
                  <a href={item.website} target="_blank" rel="noreferrer noopener">
                    <Globe2 className="size-4" aria-hidden="true" />
                    {t('detail.website')}
                  </a>
                </Button>
              )}
              {item.instagram && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={socialUrl('instagram', item.instagram)}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <Instagram className="size-4" aria-hidden="true" />
                    Instagram
                  </a>
                </Button>
              )}
              {item.facebook && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={socialUrl('facebook', item.facebook)}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <Facebook className="size-4" aria-hidden="true" />
                    Facebook
                  </a>
                </Button>
              )}
              {item.tiktok && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={socialUrl('tiktok', item.tiktok)}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <Music2 className="size-4" aria-hidden="true" />
                    TikTok
                  </a>
                </Button>
              )}
            </div>
            {item.address && (
              <p className="flex items-start gap-1.5 pt-1 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {item.address}
              </p>
            )}
          </section>

          {item.openingHours && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t('detail.hours')}
              </h3>
              <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                {weekdays.map((day) => (
                  <div
                    key={day}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 odd:bg-secondary/40"
                  >
                    <dt className="text-muted-foreground">{weekdayLabel(day, locale, timeZone)}</dt>
                    <dd className="font-medium">
                      {item.openingHours?.[day]?.length
                        ? item.openingHours[day]
                            ?.map((range) => `${range.open}–${range.close}`)
                            .join(' · ')
                        : t('detail.closedNow')}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {(item.sourceName || item.sourceUrl) && (
            <section className="space-y-1 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <Info className="size-3.5" aria-hidden="true" />
                {t('detail.source')}: {item.sourceName ?? item.sourceUrl}
              </p>
              {item.sourceName === 'seed' && <p>{t('detail.seedNote')}</p>}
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
            </section>
          )}

          <div className="flex items-center justify-between gap-2 pb-2">
            <Button variant="ghost" size="sm" onClick={onReport}>
              <Flag className="size-4" aria-hidden="true" />
              {t('detail.reportProblem')}
            </Button>
            <span className="text-xs text-muted-foreground">
              {city ? getLocalized(city.name, locale) : null}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PriceInline({ item }: { item: Item }) {
  const { t } = useTranslation();
  const locale = useLocale();
  if (item.type === 'place' && item.placeDetails) {
    if (item.placeDetails.isPaid && item.placeDetails.entryPrice != null) {
      return (
        <span>
          {t('detail.entryPrice', {
            price: formatMoney(item.placeDetails.entryPrice, item.currencyCode, locale),
          })}
        </span>
      );
    }
    if (!item.placeDetails.isPaid)
      return <span className="text-emerald-600">{t('detail.freeEntry')}</span>;
  }
  if (item.isFree) return <span className="text-emerald-600">{t('common.free')}</span>;
  const price = formatPriceRange(item, locale);
  return price ? <span>{price}</span> : null;
}

function ActionTile({
  icon,
  label,
  onClick,
  active,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-medium transition-colors hover:bg-secondary',
        active ? 'border-primary/40 bg-primary/10 text-primary' : 'bg-card text-muted-foreground',
      )}
      aria-pressed={active}
    >
      {icon}
      <span className="line-clamp-1">{label}</span>
    </button>
  );
}

function FoodSection({ item }: { item: Item }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const details = item.foodDetails;
  if (!details) return null;
  const services = [
    { label: t('detail.dineIn'), available: details.dineIn },
    { label: t('detail.delivery'), available: details.delivery },
    { label: t('detail.takeaway'), available: details.takeaway },
  ];
  return (
    <>
      {details.dishes.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.dishes')}
          </h3>
          <ul className="divide-y rounded-xl border">
            {details.dishes.map((dish, index) => (
              <li
                key={`${dish.name.es}-${index}`}
                className="flex items-start justify-between gap-3 p-3"
              >
                <div>
                  <p className="text-sm font-medium">{getLocalized(dish.name, locale)}</p>
                  {dish.description && (
                    <p className="text-xs text-muted-foreground">
                      {getLocalized(dish.description, locale)}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold">
                  {formatMoney(dish.price, item.currencyCode, locale)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {details.dietaryTags.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.dietary')}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {details.dietaryTags.map((tag) => (
              <Badge key={tag} variant="success">
                {tag.replace(/-/g, ' ')}
              </Badge>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t('detail.available')}
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {services.map((service) => (
            <div
              key={service.label}
              className={cn(
                'rounded-xl border p-2.5 text-center text-xs font-medium',
                service.available
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-muted/40 text-muted-foreground line-through',
              )}
            >
              {service.label}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function PlaceSection({ item }: { item: Item }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const details = item.placeDetails;
  if (!details) return null;
  return (
    <>
      <section className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border p-3">
          <p className="text-xs text-muted-foreground">{t('detail.price')}</p>
          <p className="text-sm font-semibold">
            {details.isPaid
              ? details.entryPrice != null
                ? formatMoney(details.entryPrice, item.currencyCode, locale)
                : t('common.paid')
              : t('detail.freeEntry')}
          </p>
        </div>
        {details.visitDurationMin != null && (
          <div className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">{t('detail.visitDuration')}</p>
            <p className="text-sm font-semibold">
              {details.visitDurationMin >= 60
                ? t('detail.durationHours', {
                    count: Math.round((details.visitDurationMin / 60) * 10) / 10,
                  })
                : t('detail.durationMinutes', { count: details.visitDurationMin })}
            </p>
          </div>
        )}
      </section>

      {details.howToGetThere && (
        <section className="space-y-1">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.howToGetThere')}
          </h3>
          <p className="text-sm leading-relaxed">{getLocalized(details.howToGetThere, locale)}</p>
        </section>
      )}

      {details.transitLines.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.transitLines')}
          </h3>
          <ul className="space-y-1.5">
            {details.transitLines.map((line) => (
              <li key={line.label} className="rounded-xl border p-3 text-sm">
                <span className="font-semibold">{line.label}</span>
                <span className="text-muted-foreground">
                  {' '}
                  · {getLocalized(line.detail, locale)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {details.tips && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.tips')}
          </h3>
          <dl className="grid gap-2">
            {[
              { label: t('detail.bestTime'), value: details.tips.bestTime },
              { label: t('detail.whatToBring'), value: details.tips.bring },
              { label: t('detail.safety'), value: details.tips.safety },
            ]
              .filter((entry) => Boolean(entry.value))
              .map((entry) => (
                <div key={entry.label} className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {entry.label}
                  </dt>
                  <dd className="text-sm">
                    {entry.value ? getLocalized(entry.value, locale) : null}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      )}

      {details.accessibility && (
        <section className="space-y-1">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('detail.accessibility')}
          </h3>
          <p className="text-sm text-muted-foreground">
            {getLocalized(details.accessibility, locale)}
          </p>
        </section>
      )}
    </>
  );
}

function EventSection({ item, onCalendar }: { item: Item; onCalendar: () => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const timeZone = useItemTimeZone(item);
  const details = item.eventDetails;
  if (!details) return null;
  const expired = isEventExpired(item);
  const options = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  } as const;

  return (
    <section className="space-y-2 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
          {t('types.event')}
        </h3>
        {details.isRecurring && <Badge variant="secondary">{t('detail.recurring')}</Badge>}
      </div>
      <dl className="space-y-1.5 text-sm">
        <InfoRow
          label={t('detail.starts')}
          value={formatDateTime(details.startsAt, locale, timeZone, options)}
        />
        {details.endsAt && (
          <InfoRow
            label={t('detail.ends')}
            value={formatDateTime(details.endsAt, locale, timeZone, options)}
          />
        )}
        {details.venueName && <InfoRow label={t('detail.venue')} value={details.venueName} />}
        {details.organizer && <InfoRow label={t('detail.organizer')} value={details.organizer} />}
      </dl>
      <div className="flex flex-wrap gap-2 pt-1">
        {!expired && (
          <Button size="sm" variant="outline" onClick={onCalendar}>
            <CalendarPlus className="size-4" aria-hidden="true" />
            {t('detail.addToCalendar')}
          </Button>
        )}
        {details.ticketUrl && (
          <Button asChild size="sm">
            <a href={details.ticketUrl} target="_blank" rel="noreferrer noopener">
              <Ticket className="size-4" aria-hidden="true" />
              {t('detail.tickets')}
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="font-medium sm:text-right">{value}</dd>
    </div>
  );
}

function weekdayLabel(day: Weekday, locale: 'es' | 'en', timeZone: string): string {
  const index = weekdays.indexOf(day);
  // 2024-01-01 was a Monday; formatting only needs the weekday part.
  const date = new Date(Date.UTC(2024, 0, 1 + index, 12));
  try {
    return new Intl.DateTimeFormat(locale === 'es' ? 'es-BO' : 'en-US', {
      weekday: 'long',
      timeZone,
    }).format(date);
  } catch {
    return day;
  }
}
