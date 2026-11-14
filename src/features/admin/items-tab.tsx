import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, CheckCircle2, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, ErrorState } from '@/components/common/states';
import { SafeImage } from '@/components/common/safe-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAdminItems, useArchiveItem, useFeatureItem, useVerifyItem } from '@/lib/api/hooks';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { formatDate, getLocalized } from '@/lib/utils';
import { itemStatuses, itemTypes, type Item, type ItemStatus, type ItemType } from '@/types';
import { ItemFormDialog } from './item-form';

export function AdminItemsTab() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { city } = useCity();
  const query = useAdminItems(true);
  const archiveItem = useArchiveItem();
  const verifyItem = useVerifyItem();
  const featureItem = useFeatureItem();

  const [search, setSearch] = useState('');
  const [type, setType] = useState<ItemType | 'all'>('all');
  const [status, setStatus] = useState<ItemStatus | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);

  const items = useMemo(() => query.data ?? [], [query.data]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (type !== 'all' && item.type !== type) return false;
      if (status !== 'all' && item.status !== status) return false;
      if (!term) return true;
      return (
        item.name.es.toLowerCase().includes(term) ||
        item.name.en?.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term)
      );
    });
  }, [items, search, status, type]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: Item) => {
    setEditing(item);
    setFormOpen(true);
  };

  const archive = (item: Item) => {
    archiveItem.mutate(item.id, {
      onSuccess: () => toast.success(t('admin.archived')),
      onError: () => toast.error(t('errors.generic')),
    });
  };

  const verify = (item: Item) => {
    verifyItem.mutate(item.id, {
      onSuccess: () => toast.success(t('admin.verifiedToast')),
      onError: () => toast.error(t('errors.generic')),
    });
  };

  const feature = (item: Item) => {
    featureItem.mutate(
      { id: item.id, days: 7 },
      {
        onSuccess: () => toast.success(t('admin.featured')),
        onError: () => toast.error(t('errors.generic')),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="pl-9"
            aria-label={t('admin.searchPlaceholder')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={type} onValueChange={(value) => setType(value as ItemType | 'all')}>
            <SelectTrigger className="w-40" aria-label={t('admin.filterType')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.allTypes')}</SelectItem>
              {itemTypes.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`types.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => setStatus(value as ItemStatus | 'all')}>
            <SelectTrigger className="w-40" aria-label={t('admin.filterStatus')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.allStatuses')}</SelectItem>
              {itemStatuses.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`admin.statuses.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={openCreate}>
            <Plus className="size-4" aria-hidden="true" />
            {t('admin.newItem')}
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{t('admin.itemsCount', { count: filtered.length })}</span>
        <span>{t('admin.demoBanner')}</span>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-card" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState title={t('common.errorTitle')} onRetry={() => void query.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('admin.noItems')}
          action={<Button onClick={openCreate}>{t('admin.newItem')}</Button>}
        />
      ) : (
        <ul className="space-y-2">
          {filtered.map((item) => {
            const cover = item.images.find((image) => image.isCover) ?? item.images[0];
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-card border bg-card p-3 sm:flex-row sm:items-center"
              >
                <SafeImage
                  src={cover?.url}
                  alt={cover?.alt ?? item.name.es}
                  wrapperClassName="h-16 w-16 shrink-0 rounded-xl"
                  fallbackLabel={item.name.es}
                  sizes="64px"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate font-semibold">{getLocalized(item.name, locale)}</p>
                    <Badge variant="secondary">{t(`types.${item.type}`)}</Badge>
                    <Badge variant={item.status === 'published' ? 'success' : 'secondary'}>
                      {t(`admin.statuses.${item.status}`)}
                    </Badge>
                    {item.isFeatured && <Badge variant="warning">{t('admin.featured')}</Badge>}
                    {item.sourceName === 'seed' && <Badge variant="outline">seed</Badge>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    /{item.slug} ·{' '}
                    {formatDate(item.updatedAt, locale, city?.timezone ?? 'America/La_Paz')}
                    {item.categories[0]
                      ? ` · ${getLocalized(item.categories[0].name, locale)}`
                      : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.verifiedAt
                      ? t('detail.lastVerified', {
                          date: formatDate(
                            item.verifiedAt,
                            locale,
                            city?.timezone ?? 'America/La_Paz',
                          ),
                        })
                      : t('detail.neverVerified')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                    <Pencil className="size-3.5" aria-hidden="true" />
                    {t('common.edit')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => verify(item)}
                    title={t('admin.verifyNow')}
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('common.verified')}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => feature(item)}
                    title={t('admin.featureDays', { days: 7 })}
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('admin.feature')}</span>
                  </Button>
                  {item.status !== 'archived' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => archive(item)}
                      title={t('admin.archive')}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{t('admin.archive')}</span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ItemFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        item={editing}
        city={city ? { lat: city.lat, lng: city.lng } : undefined}
      />

      {!query.isLoading && items.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <BadgeCheck className="size-3.5" aria-hidden="true" />
          {t('admin.sources.runHint')}
        </div>
      )}
    </div>
  );
}
