import { useDeferredValue, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useCity } from '@/hooks/use-city';
import { useFilters } from '@/hooks/use-filters';
import { useLocation } from '@/hooks/use-location';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized } from '@/lib/utils';
import type { Item } from '@/types';

export type MapTypeFilter = 'all' | 'food' | 'place' | 'event' | 'volunteer';

export const MAP_TYPE_FILTERS: MapTypeFilter[] = ['all', 'food', 'place', 'event', 'volunteer'];

export interface MapData {
  items: Item[];
  total: number;
  counts: Record<MapTypeFilter, number>;
  search: string;
  setSearch: (value: string) => void;
  typeFilter: MapTypeFilter;
  setTypeFilter: (value: MapTypeFilter) => void;
  isFiltering: boolean;
  queryError: boolean;
  isLoading: boolean;
  refetch: () => void;
}

/** Query + client-side search and type filtering shared by both map providers. */
export function useMapData(): MapData {
  const locale = useLocale();
  const { city } = useCity();
  const { filters } = useFilters();
  const { coords } = useLocation();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<MapTypeFilter>('all');
  const deferredSearch = useDeferredValue(search);

  const query = useQuery({
    queryKey: ['map', city?.id ?? 'none', filters, coords?.lat ?? null, coords?.lng ?? null],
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

  const allItems = useMemo(() => query.data ?? [], [query.data]);

  const counts = useMemo<Record<MapTypeFilter, number>>(() => {
    const base: Record<MapTypeFilter, number> = {
      all: allItems.length,
      food: 0,
      place: 0,
      event: 0,
      volunteer: 0,
    };
    for (const item of allItems) {
      base[item.type] += 1;
      if (item.isVolunteer) base.volunteer += 1;
    }
    return base;
  }, [allItems]);

  const items = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase();
    return allItems.filter((item) => {
      if (typeFilter === 'volunteer') {
        if (!item.isVolunteer) return false;
      } else if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (!term) return true;
      const haystack = [
        getLocalized(item.name, locale),
        getLocalized(item.description, locale),
        item.address ?? '',
        ...item.tags,
        ...item.categories.map((category) => getLocalized(category.name, locale)),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [allItems, deferredSearch, locale, typeFilter]);

  return {
    items,
    total: allItems.length,
    counts,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    isFiltering: deferredSearch.trim().length > 0 || typeFilter !== 'all',
    queryError: query.isError,
    isLoading: query.isLoading,
    refetch: () => {
      void query.refetch();
    },
  };
}
