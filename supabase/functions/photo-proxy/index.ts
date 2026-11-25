/**
 * Image proxy for ingestion and displays.
 *
 * GET ?google=<photoName>&w=1200   Google Places photo (API key stays server-side)
 * GET ?url=<https url>&w=1200      Allowlisted upstream image host
 *
 * Guards against SSRF: https only, explicit host allowlist, no private hosts,
 * redirects re-validated, image content type required, response size capped.
 */
import { errorResponse, handleOptions, HttpError, requireMethod } from '../_shared/http.ts';
import {
  checkImageUrl,
  clampWidth,
  DEFAULT_PHOTO_HOSTS,
  GOOGLE_PHOTO_PATTERN,
  isPrivateHost,
} from '../_shared/url-guard.ts';

const MAX_BYTES = 12 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;

function allowedHosts(): Set<string> {
  const configured = Deno.env.get('PHOTO_PROXY_HOSTS');
  const hosts = configured
    ? configured
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean)
    : DEFAULT_PHOTO_HOSTS;
  return new Set(hosts);
}

function imageResponse(body: ArrayBuffer, contentType: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(body.byteLength),
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': Deno.env.get('CORS_ALLOW_ORIGIN') ?? '*',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
    },
  });
}

async function readImage(response: Response): Promise<Response> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/')) {
    throw new HttpError('Upstream did not return an image', 415);
  }
  const length = Number(response.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES) throw new HttpError('Image is too large', 413);

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_BYTES) throw new HttpError('Image is too large', 413);
  return imageResponse(buffer, contentType.split(';')[0] ?? 'image/jpeg');
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { Accept: 'image/webp,image/jpeg,image/png,image/*;q=0.8' },
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function proxyGoogle(photoName: string, width: number): Promise<Response> {
  if (!GOOGLE_PHOTO_PATTERN.test(photoName)) {
    throw new HttpError('Invalid Google photo name', 422);
  }
  const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
  if (!apiKey) throw new HttpError('GOOGLE_PLACES_API_KEY is not configured', 500);

  const url =
    `https://places.googleapis.com/v1/${photoName}/media` +
    `?maxWidthPx=${width}&maxHeightPx=${width}&key=${encodeURIComponent(apiKey)}`;

  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new HttpError(`Google photo error (${response.status})`, 404);
  return readImage(response);
}

async function proxyRemote(rawUrl: string): Promise<Response> {
  const checked = checkImageUrl(rawUrl, allowedHosts());
  if (!checked.ok) {
    const status =
      checked.reason === 'Host is not allowed' || checked.reason.includes('allowlist') ? 403 : 422;
    throw new HttpError(checked.reason, status);
  }
  const url = checked.url;
  const response = await fetchWithTimeout(url.toString());
  if (!response.ok) throw new HttpError(`Upstream image error (${response.status})`, 404);

  // Redirects are followed, so re-validate the final hop to prevent SSRF.
  const finalUrl = new URL(response.url);
  if (isPrivateHost(finalUrl.hostname) || !allowedHosts().has(finalUrl.hostname.toLowerCase())) {
    throw new HttpError('Redirected to a host outside the allowlist', 403);
  }
  return readImage(response);
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req);
  if (preflight) return preflight;

  try {
    requireMethod(req, 'GET');
    const params = new URL(req.url).searchParams;
    const width = clampWidth(params.get('w'));

    const googlePhoto = params.get('google');
    if (googlePhoto) return await proxyGoogle(googlePhoto, width);

    const remote = params.get('url');
    if (remote) return await proxyRemote(remote);

    throw new HttpError('Provide ?google=<photoName> or ?url=<https image>', 400);
  } catch (error) {
    return errorResponse(error, 'Photo proxy failed');
  }
});
