/** The part of the Screen Wake Lock API we use (so tests can pass a fake). */
export interface WakeLockApi {
  request(type: 'screen'): Promise<{ release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }>;
}

/**
 * Keeps the screen on while `want(true)` holds. The browser drops the lock when the
 * app is hidden, so call `resume()` when it is visible again. Fails quietly where
 * unsupported (iPhone Home Screen apps need iOS 18.4+).
 */
export class ScreenAwake {
  private lock: { release(): Promise<void> } | null = null;
  private wanted = false;
  private pending = false;

  constructor(private api: WakeLockApi | undefined, private visible: () => boolean) {}

  want(on: boolean): void {
    this.wanted = on;
    if (on) void this.acquire();
    else if (this.lock) {
      const l = this.lock;
      this.lock = null;
      void l.release().catch(() => {});
    }
  }

  resume(): void {
    if (this.wanted) void this.acquire();
  }

  get held(): boolean {
    return this.lock !== null;
  }

  private async acquire(): Promise<void> {
    if (!this.api || this.lock || this.pending || !this.visible()) return;
    this.pending = true;
    try {
      const l = await this.api.request('screen');
      l.addEventListener('release', () => {
        if (this.lock === l) this.lock = null;
      });
      this.lock = l;
      // Turned off while the request was in flight.
      if (!this.wanted) this.want(false);
    } catch {
      // Not allowed right now (e.g. low power mode). Try again on the next resume.
    } finally {
      this.pending = false;
    }
  }
}
