import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, isApiError, userApi } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import type { ActionMap, AnalyticsEventName, City, Item, UserActionKind } from '@/types';
import { track } from '@/lib/api';

export const queryKeys = {
  actions: (userId: string | null) => ['actions', userId] as const,
  itemsByIds: (ids: string[]) => ['items', 'by-ids', [...ids].sort()] as const,
  itemBySlug: (slug: string) => ['item', 'slug', slug] as const,
  categories: ['categories'] as const,
  adminItems: ['admin', 'items'] as const,
  reports: ['admin', 'reports'] as const,
  candidates: ['admin', 'candidates'] as const,
  analytics: ['admin', 'analytics'] as const,
  flags: ['feature-flags'] as const,
  sources: ['admin', 'sources'] as const,
  leads: ['admin', 'leads'] as const,
};

export function useActions() {
  const { user } = useAuth();
  return useQuery<ActionMap>({
    queryKey: queryKeys.actions(user?.id ?? null),
    queryFn: () => userApi(user).getActions(),
    staleTime: 15_000,
  });
}

interface ActionVariables {
  itemId: string;
  action: UserActionKind;
  eventName?: AnalyticsEventName;
  cityId?: string | null;
}

export function useSetAction() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = queryKeys.actions(user?.id ?? null);

  return useMutation({
    mutationFn: ({ itemId, action }: ActionVariables) => userApi(user).setAction(itemId, action),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ActionMap>(key) ?? {};
      queryClient.setQueryData<ActionMap>(key, {
        ...previous,
        [variables.itemId]: {
          itemId: variables.itemId,
          action: variables.action,
          createdAt: new Date().toISOString(),
        },
      });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (_data, variables) => {
      if (variables.eventName) {
        track(variables.eventName, { itemId: variables.itemId, cityId: variables.cityId });
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
}

export function useRemoveAction() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = queryKeys.actions(user?.id ?? null);

  return useMutation({
    mutationFn: (itemId: string) => userApi(user).removeAction(itemId),
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ActionMap>(key) ?? {};
      const next = { ...previous };
      delete next[itemId];
      queryClient.setQueryData<ActionMap>(key, next);
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
}

export function useClearActions() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action?: UserActionKind) => userApi(user).clearActions(action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
}

export function useItemsByIds(ids: string[]) {
  return useQuery<Item[]>({
    queryKey: queryKeys.itemsByIds(ids),
    queryFn: () => api.getItemsByIds(ids),
    enabled: ids.length > 0,
    staleTime: 2 * 60 * 1000,
  });
}

export function useItemBySlug(slug: string | undefined) {
  return useQuery<Item | null>({
    queryKey: queryKeys.itemBySlug(slug ?? ''),
    queryFn: () => api.getItemBySlug(slug ?? ''),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => api.getCategories(),
    staleTime: 60 * 60 * 1000,
  });
}

export function useAdminItems(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.adminItems,
    queryFn: () => api.adminListItems(),
    enabled,
  });
}

export function useReports(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.reports, queryFn: () => api.getReports(), enabled });
}

export function useAdminAnalytics(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.analytics,
    queryFn: () => api.getAdminAnalytics(),
    enabled,
  });
}

export function useCandidates(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.candidates, queryFn: () => api.getCandidates(), enabled });
}

export function useEventSources(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.sources, queryFn: () => api.getEventSources(), enabled });
}

export function useBusinessLeads(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.leads, queryFn: () => api.getBusinessLeads(), enabled });
}

export function useUpdateReportStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Parameters<typeof api.updateReportStatus>[1];
    }) => api.updateReportStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
    },
  });
}

export function useReviewCandidate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.reviewCandidate(id, decision),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.candidates });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminItems });
    },
  });
}

export function useSaveItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.saveItem>[0]) => api.saveItem(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminItems });
    },
  });
}

export function useArchiveItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.archiveItem(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminItems });
    },
  });
}

export function useVerifyItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.verifyItem(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminItems });
    },
  });
}

export function useFeatureItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) => api.featureItem(id, days),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminItems });
    },
  });
}

export function useFeatureFlags() {
  return useQuery({ queryKey: queryKeys.flags, queryFn: () => api.getFeatureFlags() });
}

export function useSetFeatureFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      value,
    }: {
      key: 'sponsoredEnabled' | 'analyticsEnabled';
      value: boolean;
    }) => api.setFeatureFlag(key, value),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.flags });
    },
  });
}

export function useCitiesQuery() {
  return useQuery<City[]>({
    queryKey: ['cities'],
    queryFn: () => api.getCities(),
    staleTime: 60 * 60 * 1000,
  });
}

/** Human-readable error message for API failures, without leaking internals. */
export function describeError(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    if (error.code === 'rate_limited') return 'rate_limited';
    if (error.code === 'auth_required') return 'auth_required';
  }
  return fallback;
}
