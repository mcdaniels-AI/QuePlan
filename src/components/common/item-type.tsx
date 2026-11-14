import { useTranslation } from 'react-i18next';
import { CalendarDays, MapPin, UtensilsCrossed } from 'lucide-react';
import type { ItemType } from '@/types';
import { cn } from '@/lib/utils';

const icons = {
  food: UtensilsCrossed,
  place: MapPin,
  event: CalendarDays,
} as const;

export function TypeIcon({ type, className }: { type: ItemType; className?: string }) {
  const Icon = icons[type];
  return <Icon className={cn('size-4', className)} aria-hidden="true" />;
}

export function ItemTypeBadge({ type, className }: { type: ItemType; className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        type === 'food' &&
          'border-transparent bg-orange-500/15 text-orange-700 dark:text-orange-300',
        type === 'place' &&
          'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        type === 'event' &&
          'border-transparent bg-violet-500/15 text-violet-700 dark:text-violet-300',
        className,
      )}
    >
      <TypeIcon type={type} className="size-3.5" />
      {t(`types.${type}`)}
    </span>
  );
}
