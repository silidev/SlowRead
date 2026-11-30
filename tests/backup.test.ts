import { describe, it } from 'vitest';
import type { BookRecord } from '../src/types';
import {
  applyRestoreBooks,
  createBackupPayload,
  parseBackupJson,
} from '../src/storage/backup';
import { DEFAULT_SETTINGS } from '../src/storage/settings';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

function makeBook(overrides: Partial<BookRecord> = {}): BookRecord {
  return {
    id: 'book-1',
    title: 'Sample',
    content: 'One two three four',
    wordCount: 4,
    currentIndex: 2,
    createdAt: 1000,
    updatedAt: 2000,
    lastReadAt: 2000,
    ...overrides,
  };
}

describe('backup', () => {
  it('round-trips settings and books with positions', () => {
    const book = makeBook({ currentIndex: 3 });
    const payload = createBackupPayload({ ...DEFAULT_SETTINGS, wpm: 45, wordLengthWeight: 80 }, [
      book,
    ]);
    const parsed = parseBackupJson(JSON.stringify(payload));

    assertEquals(parsed.settings.wpm, 45, {
      testName: 'backup preserves WPM',
      filePath: FILE_PATH,
    });
    assertEquals(parsed.settings.wordLengthWeight, 80, {
      testName: 'backup preserves wordLengthWeight',
      filePath: FILE_PATH,
    });
    assertEquals(parsed.books[0]?.currentIndex, 3, {
      testName: 'backup preserves reading position',
      filePath: FILE_PATH,
    });
  });

  it('merges newer books while keeping untouched existing books', () => {
    const existing = [
      makeBook({ id: 'a', title: 'Old A', updatedAt: 1000, currentIndex: 1 }),
      makeBook({ id: 'b', title: 'Keep B', updatedAt: 3000, currentIndex: 2 }),
    ];
    const incoming = [
      makeBook({ id: 'a', title: 'New A', updatedAt: 5000, currentIndex: 3 }),
      makeBook({ id: 'c', title: 'Added C', updatedAt: 4000, currentIndex: 0 }),
    ];

    const merged = applyRestoreBooks(existing, incoming, 'merge');
    const byId = new Map(merged.map((b) => [b.id, b]));

    assertEquals(merged.length, 3, { testName: 'merge keeps all unique books', filePath: FILE_PATH });
    assertEquals(byId.get('a')?.title, 'New A', {
      testName: 'newer incoming version wins on merge',
      filePath: FILE_PATH,
    });
    assertEquals(byId.get('b')?.title, 'Keep B', {
      testName: 'existing untouched book is preserved',
      filePath: FILE_PATH,
    });

    const replaced = applyRestoreBooks(existing, incoming, 'replace');
    assertEquals(replaced.length, 2, {
      testName: 'replace discards old books',
      filePath: FILE_PATH,
    });
  });
});
