import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { readJson, writeJson } from '@/lib/api/local-store';

export interface Coordinates {
  lat: number;
  lng: number;
}

type LocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

interface LocationContextValue {
  coords: Coordinates | null;
  status: LocationStatus;
  error: string | null;
  requestLocation: () => Promise<void>;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);
const COORDS_KEY = 'queplan.coords.v1';

function readCachedCoords(): Coordinates | null {
  const value = readJson<Coordinates | null>(COORDS_KEY, null);
  if (value && Number.isFinite(value.lat) && Number.isFinite(value.lng)) return value;
  return null;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const cached = readCachedCoords();
  const [coords, setCoords] = useState<Coordinates | null>(cached);
  const [status, setStatus] = useState<LocationStatus>(cached ? 'granted' : 'idle');
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('unsupported');
      return;
    }
    setStatus('requesting');
    setError(null);
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoords(next);
          setStatus('granted');
          writeJson(COORDS_KEY, next);
          resolve();
        },
        (geoError) => {
          setStatus(geoError.code === geoError.PERMISSION_DENIED ? 'denied' : 'unavailable');
          setError(geoError.message);
          resolve();
        },
        { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60 * 1000 },
      );
    });
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setStatus('idle');
    setError(null);
    try {
      window.localStorage.removeItem(COORDS_KEY);
    } catch {
      /* noop */
    }
  }, []);

  const value = useMemo(
    () => ({ coords, status, error, requestLocation, clearLocation }),
    [coords, status, error, requestLocation, clearLocation],
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation(): LocationContextValue {
  const context = useContext(LocationContext);
  if (!context) throw new Error('useLocation must be used inside <LocationProvider>');
  return context;
}
