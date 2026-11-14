import { useTranslation } from 'react-i18next';
import { ScrollText } from 'lucide-react';
import { PublicLayout } from '@/components/layout/public-layout';
import { useLocale } from '@/features/i18n/use-locale';
import { env } from '@/lib/env';
import { formatDate } from '@/lib/utils';

type LegalKind = 'privacy' | 'terms' | 'cookies';

const UPDATED_AT = '2026-11-13';

/** Privacy, terms and cookies share one accessible document layout. */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t(`legal.${kind}Title`);
  const intro = t(`legal.${kind}Intro`);
  const sections: string[] =
    kind === 'privacy'
      ? [
          t('legal.privacyData'),
          t('legal.privacyUse'),
          t('legal.privacySharing'),
          t('legal.privacyRetention'),
          t('legal.privacyRights'),
          t('legal.privacyContact', { email: env.supportEmail }),
        ]
      : kind === 'terms'
        ? [
            t('legal.termsUse'),
            t('legal.termsContent'),
            t('legal.termsAccounts'),
            t('legal.termsLiability'),
            t('legal.termsChanges'),
            t('legal.termsContact', { email: env.supportEmail }),
          ]
        : [
            t('legal.cookiesEssential'),
            t('legal.cookiesAnalytics'),
            t('legal.cookiesControl'),
            t('legal.cookiesContact', { email: env.supportEmail }),
          ];

  return (
    <PublicLayout title={title} description={intro} path={`/${kind}`}>
      <article className="space-y-6">
        <header className="space-y-2 border-b pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ScrollText className="size-3.5" aria-hidden="true" />
            QuePlan
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="text-sm text-muted-foreground">{intro}</p>
          <p className="text-xs text-muted-foreground">
            {t('legal.lastUpdated', { date: formatDate(UPDATED_AT, locale, 'America/La_Paz') })}
          </p>
        </header>

        <p className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning-foreground dark:text-warning">
          {t('legal.disclaimer')}
        </p>

        <div className="space-y-4">
          {sections.map((paragraph, index) => (
            <p key={index} className="text-sm leading-relaxed text-muted-foreground">
              {paragraph}
            </p>
          ))}
        </div>
      </article>
    </PublicLayout>
  );
}
