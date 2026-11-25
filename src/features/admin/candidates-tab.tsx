import { useTranslation } from 'react-i18next';
import { Check, Inbox, Link2, X } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCandidates, useReviewCandidate } from '@/lib/api/hooks';
import { useAuth } from '@/features/auth/auth-context';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { formatDate } from '@/lib/utils';

export function AdminCandidatesTab() {
  const { t } = useTranslation();
  const { isFullAdmin } = useAuth();
  const locale = useLocale();
  const { city } = useCity();
  const query = useCandidates(true);
  const review = useReviewCandidate();

  const decide = (id: string, decision: 'approve' | 'reject') => {
    review.mutate(
      { id, decision },
      {
        onSuccess: () =>
          toast.success(decision === 'approve' ? t('admin.approved') : t('admin.rejected')),
        onError: () => toast.error(t('errors.generic')),
      },
    );
  };

  const candidates = query.data ?? [];

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32 w-full rounded-card" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return <ErrorState title={t('common.errorTitle')} onRetry={() => void query.refetch()} />;
  }

  if (candidates.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="size-6" aria-hidden="true" />}
        title={t('admin.noCandidates')}
      />
    );
  }

  return (
    <ul className="space-y-2">
      {candidates.map((candidate) => (
        <li key={candidate.id} className="space-y-2 rounded-card border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{candidate.data.name}</span>
            <Badge variant="secondary">{t(`types.${candidate.data.type}`)}</Badge>
            <Badge variant="outline" className="capitalize">
              {candidate.source.replace('_', ' ')}
            </Badge>
            {candidate.dedupeStatus !== 'new' && (
              <Badge variant={candidate.dedupeStatus === 'duplicate' ? 'destructive' : 'warning'}>
                {candidate.dedupeStatus === 'duplicate'
                  ? t('admin.duplicate')
                  : t('admin.possibleDuplicate')}
              </Badge>
            )}
            <Badge
              variant={
                candidate.status === 'approved'
                  ? 'success'
                  : candidate.status === 'rejected'
                    ? 'destructive'
                    : 'warning'
              }
            >
              {t(`admin.reportStatuses.${candidate.status === 'pending' ? 'open' : 'resolved'}`)}
            </Badge>
            <span className="ml-auto text-xs text-muted-foreground">
              {formatDate(candidate.createdAt, locale, city?.timezone ?? 'America/La_Paz')}
            </span>
          </div>

          <div className="space-y-1 text-sm text-muted-foreground">
            {candidate.data.description && (
              <p className="line-clamp-2 text-pretty">{candidate.data.description}</p>
            )}
            {candidate.data.address && <p>{candidate.data.address}</p>}
            {candidate.sourceRef && (
              <p className="flex items-center gap-1 truncate">
                <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
                {candidate.sourceRef}
              </p>
            )}
            {candidate.matchedItemId && (
              <p>
                {t('admin.matchedItem')}: {candidate.matchedItemId}
              </p>
            )}
          </div>

          {candidate.status === 'pending' && isFullAdmin && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                onClick={() => decide(candidate.id, 'approve')}
                disabled={review.isPending}
              >
                <Check className="size-4" aria-hidden="true" />
                {t('admin.approve')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => decide(candidate.id, 'reject')}
                disabled={review.isPending}
              >
                <X className="size-4" aria-hidden="true" />
                {t('admin.reject')}
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
