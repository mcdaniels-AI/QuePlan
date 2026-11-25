import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getBombonesBalance, claimMission, hasClaimedMission } from '@/lib/bombones';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useCity } from '@/hooks/use-city';
import type { Item } from '@/types';
import { toast } from 'sonner';

export function MissionsPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();

  const { data: items = [] } = useQuery({
    queryKey: ['missions', city?.id],
    queryFn: () =>
      api.getMapItems({
        cityId: city?.id ?? '',
        citySlug: city?.slug ?? '',
        filters: {
          types: ['event'],
          foodCategories: [],
          placeCategories: [],
          eventCategories: [],
          priceMin: 0,
          priceMax: 1000000,
          freeOnly: false,
          radiusKm: null,
          openNow: false,
          eventDate: 'any',
          customDateFrom: null,
          customDateTo: null,
        },
        lat: null,
        lng: null,
      }),
    enabled: Boolean(city),
  });

  const missions = useMemo(() => items.filter((item) => item.isVolunteer), [items]);
  const balance = getBombonesBalance();

  return (
    <div className="space-y-4">
      <Seo title={t('missions.title')} description={t('missions.description')} path="/missions" />
      <PageHeader
        title={t('missions.title')}
        subtitle={t('missions.subtitle')}
        action={
          <div className="flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-sm font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
            <span aria-hidden="true">🍫</span>
            {balance} $bombones
          </div>
        }
      />

      {missions.length === 0 ? (
        <EmptyState title={t('missions.emptyTitle')} description={t('missions.emptyBody')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {missions.map((mission) => (
            <MissionCard key={mission.id} mission={mission} locale={locale} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}

function MissionCard({
  mission,
  locale,
  t,
}: {
  mission: Item;
  locale: 'es' | 'en';
  t: (key: string, opts?: Record<string, unknown>) => string;
}) {
  const [claimed, setClaimed] = useState(() => hasClaimedMission(mission.id));
  const reward = mission.bombonesReward ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span aria-hidden="true">🤝</span>
          {getLocalized(mission.name, locale)}
        </CardTitle>
        <CardDescription>{getLocalized(mission.description, locale)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('missions.reward')}</span>
          <Badge
            variant="secondary"
            className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
          >
            +{reward} $bombones
          </Badge>
        </div>
        {mission.eventDetails?.startsAt && (
          <p className="text-xs text-muted-foreground">
            {t('missions.starts')}:{' '}
            {new Date(mission.eventDetails.startsAt).toLocaleString(
              locale === 'es' ? 'es-BO' : 'en-US',
            )}
          </p>
        )}
        {mission.address && <p className="text-xs text-muted-foreground">📍 {mission.address}</p>}
        <Button
          className="w-full"
          disabled={claimed || reward <= 0}
          onClick={() => {
            if (claimed) return;
            const result = claimMission(mission.id, reward);
            if (result.claimed) {
              setClaimed(true);
              toast.success(t('detail.missionReward', { amount: reward, balance: result.balance }));
            }
          }}
        >
          {claimed ? t('detail.missionClaimed') : t('detail.claimMission', { amount: reward })}
        </Button>
      </CardContent>
    </Card>
  );
}
