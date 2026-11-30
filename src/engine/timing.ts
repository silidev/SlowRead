import type { ReaderSettings, WordToken } from '../types';

export const MIN_WPM = 1;
export const MAX_WPM = 1000;
const REFERENCE_LETTERS = 5;
const MIN_LENGTH_FACTOR = 0.4;
const MAX_TRACKED_LETTERS = 20;
const RAMP_MULTIPLIERS: readonly number[] = [1.65, 1.3, 1.12];

export function clampWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) {
    return 120;
  }
  return Math.max(MIN_WPM, Math.min(MAX_WPM, Math.round(wpm)));
}

export function clampWordLengthWeight(weight: number): number {
  if (!Number.isFinite(weight)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(weight)));
}

export function computeWordLengthFactor(letterCount: number, wordLengthWeight: number): number {
  const weight = clampWordLengthWeight(wordLengthWeight) / 100;
  if (weight === 0) {
    return 1;
  }
  const clampedLetters = Math.max(1, Math.min(MAX_TRACKED_LETTERS, letterCount));
  const ratio = clampedLetters / REFERENCE_LETTERS;
  return Math.max(MIN_LENGTH_FACTOR, 1 + weight * (ratio - 1));
}

export function computePunctuationFactor(token: WordToken, enabled: boolean): number {
  if (!enabled) {
    return 1;
  }
  let factor = 1;
  if (token.punctuationPause === 'comma') {
    factor = 1.3;
  } else if (token.punctuationPause === 'sentence') {
    factor = 1.8;
  }
  if (token.paragraphEnd) {
    factor = Math.max(factor, 2.2);
  }
  return factor;
}

export function computeWordDurationMs(
  token: WordToken,
  settings: Pick<
    ReaderSettings,
    'wpm' | 'wordLengthWeight' | 'punctuationPauses' | 'rampUpEnabled'
  >,
  wordsSinceResume = Number.POSITIVE_INFINITY,
): number {
  const baseMs = 60_000 / clampWpm(settings.wpm);
  const lengthFactor = computeWordLengthFactor(token.letterCount, settings.wordLengthWeight);
  const punctuationFactor = computePunctuationFactor(token, settings.punctuationPauses);
  const rampFactor =
    settings.rampUpEnabled && wordsSinceResume >= 0 && wordsSinceResume < RAMP_MULTIPLIERS.length
      ? (RAMP_MULTIPLIERS[wordsSinceResume] ?? 1)
      : 1;

  return Math.round(baseMs * lengthFactor * punctuationFactor * rampFactor);
}

export function estimateRemainingMs(
  tokens: readonly WordToken[],
  currentIndex: number,
  settings: Pick<
    ReaderSettings,
    'wpm' | 'wordLengthWeight' | 'punctuationPauses' | 'rampUpEnabled'
  >,
): number {
  if (tokens.length === 0 || currentIndex >= tokens.length) {
    return 0;
  }
  const start = Math.max(0, currentIndex);
  let total = 0;
  for (let i = start; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token) {
      total += computeWordDurationMs(token, settings);
    }
  }
  return total;
}
