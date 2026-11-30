import type { BookRecord, ResolvedLanguage } from '../types';
import { translate } from '../i18n';
import {
  createBookRecord,
  stripMarkdownFormatting,
  suggestTitleFromText,
} from '../importers/textImporter';
import { parseEpubFile } from '../importers/epubImporter';
import { showChoiceModal } from './confirmModal';

export interface LibraryModalCallbacks {
  readonly onSelectBook: (book: BookRecord) => void;
  readonly onAddBook: (book: BookRecord) => Promise<void>;
  readonly onDeleteBook: (id: string) => Promise<void>;
}

export function openLibraryModal(
  books: readonly BookRecord[],
  activeBookId: string | null,
  lang: ResolvedLanguage,
  callbacks: LibraryModalCallbacks,
): void {
  const existing = document.getElementById('library-modal-backdrop');
  existing?.remove();

  let currentBooks = [...books];
  let mode: 'list' | 'add' = 'list';

  const backdrop = document.createElement('div');
  backdrop.id = 'library-modal-backdrop';
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const card = document.createElement('div');
  card.className = 'modal-card modal-card-wide';

  const closeModal = (): void => {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  const renderList = (): void => {
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'modal-header';

    const title = document.createElement('h2');
    title.className = 'modal-title';
    title.textContent = translate(lang, 'libraryTitle');

    const headerActions = document.createElement('div');
    headerActions.className = 'modal-header-actions';

    const addBtn = document.createElement('button');
    addBtn.id = 'btn-library-add-text';
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary';
    addBtn.textContent = `+ ${translate(lang, 'addNewText')}`;
    addBtn.title = translate(lang, 'addNewText');
    addBtn.addEventListener('click', () => {
      mode = 'add';
      renderAddForm();
    });

    const closeBtn = document.createElement('button');
    closeBtn.id = 'btn-library-close';
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.title = translate(lang, 'close');
    closeBtn.addEventListener('click', closeModal);

    headerActions.append(addBtn, closeBtn);
    header.append(title, headerActions);
    card.appendChild(header);

    const listEl = document.createElement('div');
    listEl.id = 'library-book-list';
    listEl.className = 'library-list';

    if (currentBooks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent = translate(lang, 'noBooksYet');
      listEl.appendChild(empty);
    } else {
      for (const book of currentBooks) {
        const pct =
          book.wordCount > 0 ? Math.round(((book.currentIndex + 1) / book.wordCount) * 100) : 0;

        const row = document.createElement('div');
        row.className = `library-item${book.id === activeBookId ? ' is-active' : ''}`;

        const info = document.createElement('div');
        info.className = 'library-item-info';
        info.addEventListener('click', () => {
          callbacks.onSelectBook(book);
          closeModal();
        });

        const itemTitle = document.createElement('div');
        itemTitle.className = 'library-item-title';
        itemTitle.textContent = book.title;

        const meta = document.createElement('div');
        meta.className = 'library-item-meta';
        meta.textContent = `${translate(lang, 'wordsCount', { count: book.wordCount })} · ${pct} %`;

        const bar = document.createElement('div');
        bar.className = 'library-item-bar';
        const fill = document.createElement('div');
        fill.className = 'library-item-bar-fill';
        fill.style.width = `${pct}%`;
        bar.appendChild(fill);

        info.append(itemTitle, meta, bar);

        const actions = document.createElement('div');
        actions.className = 'library-item-actions';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn btn-secondary btn-sm';
        openBtn.textContent = translate(lang, 'openBook');
        openBtn.title = translate(lang, 'openBook');
        openBtn.addEventListener('click', () => {
          callbacks.onSelectBook(book);
          closeModal();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger btn-sm';
        delBtn.textContent = '🗑';
        delBtn.title = translate(lang, 'deleteBook');
        delBtn.addEventListener('click', async () => {
          const choice = await showChoiceModal({
            title: translate(lang, 'confirmDeleteTitle'),
            body: translate(lang, 'confirmDeleteBody', { title: book.title }),
            actions: [
              { id: 'cancel', label: translate(lang, 'cancel'), variant: 'secondary' },
              { id: 'delete', label: translate(lang, 'deleteBook'), variant: 'danger' },
            ],
          });
          if (choice === 'delete') {
            await callbacks.onDeleteBook(book.id);
            currentBooks = currentBooks.filter((item) => item.id !== book.id);
            renderList();
          }
        });

        actions.append(openBtn, delBtn);
        row.append(info, actions);
        listEl.appendChild(row);
      }
    }

    card.appendChild(listEl);
  };

  const renderAddForm = (): void => {
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'modal-header';

    const backBtn = document.createElement('button');
    backBtn.id = 'btn-add-back';
    backBtn.type = 'button';
    backBtn.className = 'btn btn-secondary btn-sm';
    backBtn.textContent = `← ${translate(lang, 'backToLibrary')}`;
    backBtn.title = translate(lang, 'backToLibrary');
    backBtn.addEventListener('click', () => {
      mode = 'list';
      renderList();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.title = translate(lang, 'close');
    closeBtn.addEventListener('click', closeModal);

    header.append(backBtn, closeBtn);
    card.appendChild(header);

    const form = document.createElement('form');
    form.id = 'add-book-form';
    form.className = 'add-book-form';

    const toolsRow = document.createElement('div');
    toolsRow.className = 'import-tools-row';

    const pasteBtn = document.createElement('button');
    pasteBtn.id = 'btn-paste-clipboard';
    pasteBtn.type = 'button';
    pasteBtn.className = 'btn btn-secondary btn-sm';
    pasteBtn.textContent = `📋 ${translate(lang, 'pasteFromClipboard')}`;
    pasteBtn.title = translate(lang, 'pasteFromClipboard');

    const fileLabel = document.createElement('label');
    fileLabel.className = 'btn btn-secondary btn-sm file-btn';
    fileLabel.textContent = `📄 ${translate(lang, 'importFile')}`;
    fileLabel.title = translate(lang, 'importFile');

    const fileInput = document.createElement('input');
    fileInput.id = 'input-import-file';
    fileInput.type = 'file';
    fileInput.accept = '.txt,.md,.markdown,.epub';
    fileInput.className = 'sr-only';
    fileLabel.appendChild(fileInput);

    toolsRow.append(pasteBtn, fileLabel);

    const titleLabel = document.createElement('label');
    titleLabel.className = 'field-label';
    titleLabel.textContent = translate(lang, 'bookTitleLabel');

    const titleInput = document.createElement('input');
    titleInput.id = 'input-book-title';
    titleInput.type = 'text';
    titleInput.className = 'text-input';
    titleInput.placeholder = translate(lang, 'bookTitlePlaceholder');

    const contentLabel = document.createElement('label');
    contentLabel.className = 'field-label';
    contentLabel.textContent = translate(lang, 'bookContentLabel');

    const contentArea = document.createElement('textarea');
    contentArea.id = 'input-book-content';
    contentArea.className = 'text-area';
    contentArea.rows = 7;
    contentArea.placeholder = translate(lang, 'bookContentPlaceholder');

    const errorEl = document.createElement('p');
    errorEl.id = 'add-book-error';
    errorEl.className = 'form-error hidden';

    const saveBtn = document.createElement('button');
    saveBtn.id = 'btn-save-book';
    saveBtn.type = 'submit';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = translate(lang, 'saveBook');
    saveBtn.title = translate(lang, 'saveBook');

    const showError = (message: string): void => {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    };

    const clearError = (): void => {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    };

    pasteBtn.addEventListener('click', async () => {
      clearError();
      try {
        const text = await navigator.clipboard.readText();
        if (text.trim().length > 0) {
          contentArea.value = text;
          if (!titleInput.value.trim()) {
            titleInput.value = suggestTitleFromText(text);
          }
        }
      } catch {
        showError(translate(lang, 'errorClipboard'));
      }
    });

    fileInput.addEventListener('change', async () => {
      clearError();
      const file = fileInput.files?.[0];
      if (!file) {
        return;
      }
      try {
        if (file.name.toLowerCase().endsWith('.epub')) {
          const imported = await parseEpubFile(file);
          titleInput.value = imported.title;
          contentArea.value = imported.content;
        } else {
          const raw = await file.text();
          const isMd = /\.(md|markdown)$/i.test(file.name);
          const clean = isMd ? stripMarkdownFormatting(raw) : raw;
          contentArea.value = clean;
          if (!titleInput.value.trim()) {
            titleInput.value = file.name.replace(/\.(txt|md|markdown)$/i, '') || suggestTitleFromText(clean);
          }
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        showError(translate(lang, 'errorImportFile', { reason }));
      } finally {
        fileInput.value = '';
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearError();
      const text = contentArea.value.trim();
      if (text.length === 0) {
        showError(translate(lang, 'errorEmptyText'));
        return;
      }
      const book = createBookRecord(titleInput.value, text);
      if (book.wordCount === 0) {
        showError(translate(lang, 'errorEmptyText'));
        return;
      }
      await callbacks.onAddBook(book);
      callbacks.onSelectBook(book);
      closeModal();
    });

    form.append(toolsRow, titleLabel, titleInput, contentLabel, contentArea, errorEl, saveBtn);
    card.appendChild(form);
  };

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeModal();
    }
  });
  document.addEventListener('keydown', onKeyDown);

  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  if (mode === 'list') {
    renderList();
  }
}
