import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { setLanguage } from '@/features/i18n';
import { useLocale } from '@/features/i18n/use-locale';
import { useAuth } from '@/features/auth/auth-context';
import { track, userApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/types';
import { cn } from '@/lib/utils';

export function LanguageToggle({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { user } = useAuth();

  const change = (next: Locale) => {
    if (next === locale) return;
    setLanguage(next);
    track('language_change', { meta: { locale: next } });
    if (user) {
      void userApi(user)
        .updateProfile({ preferredLocale: next })
        .catch(() => undefined);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="iconSm" aria-label={t('common.language')}>
          <Globe className="size-4" aria-hidden="true" />
          {!compact && <span className="sr-only">{locale.toUpperCase()}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(['es', 'en'] as const).map((option) => (
          <DropdownMenuItem
            key={option}
            onClick={() => change(option)}
            className={cn('justify-between', option === locale && 'font-semibold text-primary')}
          >
            {option === 'es' ? 'Español' : 'English'}
            {option === locale && <span aria-hidden="true">✓</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
