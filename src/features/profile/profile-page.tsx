import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Cookie,
  Download,
  Globe,
  Languages,
  LogIn,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/common/seo';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth, useUpdateProfile } from '@/features/auth/auth-context';
import { useAuthDialog } from '@/features/auth/auth-dialog';
import { useLocale } from '@/features/i18n/use-locale';
import { setLanguage } from '@/features/i18n';
import { useTheme } from '@/hooks/use-theme';
import { useLocation } from '@/hooks/use-location';
import { useCity } from '@/hooks/use-city';
import { CitySelector } from '@/features/city/city-selector';
import { usePwa } from '@/features/pwa/pwa-context';
import { useClearActions } from '@/lib/api/hooks';
import { track } from '@/lib/api';
import { getConsent, setConsent, clearLocalData, type ConsentState } from '@/lib/session';
import { isCloudMode } from '@/lib/api';
import { getBombonesBalance } from '@/lib/bombones';
import { emptyTastePreferences, type TastePreferences, type ThemePreference } from '@/types';
import { cn, getLocalized } from '@/lib/utils';
import pkg from '../../../package.json';

const TASTE_OPTIONS = Object.keys(emptyTastePreferences) as (keyof TastePreferences)[];

export function ProfilePage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { user, profile, isAdmin, signOut, signInDemo, refreshProfile } = useAuth();
  const authDialog = useAuthDialog();
  const updateProfile = useUpdateProfile();
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const { city } = useCity();
  const pwa = usePwa();
  const clearActions = useClearActions();
  const [tastes, setTastes] = useState<TastePreferences>(
    profile?.tastePreferences ?? emptyTastePreferences,
  );
  const [consent, setConsentState] = useState<ConsentState>(() => getConsent());
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    if (profile?.tastePreferences) setTastes(profile.tastePreferences);
  }, [profile?.tastePreferences]);

  const saveTastes = async () => {
    try {
      await updateProfile({ tastePreferences: tastes });
      toast.success(t('profile.tasteSaved'));
    } catch {
      toast.error(t('errors.generic'));
    }
  };

  const resetSkips = async () => {
    try {
      await clearActions.mutateAsync('skip');
      toast.success(t('profile.resetSkipsDone'));
    } catch {
      toast.error(t('errors.generic'));
    }
  };

  const install = async () => {
    track('install_prompt');
    const result = await pwa.promptInstall();
    if (result === 'accepted') toast.success(t('pwa.installed'));
  };

  const changeLanguage = (next: 'es' | 'en') => {
    if (next === locale) return;
    setLanguage(next);
    track('language_change', { meta: { locale: next } });
    if (user) void updateProfile({ preferredLocale: next });
  };

  const toggleAnalytics = (enabled: boolean) => {
    const next = enabled ? 'accepted' : 'essential';
    setConsent(next);
    setConsentState(next);
    window.dispatchEvent(new Event('queplan:consent'));
    toast.success(enabled ? t('consent.accepted') : t('consent.essentialMode'));
  };

  const confirmClear = () => {
    clearLocalData();
    setClearOpen(false);
    toast.success(t('profile.clearLocalDataDone'));
    window.setTimeout(() => window.location.reload(), 600);
  };

  const locationLabel =
    location.status === 'granted'
      ? t('profile.locationGranted')
      : location.status === 'denied'
        ? t('profile.locationDenied')
        : location.status === 'requesting'
          ? t('location.requesting')
          : t('profile.locationIdle');

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Seo title={t('seo.profileTitle')} description={t('profile.subtitle')} path="/profile" />
      <PageHeader title={t('profile.title')} subtitle={t('profile.subtitle')} />

      {!isCloudMode() && (
        <div className="flex items-start gap-3 rounded-card border border-primary/25 bg-primary/5 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{t('app.demoTitle')}</p>
            <p className="text-xs text-muted-foreground">{t('profile.demoModeBody')}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-primary" aria-hidden="true" />
            {t('profile.account')}
          </CardTitle>
          <CardDescription>
            {user ? t('profile.signedInAs', { email: user.email }) : t('profile.guestBody')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {user ? (
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Badge variant="success">{user.role === 'admin' ? 'admin' : 'editor'}</Badge>
              )}
              {user.isDemo && <Badge variant="warning">{t('admin.demoBanner')}</Badge>}
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() => void signOut()}
              >
                <LogOut className="size-4" aria-hidden="true" />
                {t('profile.signOut')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={authDialog.open}>
                <LogIn className="size-4" aria-hidden="true" />
                {t('profile.signIn')}
              </Button>
              {!isCloudMode() && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => void signInDemo('user')}>
                    {t('profile.demoSignIn')}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void signInDemo('admin')}>
                    {t('profile.demoAdmin')}
                  </Button>
                </>
              )}
            </div>
          )}
          {user && (
            <Button variant="ghost" size="sm" onClick={() => void refreshProfile()}>
              {t('common.retry')}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span aria-hidden="true">🍫</span>
            {t('profile.bombonesTitle')}
          </CardTitle>
          <CardDescription>{t('profile.bombonesDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-card border bg-muted/40 px-4 py-3">
            <span className="text-sm font-medium">{t('profile.bombonesBalance')}</span>
            <span className="text-2xl font-bold text-primary">{getBombonesBalance()}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t('profile.bombonesHint')}</p>
          <Button asChild variant="outline" className="mt-3 w-full">
            <Link to="/missions">{t('missions.title')}</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4 text-primary" aria-hidden="true" />
            {t('profile.language')}
          </CardTitle>
          <CardDescription>{t('profile.languageDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <SegmentedControl
            value={locale}
            options={[
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
            onChange={(value) => changeLanguage(value as 'es' | 'en')}
            ariaLabel={t('profile.language')}
            icon={<Languages className="size-4" aria-hidden="true" />}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="size-4 text-primary" aria-hidden="true" />
            {t('profile.theme')}
          </CardTitle>
          <CardDescription>{t('profile.themeDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <SegmentedControl
            value={theme}
            options={[
              {
                value: 'system',
                label: t('profile.themes.system'),
                icon: <Monitor className="size-4" aria-hidden="true" />,
              },
              {
                value: 'light',
                label: t('profile.themes.light'),
                icon: <Sun className="size-4" aria-hidden="true" />,
              },
              {
                value: 'dark',
                label: t('profile.themes.dark'),
                icon: <Moon className="size-4" aria-hidden="true" />,
              },
            ]}
            onChange={(value) => setTheme(value as ThemePreference)}
            ariaLabel={t('profile.theme')}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            {t('profile.location')}
          </CardTitle>
          <CardDescription>{t('profile.locationHint')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 p-3">
            <div className="text-sm">
              <p className="font-medium">{locationLabel}</p>
              {location.coords && (
                <p className="text-xs text-muted-foreground">
                  {location.coords.lat.toFixed(4)}, {location.coords.lng.toFixed(4)}
                </p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void location.requestLocation()}
              disabled={location.status === 'requesting'}
            >
              {t('profile.useLocation')}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <p className="font-medium">{t('profile.city')}</p>
              <p className="text-xs text-muted-foreground">{t('profile.cityDescription')}</p>
            </div>
            <CitySelector variant="outline" size="sm" />
          </div>
          {city && (
            <p className="text-xs text-muted-foreground">
              {t('location.usingCityCenter', { city: getLocalized(city.name, locale) })}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.taste')}</CardTitle>
          <CardDescription>{t('profile.tasteDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {TASTE_OPTIONS.map((option) => (
              <label
                key={option}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors',
                  tastes[option] ? 'border-primary/40 bg-primary/5' : 'hover:bg-secondary',
                )}
              >
                <span>{t(`profile.tasteOptions.${option}`)}</span>
                <Switch
                  checked={tastes[option]}
                  onCheckedChange={(checked) =>
                    setTastes((current) => ({ ...current, [option]: checked }))
                  }
                  aria-label={t(`profile.tasteOptions.${option}`)}
                />
              </label>
            ))}
          </div>
          <Button size="sm" onClick={() => void saveTastes()}>
            {t('profile.saveTastes')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RotateCcw className="size-4 text-primary" aria-hidden="true" />
            {t('profile.deck')}
          </CardTitle>
          <CardDescription>{t('profile.resetSkipsDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={() => void resetSkips()}>
            <RotateCcw className="size-4" aria-hidden="true" />
            {t('profile.resetSkips')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="size-4 text-primary" aria-hidden="true" />
            {t('profile.install')}
          </CardTitle>
          <CardDescription>{t('profile.installDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {pwa.isInstalled ? (
            <Badge variant="success">{t('profile.installed')}</Badge>
          ) : pwa.canInstall ? (
            <Button size="sm" onClick={() => void install()}>
              <Download className="size-4" aria-hidden="true" />
              {t('pwa.install')}
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">{t('profile.installUnavailable')}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cookie className="size-4 text-primary" aria-hidden="true" />
            {t('profile.dataSection')}
          </CardTitle>
          <CardDescription>{t('profile.analyticsDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 p-3">
            <div className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium">{t('profile.analytics')}</p>
                <p className="text-xs text-muted-foreground">
                  {consent === 'accepted' ? t('profile.analyticsOn') : t('profile.analyticsOff')}
                </p>
              </div>
            </div>
            <Switch
              checked={consent === 'accepted'}
              onCheckedChange={toggleAnalytics}
              aria-label={t('profile.analytics')}
            />
          </div>
          <Separator />
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('profile.clearLocalData')}</p>
            <p className="text-xs text-muted-foreground">
              {t('profile.clearLocalDataDescription')}
            </p>
            <Button variant="outline" size="sm" onClick={() => setClearOpen(true)}>
              <Trash2 className="size-4" aria-hidden="true" />
              {t('profile.clearLocalData')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.about')}</CardTitle>
          <CardDescription>{t('profile.aboutText')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Link to="/privacy" className="py-1 text-primary hover:underline">
              {t('profile.privacy')}
            </Link>
            <Link to="/terms" className="py-1 text-primary hover:underline">
              {t('profile.terms')}
            </Link>
            <Link to="/cookies" className="py-1 text-primary hover:underline">
              {t('profile.cookies')}
            </Link>
            <Link to="/for-businesses" className="py-1 text-primary hover:underline">
              {t('business.title')}
            </Link>
          </div>
          {isAdmin && (
            <Button asChild variant="outline" size="sm">
              <Link to="/admin">{t('profile.adminPanel')}</Link>
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            {t('profile.version', { version: pkg.version })} · {t('app.name')}
          </p>
        </CardContent>
      </Card>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('profile.clearLocalData')}</DialogTitle>
            <DialogDescription>{t('profile.clearLocalDataConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={confirmClear}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SegmentedControl({
  value,
  options,
  onChange,
  ariaLabel,
  icon,
}: {
  value: string;
  options: { value: string; label: string; icon?: ReactNode }[];
  onChange: (value: string) => void;
  ariaLabel: string;
  icon?: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5 rounded-xl bg-muted p-1"
    >
      {icon && <span className="flex items-center pl-2 text-muted-foreground">{icon}</span>}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            value === option.value
              ? 'bg-background text-foreground shadow-soft'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
