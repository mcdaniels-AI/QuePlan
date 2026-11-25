import { Suspense, useCallback, useState } from 'react';
import { env } from '@/lib/env';
import { Skeleton } from '@/components/ui/skeleton';
import { MapExplorer } from './map-explorer';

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

export function MapPage() {
  const [provider, setProvider] = useState<'google' | 'leaflet'>(
    env.isGoogleMapsConfigured ? 'google' : 'leaflet',
  );
  const [centerSignal, setCenterSignal] = useState(0);
  const handleProviderError = useCallback(() => setProvider('leaflet'), []);

  return (
    <Suspense fallback={<MapFallback />}>
      <MapExplorer
        provider={provider}
        onProviderError={handleProviderError}
        centerSignal={centerSignal}
        onCenterSignal={() => setCenterSignal((value) => value + 1)}
      />
    </Suspense>
  );
}
