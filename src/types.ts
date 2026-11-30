export type ThemeId = 'dark' | 'amoled' | 'light' | 'sepia';
export type FontFamilyId = 'sans' | 'serif' | 'mono' | 'dyslexic';
export type LanguageSetting = 'auto' | 'de' | 'en';
export type ResolvedLanguage = 'de' | 'en';
export type PunctuationPause = 'none' | 'comma' | 'sentence';
export type RestoreMode = 'replace' | 'merge';

export interface WordToken {
  readonly text: string;
  readonly index: number;
  readonly letterCount: number;
  readonly punctuationPause: PunctuationPause;
  readonly paragraphEnd: boolean;
  readonly sentenceIndex: number;
}

export interface BookRecord {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly wordCount: number;
  readonly currentIndex: number;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly lastReadAt: number;
}

export interface ReaderSettings {
  readonly language: LanguageSetting;
  readonly theme: ThemeId;
  readonly fontFamily: FontFamilyId;
  readonly fontSizePx: number;
  readonly wpm: number;
  readonly wordLengthWeight: number;
  readonly orpEnabled: boolean;
  readonly punctuationPauses: boolean;
  readonly rampUpEnabled: boolean;
  readonly resumeBackstep: number;
  readonly showContextOnPause: boolean;
  readonly keepScreenAwake: boolean;
  readonly showManualWpm: boolean;
  readonly manualWpmWindowSec: number;
}

export interface BackupPayload {
  readonly schemaVersion: 1;
  readonly exportedAt: string;
  readonly appName: 'SlowRead';
  readonly settings: ReaderSettings;
  readonly books: readonly BookRecord[];
}
