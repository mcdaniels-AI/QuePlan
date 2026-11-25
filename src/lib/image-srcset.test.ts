import { describe, expect, it } from 'vitest';
import { responsiveImageSrc, responsiveImageSrcSet } from './image-srcset';

const unsplash = 'https://images.unsplash.com/photo-1?auto=format&fit=crop&w=1200&q=70';

describe('responsiveImageSrcSet', () => {
  it('emits width variants for seed Unsplash photos', () => {
    const set = responsiveImageSrcSet(unsplash);
    expect(set).toContain('w=400&q=70 400w');
    expect(set).toContain('w=640&q=70 640w');
    expect(set).toContain('w=1200&q=70 1200w');
    expect(set?.split(', ')).toHaveLength(4);
  });

  it('uses a srcset candidate as the fallback src so downloads dedupe', () => {
    expect(responsiveImageSrc(unsplash)).toContain('w=640&q=70');
    expect(responsiveImageSrc('https://example.test/photo?w=1200')).toBeUndefined();
  });

  it('keeps other hosts, schemes, missing widths and invalid URLs unchanged', () => {
    expect(responsiveImageSrcSet('https://example.test/photo?w=1200')).toBeUndefined();
    expect(responsiveImageSrcSet('http://images.unsplash.com/photo?w=1200')).toBeUndefined();
    expect(responsiveImageSrcSet('https://images.unsplash.com/photo')).toBeUndefined();
    expect(responsiveImageSrcSet('not a url')).toBeUndefined();
    expect(responsiveImageSrcSet(null)).toBeUndefined();
  });
});
