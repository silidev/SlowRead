import { afterEach, describe, it, vi } from 'vitest';
import { RsvpPlayer } from '../src/engine/player';
import { tokenizeText } from '../src/engine/tokenizer';
import { DEFAULT_SETTINGS } from '../src/storage/settings';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('RsvpPlayer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('steps forward and backward one word at a time while paused', () => {
    const persisted: number[] = [];
    const player = new RsvpPlayer(DEFAULT_SETTINGS, {
      onChange: () => {},
      onPersistPosition: (idx) => persisted.push(idx),
    });

    player.load(tokenizeText('One two three four.'), 1);
    player.stepForward();
    assertEquals(player.getSnapshot().currentIndex, 2, {
      testName: 'stepForward advances by 1',
      filePath: FILE_PATH,
    });

    player.stepBackward();
    assertEquals(player.getSnapshot().currentIndex, 1, {
      testName: 'stepBackward moves back by 1',
      filePath: FILE_PATH,
    });

    assertEquals(persisted, [2, 1], {
      testName: 'steppers persist position',
      filePath: FILE_PATH,
    });
  });

  it('advances automatically during play and stops cleanly on pause', () => {
    vi.useFakeTimers();
    const player = new RsvpPlayer(
      {
        ...DEFAULT_SETTINGS,
        wpm: 60,
        wordLengthWeight: 0,
        punctuationPauses: false,
        rampUpEnabled: false,
      },
      { onChange: () => {} },
    );

    player.load(tokenizeText('Alpha Beta Gamma'), 0);
    player.play();
    assertEquals(player.getSnapshot().isPlaying, true, {
      testName: 'play starts playback',
      filePath: FILE_PATH,
    });

    vi.advanceTimersByTime(1000);
    assertEquals(player.getSnapshot().currentIndex, 1, {
      testName: 'advances after 1000ms at 60 WPM',
      filePath: FILE_PATH,
    });

    player.pause();
    vi.advanceTimersByTime(3000);
    assertEquals(player.getSnapshot().currentIndex, 1, {
      testName: 'stays paused after pause()',
      filePath: FILE_PATH,
    });

    player.play();
    assertEquals(player.getSnapshot().currentIndex, 1, {
      testName: 'resumes directly at paused word without stepping back',
      filePath: FILE_PATH,
    });
  });

  it('navigates between sentences', () => {
    const player = new RsvpPlayer(DEFAULT_SETTINGS, { onChange: () => {} });
    player.load(tokenizeText('One two. Three four. Five six.'), 1);

    player.nextSentence();
    assertEquals(player.getSnapshot().currentIndex, 2, {
      testName: 'nextSentence jumps to next sentence start',
      filePath: FILE_PATH,
    });

    player.prevSentence();
    assertEquals(player.getSnapshot().currentIndex, 0, {
      testName: 'prevSentence jumps to previous sentence start',
      filePath: FILE_PATH,
    });
  });
});
