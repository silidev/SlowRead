import { describe, it } from 'vitest';
import { countLetters, getSentenceRange, tokenizeText } from '../src/engine/tokenizer';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('tokenizer', () => {
  it('splits paragraphs, detects punctuation pauses, and counts letters', () => {
    const tokens = tokenizeText('Hallo, Welt!\n\nÜbung macht Meister.');

    assertEquals(tokens.length, 5, { testName: 'splits paragraphs', filePath: FILE_PATH });
    assertEquals(tokens[0]?.punctuationPause, 'comma', {
      testName: 'comma pause',
      filePath: FILE_PATH,
    });
    assertEquals(tokens[0]?.letterCount, 5, {
      testName: 'comma letterCount excludes comma',
      filePath: FILE_PATH,
    });
    assertEquals(tokens[1]?.punctuationPause, 'sentence', {
      testName: 'sentence pause',
      filePath: FILE_PATH,
    });
    assertEquals(tokens[1]?.paragraphEnd, true, {
      testName: 'paragraph end flag',
      filePath: FILE_PATH,
    });
    assertEquals(tokens[2]?.letterCount, 5, {
      testName: 'unicode umlaut letter count',
      filePath: FILE_PATH,
    });
  });

  it('computes sentence boundaries accurately', () => {
    const tokens = tokenizeText('First sentence here. Second sentence now!');
    const firstRange = getSentenceRange(tokens, 1);
    const secondRange = getSentenceRange(tokens, 4);

    assertEquals(firstRange, { start: 0, end: 2 }, {
      testName: 'first sentence range',
      filePath: FILE_PATH,
    });
    assertEquals(secondRange, { start: 3, end: 5 }, {
      testName: 'second sentence range',
      filePath: FILE_PATH,
    });
  });

  it('handles punctuation-only tokens gracefully', () => {
    assertEquals(countLetters('---'), 3, {
      testName: 'fallback length for symbol token',
      filePath: FILE_PATH,
    });
    assertEquals(tokenizeText('   \n\n  '), [], {
      testName: 'empty whitespace text returns empty tokens',
      filePath: FILE_PATH,
    });
  });
});
