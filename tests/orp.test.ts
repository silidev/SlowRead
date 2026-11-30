import { describe, it } from 'vitest';
import { computeOrpIndex, splitWordByOrp } from '../src/engine/orp';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('orp', () => {
  it('picks sensible pivot indices for short, medium, and long words', () => {
    assertEquals(computeOrpIndex('I'), 0, { testName: '1-letter word', filePath: FILE_PATH });
    assertEquals(computeOrpIndex('read'), 1, { testName: '4-letter word', filePath: FILE_PATH });
    assertEquals(computeOrpIndex('reading'), 2, { testName: '7-letter word', filePath: FILE_PATH });
    assertEquals(computeOrpIndex('understand'), 3, {
      testName: '10-letter word',
      filePath: FILE_PATH,
    });
  });

  it('skips leading punctuation when computing pivot', () => {
    const parts = splitWordByOrp('„Hallo"');
    assertEquals(parts, { before: '„H', pivot: 'a', after: 'llo"', pivotIndex: 2 }, {
      testName: 'quoted German word pivot',
      filePath: FILE_PATH,
    });
  });
});
