import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, MapPin, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface CitySelectorProps {
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  showLabel?: boolean;
}

export function CitySelector({
  variant = 'ghost',
  size = 'sm',
  className,
  showLabel,
}: CitySelectorProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { cities, city, setCity } = useCity();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = cities.filter((entry) =>
    getLocalized(entry.name, locale).toLowerCase().includes(search.trim().toLowerCase()),
  );

  const choose = (id: string) => {
    const next = cities.find((entry) => entry.id === id);
    if (!next) return;
    if (!next.isActive) {
      toast.info(t('city.comingSoon'));
      return;
    }
    setCity(next);
    setOpen(false);
    toast.success(t('city.switched', { city: getLocalized(next.name, locale) }));
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={cn('gap-1.5 rounded-full', className)}
        onClick={() => setOpen(true)}
        aria-label={t('city.change')}
      >
        <MapPin className="size-4" aria-hidden="true" />
        <span className="max-w-32 truncate">
          {city ? getLocalized(city.name, locale) : t('city.label')}
        </span>
        {showLabel && <span className="sr-only">{t('city.current')}</span>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('city.selectTitle')}</DialogTitle>
            <DialogDescription>{t('city.selectDescription')}</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('city.searchPlaceholder')}
              className="pl-9"
              aria-label={t('city.searchPlaceholder')}
            />
          </div>
          <ul
            className="max-h-72 space-y-1 overflow-y-auto"
            role="listbox"
            aria-label={t('city.selectTitle')}
          >
            {filtered.map((entry) => {
              const isCurrent = entry.id === city?.id;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    onClick={() => choose(entry.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-secondary',
                      isCurrent && 'bg-secondary/70 font-semibold',
                      !entry.isActive && 'opacity-60',
                    )}
                  >
                    <span className="flex flex-col">
                      <span>{getLocalized(entry.name, locale)}</span>
                      <span className="text-xs text-muted-foreground">{entry.countryCode}</span>
                    </span>
                    {isCurrent ? (
                      <Check className="size-4 text-primary" aria-hidden="true" />
                    ) : !entry.isActive ? (
                      <Badge variant="secondary">{t('city.comingSoon')}</Badge>
                    ) : null}
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                {t('city.noResults')}
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
