import type { BookRecord, ReaderSettings, ResolvedLanguage, WordToken } from '../types';
import type { PlayerSnapshot } from '../engine/player';
import { splitWordByOrp } from '../engine/orp';
import { getSentenceRange } from '../engine/tokenizer';
import { estimateRemainingMs } from '../engine/timing';
import { formatRemainingTime, translate } from '../i18n';
import { computeFittedFontSize } from './fitText';

export interface ReaderViewCallbacks {
  readonly onTogglePlay: () => void;
  readonly onStepBack: () => void;
  readonly onStepForward: () => void;
  readonly onPrevSentence: () => void;
  readonly onNextSentence: () => void;
  readonly onSeek: (index: number) => void;
  readonly onAdjustWpm: (delta: number) => void;
  readonly onOpenLibrary: () => void;
  readonly onOpenSettings: () => void;
  readonly onLoadSample: () => void;
}

export class ReaderView {
  private readonly root: HTMLElement;
  private readonly callbacks: ReaderViewCallbacks;
  private readonly stageEl: HTMLElement;
  private readonly wordEl: HTMLElement;
  private readonly guidesEl: HTMLElement;
  private readonly contextEl: HTMLElement;
  private readonly emptyEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly progressTextEl: HTMLElement;
  private readonly manualWpmEl: HTMLElement;
  private readonly remainingTextEl: HTMLElement;
  private readonly scrubberEl: HTMLInputElement;
  private readonly thinBarFillEl: HTMLElement;
  private readonly wpmBadgeEl: HTMLElement;
  private readonly playBtnEl: HTMLButtonElement;
  private readonly prevWordBtnEl: HTMLButtonElement;
  private readonly nextWordBtnEl: HTMLButtonElement;
  private readonly prevSentBtnEl: HTMLButtonElement;
  private readonly nextSentBtnEl: HTMLButtonElement;
  private readonly slowerBtnEl: HTMLButtonElement;
  private readonly fasterBtnEl: HTMLButtonElement;
  private readonly libraryBtnEl: HTMLButtonElement;
  private readonly settingsBtnEl: HTMLButtonElement;
  private readonly fullscreenBtnEl: HTMLButtonElement;
  private readonly emptyLibBtnEl: HTMLButtonElement;
  private readonly emptySampleBtnEl: HTMLButtonElement;
  private readonly emptyTitleEl: HTMLElement;
  private readonly emptyHintEl: HTMLElement;
  private readonly tapLeftEl: HTMLElement;
  private readonly tapCenterEl: HTMLElement;
  private readonly tapRightEl: HTMLElement;

  private lastSnapshot: PlayerSnapshot = {
    isPlaying: false,
    currentIndex: 0,
    totalWords: 0,
    currentToken: null,
  };
  private lastSettings: ReaderSettings | null = null;

  constructor(container: HTMLElement, callbacks: ReaderViewCallbacks) {
    this.callbacks = callbacks;
    container.innerHTML = `
      <div id="reader-shell" class="reader-shell is-paused">
        <header id="reader-topbar" class="reader-topbar">
          <div class="topbar-left">
            <button id="btn-open-library" type="button" class="icon-btn" title="Library">📚 <span id="lbl-library">Library</span></button>
          </div>
          <div id="reader-book-title" class="book-title-pill">SlowRead</div>
          <div class="topbar-right">
            <button id="btn-fullscreen" type="button" class="icon-btn" title="Fullscreen">⛶</button>
            <button id="btn-open-settings" type="button" class="icon-btn" title="Settings">⚙️</button>
          </div>
        </header>

        <main id="reader-stage" class="reader-stage">
          <div id="orp-guides" class="orp-guides" aria-hidden="true">
            <span class="orp-tick orp-tick-top"></span>
            <span class="orp-tick orp-tick-bottom"></span>
          </div>

          <div id="word-display" class="word-display" aria-live="off"></div>

          <div id="empty-state" class="empty-state hidden">
            <h1 id="empty-title">Welcome to SlowRead</h1>
            <p id="empty-hint"></p>
            <div class="empty-actions">
              <button id="btn-empty-library" type="button" class="btn btn-primary"></button>
              <button id="btn-empty-sample" type="button" class="btn btn-secondary"></button>
            </div>
          </div>

          <div id="tap-zones" class="tap-zones" aria-hidden="true">
            <div id="tap-zone-left" class="tap-zone tap-zone-left"></div>
            <div id="tap-zone-center" class="tap-zone tap-zone-center"></div>
            <div id="tap-zone-right" class="tap-zone tap-zone-right"></div>
          </div>
        </main>

        <div id="context-preview" class="context-preview hidden"></div>

        <footer id="reader-controls" class="reader-controls">
          <div class="progress-row">
            <input id="progress-scrubber" class="progress-scrubber" type="range" min="0" max="0" value="0" aria-label="Reading position" />
            <div class="progress-meta">
              <span id="progress-text"></span>
              <span id="manual-wpm-badge" class="manual-wpm-badge hidden"></span>
              <span id="remaining-text"></span>
            </div>
          </div>

          <div class="controls-row">
            <div class="controls-left">
              <div class="wpm-group">
                <button id="btn-wpm-slower" type="button" class="ctrl-btn ctrl-btn-sm">−</button>
                <span id="wpm-badge" class="wpm-badge">120 WPM</span>
                <button id="btn-wpm-faster" type="button" class="ctrl-btn ctrl-btn-sm">+</button>
              </div>

              <div class="transport-group">
                <button id="btn-prev-sentence" type="button" class="ctrl-btn ctrl-btn-sm">⏮</button>
                <button id="btn-prev-word" type="button" class="ctrl-btn ctrl-btn-step">◀</button>
                <button id="btn-play-pause" type="button" class="ctrl-btn ctrl-btn-play">▶</button>
                <button id="btn-next-sentence" type="button" class="ctrl-btn ctrl-btn-sm">⏭</button>
              </div>
            </div>

            <button id="btn-next-word" type="button" class="ctrl-btn ctrl-btn-next-word">▶</button>
          </div>
        </footer>

        <div id="thin-progress-bar" class="thin-progress-bar" aria-hidden="true">
          <div id="thin-progress-fill" class="thin-progress-fill"></div>
        </div>
      </div>
    `;

    this.root = this.requireEl('#reader-shell');
    this.stageEl = this.requireEl('#reader-stage');
    this.wordEl = this.requireEl('#word-display');
    this.guidesEl = this.requireEl('#orp-guides');
    this.contextEl = this.requireEl('#context-preview');
    this.emptyEl = this.requireEl('#empty-state');
    this.titleEl = this.requireEl('#reader-book-title');
    this.progressTextEl = this.requireEl('#progress-text');
    this.manualWpmEl = this.requireEl('#manual-wpm-badge');
    this.remainingTextEl = this.requireEl('#remaining-text');
    this.scrubberEl = this.requireEl<HTMLInputElement>('#progress-scrubber');
    this.thinBarFillEl = this.requireEl('#thin-progress-fill');
    this.wpmBadgeEl = this.requireEl('#wpm-badge');
    this.playBtnEl = this.requireEl<HTMLButtonElement>('#btn-play-pause');
    this.prevWordBtnEl = this.requireEl<HTMLButtonElement>('#btn-prev-word');
    this.nextWordBtnEl = this.requireEl<HTMLButtonElement>('#btn-next-word');
    this.prevSentBtnEl = this.requireEl<HTMLButtonElement>('#btn-prev-sentence');
    this.nextSentBtnEl = this.requireEl<HTMLButtonElement>('#btn-next-sentence');
    this.slowerBtnEl = this.requireEl<HTMLButtonElement>('#btn-wpm-slower');
    this.fasterBtnEl = this.requireEl<HTMLButtonElement>('#btn-wpm-faster');
    this.libraryBtnEl = this.requireEl<HTMLButtonElement>('#btn-open-library');
    this.settingsBtnEl = this.requireEl<HTMLButtonElement>('#btn-open-settings');
    this.fullscreenBtnEl = this.requireEl<HTMLButtonElement>('#btn-fullscreen');
    this.emptyLibBtnEl = this.requireEl<HTMLButtonElement>('#btn-empty-library');
    this.emptySampleBtnEl = this.requireEl<HTMLButtonElement>('#btn-empty-sample');
    this.emptyTitleEl = this.requireEl('#empty-title');
    this.emptyHintEl = this.requireEl('#empty-hint');
    this.tapLeftEl = this.requireEl('#tap-zone-left');
    this.tapCenterEl = this.requireEl('#tap-zone-center');
    this.tapRightEl = this.requireEl('#tap-zone-right');

    this.bindEvents();
  }

  private requireEl<T extends HTMLElement = HTMLElement>(selector: string): T {
    const el = document.querySelector<T>(selector);
    if (!el) {
      throw new Error(`Missing required element: ${selector}`);
    }
    return el;
  }

  private bindEvents(): void {
    this.playBtnEl.addEventListener('click', () => this.callbacks.onTogglePlay());
    this.prevWordBtnEl.addEventListener('click', () => this.callbacks.onStepBack());
    this.nextWordBtnEl.addEventListener('click', () => this.callbacks.onStepForward());
    this.prevSentBtnEl.addEventListener('click', () => this.callbacks.onPrevSentence());
    this.nextSentBtnEl.addEventListener('click', () => this.callbacks.onNextSentence());
    this.slowerBtnEl.addEventListener('click', () => this.callbacks.onAdjustWpm(-1));
    this.fasterBtnEl.addEventListener('click', () => this.callbacks.onAdjustWpm(1));
    this.libraryBtnEl.addEventListener('click', () => this.callbacks.onOpenLibrary());
    this.settingsBtnEl.addEventListener('click', () => this.callbacks.onOpenSettings());
    this.emptyLibBtnEl.addEventListener('click', () => this.callbacks.onOpenLibrary());
    this.emptySampleBtnEl.addEventListener('click', () => this.callbacks.onLoadSample());

    this.scrubberEl.addEventListener('input', () => {
      this.callbacks.onSeek(Number(this.scrubberEl.value));
    });

    this.tapCenterEl.addEventListener('click', () => this.callbacks.onTogglePlay());
    this.tapLeftEl.addEventListener('click', () => {
      if (this.lastSnapshot.isPlaying) {
        this.callbacks.onTogglePlay();
      } else {
        this.callbacks.onStepBack();
      }
    });
    this.tapRightEl.addEventListener('click', () => {
      if (this.lastSnapshot.isPlaying) {
        this.callbacks.onTogglePlay();
      } else {
        this.callbacks.onStepForward();
      }
    });

    this.fullscreenBtnEl.addEventListener('click', () => {
      void this.toggleFullscreen();
    });

    window.addEventListener('resize', () => {
      this.refitCurrentWord();
    });
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported mobile browsers
    }
  }

  applyTranslations(lang: ResolvedLanguage): void {
    const libLabel = this.libraryBtnEl.querySelector('#lbl-library');
    if (libLabel) {
      libLabel.textContent = translate(lang, 'library');
    }
    this.libraryBtnEl.title = translate(lang, 'library');
    this.settingsBtnEl.title = translate(lang, 'settings');
    this.fullscreenBtnEl.title = translate(lang, 'fullscreen');
    this.prevWordBtnEl.title = translate(lang, 'prevWord');
    this.nextWordBtnEl.title = translate(lang, 'nextWord');
    this.prevSentBtnEl.title = translate(lang, 'prevSentence');
    this.nextSentBtnEl.title = translate(lang, 'nextSentence');
    this.slowerBtnEl.title = translate(lang, 'slower');
    this.fasterBtnEl.title = translate(lang, 'faster');
    this.emptyTitleEl.textContent = translate(lang, 'emptyTitle');
    this.emptyHintEl.textContent = translate(lang, 'emptyHint');
    this.emptyLibBtnEl.textContent = translate(lang, 'openLibrary');
    this.emptyLibBtnEl.title = translate(lang, 'openLibrary');
    this.emptySampleBtnEl.textContent = translate(lang, 'addSampleText');
    this.emptySampleBtnEl.title = translate(lang, 'addSampleText');
  }

  render(
    book: BookRecord | null,
    tokens: readonly WordToken[],
    snapshot: PlayerSnapshot,
    settings: ReaderSettings,
    lang: ResolvedLanguage,
    manualWpm: number | null = null,
  ): void {
    this.lastSnapshot = snapshot;
    this.lastSettings = settings;

    const hasBook = book !== null && tokens.length > 0;
    this.root.classList.toggle('is-playing', snapshot.isPlaying);
    this.root.classList.toggle('is-paused', !snapshot.isPlaying);
    this.emptyEl.classList.toggle('hidden', hasBook);
    this.wordEl.classList.toggle('hidden', !hasBook);
    this.guidesEl.classList.toggle('hidden', !hasBook || !settings.orpEnabled);

    this.titleEl.textContent = book ? book.title : translate(lang, 'appName');
    this.wpmBadgeEl.textContent = `${settings.wpm} ${translate(lang, 'wpmUnit')}`;
    this.playBtnEl.textContent = snapshot.isPlaying ? '⏸' : '▶';
    this.playBtnEl.title = translate(lang, snapshot.isPlaying ? 'pause' : 'play');

    this.prevWordBtnEl.disabled = !hasBook || snapshot.currentIndex <= 0;
    this.nextWordBtnEl.disabled = !hasBook || snapshot.currentIndex >= tokens.length - 1;
    this.prevSentBtnEl.disabled = !hasBook || snapshot.currentIndex <= 0;
    this.nextSentBtnEl.disabled = !hasBook || snapshot.currentIndex >= tokens.length - 1;
    this.playBtnEl.disabled = !hasBook;
    this.scrubberEl.disabled = !hasBook;

    if (!hasBook) {
      this.wordEl.textContent = '';
      this.contextEl.classList.add('hidden');
      this.progressTextEl.textContent = '';
      this.manualWpmEl.classList.add('hidden');
      this.remainingTextEl.textContent = '';
      this.thinBarFillEl.style.width = '0%';
      this.scrubberEl.max = '0';
      this.scrubberEl.value = '0';
      return;
    }

    const maxIdx = Math.max(0, tokens.length - 1);
    this.scrubberEl.max = String(maxIdx);
    this.scrubberEl.value = String(snapshot.currentIndex);

    const percent = Math.round(((snapshot.currentIndex + 1) / tokens.length) * 100);
    this.thinBarFillEl.style.width = `${percent}%`;
    this.progressTextEl.textContent = translate(lang, 'wordProgress', {
      current: snapshot.currentIndex + 1,
      total: tokens.length,
      percent,
    });

    const remainingMs = estimateRemainingMs(tokens, snapshot.currentIndex, settings);
    this.remainingTextEl.textContent =
      snapshot.currentIndex >= tokens.length - 1
        ? translate(lang, 'finishedReading')
        : formatRemainingTime(lang, remainingMs);

    if (!snapshot.isPlaying && settings.showManualWpm && manualWpm !== null) {
      this.manualWpmEl.textContent = translate(lang, 'manualWpmBadge', {
        wpm: manualWpm,
        sec: settings.manualWpmWindowSec,
      });
      this.manualWpmEl.classList.remove('hidden');
    } else {
      this.manualWpmEl.classList.add('hidden');
    }

    this.renderWord(snapshot.currentToken?.text ?? '', settings);
    this.renderContext(tokens, snapshot, settings);
  }

  refitCurrentWord(): void {
    if (!this.lastSettings || !this.lastSnapshot.currentToken) {
      return;
    }
    this.renderWord(this.lastSnapshot.currentToken.text, this.lastSettings);
  }

  private renderWord(word: string, settings: ReaderSettings): void {
    const stageWidth = this.stageEl.clientWidth || window.innerWidth;
    const computedFont = getComputedStyle(this.wordEl).fontFamily || 'sans-serif';
    const fittedSize = computeFittedFontSize(
      word,
      settings.fontSizePx,
      stageWidth,
      computedFont,
      settings.orpEnabled,
    );

    this.wordEl.style.fontSize = `${fittedSize}px`;
    this.wordEl.classList.toggle('word-display-orp', settings.orpEnabled);

    if (!settings.orpEnabled) {
      this.wordEl.textContent = word;
      return;
    }

    const parts = splitWordByOrp(word);
    this.wordEl.innerHTML = '';

    const beforeSpan = document.createElement('span');
    beforeSpan.className = 'orp-before';
    beforeSpan.textContent = parts.before;

    const pivotSpan = document.createElement('span');
    pivotSpan.className = 'orp-pivot';
    pivotSpan.textContent = parts.pivot;

    const afterSpan = document.createElement('span');
    afterSpan.className = 'orp-after';
    afterSpan.textContent = parts.after;

    this.wordEl.append(beforeSpan, pivotSpan, afterSpan);
  }

  private renderContext(
    tokens: readonly WordToken[],
    snapshot: PlayerSnapshot,
    settings: ReaderSettings,
  ): void {
    if (snapshot.isPlaying || !settings.showContextOnPause || tokens.length === 0) {
      this.contextEl.classList.add('hidden');
      return;
    }

    const { start, end } = getSentenceRange(tokens, snapshot.currentIndex);
    this.contextEl.innerHTML = '';
    for (let i = start; i <= end; i += 1) {
      const tok = tokens[i];
      if (!tok) {
        continue;
      }
      if (i > start) {
        this.contextEl.appendChild(document.createTextNode(' '));
      }
      if (i === snapshot.currentIndex) {
        const mark = document.createElement('mark');
        mark.className = 'context-active-word';
        mark.textContent = tok.text;
        this.contextEl.appendChild(mark);
      } else {
        this.contextEl.appendChild(document.createTextNode(tok.text));
      }
    }
    this.contextEl.classList.remove('hidden');
  }
}
