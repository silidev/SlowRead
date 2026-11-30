const MIN_SPAN_MS = 250;

export class ManualPaceTracker {
  private timestamps: number[] = [];

  recordStep(nowMs = Date.now(), windowSec = 30): number | null {
    this.timestamps.push(nowMs);
    this.prune(nowMs, windowSec);
    return this.getRollingWpm(nowMs, windowSec);
  }

  getRollingWpm(nowMs = Date.now(), windowSec = 30): number | null {
    this.prune(nowMs, windowSec);
    if (this.timestamps.length < 2) {
      return null;
    }
    const first = this.timestamps[0];
    const last = this.timestamps[this.timestamps.length - 1];
    if (first === undefined || last === undefined) {
      return null;
    }
    const intervals = this.timestamps.length - 1;
    const spanMs = Math.max(MIN_SPAN_MS, last - first);
    return Math.max(1, Math.round((intervals / spanMs) * 60_000));
  }

  clear(): void {
    this.timestamps = [];
  }

  private prune(nowMs: number, windowSec: number): void {
    const windowMs = Math.max(5, windowSec) * 1000;
    const cutoff = nowMs - windowMs;
    this.timestamps = this.timestamps.filter((ts) => ts >= cutoff && ts <= nowMs);
  }
}
