import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/700.css';
import './styles/themes.css';
import './styles/base.css';
import './styles/reader.css';

import { registerSW } from 'virtual:pwa-register';
import type { BookRecord, ReaderSettings, RestoreMode, WordToken } from './types';
import { RsvpPlayer } from './engine/player';
import { ManualPaceTracker } from './engine/manualPace';
import { tokenizeText } from './engine/tokenizer';
import { clampWpm } from './engine/timing';
import {
  deleteBook,
  getAllBooks,
  putBook,
  replaceAllBooks,
  updateBookPosition,
} from './storage/db';
import {
  loadActiveBookId,
  loadSettings,
  saveActiveBookId,
  saveSettings,
} from './storage/settings';
import {
  applyRestoreBooks,
  createBackupPayload,
  downloadBackupFile,
  parseBackupJson,
} from './storage/backup';
import { createBookRecord } from './importers/textImporter';
import { resolveLanguage, translate } from './i18n';
import { ReaderView } from './ui/readerView';
import { openLibraryModal } from './ui/libraryModal';
import { openSettingsModal } from './ui/settingsModal';
import { WakeLockController } from './ui/wakeLock';
import { checkForPwaUpdate, createBrowserPwaUpdateEnv } from './pwa/updater';

let swRegistration: ServiceWorkerRegistration | undefined;
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    swRegistration = registration;
  },
});

const pwaUpdateEnv = createBrowserPwaUpdateEnv(
  () => swRegistration,
  () => updateSW(true),
);

let settings: ReaderSettings = loadSettings();
let books: BookRecord[] = [];
let activeBook: BookRecord | null = null;
let activeTokens: WordToken[] = [];

const wakeLock = new WakeLockController();
const manualPace = new ManualPaceTracker();

function applyVisualSettings(current: ReaderSettings): void {
  const html = document.documentElement;
  html.dataset.theme = current.theme;
  html.dataset.font = current.fontFamily;
  html.lang = resolveLanguage(current.language);

  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) {
    const bgMap: Record<ReaderSettings['theme'], string> = {
      dark: '#12141a',
      amoled: '#000000',
      light: '#f7f8fb',
      sepia: '#f4ecd8',
    };
    metaTheme.content = bgMap[current.theme];
  }
}

function computeWpmDelta(currentWpm: number, direction: number): number {
  if (direction < 0) {
    if (currentWpm <= 20) return -1;
    if (currentWpm <= 100) return -5;
    if (currentWpm <= 300) return -10;
    return -25;
  }
  if (currentWpm < 20) return 1;
  if (currentWpm < 100) return 5;
  if (currentWpm < 300) return 10;
  return 25;
}

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Missing #app root element');
}

const player = new RsvpPlayer(settings, {
  onChange: (snapshot) => {
    if (snapshot.isPlaying) {
      manualPace.clear();
    }
    void wakeLock.setActive(snapshot.isPlaying && settings.keepScreenAwake);
    renderApp();
  },
  onPersistPosition: (index) => {
    if (!activeBook) {
      return;
    }
    const id = activeBook.id;
    activeBook = { ...activeBook, currentIndex: index, lastReadAt: Date.now() };
    books = books.map((b) => (b.id === id ? activeBook! : b));
    void updateBookPosition(id, index);
  },
});

function handleManualStepForward(): void {
  const snapshot = player.getSnapshot();
  if (snapshot.totalWords > 0 && snapshot.currentIndex < snapshot.totalWords - 1) {
    manualPace.recordStep(Date.now(), settings.manualWpmWindowSec);
  }
  player.stepForward();
}

const view = new ReaderView(appRoot, {
  onTogglePlay: () => player.toggle(),
  onStepBack: () => player.stepBackward(),
  onStepForward: () => handleManualStepForward(),
  onPrevSentence: () => player.prevSentence(),
  onNextSentence: () => player.nextSentence(),
  onSeek: (index) => player.seek(index),
  onAdjustWpm: (direction) => {
    const nextWpm = clampWpm(settings.wpm + computeWpmDelta(settings.wpm, direction));
    updateSettings({ ...settings, wpm: nextWpm });
  },
  onOpenLibrary: () => {
    player.pause(true);
    openLibraryModal(books, activeBook?.id ?? null, resolveLanguage(settings.language), {
      onSelectBook: (book) => selectBook(book),
      onAddBook: async (book) => {
        await putBook(book);
        books = [book, ...books.filter((b) => b.id !== book.id)];
      },
      onDeleteBook: async (id) => {
        await deleteBook(id);
        books = books.filter((b) => b.id !== id);
        if (activeBook?.id === id) {
          const next = books[0] ?? null;
          if (next) {
            selectBook(next);
          } else {
            activeBook = null;
            activeTokens = [];
            saveActiveBookId(null);
            player.load([], 0);
          }
        }
      },
    });
  },
  onOpenSettings: () => {
    player.pause(true);
    openSettingsModal(settings, resolveLanguage(settings.language), {
      onUpdateSettings: (next) => updateSettings(next),
      onDownloadBackup: () => {
        const payload = createBackupPayload(settings, books);
        downloadBackupFile(payload);
      },
      onRestoreBackup: async (jsonText: string, mode: RestoreMode) => {
        const parsed = parseBackupJson(jsonText);
        const merged = applyRestoreBooks(books, parsed.books, mode);
        await replaceAllBooks(merged);
        books = merged;
        if (mode === 'replace') {
          updateSettings(parsed.settings);
        }
        const preferred =
          (activeBook ? books.find((b) => b.id === activeBook?.id) : undefined) ?? books[0] ?? null;
        if (preferred) {
          selectBook(preferred);
        } else {
          activeBook = null;
          activeTokens = [];
          saveActiveBookId(null);
          player.load([], 0);
        }
        return books.length;
      },
      onCheckPwaUpdate: () => checkForPwaUpdate(pwaUpdateEnv),
    });
  },
  onLoadSample: () => {
    void loadSampleBook();
  },
});

function renderApp(): void {
  const lang = resolveLanguage(settings.language);
  const manualWpm = settings.showManualWpm
    ? manualPace.getRollingWpm(Date.now(), settings.manualWpmWindowSec)
    : null;
  view.applyTranslations(lang);
  view.render(activeBook, activeTokens, player.getSnapshot(), settings, lang, manualWpm);
}

function updateSettings(next: ReaderSettings): void {
  const fontChanged = next.fontFamily !== settings.fontFamily;
  settings = next;
  saveSettings(settings);
  applyVisualSettings(settings);
  player.updateSettings(settings);
  void wakeLock.setActive(player.getSnapshot().isPlaying && settings.keepScreenAwake);
  renderApp();
  if (fontChanged && 'fonts' in document) {
    void document.fonts.ready.then(() => view.refitCurrentWord());
  }
}

function selectBook(book: BookRecord): void {
  activeBook = book;
  activeTokens = tokenizeText(book.content);
  manualPace.clear();
  saveActiveBookId(book.id);
  player.load(activeTokens, book.currentIndex);
}

async function loadSampleBook(): Promise<void> {
  const lang = resolveLanguage(settings.language);
  const sample = createBookRecord(
    translate(lang, 'sampleTitle'),
    translate(lang, 'sampleContent'),
  );
  await putBook(sample);
  books = [sample, ...books];
  selectBook(sample);
}

function bindKeyboardShortcuts(): void {
  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
    ) {
      return;
    }
    if (document.querySelector('.modal-backdrop')) {
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      player.toggle();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      player.stepBackward();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleManualStepForward();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      updateSettings({ ...settings, wpm: clampWpm(settings.wpm + computeWpmDelta(settings.wpm, 1)) });
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      updateSettings({ ...settings, wpm: clampWpm(settings.wpm + computeWpmDelta(settings.wpm, -1)) });
    }
  });
}

async function bootstrap(): Promise<void> {
  applyVisualSettings(settings);
  bindKeyboardShortcuts();

  books = await getAllBooks();
  const savedId = loadActiveBookId();
  const initialBook = (savedId ? books.find((b) => b.id === savedId) : undefined) ?? books[0] ?? null;

  if (initialBook) {
    selectBook(initialBook);
  } else {
    renderApp();
  }

  if ('fonts' in document) {
    void document.fonts.ready.then(() => view.refitCurrentWord());
  }
}

void bootstrap();
