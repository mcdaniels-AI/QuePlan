import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { escapeHtml, getLocalized } from '@/lib/utils';
import { markerKind, MARKER_STYLES } from '@/lib/map-markers';
import { MAP_CITY_ZOOM } from '@/lib/map';
import type { Coordinates } from '@/hooks/use-location';
import type { City, Item, Locale } from '@/types';

interface LeafletMapCanvasProps {
  city: City | null;
  items: Item[];
  coords: Coordinates | null;
  locale: Locale;
  openDetail: (item: Item) => void;
  onError: () => void;
  centerSignal: number;
  className?: string;
}

const TYPE_GLYPHS: Record<Item['type'], string> = {
  food: '🍽️',
  place: '📍',
  event: '🎟️',
};

/** Leaflet canvas with dark Esri tiles, typed markers and popups. */
export function LeafletMapCanvas({
  city,
  items,
  coords,
  locale,
  openDetail,
  onError,
  centerSignal,
  className,
}: LeafletMapCanvasProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || !city) return;
    let map: L.Map;
    try {
      map = L.map(containerRef.current, {
        center: [city.lat, city.lng],
        zoom: MAP_CITY_ZOOM,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
          maxZoom: 20,
          detectRetina: true,
        },
      ).addTo(map);
      const cluster = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 40,
        disableClusteringAtZoom: 13,
        spiderfyOnMaxZoom: true,
      });
      map.addLayer(cluster);
      mapRef.current = map;
      clusterRef.current = cluster;
    } catch (error) {
      console.warn('[QuePlan] Map failed to initialise', error);
      onError();
      return;
    }

    return () => {
      clusterRef.current = null;
      userMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [city, onError]);

  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    if (!map || !cluster) return;
    cluster.clearLayers();

    for (const item of items) {
      const name = getLocalized(item.name, locale);
      const kind = markerKind(item);
      const style = MARKER_STYLES[kind];
      const color = style.color;
      const glyph = item.isVolunteer ? '🤝' : TYPE_GLYPHS[item.type];
      const glow = style.glow
        ? `box-shadow:0 0 0 4px ${color}40, 0 0 18px ${color}cc;`
        : 'box-shadow:0 2px 8px rgb(0 0 0 / .45);';
      const marker = L.marker([item.lat, item.lng], {
        icon: L.divIcon({
          className: 'queplan-marker',
          html: `<span style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:999px;background:${color};color:white;font-size:18px;border:2px solid rgba(255,255,255,0.9);${glow}">${glyph}</span>`,
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -18],
        }),
        keyboard: true,
        title: name,
        alt: name,
      });

      marker.bindPopup(
        `<div style="padding:12px;font-family:inherit">
          <p style="margin:0 0 2px;font-size:11px;font-weight:700;text-transform:uppercase;color:${color}">${t(
            `types.${item.type}`,
          )}${item.isVolunteer ? ' · ' + t('types.volunteer') : ''}</p>
          <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:inherit">${escapeHtml(
            name,
          )}</p>
          ${
            item.address
              ? `<p style="margin:0 0 8px;font-size:12px;opacity:.7">${escapeHtml(
                  item.address,
                )}</p>`
              : ''
          }
          <button type="button" data-detail="${escapeHtml(
            item.id,
          )}" style="width:100%;border:0;border-radius:10px;background:#ff6b4a;color:white;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer">${t(
            'map.viewDetail',
          )}</button>
        </div>`,
        { closeButton: true, minWidth: 200, maxWidth: 240 },
      );
      marker.on('popupopen', (event) => {
        const button = event.popup.getElement()?.querySelector<HTMLButtonElement>('[data-detail]');
        button?.addEventListener('click', () => openDetail(item));
      });
      cluster.addLayer(marker);
    }

    if (items.length > 0) {
      const bounds = L.latLngBounds(items.map((item) => [item.lat, item.lng] as [number, number]));
      map.fitBounds(bounds.pad(0.18), { maxZoom: 14, animate: false });
    }
  }, [items, locale, openDetail, t]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords) return;
    map.setView([coords.lat, coords.lng], 14, { animate: true });
  }, [coords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !city || centerSignal === 0) return;
    map.setView([city.lat, city.lng], MAP_CITY_ZOOM, { animate: true });
  }, [centerSignal, city]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (!coords) return;
    const marker = L.circleMarker([coords.lat, coords.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#3b82f6',
      fillOpacity: 1,
    });
    marker.addTo(map);
    userMarkerRef.current = marker;
  }, [coords]);

  return (
    <div ref={containerRef} className={className} role="application" aria-label={t('map.title')} />
  );
}
