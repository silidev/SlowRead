import type {
  FontFamilyId,
  LanguageSetting,
  ReaderSettings,
  ThemeId,
} from '../types';
import { clampWordLengthWeight, clampWpm } from '../engine/timing';

const SETTINGS_KEY = 'slowread-settings';
const ACTIVE_BOOK_KEY = 'slowread-active-book-id';

const VALID_THEMES: readonly ThemeId[] = ['dark', 'amoled', 'light', 'sepia'];
const VALID_FONTS: readonly FontFamilyId[] = ['sans', 'serif', 'mono', 'dyslexic'];
const VALID_LANGUAGES: readonly LanguageSetting[] = ['auto', 'de', 'en'];

export const DEFAULT_SETTINGS: ReaderSettings = {
  language: 'auto',
  theme: 'dark',
  fontFamily: 'sans',
  fontSizePx: 64,
  wpm: 120,
  wordLengthWeight: 50,
  orpEnabled: true,
  punctuationPauses: true,
  rampUpEnabled: true,
  resumeBackstep: 1,
  showContextOnPause: true,
  keepScreenAwake: true,
  showManualWpm: true,
  manualWpmWindowSec: 30,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampFontSize(size: number): number {
  if (!Number.isFinite(size)) {
    return DEFAULT_SETTINGS.fontSizePx;
  }
  return Math.max(24, Math.min(140, Math.round(size)));
}

function clampBackstep(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_SETTINGS.resumeBackstep;
  }
  return Math.max(0, Math.min(3, Math.round(value)));
}

export function clampManualWpmWindowSec(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_SETTINGS.manualWpmWindowSec;
  }
  return Math.max(5, Math.min(300, Math.round(seconds)));
}

export function sanitizeSettings(raw: unknown): ReaderSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_SETTINGS };
  }

  const language = VALID_LANGUAGES.includes(raw.language as LanguageSetting)
    ? (raw.language as LanguageSetting)
    : DEFAULT_SETTINGS.language;
  const theme = VALID_THEMES.includes(raw.theme as ThemeId)
    ? (raw.theme as ThemeId)
    : DEFAULT_SETTINGS.theme;
  const fontFamily = VALID_FONTS.includes(raw.fontFamily as FontFamilyId)
    ? (raw.fontFamily as FontFamilyId)
    : DEFAULT_SETTINGS.fontFamily;

  return {
    language,
    theme,
    fontFamily,
    fontSizePx:
      typeof raw.fontSizePx === 'number'
        ? clampFontSize(raw.fontSizePx)
        : DEFAULT_SETTINGS.fontSizePx,
    wpm: typeof raw.wpm === 'number' ? clampWpm(raw.wpm) : DEFAULT_SETTINGS.wpm,
    wordLengthWeight:
      typeof raw.wordLengthWeight === 'number'
        ? clampWordLengthWeight(raw.wordLengthWeight)
        : DEFAULT_SETTINGS.wordLengthWeight,
    orpEnabled:
      typeof raw.orpEnabled === 'boolean' ? raw.orpEnabled : DEFAULT_SETTINGS.orpEnabled,
    punctuationPauses:
      typeof raw.punctuationPauses === 'boolean'
        ? raw.punctuationPauses
        : DEFAULT_SETTINGS.punctuationPauses,
    rampUpEnabled:
      typeof raw.rampUpEnabled === 'boolean'
        ? raw.rampUpEnabled
        : DEFAULT_SETTINGS.rampUpEnabled,
    resumeBackstep:
      typeof raw.resumeBackstep === 'number'
        ? clampBackstep(raw.resumeBackstep)
        : DEFAULT_SETTINGS.resumeBackstep,
    showContextOnPause:
      typeof raw.showContextOnPause === 'boolean'
        ? raw.showContextOnPause
        : DEFAULT_SETTINGS.showContextOnPause,
    keepScreenAwake:
      typeof raw.keepScreenAwake === 'boolean'
        ? raw.keepScreenAwake
        : DEFAULT_SETTINGS.keepScreenAwake,
    showManualWpm:
      typeof raw.showManualWpm === 'boolean'
        ? raw.showManualWpm
        : DEFAULT_SETTINGS.showManualWpm,
    manualWpmWindowSec:
      typeof raw.manualWpmWindowSec === 'number'
        ? clampManualWpmWindowSec(raw.manualWpmWindowSec)
        : DEFAULT_SETTINGS.manualWpmWindowSec,
  };
}

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    return sanitizeSettings(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Ignore quota/private-mode storage errors for settings
  }
}

export function loadActiveBookId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_BOOK_KEY);
  } catch {
    return null;
  }
}

export function saveActiveBookId(id: string | null): void {
  try {
    if (id === null) {
      localStorage.removeItem(ACTIVE_BOOK_KEY);
    } else {
      localStorage.setItem(ACTIVE_BOOK_KEY, id);
    }
  } catch {
    // Ignore storage errors
  }
}
