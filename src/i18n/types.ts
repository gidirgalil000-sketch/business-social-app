export type AppLanguage = 'ar' | 'en' | 'tr' | 'fr' | 'es' | 'hi' | 'zh' | 'ru';

export type LanguagePreference = 'auto' | AppLanguage;

export interface LanguageMetadata {
  code: AppLanguage;
  nativeName: string;
  englishName: string;
  dir: 'rtl' | 'ltr';
}
