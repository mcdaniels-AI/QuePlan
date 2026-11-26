import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Compass, Heart, LogIn, Map, SlidersHorizontal, User } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useFilters } from '@/hooks/use-filters';
import { useFiltersSheet } from '@/features/filters/filters-sheet-context';
import { useAuth } from '@/features/auth/auth-context';
import { useAuthDialog } from '@/features/auth/auth-dialog';
import { CitySelector } from '@/features/city/city-selector';
import { LanguageToggle } from '@/features/preferences/language-toggle';
import { ThemeToggle } from '@/features/preferences/theme-toggle';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: 'nav.swipe', icon: Compass, end: true },
  { to: '/saved', label: 'nav.saved', icon: Heart, end: false },
  { to: '/map', label: 'nav.map', icon: Map, end: false },
] as const;

export function Header() {
  const { t } = useTranslation();
  const { activeCount } = useFilters();
  const { open: openFilters } = useFiltersSheet();
  const { user } = useAuth();
  const authDialog = useAuthDialog();
  const [logoError, setLogoError] = useState(false);

  const initials = user?.email?.slice(0, 1).toUpperCase() ?? null;

  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3 sm:h-16 sm:px-4">
        <NavLink
          to="/"
          className="flex items-center gap-2 rounded-full pr-1"
          aria-label={t('app.name')}
        >
          <span className="flex size-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
            {logoError ? (
              <span className="text-sm font-black">Q</span>
            ) : (
              <Compass className="size-5" aria-hidden="true" onError={() => setLogoError(true)} />
            )}
          </span>
          <span className="hidden text-lg font-extrabold tracking-tight sm:inline">QuePlan</span>
        </NavLink>

        <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label={t('app.name')}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                  isActive && 'bg-secondary text-foreground',
                )
              }
            >
              {t(item.label)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <CitySelector />
          <Button
            variant="ghost"
            size="iconSm"
            className="relative"
            onClick={openFilters}
            aria-label={t('filters.title')}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {activeCount > 0 && (
              <Badge
                variant="default"
                className="absolute -right-0.5 -top-0.5 size-4.5 min-w-0 justify-center rounded-full px-1 text-[10px] leading-none"
                aria-label={t('filters.activeCount', { count: activeCount })}
              >
                {activeCount}
              </Badge>
            )}
          </Button>
          <div className="hidden sm:block">
            <LanguageToggle />
          </div>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          {user ? (
            <NavLink
              to="/profile"
              className="ml-1 hidden size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary ring-1 ring-primary/20 md:flex"
              aria-label={t('profile.title')}
            >
              {initials ?? <User className="size-4" aria-hidden="true" />}
            </NavLink>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="ml-1 hidden md:inline-flex"
              onClick={authDialog.open}
            >
              <LogIn className="size-4" aria-hidden="true" />
              {t('common.signIn')}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { t } = useTranslation();
  const items = [
    ...navItems,
    { to: '/profile', label: 'nav.profile', icon: User, end: false },
  ] as const;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      aria-label={t('app.name')}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors',
                    isActive && 'text-primary',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex size-8 items-center justify-center rounded-full transition-colors',
                        isActive && 'bg-primary/10',
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    {t(item.label)}
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
