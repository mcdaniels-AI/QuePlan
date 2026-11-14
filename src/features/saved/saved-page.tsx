import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bookmark, Heart, LogIn, MapPin, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { SafeImage } from '@/components/common/safe-image';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useActions,
  useClearActions,
  useItemsByIds,
  useRemoveAction,
  useSetAction,
} from '@/lib/api/hooks';
import { useAuth } from '@/features/auth/auth-context';
import { useAuthDialog } from '@/features/auth/auth-dialog';
import { useDetail } from '@/features/item-detail/detail-context';
import { useLocale } from '@/features/i18n/use-locale';
import { formatDistance, formatPriceRange, getLocalized } from '@/lib/utils';
import type { Item, UserActionKind } from '@/types';

const TABS: { key: UserActionKind; icon: typeof Heart }[] = [
  { key: 'like', icon: Heart },
  { key: 'save', icon: Bookmark },
  { key: 'skip', icon: X },
];

/** Liked / saved-for-later / skipped lists with per-tab recovery actions. */
export function SavedPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const authDialog = useAuthDialog();
  const { data: actions = {}, isLoading: actionsLoading, isError } = useActions();
  const allIds = useMemo(() => Object.keys(actions), [actions]);
  const itemsQuery = useItemsByIds(allIds);
  const removeAction = useRemoveAction();
  const setAction = useSetAction();
  const clearActions = useClearActions();
  const [clearTarget, setClearTarget] = useState<UserActionKind | null>(null);

  const itemsById = useMemo(() => {
    const map = new Map<string, Item>();
    for (const item of itemsQuery.data ?? []) map.set(item.id, item);
    return map;
  }, [itemsQuery.data]);

  const lists = useMemo(() => {
    const result: Record<UserActionKind, Item[]> = { like: [], save: [], skip: [] };
    const sorted = Object.values(actions).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    for (const action of sorted) {
      const item = itemsById.get(action.itemId);
      if (item) result[action.action].push(item);
    }
    return result;
  }, [actions, itemsById]);

  const remove = (item: Item) => {
    removeAction.mutate(item.id, {
      onSuccess: () => toast.success(t('saved.removed')),
      onError: () => toast.error(t('errors.generic')),
    });
  };

  const moveToLiked = (item: Item) => {
    setAction.mutate(
      { itemId: item.id, action: 'like', eventName: 'swipe_like', cityId: item.cityId },
      {
        onSuccess: () => toast.success(t('saved.moved')),
        onError: () => toast.error(t('errors.generic')),
      },
    );
  };

  const clear = async () => {
    if (!clearTarget) return;
    try {
      await clearActions.mutateAsync(clearTarget);
      toast.success(t('saved.removed'));
    } catch {
      toast.error(t('errors.generic'));
    } finally {
      setClearTarget(null);
    }
  };

  const loading = actionsLoading || (allIds.length > 0 && itemsQuery.isLoading);

  return (
    <div className="space-y-5">
      <Seo title={t('seo.savedTitle')} description={t('seo.savedDescription')} path="/saved" />
      <PageHeader title={t('saved.title')} subtitle={t('saved.subtitle')} />

      {!user && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/20 bg-primary/5 p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold">{t('saved.signInTitle')}</p>
            <p className="text-xs text-muted-foreground">{t('saved.anonymousNote')}</p>
          </div>
          <Button size="sm" onClick={authDialog.open}>
            <LogIn className="size-4" aria-hidden="true" />
            {t('saved.signInCta')}
          </Button>
        </div>
      )}

      {isError ? (
        <ErrorState title={t('errors.saved')} onRetry={() => void itemsQuery.refetch()} />
      ) : (
        <Tabs defaultValue="like">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList>
              {TABS.map(({ key, icon: Icon }) => (
                <TabsTrigger key={key} value={key} className="gap-1.5">
                  <Icon className="size-3.5" aria-hidden="true" />
                  {t(`saved.tabs.${key}`)}
                  <span className="rounded-full bg-background/70 px-1.5 text-[10px] tabular-nums">
                    {lists[key].length}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {TABS.map(({ key }) => (
            <TabsContent key={key} value={key}>
              {loading ? (
                <SavedSkeleton />
              ) : lists[key].length === 0 ? (
                <EmptyState
                  icon={
                    key === 'like' ? (
                      <Heart className="size-6" aria-hidden="true" />
                    ) : key === 'save' ? (
                      <Bookmark className="size-6" aria-hidden="true" />
                    ) : (
                      <X className="size-6" aria-hidden="true" />
                    )
                  }
                  title={t(
                    `saved.empty${key === 'like' ? 'Liked' : key === 'save' ? 'Saved' : 'Skipped'}Title`,
                  )}
                  description={t(
                    `saved.empty${key === 'like' ? 'Liked' : key === 'save' ? 'Saved' : 'Skipped'}Body`,
                  )}
                  action={
                    <Button asChild>
                      <Link to="/">{t('saved.goSwipe')}</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{t('saved.count', { count: lists[key].length })}</span>
                    <Button variant="ghost" size="sm" onClick={() => setClearTarget(key)}>
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {t('saved.clear')}
                    </Button>
                  </div>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {lists[key].map((item) => (
                      <li key={item.id}>
                        <SavedCard
                          item={item}
                          tab={key}
                          onRemove={() => remove(item)}
                          onLike={() => moveToLiked(item)}
                          onUndo={() => remove(item)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}

      <Dialog
        open={clearTarget !== null}
        onOpenChange={(open) => (open ? undefined : setClearTarget(null))}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('saved.clear')}</DialogTitle>
            <DialogDescription>{t('saved.clearConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={() => void clear()}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SavedCard({
  item,
  tab,
  onRemove,
  onLike,
  onUndo,
}: {
  item: Item;
  tab: UserActionKind;
  onRemove: () => void;
  onLike: () => void;
  onUndo: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { openDetail } = useDetail();
  const cover = item.images.find((image) => image.isCover) ?? item.images[0];
  const name = getLocalized(item.name, locale);
  const price = formatPriceRange(item, locale);

  return (
    <article className="group overflow-hidden rounded-card border bg-card shadow-soft transition-shadow hover:shadow-card">
      <button
        type="button"
        className="relative block aspect-[4/3] w-full overflow-hidden text-left"
        onClick={() => openDetail(item)}
        aria-label={`${t('saved.open')}: ${name}`}
      >
        <SafeImage
          src={cover?.url}
          alt={cover?.alt ?? name}
          wrapperClassName="size-full"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
          fallbackLabel={name}
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 90vw"
        />
        <span className="absolute left-2 top-2">
          <Badge variant="glass">{t(`types.${item.type}`)}</Badge>
        </span>
      </button>
      <div className="space-y-2 p-3">
        <div>
          <h3 className="line-clamp-1 font-semibold">{name}</h3>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {item.categories[0] && <span>{getLocalized(item.categories[0].name, locale)}</span>}
            {price && <span>{price}</span>}
            {item.distanceKm != null && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" aria-hidden="true" />
                {formatDistance(item.distanceKm, locale)}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2.5 text-xs"
            onClick={() => openDetail(item)}
          >
            {t('saved.open')}
          </Button>
          {tab === 'save' && (
            <Button size="sm" variant="ghost" className="h-8 px-2.5 text-xs" onClick={onLike}>
              <Heart className="size-3.5" aria-hidden="true" />
              {t('saved.moveToLiked')}
            </Button>
          )}
          {tab === 'skip' && (
            <Button size="sm" variant="ghost" className="h-8 px-2.5 text-xs" onClick={onUndo}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t('saved.undoSkip')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            aria-label={`${t('saved.remove')}: ${name}`}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </article>
  );
}

function SavedSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="overflow-hidden rounded-card border bg-card">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-8 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
