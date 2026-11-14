import { useTranslation } from 'react-i18next';
import { Check, Flag, X } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useReports, useUpdateReportStatus } from '@/lib/api/hooks';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { formatDate } from '@/lib/utils';

export function AdminReportsTab() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const query = useReports(true);
  const updateStatus = useUpdateReportStatus();

  const setStatus = (id: string, status: 'resolved' | 'dismissed' | 'reviewing') => {
    updateStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(
            status === 'resolved' ? t('admin.reportResolved') : t('admin.reportDismissed'),
          ),
        onError: () => toast.error(t('errors.generic')),
      },
    );
  };

  const reports = query.data ?? [];

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-card" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState title={t('common.errorTitle')} onRetry={() => void query.refetch()} />;
  }

  if (reports.length === 0) {
    return (
      <EmptyState
        icon={<Flag className="size-6" aria-hidden="true" />}
        title={t('admin.noReports')}
      />
    );
  }

  return (
    <ul className="space-y-2">
      {reports.map((report) => (
        <li key={report.id} className="space-y-2 rounded-card border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={report.status === 'open' ? 'warning' : 'secondary'}>
              {t(`admin.reportStatuses.${report.status}`)}
            </Badge>
            <span className="text-sm font-semibold">{t(`report.reasons.${report.reason}`)}</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {formatDate(report.createdAt, locale, city?.timezone ?? 'America/La_Paz', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>

          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            <div className="flex gap-1">
              <dt className="text-muted-foreground">{t('admin.reportItem')}:</dt>
              <dd className="font-medium">{report.itemName ?? report.itemId}</dd>
            </div>
            {report.note && (
              <div className="flex gap-1 sm:col-span-2">
                <dt className="text-muted-foreground">{t('admin.reportNote')}:</dt>
                <dd className="text-pretty">{report.note}</dd>
              </div>
            )}
          </dl>

          {report.status !== 'resolved' && report.status !== 'dismissed' && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => setStatus(report.id, 'resolved')}>
                <Check className="size-4" aria-hidden="true" />
                {t('admin.resolve')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setStatus(report.id, 'dismissed')}>
                <X className="size-4" aria-hidden="true" />
                {t('admin.dismiss')}
              </Button>
              {report.status === 'open' && (
                <Button size="sm" variant="ghost" onClick={() => setStatus(report.id, 'reviewing')}>
                  {t('admin.reportStatuses.reviewing')}
                </Button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
