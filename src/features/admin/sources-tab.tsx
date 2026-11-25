import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Building2,
  CalendarClock,
  ExternalLink,
  Instagram,
  Link2,
  Loader2,
  Send,
  Sparkles,
  ToggleRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/states';
import {
  queryKeys,
  useBusinessLeads,
  useEventSources,
  useFeatureFlags,
  useSetFeatureFlag,
} from '@/lib/api/hooks';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { formatDate, getLocalized, isProbablyUrl } from '@/lib/utils';

const captionSchema = z.object({
  sourceUrl: z
    .string()
    .trim()
    .refine((value) => isProbablyUrl(value)),
  caption: z.string().trim().min(20),
});

type CaptionValues = z.infer<typeof captionSchema>;

/** Data sources, human-review ingestion, business leads and feature flags. */
export function AdminSourcesTab() {
  const { t } = useTranslation();
  const { isFullAdmin } = useAuth();
  const locale = useLocale();
  const { city } = useCity();
  const queryClient = useQueryClient();
  const sourcesQuery = useEventSources(true);
  const leadsQuery = useBusinessLeads(true);
  const flagsQuery = useFeatureFlags();
  const setFlag = useSetFeatureFlag();
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<CaptionValues>({
    resolver: zodResolver(captionSchema),
    defaultValues: { sourceUrl: '', caption: '' },
  });

  const captionMutation = useMutation({
    mutationFn: (values: CaptionValues) =>
      api.createCandidateFromCaption({
        caption: values.caption,
        sourceUrl: values.sourceUrl,
        cityId: city?.id ?? 'city-cochabamba',
        source: 'instagram',
      }),
    onSuccess: () => {
      toast.success(t('admin.sources.instagramSuccess'));
      form.reset({ sourceUrl: '', caption: '' });
      void queryClient.invalidateQueries({ queryKey: queryKeys.candidates });
    },
    onError: () => toast.error(t('admin.sources.instagramError')),
  });

  const onSubmit = form.handleSubmit((values) => {
    setSubmitting(true);
    captionMutation.mutate(values, { onSettled: () => setSubmitting(false) });
  });

  const flags = flagsQuery.data;
  const sources = sourcesQuery.data ?? [];
  const leads = leadsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-4 text-primary" aria-hidden="true" />
            {t('admin.sources.eventSources')}
          </CardTitle>
          <CardDescription>{t('admin.sources.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {sourcesQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : sources.length === 0 ? (
            <EmptyState title={t('admin.sources.cloudOnly')} />
          ) : (
            <ul className="divide-y">
              {sources.map((source) => (
                <li key={source.id} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                    {source.type === 'instagram' ? (
                      <Instagram className="size-4" aria-hidden="true" />
                    ) : (
                      <Link2 className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{source.name}</p>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex max-w-full items-center gap-1 truncate text-xs text-muted-foreground hover:text-primary"
                    >
                      {source.url}
                      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                  <Badge variant={source.isActive ? 'success' : 'secondary'}>
                    {source.isActive ? t('common.active') : t('common.inactive')}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {t('admin.sources.lastRun')}:{' '}
                    {source.lastRunAt
                      ? formatDate(source.lastRunAt, locale, city?.timezone ?? 'America/La_Paz', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : t('admin.sources.never')}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
            {t('admin.sources.runHint')}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="size-4 text-primary" aria-hidden="true" />
            {t('admin.sources.instagramTitle')}
          </CardTitle>
          <CardDescription>{t('admin.sources.instagramDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" noValidate onSubmit={onSubmit}>
            <div className="space-y-1.5">
              <Label htmlFor="caption-url">{t('admin.sources.instagramUrl')}</Label>
              <Input
                id="caption-url"
                inputMode="url"
                placeholder="https://instagram.com/p/..."
                aria-invalid={Boolean(form.formState.errors.sourceUrl)}
                {...form.register('sourceUrl')}
              />
              {form.formState.errors.sourceUrl && (
                <p className="text-xs text-destructive" role="alert">
                  {t('admin.form.validationError')}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="caption-text">{t('admin.sources.instagramCaption')}</Label>
              <Textarea
                id="caption-text"
                rows={4}
                aria-invalid={Boolean(form.formState.errors.caption)}
                {...form.register('caption')}
              />
              {form.formState.errors.caption && (
                <p className="text-xs text-destructive" role="alert">
                  {t('admin.form.validationError')}
                </p>
              )}
            </div>
            <Button type="submit" disabled={submitting || captionMutation.isPending}>
              {submitting || captionMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              {t('admin.sources.instagramSubmit')}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-primary" aria-hidden="true" />
            {t('admin.sources.leads')}
          </CardTitle>
          <CardDescription>{t('admin.sources.leadsDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          {leadsQuery.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : leads.length === 0 ? (
            <EmptyState title={t('admin.noLeads')} />
          ) : (
            <ul className="divide-y">
              {leads.map((lead) => (
                <li key={lead.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{lead.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {lead.whatsapp} · {lead.socialUrl}
                    </p>
                  </div>
                  <Badge variant={lead.status === 'new' ? 'warning' : 'secondary'}>
                    {t(`admin.sources.leadStatuses.${lead.status}`)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(lead.createdAt, locale, city?.timezone ?? 'America/La_Paz')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {isFullAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ToggleRight className="size-4 text-primary" aria-hidden="true" />
              {t('admin.sources.featureFlags')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {flagsQuery.isLoading || !flags ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      <Sparkles className="size-3.5 text-warning" aria-hidden="true" />
                      {t('admin.sources.sponsored')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('admin.sources.sponsoredHint')}
                    </p>
                  </div>
                  <Switch
                    checked={flags.sponsoredEnabled}
                    aria-label={t('admin.sources.sponsored')}
                    onCheckedChange={(value) =>
                      setFlag.mutate(
                        { key: 'sponsoredEnabled', value },
                        {
                          onSuccess: () => toast.success(t('admin.sources.flagsSaved')),
                          onError: () => toast.error(t('errors.generic')),
                        },
                      )
                    }
                  />
                </div>
                <div className="flex items-start justify-between gap-3 border-t pt-3">
                  <div>
                    <p className="text-sm font-medium">{t('admin.analytics.totals')}</p>
                    <p className="text-xs text-muted-foreground">
                      {getLocalized(city?.name ?? { es: 'Cochabamba' }, locale)}
                    </p>
                  </div>
                  <Switch
                    checked={flags.analyticsEnabled}
                    aria-label={t('admin.analytics.totals')}
                    onCheckedChange={(value) =>
                      setFlag.mutate(
                        { key: 'analyticsEnabled', value },
                        {
                          onSuccess: () => toast.success(t('admin.sources.flagsSaved')),
                          onError: () => toast.error(t('errors.generic')),
                        },
                      )
                    }
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
