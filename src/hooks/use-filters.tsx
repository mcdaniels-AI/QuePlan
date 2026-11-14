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
import { readSavedFilters, writeSavedFilters } from '@/lib/api/local-store';
import { track, userApi } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import { countActiveFilters, defaultFilters, filtersSchema, type Filters } from '@/types';

interface FiltersContextValue {
  filters: Filters;
  activeCount: number;
  applyFilters: (filters: Filters) => void;
  clearFilters: () => void;
  reset: () => void;
}

const FiltersContext = createContext<FiltersContextValue | null>(null);

function initialFilters(): Filters {
  const saved = readSavedFilters();
  const parsed = saved ? filtersSchema.safeParse(saved) : null;
  return parsed?.success ? parsed.data : defaultFilters;
}

export function FiltersProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const appliedProfile = useRef<string | null>(null);

  useEffect(() => {
    if (!profile || appliedProfile.current === profile.id) return;
    appliedProfile.current = profile.id;
    if (profile.savedFilters) {
      const parsed = filtersSchema.safeParse(profile.savedFilters);
      if (parsed.success) {
        setFilters(parsed.data);
        writeSavedFilters(parsed.data);
      }
    }
  }, [profile]);

  const applyFilters = useCallback(
    (next: Filters) => {
      const parsed = filtersSchema.safeParse(next);
      if (!parsed.success) return;
      setFilters(parsed.data);
      writeSavedFilters(parsed.data);
      track('filter_apply', {
        meta: {
          active: countActiveFilters(parsed.data),
          types: parsed.data.types.join(','),
          openNow: parsed.data.openNow,
          freeOnly: parsed.data.freeOnly,
        },
      });
      if (user) {
        void userApi(user)
          .updateProfile({ savedFilters: parsed.data })
          .catch(() => undefined);
      }
    },
    [user],
  );

  const clearFilters = useCallback(() => {
    setFilters(defaultFilters);
    writeSavedFilters(defaultFilters);
    if (user) {
      void userApi(user)
        .updateProfile({ savedFilters: defaultFilters })
        .catch(() => undefined);
    }
  }, [user]);

  const value = useMemo<FiltersContextValue>(
    () => ({
      filters,
      activeCount: countActiveFilters(filters),
      applyFilters,
      clearFilters,
      reset: clearFilters,
    }),
    [filters, applyFilters, clearFilters],
  );

  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useFilters(): FiltersContextValue {
  const context = useContext(FiltersContext);
  if (!context) throw new Error('useFilters must be used inside <FiltersProvider>');
  return context;
}
