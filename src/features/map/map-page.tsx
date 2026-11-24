import { lazy, Suspense, useState } from 'react';
import { env } from '@/lib/env';
import { Skeleton } from '@/components/ui/skeleton';

const GoogleMap = lazy(() => import('./google-map').then((m) => ({ default: m.GoogleMap })));
const LeafletMap = lazy(() => import('./leaflet-map').then((m) => ({ default: m.LeafletMap })));

function MapFallback() {
  return (
    <div className="space-y-4">
      <div className="h-[calc(100dvh-17rem)] min-h-[380px] w-full overflow-hidden rounded-card border bg-slate-950">
        <div className="flex h-full items-center justify-center">
          <Skeleton className="h-6 w-40" />
        </div>
      </div>
    </div>
  );
}

/** Chooses Google Maps when configured and healthy, otherwise the Leaflet fallback. */
export function MapPage() {
  const [useGoogle, setUseGoogle] = useState(env.isGoogleMapsConfigured);

  if (useGoogle) {
    return (
      <Suspense fallback={<MapFallback />}>
        <GoogleMap onError={() => setUseGoogle(false)} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<MapFallback />}>
      <LeafletMap />
    </Suspense>
  );
}
