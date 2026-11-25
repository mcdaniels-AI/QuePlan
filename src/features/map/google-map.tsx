import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { env } from '@/lib/env';
import { loadGoogleMaps, setGoogleMapsAuthFailureHandler } from '@/lib/google-maps';
import {
  markerDataUrl,
  markerKind,
  MARKER_HEIGHT,
  MARKER_STYLES,
  MARKER_WIDTH,
} from '@/lib/map-markers';
import { escapeHtml, formatDateTime, formatPriceRange, getLocalized } from '@/lib/utils';
import { MAP_CITY_ZOOM } from '@/lib/map';
import type { Coordinates } from '@/hooks/use-location';
import type { City, Item, ItemType, Locale } from '@/types';
import type { MarkerClusterer } from '@googlemaps/markerclusterer';

interface GoogleMapCanvasProps {
  city: City | null;
  items: Item[];
  coords: Coordinates | null;
  locale: Locale;
  openDetail: (item: Item) => void;
  onError: () => void;
  /** Increment to re-centre on the city. */
  centerSignal: number;
  className?: string;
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

/** Google Maps canvas: map instance, clustered typed markers and mini-cards. */
export function GoogleMapCanvas({
  city,
  items,
  coords,
  locale,
  openDetail,
  onError,
  centerSignal,
  className,
}: GoogleMapCanvasProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Create the map once per city.
  useEffect(() => {
    if (!containerRef.current || !city) return;
    if (!env.isGoogleMapsConfigured) {
      onError();
      return;
    }
    let cancelled = false;

    const cleanupAuth = setGoogleMapsAuthFailureHandler(() => {
      if (!cancelled) onError();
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
          // Google orders InfoWindows by latitude by default, which can render the
          // marker card behind the tile layer in the southern hemisphere. Pin a high
          // explicit zIndex so the selected info card always sits on top of the map.
          infoWindowRef.current = new google.maps.InfoWindow({ maxWidth: 280, zIndex: 1000 });

          void import('@googlemaps/markerclusterer')
            .then(({ MarkerClusterer }) => {
              if (cancelled || !mapRef.current) return;
              clustererRef.current = new MarkerClusterer({
                map,
                markers: [],
                algorithmOptions: { maxZoom: 12 },
              });
              setMapReady(true);
            })
            .catch((error: unknown) => {
              console.warn('[QuePlan] MarkerClusterer failed to load', error);
              if (!cancelled) setMapReady(true);
            });
        } catch (error) {
          console.warn('[QuePlan] Google Map failed to initialise', error);
          if (!cancelled) onError();
        }
      })
      .catch((error: unknown) => {
        console.warn('[QuePlan] Google Maps failed to load', error);
        if (!cancelled) onError();
      });

    return () => {
      cancelled = true;
      cleanupAuth();
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      clustererRef.current?.clearMarkers();
      clustererRef.current = null;
      userMarkerRef.current?.setMap(null);
      userMarkerRef.current = null;
      mapRef.current = null;
      setMapReady(false);
    };
  }, [city, onError]);

  // Sync markers whenever the filtered result set changes.
  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    if (!map || !clusterer || !mapReady) return;

    clusterer.clearMarkers();
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];

    const bounds = new google.maps.LatLngBounds();
    let hasBounds = false;

    for (const item of items) {
      const kind = markerKind(item);
      const style = MARKER_STYLES[kind];
      const name = getLocalized(item.name, locale);
      const marker = new google.maps.Marker({
        position: { lat: item.lat, lng: item.lng },
        title: name,
        icon: {
          url: markerDataUrl(kind),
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
          ? `<p style="margin:4px 0 8px;font-size:12px;font-weight:700;color:${style.color}">${escapeHtml(
              t('map.volunteerReward', { count: item.bombonesReward ?? 0 }),
            )}</p>`
          : '';
        info.setContent(`
          <div style="padding:10px 12px;font-family:inherit;min-width:190px">
            <p style="margin:0 0 2px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:${style.color}">${escapeHtml(
              t(TYPE_LABEL_KEY[item.type]),
            )}${item.isVolunteer ? ' · ' + escapeHtml(t('types.volunteer')) : ''}</p>
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:#0f172a">${escapeHtml(
              name,
            )}</p>
            ${
              item.address
                ? `<p style="margin:0 0 8px;font-size:12px;color:#475569">${escapeHtml(
                    item.address,
                  )}</p>`
                : ''
            }
            ${
              !item.isVolunteer && priceLine
                ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#0f172a">${priceLine}</p>`
                : ''
            }
            ${rewardLine}
            <div style="display:flex;gap:6px">
              <button type="button" data-detail="${escapeHtml(
                item.id,
              )}" style="flex:1;border:0;border-radius:8px;background:#ff6b4a;color:white;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer">${escapeHtml(
                t('map.viewDetail'),
              )}</button>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${item.lat},${
                item.lng
              }" target="_blank" rel="noopener" style="border:0;border-radius:8px;background:#e2e8f0;color:#0f172a;padding:7px 10px;font-size:12px;font-weight:700;text-decoration:none">${escapeHtml(
                t('map.directions'),
              )}</a>
            </div>
          </div>`);
        info.open(map, marker);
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

    if (hasBounds) {
      map.fitBounds(bounds, { top: 60, right: 40, bottom: 60, left: 40 });
      google.maps.event.addListenerOnce(map, 'idle', () => {
        const zoom = map.getZoom();
        if (zoom != null && zoom > 14) map.setZoom(14);
      });
    }
  }, [city?.timezone, items, locale, mapReady, openDetail, t]);

  // User location dot.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    userMarkerRef.current?.setMap(null);
    userMarkerRef.current = null;
    if (!coords) return;
    userMarkerRef.current = new google.maps.Marker({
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
  }, [coords, mapReady, t]);

  // Pan to the user when coordinates become available.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords || !mapReady) return;
    map.panTo({ lat: coords.lat, lng: coords.lng });
    if ((map.getZoom() ?? 0) < 13) map.setZoom(14);
  }, [coords, mapReady]);

  // Re-centre on the city when the user presses the button.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !city || !mapReady || centerSignal === 0) return;
    map.panTo({ lat: city.lat, lng: city.lng });
    map.setZoom(MAP_CITY_ZOOM);
  }, [centerSignal, city, mapReady]);

  return (
    <div ref={containerRef} className={className} role="application" aria-label={t('map.title')} />
  );
}
