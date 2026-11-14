import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, track, userApi } from '@/lib/api';
import { readJson, writeJson } from '@/lib/api/local-store';
import { storageKeys } from '@/lib/env';
import { useAuth } from '@/features/auth/auth-context';
import type { City } from '@/types';

interface CityContextValue {
  cities: City[];
  city: City | null;
  isLoading: boolean;
  isError: boolean;
  setCity: (city: City) => void;
  refetch: () => void;
}

const CityContext = createContext<CityContextValue | null>(null);

export function CityProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    readJson<string | null>(storageKeys.city, null),
  );
  const appliedProfile = useRef<string | null>(null);

  const query = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.getCities(),
    staleTime: 60 * 60 * 1000,
  });

  const cities = useMemo(() => query.data ?? [], [query.data]);
  const activeCities = useMemo(() => cities.filter((entry) => entry.isActive), [cities]);

  const city = useMemo(() => {
    const fromStorage = activeCities.find((entry) => entry.id === selectedId);
    if (fromStorage) return fromStorage;
    const fromProfile = activeCities.find((entry) => entry.id === profile?.defaultCityId);
    return fromProfile ?? activeCities[0] ?? null;
  }, [activeCities, profile?.defaultCityId, selectedId]);

  useEffect(() => {
    if (!profile?.defaultCityId || !cities.length) return;
    if (appliedProfile.current === profile.id) return;
    appliedProfile.current = profile.id;
    const preferred = activeCities.find((entry) => entry.id === profile.defaultCityId);
    if (preferred) {
      setSelectedId(preferred.id);
      writeJson(storageKeys.city, preferred.id);
    }
  }, [activeCities, cities.length, profile]);

  const setCity = useCallback(
    (next: City) => {
      setSelectedId(next.id);
      writeJson(storageKeys.city, next.id);
      track('city_change', { cityId: next.id, meta: { slug: next.slug } });
      if (user) {
        void userApi(user)
          .updateProfile({ defaultCityId: next.id })
          .catch(() => undefined);
      }
    },
    [user],
  );

  const value = useMemo<CityContextValue>(
    () => ({
      cities,
      city,
      isLoading: query.isLoading,
      isError: query.isError,
      setCity,
      refetch: () => void query.refetch(),
    }),
    [cities, city, query, setCity],
  );

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
}

export function useCity(): CityContextValue {
  const context = useContext(CityContext);
  if (!context) throw new Error('useCity must be used inside <CityProvider>');
  return context;
}
