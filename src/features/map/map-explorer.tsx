import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Crosshair, LocateFixed, MapPinned, Search, X } from 'lucide-react';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { ErrorState, EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useCity } from '@/hooks/use-city';
import { useDetail } from '@/features/item-detail/detail-context';
import { useLocation } from '@/hooks/use-location';
import { useLocale } from '@/features/i18n/use-locale';
import { useMapData, MAP_TYPE_FILTERS } from './use-map-data';
import { getLocalized, formatPriceRange } from '@/lib/utils';
import { markerKind, MARKER_LEGEND, MARKER_STYLES } from '@/lib/map-markers';
import { GoogleMapCanvas } from './google-map';
import { LeafletMapCanvas } from './leaflet-map';
import type { Item } from '@/types';

const TYPE_LABEL_KEY: Record<Item['type'], string> = {
  food: 'types.food',
  place: 'types.place',
  event: 'types.event',
};

interface MapExplorerProps {
  provider: 'google' | 'leaflet';
  onProviderError: () => void;
  centerSignal: number;
  onCenterSignal: () => void;
}

export function MapExplorer({
  provider,
  onProviderError,
  centerSignal,
  onCenterSignal,
}: MapExplorerProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const { coords, requestLocation, status } = useLocation();
  const { openDetail } = useDetail();
  const {
    items,
    total,
    counts,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    isFiltering,
    queryError,
    isLoading,
    refetch,
  } = useMapData();

  const canvasRef = useRef<HTMLDivElement | null>(null);

  const Canvas = provider === 'google' ? GoogleMapCanvas : LeafletMapCanvas;

  const clearSearch = () => setSearch('');

  const centerCity = () => onCenterSignal();

  const showEmpty = !isLoading && items.length === 0;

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

      {/* Search + type filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('map.searchPlaceholder')}
            className="pl-9 pr-9"
            aria-label={t('map.searchPlaceholder')}
          />
          {search && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
              aria-label={t('map.clearSearch')}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {MAP_TYPE_FILTERS.map((filter) => {
            const active = typeFilter === filter;
            const color =
              filter === 'all'
                ? undefined
                : filter === 'volunteer'
                  ? MARKER_STYLES.volunteer.color
                  : MARKER_STYLES[filter === 'place' ? 'paid-place' : (filter as 'food' | 'event')]
                      .color;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setTypeFilter(filter)}
                className={
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                  (active
                    ? 'border-transparent bg-primary text-primary-foreground'
                    : 'bg-background text-foreground hover:bg-muted')
                }
                aria-pressed={active}
              >
                {color && (
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                )}
                {filter === 'all'
                  ? t('map.filterAll')
                  : filter === 'food'
                    ? t('map.filterFood')
                    : filter === 'place'
                      ? t('map.filterPlaces')
                      : filter === 'event'
                        ? t('map.filterEvents')
                        : t('map.filterVolunteer')}
                <span className="text-muted-foreground/80">{counts[filter]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {isFiltering
              ? t('map.resultsFiltered', { shown: items.length, total })
              : t('map.results', { count: items.length })}
          </span>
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
        </div>
      </div>

      {queryError ? (
        <ErrorState
          title={t('map.mapErrorTitle')}
          description={t('map.mapErrorBody')}
          onRetry={() => {
            refetch();
          }}
        />
      ) : (
        <div className="relative overflow-hidden rounded-card border shadow-soft">
          <div ref={canvasRef} className="h-[calc(100dvh-22rem)] min-h-[320px] w-full bg-slate-950">
            <Canvas
              city={city}
              items={items}
              coords={coords}
              locale={locale}
              openDetail={openDetail}
              onError={onProviderError}
              centerSignal={centerSignal}
              className="h-full w-full"
            />
          </div>
          {isLoading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
              <div className="w-64 space-y-2 rounded-card border bg-card p-4 shadow-card">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
                <p className="text-xs text-muted-foreground">{t('map.loading')}</p>
              </div>
            </div>
          )}
          {showEmpty && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4">
              <EmptyState
                className="bg-card/95 backdrop-blur"
                icon={<Crosshair className="size-6" aria-hidden="true" />}
                title={isFiltering ? t('map.searchEmptyTitle') : t('map.noResultsTitle')}
                description={isFiltering ? t('map.searchEmptyBody') : t('map.noResultsBody')}
              />
            </div>
          )}
          <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-medium shadow-soft backdrop-blur">
            {t('map.legend')}
          </p>
        </div>
      )}

      {/* Result strip */}
      {!queryError && items.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">{t('map.listTitle')}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 18).map((item) => {
              const kind = markerKind(item);
              const style = MARKER_STYLES[kind];
              const name = getLocalized(item.name, locale);
              const price = item.isVolunteer
                ? t('map.volunteerReward', { count: item.bombonesReward ?? 0 })
                : item.type === 'event' && item.eventDetails?.startsAt
                  ? new Date(item.eventDetails.startsAt).toLocaleString(
                      locale === 'es' ? 'es-BO' : 'en-US',
                    )
                  : formatPriceRange(item, locale);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openDetail(item)}
                  className="flex items-start gap-3 rounded-card border bg-card p-3 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-card"
                >
                  <span
                    className="mt-0.5 size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: style.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{name}</span>
                    {item.address && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.address}
                      </span>
                    )}
                    {price && (
                      <span className="mt-1 block truncate text-xs font-medium">{price}</span>
                    )}
                  </span>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    {t(TYPE_LABEL_KEY[item.type])}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!coords && <p className="text-xs text-muted-foreground">{t('map.locationHint')}</p>}
    </div>
  );
}
