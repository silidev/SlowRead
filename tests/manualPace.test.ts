import { describe, it } from 'vitest';
import { ManualPaceTracker } from '../src/engine/manualPace';
import { assertEquals, resolveFilePath } from './assert';

const FILE_PATH = resolveFilePath(import.meta.url);

describe('ManualPaceTracker', () => {
  it('returns null until at least two steps are recorded', () => {
    const tracker = new ManualPaceTracker();
    assertEquals(tracker.getRollingWpm(1000, 30), null, {
      testName: 'empty tracker returns null',
      filePath: FILE_PATH,
    });
    assertEquals(tracker.recordStep(1000, 30), null, {
      testName: 'single step returns null',
      filePath: FILE_PATH,
    });
  });

  it('computes accurate rolling WPM within the configured window', () => {
    const tracker = new ManualPaceTracker();
    // 1 step every 2 seconds = 30 WPM
    tracker.recordStep(0, 30);
    tracker.recordStep(2000, 30);
    tracker.recordStep(4000, 30);
    const wpm = tracker.recordStep(6000, 30);

    assertEquals(wpm, 30, {
      testName: 'steady 2s stepping yields 30 WPM',
      filePath: FILE_PATH,
    });
  });

  it('prunes old steps outside the rolling window and expires when idle', () => {
    const tracker = new ManualPaceTracker();
    // Old slow steps at t=0, t=10s
    tracker.recordStep(0, 30);
    tracker.recordStep(10_000, 30);
    // New faster steps at t=40s, t=41s, t=42s (1s apart = 60 WPM); old steps outside 30s window
    tracker.recordStep(40_000, 30);
    tracker.recordStep(41_000, 30);
    const wpm = tracker.recordStep(42_000, 30);

    assertEquals(wpm, 60, {
      testName: 'old steps outside 30s window are pruned',
      filePath: FILE_PATH,
    });

    assertEquals(tracker.getRollingWpm(80_000, 30), null, {
      testName: 'expires to null once window elapses without steps',
      filePath: FILE_PATH,
    });
  });
});
