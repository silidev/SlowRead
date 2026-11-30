import type { BookRecord } from '../types';
import { tokenizeText } from '../engine/tokenizer';

const MAX_SUGGESTED_TITLE_LEN = 60;

export function suggestTitleFromText(content: string, fallback = 'Untitled'): string {
  const firstLine = content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^#+\s*/, '').trim())
    .find((line) => line.length > 0);

  if (!firstLine) {
    return fallback;
  }

  if (firstLine.length <= MAX_SUGGESTED_TITLE_LEN) {
    return firstLine;
  }

  const truncated = firstLine.slice(0, MAX_SUGGESTED_TITLE_LEN);
  const lastSpace = truncated.lastIndexOf(' ');
  const cleanCut = lastSpace > 20 ? truncated.slice(0, lastSpace) : truncated;
  return `${cleanCut.trim()}…`;
}

export function stripMarkdownFormatting(markdown: string): string {
  return markdown
    .replace(/\r\n?/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .trim();
}

export function createBookRecord(title: string, rawContent: string): BookRecord {
  const content = rawContent.replace(/\r\n?/g, '\n').trim();
  const wordCount = tokenizeText(content).length;
  const now = Date.now();
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `book-${now}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    id,
    title: title.trim() || suggestTitleFromText(content),
    content,
    wordCount,
    currentIndex: 0,
    createdAt: now,
    updatedAt: now,
    lastReadAt: now,
  };
}
