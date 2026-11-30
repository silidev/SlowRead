import type { ReaderSettings, WordToken } from '../types';
import { computeWordDurationMs } from './timing';

export interface PlayerSnapshot {
  readonly isPlaying: boolean;
  readonly currentIndex: number;
  readonly totalWords: number;
  readonly currentToken: WordToken | null;
}

export interface PlayerCallbacks {
  readonly onChange: (snapshot: PlayerSnapshot) => void;
  readonly onPersistPosition?: (index: number) => void;
  readonly onComplete?: () => void;
}

export class RsvpPlayer {
  private tokens: readonly WordToken[] = [];
  private currentIndex = 0;
  private isPlaying = false;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private wordsSinceResume = 0;
  private settings: ReaderSettings;
  private readonly callbacks: PlayerCallbacks;

  constructor(settings: ReaderSettings, callbacks: PlayerCallbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
  }

  load(tokens: readonly WordToken[], startIndex = 0): void {
    this.pause(false);
    this.tokens = tokens;
    this.currentIndex = this.clampIndex(startIndex);
    this.emit();
  }

  updateSettings(settings: ReaderSettings): void {
    this.settings = settings;
  }

  getSnapshot(): PlayerSnapshot {
    return {
      isPlaying: this.isPlaying,
      currentIndex: this.currentIndex,
      totalWords: this.tokens.length,
      currentToken: this.tokens[this.currentIndex] ?? null,
    };
  }

  play(): void {
    if (this.isPlaying || this.tokens.length === 0) {
      return;
    }
    if (this.currentIndex >= this.tokens.length - 1) {
      this.currentIndex = 0;
    } else if (this.settings.resumeBackstep > 0 && this.currentIndex > 0) {
      this.currentIndex = Math.max(0, this.currentIndex - this.settings.resumeBackstep);
    }

    this.isPlaying = true;
    this.wordsSinceResume = 0;
    this.emit();
    this.scheduleNext();
  }

  pause(persist = true): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    const wasPlaying = this.isPlaying;
    this.isPlaying = false;
    if (wasPlaying) {
      this.emit();
      if (persist) {
        this.callbacks.onPersistPosition?.(this.currentIndex);
      }
    }
  }

  toggle(): void {
    if (this.isPlaying) {
      this.pause(true);
    } else {
      this.play();
    }
  }

  stepForward(): void {
    if (this.tokens.length === 0) {
      return;
    }
    this.pause(false);
    this.currentIndex = this.clampIndex(this.currentIndex + 1);
    this.emit();
    this.callbacks.onPersistPosition?.(this.currentIndex);
  }

  stepBackward(): void {
    if (this.tokens.length === 0) {
      return;
    }
    this.pause(false);
    this.currentIndex = this.clampIndex(this.currentIndex - 1);
    this.emit();
    this.callbacks.onPersistPosition?.(this.currentIndex);
  }

  prevSentence(): void {
    if (this.tokens.length === 0) {
      return;
    }
    this.pause(false);
    const currentSentence = this.tokens[this.currentIndex]?.sentenceIndex ?? 0;
    let target = this.currentIndex;

    while (target > 0 && this.tokens[target - 1]?.sentenceIndex === currentSentence) {
      target -= 1;
    }
    if (target === this.currentIndex && target > 0) {
      const prevSentenceIdx = this.tokens[target - 1]?.sentenceIndex ?? 0;
      target -= 1;
      while (target > 0 && this.tokens[target - 1]?.sentenceIndex === prevSentenceIdx) {
        target -= 1;
      }
    }
    this.currentIndex = target;
    this.emit();
    this.callbacks.onPersistPosition?.(this.currentIndex);
  }

  nextSentence(): void {
    if (this.tokens.length === 0) {
      return;
    }
    this.pause(false);
    const currentSentence = this.tokens[this.currentIndex]?.sentenceIndex ?? 0;
    let target = this.currentIndex;
    while (
      target < this.tokens.length - 1 &&
      this.tokens[target]?.sentenceIndex === currentSentence
    ) {
      target += 1;
    }
    this.currentIndex = target;
    this.emit();
    this.callbacks.onPersistPosition?.(this.currentIndex);
  }

  seek(index: number): void {
    if (this.tokens.length === 0) {
      return;
    }
    const wasPlaying = this.isPlaying;
    if (wasPlaying && this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.currentIndex = this.clampIndex(index);
    this.emit();
    this.callbacks.onPersistPosition?.(this.currentIndex);
    if (wasPlaying) {
      this.wordsSinceResume = 0;
      this.scheduleNext();
    }
  }

  destroy(): void {
    this.pause(false);
  }

  private scheduleNext(): void {
    const token = this.tokens[this.currentIndex];
    if (!token) {
      this.pause(true);
      return;
    }
    const delayMs = computeWordDurationMs(token, this.settings, this.wordsSinceResume);
    this.timerId = setTimeout(() => {
      this.timerId = null;
      if (!this.isPlaying) {
        return;
      }
      if (this.currentIndex >= this.tokens.length - 1) {
        this.isPlaying = false;
        this.emit();
        this.callbacks.onPersistPosition?.(this.currentIndex);
        this.callbacks.onComplete?.();
        return;
      }
      this.currentIndex += 1;
      this.wordsSinceResume += 1;
      if (this.currentIndex % 15 === 0) {
        this.callbacks.onPersistPosition?.(this.currentIndex);
      }
      this.emit();
      this.scheduleNext();
    }, delayMs);
  }

  private clampIndex(index: number): number {
    if (this.tokens.length === 0) {
      return 0;
    }
    return Math.max(0, Math.min(Math.round(index), this.tokens.length - 1));
  }

  private emit(): void {
    this.callbacks.onChange(this.getSnapshot());
  }
}
