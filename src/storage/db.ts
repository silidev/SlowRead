import type { BookRecord } from '../types';

const DB_NAME = 'slowread-db';
const DB_VERSION = 1;
const BOOKS_STORE = 'books';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BOOKS_STORE)) {
        const store = db.createObjectStore(BOOKS_STORE, { keyPath: 'id' });
        store.createIndex('lastReadAt', 'lastReadAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(BOOKS_STORE, mode);
        const store = tx.objectStore(BOOKS_STORE);
        const request = executor(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
      }),
  );
}

export async function getAllBooks(): Promise<BookRecord[]> {
  const books = await runTransaction('readonly', (store) => store.getAll() as IDBRequest<BookRecord[]>);
  return books.sort((a, b) => b.lastReadAt - a.lastReadAt);
}

export async function getBook(id: string): Promise<BookRecord | undefined> {
  return runTransaction('readonly', (store) => store.get(id) as IDBRequest<BookRecord | undefined>);
}

export async function putBook(book: BookRecord): Promise<void> {
  await runTransaction('readwrite', (store) => store.put(book));
}

export async function updateBookPosition(id: string, currentIndex: number): Promise<void> {
  const existing = await getBook(id);
  if (!existing) {
    return;
  }
  const now = Date.now();
  const clamped = Math.max(0, Math.min(currentIndex, Math.max(0, existing.wordCount - 1)));
  await putBook({
    ...existing,
    currentIndex: clamped,
    updatedAt: now,
    lastReadAt: now,
  });
}

export async function deleteBook(id: string): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(id));
}

export async function replaceAllBooks(books: readonly BookRecord[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(BOOKS_STORE, 'readwrite');
    const store = tx.objectStore(BOOKS_STORE);
    store.clear();
    for (const book of books) {
      store.put(book);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to replace books in IndexedDB'));
  });
}
