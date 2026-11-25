import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/layout/app-shell';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { Spinner } from '@/components/ui/spinner';
import { AuthProvider } from '@/features/auth/auth-context';
import { AuthDialogProvider } from '@/features/auth/auth-dialog';
import { CityProvider } from '@/hooks/use-city';
import { FiltersProvider } from '@/hooks/use-filters';
import { LocationProvider } from '@/hooks/use-location';
import { ThemeProvider, useTheme } from '@/hooks/use-theme';
import { DetailProvider } from '@/features/item-detail/detail-context';
import { DetailSheet } from '@/features/item-detail/detail-sheet';
import { FiltersSheetProvider } from '@/features/filters/filters-sheet-context';
import { FiltersSheet } from '@/features/filters/filters-sheet';
import { PwaProvider } from '@/features/pwa/pwa-context';
import { ProfileLanguageSync } from '@/features/i18n/profile-language-sync';

const SwipePage = lazy(() =>
  import('@/features/swipe/swipe-page').then((m) => ({ default: m.SwipePage })),
);
const SavedPage = lazy(() =>
  import('@/features/saved/saved-page').then((m) => ({ default: m.SavedPage })),
);
const MapPage = lazy(() => import('@/features/map/map-page').then((m) => ({ default: m.MapPage })));
const ProfilePage = lazy(() =>
  import('@/features/profile/profile-page').then((m) => ({ default: m.ProfilePage })),
);
const MissionsPage = lazy(() =>
  import('@/features/missions/missions-page').then((m) => ({ default: m.MissionsPage })),
);
const AdminPage = lazy(() =>
  import('@/features/admin/admin-page').then((m) => ({ default: m.AdminPage })),
);
const PublicItemPage = lazy(() =>
  import('@/features/public/public-item-page').then((m) => ({ default: m.PublicItemPage })),
);
const BusinessPage = lazy(() =>
  import('@/features/business/business-page').then((m) => ({ default: m.BusinessPage })),
);
const LegalPage = lazy(() =>
  import('@/features/public/legal-page').then((m) => ({ default: m.LegalPage })),
);
const OfflinePage = lazy(() =>
  import('@/features/public/offline-page').then((m) => ({ default: m.OfflinePage })),
);
const NotFoundPage = lazy(() =>
  import('@/features/public/not-found-page').then((m) => ({ default: m.NotFoundPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div
      className="flex min-h-[60dvh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <Spinner className="size-7" />
    </div>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-center"
      richColors
      closeButton
      theme={resolvedTheme}
      toastOptions={{ className: 'font-sans' }}
    />
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<SwipePage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="missions" element={<MissionsPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
        <Route path="p/:slug" element={<PublicItemPage />} />
        <Route path="for-businesses" element={<BusinessPage />} />
        <Route path="privacy" element={<LegalPage kind="privacy" />} />
        <Route path="terms" element={<LegalPage kind="terms" />} />
        <Route path="cookies" element={<LegalPage kind="cookies" />} />
        <Route path="offline" element={<OfflinePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

/** Application root: providers, chrome and routes. */
export function App() {
  return (
    <ErrorBoundary>
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider>
              <ThemeProvider>
                <PwaProvider>
                  <CityProvider>
                    <LocationProvider>
                      <FiltersProvider>
                        <FiltersSheetProvider>
                          <DetailProvider>
                            <AuthDialogProvider>
                              <ProfileLanguageSync />
                              <AppRoutes />
                              <DetailSheet />
                              <FiltersSheet />
                              <ThemedToaster />
                            </AuthDialogProvider>
                          </DetailProvider>
                        </FiltersSheetProvider>
                      </FiltersProvider>
                    </LocationProvider>
                  </CityProvider>
                </PwaProvider>
              </ThemeProvider>
            </AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </HelmetProvider>
    </ErrorBoundary>
  );
}
