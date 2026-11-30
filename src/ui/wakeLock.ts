interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

export class WakeLockController {
  private sentinel: WakeLockSentinelLike | null = null;
  private shouldHold = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.shouldHold) {
          void this.acquire();
        }
      });
    }
  }

  async setActive(active: boolean): Promise<void> {
    this.shouldHold = active;
    if (active) {
      await this.acquire();
    } else {
      await this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.sentinel && !this.sentinel.released) {
      return;
    }
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithWakeLock) : null;
    if (!nav?.wakeLock) {
      return;
    }
    try {
      this.sentinel = await nav.wakeLock.request('screen');
    } catch {
      this.sentinel = null;
    }
  }

  private async release(): Promise<void> {
    if (!this.sentinel) {
      return;
    }
    try {
      await this.sentinel.release();
    } catch {
      // Ignore release errors
    } finally {
      this.sentinel = null;
    }
  }
}
