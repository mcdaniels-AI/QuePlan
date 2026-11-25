import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { writeJson } from '@/lib/api/local-store';
import { storageKeys } from '@/lib/env';
import { setLanguage } from '@/features/i18n';
import { useLocale } from '@/features/i18n/use-locale';

/** Applies a signed-in user's saved language once per session. */
export function ProfileLanguageSync() {
  const { profile } = useAuth();
  const locale = useLocale();
  const appliedProfile = useRef<string | null>(null);

  useEffect(() => {
    if (!profile || appliedProfile.current === profile.id) return;
    appliedProfile.current = profile.id;
    const preferred = profile.preferredLocale;
    if (preferred && preferred !== locale) {
      setLanguage(preferred);
      writeJson(storageKeys.language, preferred);
    }
  }, [locale, profile]);

  return null;
}
