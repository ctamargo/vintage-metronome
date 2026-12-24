export class WakeLockController {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  async enable(): Promise<void> {
    this.wanted = true;
    await this.request();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    await this.release();
  }

  bindVisibility(): void {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && this.wanted) {
        void this.request();
      }
    });
  }

  private async request(): Promise<void> {
    if (!this.wanted) return;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> } };
    if (!nav.wakeLock?.request) return;
    try {
      this.sentinel = await nav.wakeLock.request("screen");
      this.sentinel.addEventListener("release", () => {
        this.sentinel = null;
      });
    } catch {
      this.sentinel = null;
    }
  }

  private async release(): Promise<void> {
    try {
      await this.sentinel?.release();
    } catch {
      /* ignore */
    }
    this.sentinel = null;
  }
}
