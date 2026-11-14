import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, MapPinOff } from 'lucide-react';
import { PublicLayout } from '@/components/layout/public-layout';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

/** 404 for unknown routes. */
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <PublicLayout title={t('notFound.title')} description={t('notFound.body')} path="/404" noIndex>
      <div className="mx-auto max-w-md">
        <EmptyState
          icon={<MapPinOff className="size-6" aria-hidden="true" />}
          title={t('notFound.title')}
          description={t('notFound.body')}
          action={
            <Button asChild>
              <Link to="/">
                <Compass className="size-4" aria-hidden="true" />
                {t('notFound.home')}
              </Link>
            </Button>
          }
        />
      </div>
    </PublicLayout>
  );
}
