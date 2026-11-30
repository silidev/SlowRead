import type { LanguageSetting, ResolvedLanguage } from '../types';
import { DE_STRINGS } from './de';
import { EN_STRINGS, type TranslationKey } from './en';

const DICTIONARIES: Record<ResolvedLanguage, Record<TranslationKey, string>> = {
  en: EN_STRINGS,
  de: DE_STRINGS,
};

export function resolveLanguage(setting: LanguageSetting): ResolvedLanguage {
  if (setting === 'de' || setting === 'en') {
    return setting;
  }
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('de')) {
    return 'de';
  }
  return 'en';
}

export function translate(
  lang: ResolvedLanguage,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const template = DICTIONARIES[lang][key] ?? EN_STRINGS[key];
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    return value !== undefined ? String(value) : `{${name}}`;
  });
}

export function formatRemainingTime(lang: ResolvedLanguage, ms: number): string {
  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 1) {
    return translate(lang, 'remainingLessThanMin');
  }
  if (totalMinutes < 60) {
    return translate(lang, 'remainingMinutes', { minutes: totalMinutes });
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return translate(lang, 'remainingHours', { hours, minutes });
}
