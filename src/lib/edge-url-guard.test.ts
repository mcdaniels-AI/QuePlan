import { describe, expect, it } from 'vitest';
import {
  checkImageUrl,
  checkSourceUrl,
  clampWidth,
  DEFAULT_PHOTO_HOSTS,
  GOOGLE_PHOTO_PATTERN,
  isPrivateHost,
} from '../../supabase/functions/_shared/url-guard';

const allowed = new Set<string>(DEFAULT_PHOTO_HOSTS);

describe('edge URL guards', () => {
  it('blocks private and local hosts', () => {
    for (const host of ['localhost', 'api.internal', 'printer.local', '127.0.0.1', '[::1]']) {
      expect(isPrivateHost(host)).toBe(true);
    }
    expect(isPrivateHost('images.unsplash.com')).toBe(false);
  });

  it('allows only https allowlisted image URLs without credentials', () => {
    expect(checkImageUrl('https://images.unsplash.com/photo-1?w=800', allowed).ok).toBe(true);
    expect(checkImageUrl('http://images.unsplash.com/photo-1', allowed)).toMatchObject({
      ok: false,
      reason: 'Only https URLs are allowed',
    });
    expect(checkImageUrl('https://evil.test/photo', allowed)).toMatchObject({
      ok: false,
      reason: 'Host is not in the photo proxy allowlist',
    });
    expect(checkImageUrl('https://user:pass@images.unsplash.com/photo', allowed).ok).toBe(false);
    expect(checkImageUrl('https://127.0.0.1/photo', allowed).ok).toBe(false);
    expect(checkImageUrl('not a url', allowed).ok).toBe(false);
  });

  it('allows public http/https source pages but blocks private hosts and other schemes', () => {
    expect(checkSourceUrl('https://www.todotix.com/agenda').ok).toBe(true);
    expect(checkSourceUrl('http://example.org/events').ok).toBe(true);
    expect(checkSourceUrl('file:///etc/passwd').ok).toBe(false);
    expect(checkSourceUrl('https://localhost/admin').ok).toBe(false);
    expect(checkSourceUrl('https://10.0.0.5/').ok).toBe(false);
  });

  it('clamps image widths and validates Google photo names', () => {
    expect(clampWidth(null)).toBe(1200);
    expect(clampWidth('40')).toBe(200);
    expect(clampWidth('9999')).toBe(1600);
    expect(clampWidth('abc')).toBe(1200);
    expect(GOOGLE_PHOTO_PATTERN.test('places/abc/photos/def')).toBe(true);
    expect(GOOGLE_PHOTO_PATTERN.test('places/abc/../photos/def')).toBe(false);
  });
});
