import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, MapPin, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useFiltersSheet } from './filters-sheet-context';
import { useFilters } from '@/hooks/use-filters';
import { useCategories } from '@/lib/api/hooks';
import { useLocation } from '@/hooks/use-location';
import { useLocale } from '@/features/i18n/use-locale';
import {
  countActiveFilters,
  defaultFilters,
  PRICE_CEILING,
  PRICE_FLOOR,
  type EventDatePreset,
  type Filters,
  type ItemType,
} from '@/types';
import { getLocalized } from '@/lib/utils';
import { cn } from '@/lib/utils';

const TYPE_ORDER: ItemType[] = ['food', 'place', 'event'];
const RADIUS_VALUES = ['null', '1', '3', '5', '10', '25'] as const;
const DATE_PRESETS: EventDatePreset[] = ['any', 'today', 'weekend', 'next7', 'month', 'custom'];

export function FiltersSheet() {
  const { t } = useTranslation();
  const { isOpen, setOpen } = useFiltersSheet();
  const { filters, applyFilters, clearFilters } = useFilters();
  const { data: categories = [] } = useCategories();
  const { coords, requestLocation, status } = useLocation();
  const locale = useLocale();
  const [draft, setDraft] = useState<Filters>(filters);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(filters);
      setError(null);
    }
  }, [filters, isOpen]);

  const grouped = useMemo(
    () =>
      TYPE_ORDER.map((type) => ({
        type,
        categories: categories
          .filter((category) => category.type === type)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      })),
    [categories],
  );

  const patch = (next: Partial<Filters>) => setDraft((current) => ({ ...current, ...next }));

  const toggleType = (type: ItemType) => {
    setDraft((current) => ({
      ...current,
      types: current.types.includes(type)
        ? current.types.filter((entry) => entry !== type)
        : [...current.types, type],
    }));
  };

  const toggleCategory = (
    key: 'foodCategories' | 'placeCategories' | 'eventCategories',
    id: string,
  ) => {
    setDraft((current) => ({
      ...current,
      [key]: current[key].includes(id)
        ? current[key].filter((entry) => entry !== id)
        : [...current[key], id],
    }));
  };

  const submit = () => {
    if (draft.types.length === 0) {
      setError(t('filters.noTypes'));
      return;
    }
    if (
      draft.eventDate === 'custom' &&
      draft.customDateFrom &&
      draft.customDateTo &&
      new Date(draft.customDateFrom) > new Date(draft.customDateTo)
    ) {
      setError(t('filters.dateError'));
      return;
    }
    applyFilters(draft);
    toast.success(t('filters.applied'));
    setOpen(false);
  };

  const clear = () => {
    setDraft(defaultFilters);
    clearFilters();
    setError(null);
  };

  const activeCount = countActiveFilters(draft);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[94dvh] w-full flex-col p-0 sm:max-w-2xl"
      >
        <SheetHeader className="border-b pb-3">
          <SheetTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-5 text-primary" aria-hidden="true" />
            {t('filters.title')}
            {activeCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {t('filters.activeCount', { count: activeCount })}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>{t('filters.subtitle')}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold">{t('filters.contentTypes')}</h3>
              <p className="text-xs text-muted-foreground">{t('filters.typesHint')}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TYPE_ORDER.map((type) => {
                const active = draft.types.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleType(type)}
                    className={cn(
                      'rounded-xl border px-2 py-3 text-sm font-medium transition-colors',
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'bg-card text-muted-foreground hover:bg-secondary',
                    )}
                  >
                    {t(`types.${type}`)}
                  </button>
                );
              })}
            </div>
          </section>

          <Separator />

          {grouped.map(({ type, categories: options }) =>
            draft.types.includes(type) && options.length > 0 ? (
              <section key={type} className="space-y-2">
                <h3 className="text-sm font-semibold">{t(`filters.${type}Categories`)}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {options.map((category) => {
                    const key =
                      type === 'food'
                        ? 'foodCategories'
                        : type === 'place'
                          ? 'placeCategories'
                          : 'eventCategories';
                    const active = draft[key].includes(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCategory(key, category.id)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-card hover:bg-secondary',
                        )}
                      >
                        {getLocalized(category.name, locale)}
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}

          <Separator />

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t('filters.priceRange')}</h3>
              <span className="text-xs text-muted-foreground">
                Bs {draft.priceMin} – {draft.priceMax}
              </span>
            </div>
            <Slider
              value={[draft.priceMin, draft.priceMax]}
              min={PRICE_FLOOR}
              max={PRICE_CEILING}
              step={5}
              minStepsBetweenThumbs={1}
              onValueChange={(values) => {
                const [min = PRICE_FLOOR, max = PRICE_CEILING] = values;
                patch({ priceMin: min, priceMax: max });
              }}
              aria-label={t('filters.priceRange')}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{t('filters.priceAny')}</span>
              <div className="flex items-center gap-2">
                <Switch
                  id="free-only"
                  checked={draft.freeOnly}
                  onCheckedChange={(checked) => patch({ freeOnly: checked })}
                />
                <Label htmlFor="free-only" className="text-sm">
                  {t('filters.freeOnly')}
                </Label>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{t('filters.freeOnlyHint')}</p>
          </section>

          <Separator />

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{t('filters.distance')}</h3>
              <Select
                value={draft.radiusKm == null ? 'null' : String(draft.radiusKm)}
                onValueChange={(value) =>
                  patch({ radiusKm: value === 'null' ? null : Number(value) })
                }
              >
                <SelectTrigger className="h-9 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RADIUS_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === 'null'
                        ? t('filters.radiusAny')
                        : new Intl.NumberFormat(locale, {
                            style: 'unit',
                            unit: 'kilometer',
                            maximumFractionDigits: 0,
                          }).format(Number(value))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">{t('filters.distanceHint')}</p>
            {!coords && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={status === 'requesting'}
                onClick={() => void requestLocation()}
              >
                <MapPin className="size-4" aria-hidden="true" />
                {status === 'requesting' ? t('location.requesting') : t('filters.useLocation')}
              </Button>
            )}
            {draft.radiusKm != null && !coords && (
              <p className="text-xs text-warning">{t('filters.locationNeeded')}</p>
            )}
          </section>

          <Separator />

          <section className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">{t('filters.openNow')}</h3>
              <p className="text-xs text-muted-foreground">{t('filters.openNowHint')}</p>
            </div>
            <Switch
              checked={draft.openNow}
              onCheckedChange={(checked) => patch({ openNow: checked })}
              aria-label={t('filters.openNow')}
            />
          </section>

          <Separator />

          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t('filters.eventDates')}
            </h3>
            <Select
              value={draft.eventDate}
              onValueChange={(value) => patch({ eventDate: value as EventDatePreset })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_PRESETS.map((preset) => (
                  <SelectItem key={preset} value={preset}>
                    {t(
                      `filters.date${preset === 'any' ? 'Any' : preset === 'today' ? 'Today' : preset === 'weekend' ? 'Weekend' : preset === 'next7' ? 'Next7' : preset === 'month' ? 'Month' : 'Custom'}`,
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {draft.eventDate === 'custom' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="space-y-1">
                  <Label htmlFor="filter-from" className="text-xs">
                    {t('filters.customFrom')}
                  </Label>
                  <Input
                    id="filter-from"
                    type="date"
                    value={draft.customDateFrom ?? ''}
                    onChange={(event) => patch({ customDateFrom: event.target.value || null })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="filter-to" className="text-xs">
                    {t('filters.customTo')}
                  </Label>
                  <Input
                    id="filter-to"
                    type="date"
                    value={draft.customDateTo ?? ''}
                    onChange={(event) => patch({ customDateTo: event.target.value || null })}
                  />
                </div>
              </div>
            )}
          </section>

          <p className="text-xs text-muted-foreground">{t('filters.resultsHint')}</p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <SheetFooter className="border-t bg-background">
          <Button variant="ghost" onClick={clear}>
            {t('filters.clearAll')}
          </Button>
          <Button onClick={submit}>{t('filters.apply')}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
