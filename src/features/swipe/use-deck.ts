import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, userApi } from '@/lib/api';
import { track } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import { useCity } from '@/hooks/use-city';
import { useFilters } from '@/hooks/use-filters';
import { useLocation } from '@/hooks/use-location';
import type { Item, UserActionKind } from '@/types';
import { useClearActions, useRemoveAction, useSetAction } from '@/lib/api/hooks';

export interface DeckController {
  queue: Item[];
  current: Item | null;
  upNext: Item | null;
  total: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  act: (action: UserActionKind) => Promise<Item | null>;
  undo: () => Promise<Item | null>;
  canUndo: boolean;
  resetDeck: () => Promise<void>;
  isActing: boolean;
}

/**
 * Deck state machine:
 * - the server returns a filtered/ranked deck, excluding anything already acted on;
 * - swipes advance a local queue so the UI stays instant;
 * - "undo" restores the last skipped card and deletes its action.
 */
export function useDeck(): DeckController {
  const { user, profile } = useAuth();
  const { city } = useCity();
  const { filters } = useFilters();
  const { coords } = useLocation();
  const [version, setVersion] = useState(0);
  const [queue, setQueue] = useState<Item[]>([]);
  const [skipHistory, setSkipHistory] = useState<Item[]>([]);
  const actionInFlight = useRef(false);
  const [isActing, setIsActing] = useState(false);

  const setAction = useSetAction();
  const removeAction = useRemoveAction();
  const clearActions = useClearActions();

  const tastes = profile?.tastePreferences;
  const enabled = Boolean(city) && filters.types.length > 0;

  const query = useQuery({
    queryKey: [
      'deck',
      city?.id ?? 'none',
      filters,
      coords?.lat ?? null,
      coords?.lng ?? null,
      tastes ?? null,
      version,
      user?.id ?? 'anon',
    ],
    queryFn: async () => {
      if (!city) return [];
      const actions = await userApi(user)
        .getActions()
        .catch(() => ({}));
      return api.getDeck({
        cityId: city.id,
        citySlug: city.slug,
        filters,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        excludeIds: Object.keys(actions),
        tastes,
        limit: 40,
      });
    },
    enabled,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (query.data) setQueue(query.data);
  }, [query.data]);

  const current = queue[0] ?? null;
  const upNext = queue[1] ?? null;
  const total = queue.length + skipHistory.length;

  // Warm the browser cache for the next two cards.
  useEffect(() => {
    if (!upNext) return;
    const image = upNext.images[0]?.url;
    if (image) {
      const preload = new Image();
      preload.src = image;
    }
  }, [upNext]);

  const act = useCallback(
    async (action: UserActionKind): Promise<Item | null> => {
      const item = queue[0];
      if (!item || actionInFlight.current) return null;
      actionInFlight.current = true;
      setIsActing(true);
      setQueue((previous) => previous.slice(1));
      if (action === 'skip') {
        setSkipHistory((previous) => [item, ...previous].slice(0, 20));
      }
      const eventName =
        action === 'like' ? 'swipe_like' : action === 'save' ? 'save' : 'swipe_skip';
      try {
        await setAction.mutateAsync({
          itemId: item.id,
          action,
          eventName,
          cityId: city?.id ?? null,
        });
      } catch {
        // Restore the card if persistence failed so the action is not lost silently.
        setQueue((previous) => [item, ...previous]);
        if (action === 'skip')
          setSkipHistory((previous) => previous.filter((entry) => entry.id !== item.id));
        throw new Error('ACTION_FAILED');
      } finally {
        actionInFlight.current = false;
        setIsActing(false);
      }
      return item;
    },
    [city?.id, queue, setAction],
  );

  const undo = useCallback(async (): Promise<Item | null> => {
    const item = skipHistory[0];
    if (!item) return null;
    setSkipHistory((previous) => previous.slice(1));
    setQueue((previous) => [item, ...previous]);
    try {
      await removeAction.mutateAsync(item.id);
    } catch {
      setQueue((previous) => previous.filter((entry) => entry.id !== item.id));
      throw new Error('UNDO_FAILED');
    }
    return item;
  }, [removeAction, skipHistory]);

  const resetDeck = useCallback(async () => {
    await clearActions.mutateAsync('skip');
    setSkipHistory([]);
    setQueue([]);
    setVersion((value) => value + 1);
    track('deck_reset', { cityId: city?.id ?? null });
  }, [city?.id, clearActions]);

  const refetch = useCallback(() => {
    void query.refetch();
  }, [query]);

  return useMemo(
    () => ({
      queue,
      current,
      upNext,
      total,
      isLoading: enabled && query.isLoading,
      isError: enabled && query.isError,
      refetch,
      act,
      undo,
      canUndo: skipHistory.length > 0,
      resetDeck,
      isActing,
    }),
    [
      queue,
      current,
      upNext,
      total,
      enabled,
      query.isLoading,
      query.isError,
      refetch,
      act,
      undo,
      skipHistory.length,
      resetDeck,
      isActing,
    ],
  );
}
