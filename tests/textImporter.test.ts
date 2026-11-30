import { describe, it } from 'vitest';
import {
  createBookRecord,
  stripMarkdownFormatting,
  suggestTitleFromText,
} from '../src/importers/textImporter';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('textImporter', () => {
  it('suggests title from first non-empty line', () => {
    const title = suggestTitleFromText('\n\n# Chapter One\nOnce upon a time...');
    assertEquals(title, 'Chapter One', {
      testName: 'extracts heading without markdown hashes',
      filePath: FILE_PATH,
    });
  });

  it('strips markdown formatting cleanly', () => {
    const clean = stripMarkdownFormatting('## Title\nRead **bold** and [links](https://example.com).');
    assertEquals(clean, 'Title\nRead bold and links.', {
      testName: 'strips markdown syntax',
      filePath: FILE_PATH,
    });
  });

  it('creates a book record with accurate word count and zero starting index', () => {
    const book = createBookRecord('', 'First line\n\nSecond line here.');
    assertEquals(book.title, 'First line', {
      testName: 'auto title fallback',
      filePath: FILE_PATH,
    });
    assertEquals(book.wordCount, 5, {
      testName: 'word count computed',
      filePath: FILE_PATH,
    });
    assertEquals(book.currentIndex, 0, {
      testName: 'starts at index 0',
      filePath: FILE_PATH,
    });
  });
});
