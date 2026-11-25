const UNSPLASH_HOST = 'images.unsplash.com';
const PHOTO_WIDTHS = [400, 640, 960, 1200] as const;

/**
 * Unsplash URLs in the seed are fixed at w=1200, which is far larger than a
 * phone card. Emit width descriptors so the browser can choose an appropriately
 * sized source for its viewport. Non-Unsplash or already-variant URLs are left
 * untouched so proxy and third-party images keep their original behaviour.
 */
export function responsiveImageSrc(src: string | null | undefined): string | undefined {
  if (!src) return undefined;
  try {
    const url = new URL(src);
    if (url.protocol !== 'https:' || url.hostname !== UNSPLASH_HOST) return undefined;
    if (!url.searchParams.has('w')) return undefined;
    url.searchParams.set('w', '640');
    return url.toString();
  } catch {
    return undefined;
  }
}

export function responsiveImageSrcSet(src: string | null | undefined): string | undefined {
  if (!src) return undefined;
  try {
    const url = new URL(src);
    if (url.protocol !== 'https:' || url.hostname !== UNSPLASH_HOST) return undefined;
    if (!url.searchParams.has('w')) return undefined;
    return PHOTO_WIDTHS.map((width) => {
      const variant = new URL(url);
      variant.searchParams.set('w', String(width));
      return `${variant.toString()} ${width}w`;
    }).join(', ');
  } catch {
    return undefined;
  }
}
