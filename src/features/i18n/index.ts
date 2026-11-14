import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { storageKeys } from '@/lib/env';
import type { Locale } from '@/types';
import en from './locales/en.json';
import es from './locales/es.json';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      es: { translation: es },
      en: { translation: en },
    },
    fallbackLng: 'es',
    supportedLngs: ['es', 'en'],
    load: 'languageOnly',
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: {
      // Spanish is the product default; only an explicit choice changes it.
      // Browser language is intentionally not used to pick the interface.
      order: ['localStorage'],
      caches: ['localStorage'],
      lookupLocalStorage: storageKeys.language,
    },
    returnNull: false,
  });

function syncDocumentLanguage(language: string): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language.startsWith('en') ? 'en' : 'es';
  }
}

syncDocumentLanguage(i18n.language);
i18n.on('languageChanged', syncDocumentLanguage);

export function normalizeLocale(language: string | undefined): Locale {
  return language?.startsWith('en') ? 'en' : 'es';
}

export function setLanguage(locale: Locale): void {
  void i18n.changeLanguage(locale);
}

export default i18n;
