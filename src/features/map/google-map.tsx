import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Crosshair } from 'lucide-react';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { env } from '@/lib/env';
import { useCity } from '@/hooks/use-city';
import { useFilters } from '@/hooks/use-filters';
import { useLocation } from '@/hooks/use-location';
import { useDetail } from '@/features/item-detail/detail-context';
import { useLocale } from '@/features/i18n/use-locale';
import { MAP_CITY_ZOOM } from '@/lib/map';
import { escapeHtml, formatDateTime, formatPriceRange, getLocalized } from '@/lib/utils';
import { loadGoogleMaps, setGoogleMapsAuthFailureHandler } from '@/lib/google-maps';
import {
  markerDataUrl,
  markerKind,
  MARKER_STYLES,
  MARKER_LEGEND,
  MARKER_WIDTH,
  MARKER_HEIGHT,
} from '@/lib/map-markers';
import type { ItemType } from '@/types';
import type { MarkerClusterer } from '@googlemaps/markerclusterer';

interface GoogleMapProps {
  /** When true, the parent has decided to fall back to Leaflet. */
  disabled?: boolean;
  onError?: () => void;
}

const TYPE_LABEL_KEY: Record<ItemType, string> = {
  food: 'types.food',
  place: 'types.place',
  event: 'types.event',
};

/** Dark GTA-style map styling for Google Maps. */
const DARK_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#020617' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#334155' }],
  },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#111827' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c4a6e' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#64748b' }] },
];

export function GoogleMap({ onError }: GoogleMapProps = {}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const { filters } = useFilters();
  const { coords, requestLocation, status } = useLocation();
  const { openDetail } = useDetail();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  const query = useQuery({
    queryKey: [
      'map',
      city?.id ?? 'none',
      filters,
      coords?.lat ?? null,
      coords?.lng ?? null,
      'google',
    ],
    queryFn: () =>
      api.getMapItems({
        cityId: city?.id ?? '',
        citySlug: city?.slug ?? '',
        filters,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      }),
    enabled: Boolean(city) && filters.types.length > 0,
    staleTime: 60_000,
  });

  const items = useMemo(() => query.data ?? [], [query.data]);

  // Load Google Maps + create the map once per city.
  useEffect(() => {
    if (!containerRef.current || !city || !env.isGoogleMapsConfigured) return;
    let cancelled = false;
    setMapError(false);
    setMapReady(false);

    const cleanupAuth = setGoogleMapsAuthFailureHandler(() => {
      if (cancelled) return;
      setMapError(true);
      onError?.();
    });

    loadGoogleMaps(env.googleMapsApiKey)
      .then(() => {
        if (cancelled || !containerRef.current) return;
        try {
          const map = new google.maps.Map(containerRef.current, {
            center: { lat: city.lat, lng: city.lng },
            zoom: MAP_CITY_ZOOM,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            zoomControl: true,
            gestureHandling: 'greedy',
            styles: DARK_STYLES,
          });
          mapRef.current = map;
          infoWindowRef.current = new google.maps.InfoWindow({ maxWidth: 260 });

          // Import clusterer dynamically to keep the main bundle lean.
          import('@googlemaps/markerclusterer')
            .then(({ MarkerClusterer }) => {
              if (cancelled || !mapRef.current) return;
              const clusterer = new MarkerClusterer({
                map,
                markers: [],
                algorithmOptions: { maxZoom: 12 },
              });
              clustererRef.current = clusterer;
              setMapReady(true);
            })
            .catch((error) => {
              console.warn('[QuePlan] MarkerClusterer failed to load', error);
              if (!cancelled) setMapReady(true);
            });
        } catch (error) {
          console.warn('[QuePlan] Google Map failed to initialise', error);
          if (!cancelled) {
            setMapError(true);
            onError?.();
          }
        }
      })
      .catch((error) => {
        console.warn('[QuePlan] Google Maps failed to load', error);
        if (!cancelled) {
          setMapError(true);
          onError?.();
        }
      });

    return () => {
      cancelled = true;
      cleanupAuth();
      // Remove markers.
      markersRef.current.forEach((m) => m.setMap(null));
      markersRef.current = [];
      clustererRef.current?.clearMarkers();
      clustererRef.current = null;
      if (mapRef.current) {
        // Google Maps has no explicit destroy; clear reference.
        mapRef.current = null;
      }
      setMapReady(false);
    };
  }, [city, onError]);

  // Sync markers whenever items or readiness change.
  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    if (!map || !clusterer || !mapReady) return;

    // Clear previous markers.
    clusterer.clearMarkers();
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const bounds = new google.maps.LatLngBounds();
    let hasBounds = false;

    for (const item of items) {
      const kind = markerKind(item);
      const style = MARKER_STYLES[kind];
      const name = getLocalized(item.name, locale);
      const iconUrl = markerDataUrl(kind);
      const marker = new google.maps.Marker({
        position: { lat: item.lat, lng: item.lng },
        title: name,
        icon: {
          url: iconUrl,
          scaledSize: new google.maps.Size(MARKER_WIDTH, MARKER_HEIGHT),
          anchor: new google.maps.Point(MARKER_WIDTH / 2, MARKER_HEIGHT),
        },
        optimized: false,
      });

      marker.addListener('click', () => {
        const info = infoWindowRef.current;
        if (!info) return;
        const priceLine = item.isVolunteer
          ? ''
          : item.type === 'event' && item.eventDetails?.startsAt
            ? escapeHtml(
                formatDateTime(
                  item.eventDetails.startsAt,
                  locale,
                  city?.timezone ?? 'America/La_Paz',
                ),
              )
            : escapeHtml(formatPriceRange(item, locale));
        const rewardLine = item.isVolunteer
          ? `<p style="margin:4px 0 8px;font-size:12px;font-weight:700;color:${style.color}">${t('map.volunteerReward', { count: item.bombonesReward ?? 0 })}</p>`
          : '';
        const html = `
          <div style="padding:10px 12px;font-family:inherit;min-width:180px">
            <p style="margin:0 0 2px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:${style.color}">${escapeHtml(t(TYPE_LABEL_KEY[item.type]))}${item.isVolunteer ? ' · ' + escapeHtml(t('types.volunteer')) : ''}</p>
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:#0f172a">${escapeHtml(name)}</p>
            ${item.address ? `<p style="margin:0 0 8px;font-size:12px;color:#475569">${escapeHtml(item.address)}</p>` : ''}
            ${!item.isVolunteer && priceLine ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#0f172a">${priceLine}</p>` : ''}
            ${rewardLine}
            <div style="display:flex;gap:6px">
              <button type="button" data-detail="${escapeHtml(item.id)}" style="flex:1;border:0;border-radius:8px;background:#ff6b4a;color:white;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer">${escapeHtml(t('map.viewDetail'))}</button>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}" target="_blank" rel="noopener" style="border:0;border-radius:8px;background:#e2e8f0;color:#0f172a;padding:7px 10px;font-size:12px;font-weight:700;text-decoration:none">${escapeHtml(t('map.directions'))}</a>
            </div>
          </div>`;
        info.setContent(html);
        info.open(map, marker);
        // Attach detail handler after open.
        google.maps.event.addListenerOnce(info, 'domready', () => {
          const button = document.querySelector<HTMLButtonElement>(
            `[data-detail="${CSS.escape(item.id)}"]`,
          );
          button?.addEventListener('click', () => {
            info.close();
            openDetail(item);
          });
        });
      });

      markersRef.current.push(marker);
      clusterer.addMarker(marker);
      bounds.extend({ lat: item.lat, lng: item.lng });
      hasBounds = true;
    }

    if (hasBounds && items.length > 0) {
      map.fitBounds(bounds, { top: 60, right: 40, bottom: 60, left: 40 });
      const listener = google.maps.event.addListenerOnce(map, 'idle', () => {
        const z = map.getZoom();
        if (z != null && z > 14) map.setZoom(14);
      });
      // ensure cleanup not needed; listener auto-removes
      void listener;
    }
  }, [city?.timezone, items, locale, mapReady, openDetail, t]);

  // User location dot.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.setMap(null);
      userMarkerRef.current = null;
    }
    if (!coords) return;
    const marker = new google.maps.Marker({
      position: { lat: coords.lat, lng: coords.lng },
      map,
      title: t('map.yourLocation'),
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#3b82f6',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 3,
      },
      zIndex: 999,
    });
    userMarkerRef.current = marker;
  }, [coords, mapReady, t]);

  // Center on city when city changes (handled by map init). Also respond to coords.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords || !mapReady) return;
    map.panTo({ lat: coords.lat, lng: coords.lng });
    if ((map.getZoom() ?? 0) < 13) map.setZoom(14);
  }, [coords, mapReady]);

  const centerCity = () => {
    const map = mapRef.current;
    if (map && city) {
      map.panTo({ lat: city.lat, lng: city.lng });
      map.setZoom(MAP_CITY_ZOOM);
    }
  };

  if (mapError) {
    return null; // parent shows fallback/error
  }

  return (
    <div className="space-y-4">
      <Seo title={t('seo.mapTitle')} description={t('seo.mapDescription')} path="/map" />
      <PageHeader
        title={t('map.title')}
        subtitle={t('map.subtitle')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={centerCity}>
              <Crosshair className="size-4" aria-hidden="true" />
              {t('map.centerCity')}
            </Button>
            <Button
              size="sm"
              variant={coords ? 'secondary' : 'default'}
              onClick={() => void requestLocation()}
              disabled={status === 'requesting'}
            >
              {status === 'requesting' ? t('location.requesting') : t('map.useLocation')}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-medium">{t('map.results', { count: items.length })}</span>
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {MARKER_LEGEND.map((kind) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: MARKER_STYLES[kind].color }}
                aria-hidden="true"
              />
              {t(MARKER_STYLES[kind].legendKey)}
            </span>
          ))}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-card border shadow-soft">
        <div
          ref={containerRef}
          className="h-[calc(100dvh-17rem)] min-h-[380px] w-full bg-slate-950"
          role="application"
          aria-label={t('map.title')}
        />
        {!mapReady && !mapError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
            <div className="w-64 space-y-2 rounded-card border bg-card p-4 shadow-card">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-1/2" />
              <p className="text-xs text-muted-foreground">{t('map.loading')}</p>
            </div>
          </div>
        )}
        {query.isLoading && mapReady && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/30 backdrop-blur-sm">
            <div className="w-64 space-y-2 rounded-card border bg-card p-4 shadow-card">
              <Skeleton className="h-3 w-full" />
              <p className="text-xs text-muted-foreground">{t('map.loading')}</p>
            </div>
          </div>
        )}
        {!query.isLoading && items.length === 0 && mapReady && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4">
            <EmptyState
              className="bg-card/95 backdrop-blur"
              icon={<Crosshair className="size-6" aria-hidden="true" />}
              title={t('map.noResultsTitle')}
              description={t('map.noResultsBody')}
            />
          </div>
        )}
        <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-medium shadow-soft backdrop-blur">
          {t('map.legend')}
        </p>
      </div>

      {!coords && <p className="text-xs text-muted-foreground">{t('map.locationHint')}</p>}
    </div>
  );
}
