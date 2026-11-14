import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, WifiOff } from 'lucide-react';
import { PublicLayout } from '@/components/layout/public-layout';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

/** Route shown when the app shell is unavailable offline and nothing is cached. */
export function OfflinePage() {
  const { t } = useTranslation();
  return (
    <PublicLayout
      title={t('offline.title')}
      description={t('offline.body')}
      path="/offline"
      noIndex
    >
      <div className="mx-auto max-w-md">
        <EmptyState
          icon={<WifiOff className="size-6" aria-hidden="true" />}
          title={t('offline.title')}
          description={t('offline.body')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => window.location.reload()}>{t('offline.retry')}</Button>
              <Button asChild variant="outline">
                <Link to="/">
                  <Compass className="size-4" aria-hidden="true" />
                  {t('publicItem.openInApp')}
                </Link>
              </Button>
            </div>
          }
        />
      </div>
    </PublicLayout>
  );
}
