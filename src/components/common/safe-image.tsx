import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { responsiveImageSrc, responsiveImageSrcSet } from '@/lib/image-srcset';

interface SafeImageProps {
  src?: string | null;
  alt?: string;
  className?: string;
  wrapperClassName?: string;
  loading?: 'lazy' | 'eager';
  sizes?: string;
  fetchPriority?: 'high' | 'low' | 'auto';
  fallbackLabel?: string;
}

/**
 * Image with graceful fallback, lazy loading and async decoding.
 * Unsplash URLs are cached by the service worker in production.
 */
export function SafeImage({
  src,
  alt = '',
  className,
  wrapperClassName,
  loading = 'lazy',
  sizes,
  fetchPriority,
  fallbackLabel,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const hasSource = Boolean(src) && !failed;

  return (
    <div className={cn('relative overflow-hidden bg-muted', wrapperClassName)}>
      {hasSource ? (
        <img
          src={responsiveImageSrc(src) ?? src ?? undefined}
          srcSet={responsiveImageSrcSet(src)}
          alt={alt}
          className={cn('size-full object-cover', className)}
          loading={loading}
          decoding="async"
          sizes={sizes}
          fetchPriority={fetchPriority}
          onError={() => setFailed(true)}
          draggable={false}
        />
      ) : (
        <div
          className={cn(
            'flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary via-muted to-accent p-4 text-muted-foreground',
            className,
          )}
          role="img"
          aria-label={alt || fallbackLabel}
        >
          <ImageOff className="size-8" aria-hidden="true" />
          {fallbackLabel && <span className="text-xs">{fallbackLabel}</span>}
        </div>
      )}
    </div>
  );
}
