/**
 * Pure URL validation shared by Edge Functions that fetch untrusted URLs.
 *
 * Kept free of Deno globals so the same guards can be unit-tested with Vitest.
 */

export const DEFAULT_PHOTO_HOSTS = [
  'images.unsplash.com',
  'plus.unsplash.com',
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  'images.pexels.com',
  'lh3.googleusercontent.com',
] as const;

export const GOOGLE_PHOTO_PATTERN = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true; // IPv4 literal
  if (host.startsWith('[') || host.includes(':')) return true; // IPv6 literal
  return false;
}

export function clampWidth(value: string | null): number {
  const parsed = Number(value ?? 1200);
  if (!Number.isFinite(parsed)) return 1200;
  return Math.min(Math.max(Math.round(parsed), 200), 1600);
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

/** Validate an allowlisted https image URL. Never allows credentials or private hosts. */
export function checkImageUrl(rawUrl: string, allowedHosts: ReadonlySet<string>): UrlCheck {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Invalid url' };
  }
  if (url.protocol !== 'https:') return { ok: false, reason: 'Only https URLs are allowed' };
  if (url.username || url.password) {
    return { ok: false, reason: 'URL credentials are not allowed' };
  }
  if (isPrivateHost(url.hostname)) return { ok: false, reason: 'Host is not allowed' };
  if (!allowedHosts.has(url.hostname.toLowerCase())) {
    return { ok: false, reason: 'Host is not in the photo proxy allowlist' };
  }
  return { ok: true, url };
}

/** Validate a public http(s) source page URL before fetching it. */
export function checkSourceUrl(rawUrl: string): UrlCheck {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Invalid source URL' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'Source URL must use http or https' };
  }
  if (isPrivateHost(url.hostname)) {
    return { ok: false, reason: 'Source URL points to a private host' };
  }
  return { ok: true, url };
}
