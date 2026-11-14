import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Header, BottomNav } from './app-nav';
import { ScrollToTop } from '@/components/common/scroll-to-top';
import { ConsentBanner, OfflineBanner } from '@/features/pwa/consent-banner';

/** Shell for the main app screens: chrome, nav, offline/consent notices. */
export function AppShell() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        {t('app.skipToContent')}
      </a>
      <ScrollToTop />
      <OfflineBanner />
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-3 pb-28 pt-4 sm:px-4 md:pb-10"
      >
        <Outlet />
      </main>
      <BottomNav />
      <ConsentBanner />
    </div>
  );
}
