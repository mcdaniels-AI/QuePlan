/**
 * Google Maps JavaScript API loader.
 *
 * The script is loaded once per document and shared by every caller. The
 * callback is explicit so the loader never resolves before `google.maps` is
 * actually available. A rejected load clears the cached promise, allowing the
 * UI to retry.
 */

const CALLBACK_NAME = '__queplanGoogleMapsReady';
const SCRIPT_ATTRIBUTE = 'data-queplan-google-maps';
const LOAD_TIMEOUT_MS = 20_000;

declare global {
  interface Window {
    __queplanGoogleMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

let loadPromise: Promise<void> | null = null;

export function loadGoogleMaps(apiKey: string): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only load in a browser.'));
  }
  if (window.google?.maps) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timeout);
      if (window.__queplanGoogleMapsReady === onReady) {
        delete window.__queplanGoogleMapsReady;
      }
      script.onerror = null;
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const onReady = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (window.google?.maps) resolve();
      else fail('Google Maps loaded without the maps namespace.');
    };

    const timeout = window.setTimeout(
      () => fail('Google Maps took too long to load.'),
      LOAD_TIMEOUT_MS,
    );

    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey,
    )}&v=weekly&libraries=marker&loading=async&callback=${CALLBACK_NAME}`;
    script.async = true;
    script.defer = true;
    script.setAttribute(SCRIPT_ATTRIBUTE, 'true');
    script.onerror = () => fail('Google Maps could not be downloaded.');

    window.__queplanGoogleMapsReady = onReady;
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loadPromise = null;
    document.querySelector(`script[${SCRIPT_ATTRIBUTE}]`)?.remove();
    throw error;
  });

  return loadPromise;
}

/**
 * Registers a handler for Google's `gm_authFailure` event, which fires when the
 * browser key is invalid, restricted or missing billing. Returns a cleanup
 * function that restores the previous handler.
 */
export function setGoogleMapsAuthFailureHandler(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const previous = window.gm_authFailure;
  window.gm_authFailure = () => {
    handler();
    previous?.();
  };
  return () => {
    window.gm_authFailure = previous;
  };
}
