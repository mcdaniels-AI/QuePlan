import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SafeImage } from './safe-image';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized } from '@/lib/utils';
import type { Item } from '@/types';
import { cn } from '@/lib/utils';

interface ImageCarouselProps {
  item: Item;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  showControls?: boolean;
  sizes?: string;
}

/** Responsive image carousel with dots, arrows and accessible labels. */
export function ImageCarousel({
  item,
  className,
  imageClassName,
  priority,
  showControls = true,
  sizes,
}: ImageCarouselProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const images = useMemo(
    () =>
      [...item.images].sort(
        (a, b) => Number(b.isCover) - Number(a.isCover) || a.sortOrder - b.sortOrder,
      ),
    [item.images],
  );
  const [index, setIndex] = useState(0);
  const name = getLocalized(item.name, locale);
  const active = images[index];
  const total = images.length;

  const go = (delta: number) => {
    if (total <= 1) return;
    setIndex((current) => (current + delta + total) % total);
  };

  return (
    <div className={cn('group relative overflow-hidden bg-muted', className)}>
      <SafeImage
        src={active?.url}
        alt={active?.alt ?? t('swipe.imageAlt', { name })}
        className={imageClassName}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        wrapperClassName="size-full"
        sizes={sizes}
        fallbackLabel={name}
      />

      {showControls && total > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            className="absolute left-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/55 focus-visible:opacity-100 group-hover:opacity-100"
            aria-label={t('common.previous')}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/55 focus-visible:opacity-100 group-hover:opacity-100"
            aria-label={t('common.next')}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>

          <div
            className="absolute inset-x-0 top-2 flex justify-center gap-1.5"
            role="tablist"
            aria-label={t('detail.photos')}
          >
            {images.map((image, imageIndex) => (
              <button
                key={image.id}
                type="button"
                role="tab"
                aria-selected={imageIndex === index}
                aria-label={t('swipe.imageOf', { current: imageIndex + 1, total })}
                onClick={() => setIndex(imageIndex)}
                onPointerDown={(event) => event.stopPropagation()}
                className="flex h-6 min-w-6 items-center justify-center rounded-full hover:bg-white/10"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-1.5 rounded-full bg-white/50 transition-all',
                    imageIndex === index ? 'w-5 bg-white' : 'w-1.5',
                  )}
                />
              </button>
            ))}
          </div>
          <span className="absolute right-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            {t('swipe.imageOf', { current: index + 1, total })}
          </span>
        </>
      )}
    </div>
  );
}
