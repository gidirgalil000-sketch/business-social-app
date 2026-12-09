import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppLanguage, LanguageMetadata, LanguagePreference } from './types';
import { TRANSLATIONS, TranslationKey } from './translations';

export type { AppLanguage, LanguageMetadata, LanguagePreference, TranslationKey };

export const APP_LANGUAGE_STORAGE_KEY = 'biz_app_language_v1';

export const SUPPORTED_LANGUAGES: LanguageMetadata[] = [
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  { code: 'zh', nativeName: '简体中文', englishName: 'Simplified Chinese', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr' },
];

const SUPPORTED_LANGUAGE_SET = new Set<AppLanguage>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isSupportedLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && SUPPORTED_LANGUAGE_SET.has(value as AppLanguage);
}

export function getLanguageDirection(language: AppLanguage): 'rtl' | 'ltr' {
  return language === 'ar' ? 'rtl' : 'ltr';
}

export function getLanguageMetadata(language: AppLanguage): LanguageMetadata {
  return SUPPORTED_LANGUAGES.find((item) => item.code === language) ?? SUPPORTED_LANGUAGES[1];
}

export function detectDeviceLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') {
    return 'en';
  }
  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) {
    candidates.push(navigator.language);
  }
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const normalized = raw.trim().toLowerCase();
    const base = normalized.split(/[-_]/)[0];
    if (isSupportedLanguage(base)) {
      return base;
    }
  }
  return 'en';
}

function readStoredLanguagePreference(): LanguagePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = window.localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    if (!saved || saved === 'auto') return 'auto';
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    // Ignore storage read restrictions
  }
  return 'auto';
}

function persistLanguagePreference(pref: LanguagePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, pref);
  } catch {
    // Ignore storage write restrictions
  }
}

function formatTemplate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, token)) {
      return String(vars[token]);
    }
    return '';
  });
}

export interface I18nContextValue {
  preference: LanguagePreference;
  language: AppLanguage;
  detectedLanguage: AppLanguage;
  dir: 'rtl' | 'ltr';
  isRtl: boolean;
  setLanguagePreference: (pref: LanguagePreference) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreference] = useState<LanguagePreference>(() => readStoredLanguagePreference());
  const [detectedLanguage, setDetectedLanguage] = useState<AppLanguage>(() => detectDeviceLanguage());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLanguageChange = () => {
      setDetectedLanguage(detectDeviceLanguage());
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
    };
  }, []);

  const language: AppLanguage = preference === 'auto' ? detectedLanguage : preference;
  const dir: 'rtl' | 'ltr' = getLanguageDirection(language);
  const isRtl = dir === 'rtl';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir = dir;
    }
  }, [language, dir]);

  const setLanguagePreference = useCallback((nextPref: LanguagePreference) => {
    setPreference(nextPref);
    persistLanguagePreference(nextPref);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const langDict = TRANSLATIONS[language];
      const candidate = langDict?.[key];
      const fallback = TRANSLATIONS.en[key];
      const template =
        typeof candidate === 'string' && candidate.trim().length > 0
          ? candidate
          : typeof fallback === 'string' && fallback.trim().length > 0
            ? fallback
            : key;
      return formatTemplate(template, vars);
    },
    [language]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      preference,
      language,
      detectedLanguage,
      dir,
      isRtl,
      setLanguagePreference,
      t,
    }),
    [preference, language, detectedLanguage, dir, isRtl, setLanguagePreference, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;
  const fallbackLanguage = detectDeviceLanguage();
  const dir = getLanguageDirection(fallbackLanguage);
  return {
    preference: 'auto',
    language: fallbackLanguage,
    detectedLanguage: fallbackLanguage,
    dir,
    isRtl: dir === 'rtl',
    setLanguagePreference: persistLanguagePreference,
    t: (key: TranslationKey, vars?: Record<string, string | number>) => {
      const template = TRANSLATIONS[fallbackLanguage]?.[key] || TRANSLATIONS.en[key] || key;
      return formatTemplate(template, vars);
    },
  };
}
