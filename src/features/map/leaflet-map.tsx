import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { Crosshair, LocateFixed, MapPinned } from 'lucide-react';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { ErrorState, EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { useCity } from '@/hooks/use-city';
import { useFilters } from '@/hooks/use-filters';
import { useLocation } from '@/hooks/use-location';
import { useDetail } from '@/features/item-detail/detail-context';
import { useLocale } from '@/features/i18n/use-locale';
import { MAP_CITY_ZOOM } from '@/lib/map';
import { escapeHtml, getLocalized } from '@/lib/utils';
import { markerKind, MARKER_STYLES } from '@/lib/map-markers';
import type { ItemType } from '@/types';

const TYPE_GLYPHS: Record<ItemType, string> = {
  food: '🍽️',
  place: '📍',
  event: '🎟️',
};

export function LeafletMap() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const { filters } = useFilters();
  const { coords, requestLocation, status } = useLocation();
  const { openDetail } = useDetail();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const [mapError, setMapError] = useState(false);

  const query = useQuery({
    queryKey: [
      'map',
      city?.id ?? 'none',
      filters,
      coords?.lat ?? null,
      coords?.lng ?? null,
      'leaflet',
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
      setMapError(false);
    } catch (error) {
      console.warn('[QuePlan] Map failed to initialise', error);
      setMapError(true);
      return;
    }

    return () => {
      clusterRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [city]);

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
        ? 'box-shadow:0 0 0 4px ' + color + '40, 0 0 18px ' + color + 'cc;'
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
          <p style="margin:0 0 2px;font-size:11px;font-weight:700;text-transform:uppercase;color:${color}">${t(`types.${item.type}`)}${item.isVolunteer ? ' · ' + t('types.volunteer') : ''}</p>
          <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:inherit">${escapeHtml(name)}</p>
          ${
            item.address
              ? `<p style="margin:0 0 8px;font-size:12px;opacity:.7">${escapeHtml(item.address)}</p>`
              : ''
          }
          <button type="button" data-detail="${escapeHtml(item.id)}" style="width:100%;border:0;border-radius:10px;background:#ff6b4a;color:white;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer">${t('map.viewDetail')}</button>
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
    if (!coords || !mapRef.current) return;
    mapRef.current.setView([coords.lat, coords.lng], 14, { animate: true });
  }, [coords]);

  const centerCity = () => {
    if (city && mapRef.current) {
      mapRef.current.setView([city.lat, city.lng], MAP_CITY_ZOOM, { animate: true });
    }
  };

  if (mapError || query.isError) {
    return (
      <div className="space-y-4">
        <Seo title={t('seo.mapTitle')} description={t('seo.mapDescription')} path="/map" />
        <PageHeader title={t('map.title')} subtitle={t('map.subtitle')} />
        <ErrorState
          title={t('map.mapErrorTitle')}
          description={t('map.mapErrorBody')}
          onRetry={() => {
            setMapError(false);
            void query.refetch();
          }}
        />
      </div>
    );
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
              <MapPinned className="size-4" aria-hidden="true" />
              {t('map.centerCity')}
            </Button>
            <Button
              size="sm"
              variant={coords ? 'secondary' : 'default'}
              onClick={() => void requestLocation()}
              disabled={status === 'requesting'}
            >
              <LocateFixed className="size-4" aria-hidden="true" />
              {status === 'requesting' ? t('location.requesting') : t('map.useLocation')}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-medium">{t('map.results', { count: items.length })}</span>
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {['food', 'free-place', 'paid-place', 'event', 'volunteer'].map((kind) => {
            const style = MARKER_STYLES[kind as keyof typeof MARKER_STYLES];
            return (
              <span key={kind} className="inline-flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: style.color }}
                  aria-hidden="true"
                />
                {t(style.legendKey)}
              </span>
            );
          })}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-card border shadow-soft">
        <div
          ref={containerRef}
          className="h-[calc(100dvh-17rem)] min-h-[380px] w-full bg-slate-950"
          role="application"
          aria-label={t('map.title')}
        />
        {query.isLoading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
            <div className="w-64 space-y-2 rounded-card border bg-card p-4 shadow-card">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-1/2" />
              <p className="text-xs text-muted-foreground">{t('map.loading')}</p>
            </div>
          </div>
        )}
        {!query.isLoading && items.length === 0 && (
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
