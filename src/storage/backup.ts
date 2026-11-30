import type { BackupPayload, BookRecord, ReaderSettings, RestoreMode } from '../types';
import { tokenizeText } from '../engine/tokenizer';
import { sanitizeSettings } from './settings';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createBackupPayload(
  settings: ReaderSettings,
  books: readonly BookRecord[],
): BackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appName: 'SlowRead',
    settings: sanitizeSettings(settings),
    books: books.map((book) => ({ ...book })),
  };
}

function sanitizeBook(raw: unknown): BookRecord | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    return null;
  }
  if (typeof raw.title !== 'string' || typeof raw.content !== 'string') {
    return null;
  }
  const now = Date.now();
  const computedCount = tokenizeText(raw.content).length;
  const wordCount =
    typeof raw.wordCount === 'number' && Number.isFinite(raw.wordCount) && raw.wordCount >= 0
      ? Math.round(raw.wordCount)
      : computedCount;
  const rawIndex =
    typeof raw.currentIndex === 'number' && Number.isFinite(raw.currentIndex)
      ? Math.round(raw.currentIndex)
      : 0;
  const currentIndex = Math.max(0, Math.min(rawIndex, Math.max(0, wordCount - 1)));

  return {
    id: raw.id,
    title: raw.title.trim() || 'Untitled',
    content: raw.content,
    wordCount,
    currentIndex,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    lastReadAt:
      typeof raw.lastReadAt === 'number' && Number.isFinite(raw.lastReadAt) ? raw.lastReadAt : now,
  };
}

export function parseBackupJson(jsonText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new Error('Invalid JSON file');
  }

  if (!isRecord(parsed)) {
    throw new Error('Backup root must be a JSON object');
  }
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.books)) {
    throw new Error('Unsupported or corrupted SlowRead backup format');
  }

  const books: BookRecord[] = [];
  for (const entry of parsed.books) {
    const clean = sanitizeBook(entry);
    if (clean) {
      books.push(clean);
    }
  }

  return {
    schemaVersion: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    appName: 'SlowRead',
    settings: sanitizeSettings(parsed.settings),
    books,
  };
}

export function applyRestoreBooks(
  existingBooks: readonly BookRecord[],
  incomingBooks: readonly BookRecord[],
  mode: RestoreMode,
): BookRecord[] {
  if (mode === 'replace') {
    return incomingBooks.map((book) => ({ ...book }));
  }

  const byId = new Map<string, BookRecord>();
  for (const book of existingBooks) {
    byId.set(book.id, { ...book });
  }
  for (const incoming of incomingBooks) {
    const current = byId.get(incoming.id);
    if (!current || incoming.updatedAt >= current.updatedAt) {
      byId.set(incoming.id, { ...incoming });
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.lastReadAt - a.lastReadAt);
}

export function downloadBackupFile(payload: BackupPayload): void {
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `slowread-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
