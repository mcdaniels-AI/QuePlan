import { useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bookmark, Heart, MapPin, Pause, Sparkles, Star, X } from 'lucide-react';
import { useLocale } from '@/features/i18n/use-locale';
import { SafeImage } from '@/components/common/safe-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatDateTime, formatDistance, formatPriceRange, getLocalized } from '@/lib/utils';
import type { Item } from '@/types';

const SWIPE_THRESHOLD = 110;
const SWIPE_VELOCITY = 550;

interface SwipeCardProps {
  item: Item;
  onLike: () => void;
  onSkip: () => void;
  onSave: () => void;
  onOpen: () => void;
  disabled?: boolean;
  position?: number;
  total?: number;
  top?: boolean;
}

/**
 * Draggable discovery card.
 * Buttons remain the primary, fully accessible interaction; dragging is additive.
 */
export function SwipeCard({
  item,
  onLike,
  onSkip,
  onSave,
  onOpen,
  disabled,
  position,
  total,
  top = true,
}: SwipeCardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-11, 0, 11]);
  const likeOpacity = useTransform(x, [0, 90, 170], [0, 0.55, 1]);
  const skipOpacity = useTransform(x, [-170, -90, 0], [1, 0.55, 0]);
  const actionLock = useRef(false);

  const cover = item.images.find((image) => image.isCover) ?? item.images[0];

  const whyReasons: string[] = [];
  if (item.distanceKm != null) {
    whyReasons.push(t('swipe.whyDistance', { distance: formatDistance(item.distanceKm, locale) }));
  }
  if (item.isFree) {
    whyReasons.push(t('common.free'));
  } else {
    const price = formatPriceRange(item, locale);
    if (price) whyReasons.push(price);
  }
  if (item.rating != null) {
    whyReasons.push(t('swipe.whyRating', { rating: item.rating.toFixed(1) }));
  }
  if (item.type === 'event' && item.eventDetails?.startsAt) {
    whyReasons.push(
      t('swipe.whyEvent', {
        date: formatDateTime(item.eventDetails.startsAt, locale, 'America/La_Paz'),
      }),
    );
  }

  const commit = (handler: () => void) => {
    if (disabled || actionLock.current) return;
    actionLock.current = true;
    handler();
    window.setTimeout(() => {
      actionLock.current = false;
      x.set(0);
    }, 250);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (disabled) return;
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > SWIPE_VELOCITY) {
      commit(onLike);
      return;
    }
    if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -SWIPE_VELOCITY) {
      commit(onSkip);
      return;
    }
    x.set(0);
  };

  return (
    <motion.div
      style={{ x, rotate: reduceMotion ? 0 : rotate }}
      drag={reduceMotion || disabled ? false : 'x'}
      dragElastic={0.75}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      whileDrag={{ scale: 1.01 }}
      className={cn(
        'relative isolate h-full w-full select-none overflow-hidden rounded-card border bg-card shadow-card',
        disabled && 'pointer-events-none',
      )}
      role="group"
      aria-roledescription="card"
      aria-label={
        position && total ? t('swipe.cardOf', { current: position, total }) : t('swipe.hintTitle')
      }
    >
      <div className="absolute inset-0">
        <SafeImage
          src={cover?.url}
          alt={cover?.alt ?? t('swipe.imageAlt', { name: getLocalized(item.name, locale) })}
          wrapperClassName="size-full"
          className="size-full"
          loading={top ? 'eager' : 'lazy'}
          fetchPriority={top ? 'high' : 'auto'}
          sizes="(min-width: 768px) 560px, 100vw"
          fallbackLabel={getLocalized(item.name, locale)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/10" />
      </div>

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="glass">
            {item.type === 'food' ? '🍽️' : item.type === 'place' ? '📍' : '🎟️'}{' '}
            {t(`types.${item.type}`)}
          </Badge>
          {item.isFeatured && (
            <Badge variant="glass" className="gap-1">
              <Sparkles className="size-3" aria-hidden="true" />
              {t('swipe.sponsored')}
            </Badge>
          )}
          {item.rating != null && (
            <Badge variant="glass">
              <Star className="size-3 fill-amber-300 text-amber-300" aria-hidden="true" />
              {item.rating.toFixed(1)}
            </Badge>
          )}
        </div>
        {position && total ? (
          <span className="rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            {position}/{total}
          </span>
        ) : null}
      </div>

      <motion.div
        style={{ opacity: likeOpacity }}
        className="pointer-events-none absolute left-4 top-16 -rotate-12 rounded-lg border-4 border-emerald-400 px-3 py-1 text-lg font-black tracking-wide text-emerald-400"
        aria-hidden="true"
      >
        {t('swipe.likeStamp')}
      </motion.div>
      <motion.div
        style={{ opacity: skipOpacity }}
        className="pointer-events-none absolute right-4 top-16 rotate-12 rounded-lg border-4 border-rose-400 px-3 py-1 text-lg font-black tracking-wide text-rose-400"
        aria-hidden="true"
      >
        {t('swipe.nopeStamp')}
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 space-y-2 p-4 text-white">
        {whyReasons.length > 0 && (
          <div
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur"
            title={`${t('swipe.whyLabel')}: ${whyReasons.join(' · ')}`}
          >
            <Sparkles className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t('swipe.whyLabel')}: {whyReasons.join(' · ')}
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-white/85">
          {item.categories[0] && <span>{getLocalized(item.categories[0].name, locale)}</span>}
          {item.distanceKm != null && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" aria-hidden="true" />
              {t('swipe.distanceAway', {
                distance: new Intl.NumberFormat(undefined, {
                  style: 'unit',
                  unit: 'kilometer',
                  maximumFractionDigits: 1,
                }).format(item.distanceKm),
              })}
            </span>
          )}
          {item.isFree ? (
            <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 font-semibold text-emerald-100">
              {t('common.free')}
            </span>
          ) : item.priceMin != null ? (
            <span>
              {item.currencyCode === 'BOB' ? 'Bs' : item.currencyCode} {item.priceMin}
              {item.priceMax != null && item.priceMax !== item.priceMin ? `–${item.priceMax}` : ''}
            </span>
          ) : null}
        </div>

        <h2 className="text-pretty text-2xl font-bold leading-tight drop-shadow-sm">
          {getLocalized(item.name, locale)}
        </h2>
        <p className="line-clamp-2 text-sm text-white/85">
          {getLocalized(item.description, locale)}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            variant="secondary"
            size="sm"
            className="bg-white/95 text-zinc-900 hover:bg-white"
            onClick={onOpen}
            disabled={disabled}
          >
            {t('common.seeMore')}
          </Button>
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="iconSm"
              className="rounded-full border-white/25 bg-white/15 text-white hover:bg-white/25"
              onClick={onSave}
              disabled={disabled}
              aria-label={t('swipe.saveHint')}
              title={t('swipe.saveHint')}
            >
              <Bookmark className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface SwipeActionBarProps {
  onSkip: () => void;
  onLike: () => void;
  onSave: () => void;
  onUndo: () => void;
  canUndo: boolean;
  disabled?: boolean;
}

export function SwipeActionBar({
  onSkip,
  onLike,
  onSave,
  onUndo,
  canUndo,
  disabled,
}: SwipeActionBarProps) {
  const { t } = useTranslation();
  return (
    <div
      className="flex items-center justify-center gap-3"
      role="group"
      aria-label={t('nav.swipe')}
    >
      <Button
        variant="outline"
        size="icon"
        className="size-12 rounded-full border-border bg-card text-muted-foreground shadow-soft transition-transform hover:scale-105 hover:text-foreground"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label={t('swipe.undo')}
        title={t('swipe.undo')}
      >
        <Pause className="size-5 rotate-90" aria-hidden="true" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-16 rounded-full border-rose-200 bg-card text-rose-500 shadow-card transition-transform hover:scale-105 hover:bg-rose-50 hover:text-rose-600 dark:border-rose-900 dark:hover:bg-rose-950"
        onClick={onSkip}
        disabled={disabled}
        aria-label={t('swipe.skipHint')}
        title={`${t('swipe.skip')} (←)`}
      >
        <X className="size-8" aria-hidden="true" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-12 rounded-full border-amber-200 bg-card text-amber-500 shadow-soft transition-transform hover:scale-105 hover:bg-amber-50 dark:border-amber-900 dark:hover:bg-amber-950"
        onClick={onSave}
        disabled={disabled}
        aria-label={t('swipe.saveHint')}
        title={`${t('swipe.save')} (↑)`}
      >
        <Bookmark className="size-5" aria-hidden="true" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-16 rounded-full border-emerald-200 bg-card text-emerald-600 shadow-card transition-transform hover:scale-105 hover:bg-emerald-50 dark:border-emerald-900 dark:hover:bg-emerald-950"
        onClick={onLike}
        disabled={disabled}
        aria-label={t('swipe.likeHint')}
        title={`${t('swipe.like')} (→)`}
      >
        <Heart className="size-8" aria-hidden="true" />
      </Button>
    </div>
  );
}
