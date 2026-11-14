import { useTranslation } from 'react-i18next';
import { BarChart3, Filter, MapPin, MessageCircle, Star } from 'lucide-react';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminAnalytics } from '@/lib/api/hooks';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized } from '@/lib/utils';

/** Read-only analytics dashboard for the MVP metric set. */
export function AdminAnalyticsTab() {
  const { t } = useTranslation();
  const locale = useLocale();
  const query = useAdminAnalytics(true);

  if (query.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32 w-full rounded-card" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState title={t('common.errorTitle')} onRetry={() => void query.refetch()} />;
  }

  const data = query.data;
  if (!data) {
    return (
      <EmptyState
        icon={<BarChart3 className="size-6" aria-hidden="true" />}
        title={t('admin.analytics.empty')}
      />
    );
  }

  const totals = [
    { label: t('admin.analytics.likes'), value: data.totals.likes },
    { label: t('admin.analytics.skips'), value: data.totals.skips },
    { label: t('admin.analytics.saves'), value: data.totals.saves },
    { label: t('admin.analytics.reports'), value: data.totals.reports },
  ];

  const actions = [
    {
      label: t('admin.analytics.whatsappClicks'),
      value: data.whatsappClicks,
      icon: MessageCircle,
    },
    { label: t('admin.analytics.mapsClicks'), value: data.mapsClicks, icon: MapPin },
    { label: t('admin.analytics.filtersApplied'), value: data.filterApplications, icon: Filter },
  ];

  const maxSessions = Math.max(1, ...data.dailyActiveSessions.map((entry) => entry.sessions));
  const maxLikes = Math.max(1, ...data.topLiked.map((entry) => entry.likes));

  return (
    <div className="space-y-4">
      <section aria-labelledby="analytics-totals" className="space-y-2">
        <h2
          id="analytics-totals"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {t('admin.analytics.totals')}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {totals.map((entry) => (
            <Card key={entry.label}>
              <CardContent className="space-y-1 p-4">
                <p className="text-xs text-muted-foreground">{entry.label}</p>
                <p className="text-2xl font-bold tabular-nums">{entry.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Star className="size-4 text-primary" aria-hidden="true" />
              {t('admin.analytics.topLiked')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.topLiked.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('admin.analytics.empty')}</p>
            ) : (
              <ul className="space-y-2">
                {data.topLiked.map((entry) => (
                  <li key={entry.itemId} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium">
                        {getLocalized(entry.name, locale)}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {entry.likes}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((entry.likes / maxLikes) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" aria-hidden="true" />
              {t('admin.analytics.dailySessions')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.dailyActiveSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('admin.analytics.empty')}</p>
            ) : (
              <div
                className="flex h-40 items-end gap-1.5"
                role="img"
                aria-label={t('admin.analytics.dailySessions')}
              >
                {data.dailyActiveSessions.map((entry) => (
                  <div key={entry.date} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-md bg-primary/80"
                      style={{ height: `${Math.max(4, (entry.sessions / maxSessions) * 100)}%` }}
                      title={`${entry.date}: ${entry.sessions}`}
                    />
                    <span className="text-[10px] text-muted-foreground">{entry.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t('admin.analytics.filtersApplied')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {actions.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border p-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold tabular-nums">{value}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">{t('admin.analytics.demoNote')}</p>
    </div>
  );
}
