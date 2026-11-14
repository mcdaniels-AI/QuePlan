import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getConsent, setConsent, type ConsentState } from '@/lib/session';
import { usePwa } from '@/features/pwa/pwa-context';
import { toast } from 'sonner';

/** First-visit analytics consent. Essential storage keeps the app usable without a choice. */
export function ConsentBanner() {
  const { t } = useTranslation();
  const [consent, setConsentState] = useState<ConsentState>(() => getConsent());

  useEffect(() => {
    const onChange = () => setConsentState(getConsent());
    window.addEventListener('queplan:consent', onChange);
    return () => window.removeEventListener('queplan:consent', onChange);
  }, []);

  if (consent !== null) return null;

  const choose = (state: 'accepted' | 'essential') => {
    setConsent(state);
    setConsentState(state);
    window.dispatchEvent(new Event('queplan:consent'));
    toast.success(state === 'accepted' ? t('consent.accepted') : t('consent.essentialMode'));
  };

  return (
    <div
      role="region"
      aria-label={t('consent.title')}
      className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-lg animate-fade-up rounded-card border bg-card/95 p-4 shadow-card backdrop-blur sm:bottom-4"
    >
      <div className="flex gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Cookie className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">{t('consent.title')}</h2>
          <p className="text-xs text-muted-foreground">{t('consent.body')}</p>
          <Link
            to="/cookies"
            className="inline-block text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('consent.policy')}
          </Link>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => choose('accepted')}>
          {t('consent.accept')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => choose('essential')}>
          {t('consent.essential')}
        </Button>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const { t } = useTranslation();
  const { isOnline } = usePwa();
  if (isOnline) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-xs font-medium text-warning-foreground">
      <WifiOff className="size-3.5" aria-hidden="true" />
      {t('offline.title')} — {t('pwa.offlineBody')}
    </div>
  );
}
