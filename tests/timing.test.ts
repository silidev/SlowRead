import { describe, it } from 'vitest';
import {
  clampWpm,
  computeWordDurationMs,
  computeWordLengthFactor,
  estimateRemainingMs,
} from '../src/engine/timing';
import { tokenizeText } from '../src/engine/tokenizer';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('timing', () => {
  it('supports speeds all the way down to 1 WPM', () => {
    assertEquals(clampWpm(1), 1, { testName: '1 WPM allowed', filePath: FILE_PATH });
    assertEquals(clampWpm(0), 1, { testName: 'below 1 clamped to 1', filePath: FILE_PATH });

    const [token] = tokenizeText('Hello');
    const duration = computeWordDurationMs(token!, {
      wpm: 1,
      wordLengthWeight: 0,
      punctuationPauses: false,
      rampUpEnabled: false,
    });
    assertEquals(duration, 60_000, { testName: '1 WPM equals 60000ms', filePath: FILE_PATH });
  });

  it('scales duration by word length according to wordLengthWeight', () => {
    assertEquals(computeWordLengthFactor(10, 0), 1, {
      testName: '0% weight keeps constant duration',
      filePath: FILE_PATH,
    });
    assertEquals(computeWordLengthFactor(10, 100), 2, {
      testName: '100% weight doubles 10-letter word vs 5-letter reference',
      filePath: FILE_PATH,
    });
    assertEquals(computeWordLengthFactor(10, 50), 1.5, {
      testName: '50% weight blends linearly',
      filePath: FILE_PATH,
    });
    assertEquals(computeWordLengthFactor(1, 100), 0.4, {
      testName: 'short 1-letter word respects minimum factor floor',
      filePath: FILE_PATH,
    });
  });

  it('applies punctuation, paragraph, and ramp-up multipliers', () => {
    const tokens = tokenizeText('Hello.\n\nWorld');
    const first = tokens[0]!;
    const durationWithExtras = computeWordDurationMs(
      first,
      {
        wpm: 60,
        wordLengthWeight: 0,
        punctuationPauses: true,
        rampUpEnabled: true,
      },
      0,
    );
    // 1000ms * 2.2 (paragraphEnd > sentence 1.8) * 1.65 (ramp step 0) = 3630ms
    assertEquals(durationWithExtras, 3630, {
      testName: 'combined paragraph and ramp-up duration',
      filePath: FILE_PATH,
    });

    const remaining = estimateRemainingMs(tokens, 0, {
      wpm: 60,
      wordLengthWeight: 0,
      punctuationPauses: false,
      rampUpEnabled: false,
    });
    assertEquals(remaining, 2000, {
      testName: 'remaining time sums remaining words',
      filePath: FILE_PATH,
    });
  });
});
