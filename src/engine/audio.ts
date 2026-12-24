export class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  unlocked = false;

  ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  setVolume(volume: number): void {
    if (!this.master || !this.ctx) return;
    const value = Math.min(1, Math.max(0, volume));
    this.master.gain.setTargetAtTime(value, this.ctx.currentTime, 0.015);
  }

  async unlock(): Promise<AudioContext> {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      try {
        await Promise.race([
          ctx.resume(),
          new Promise((resolve) => {
            window.setTimeout(resolve, 350);
          }),
        ]);
      } catch {
        /* gesture may still be required */
      }
    }
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
    this.unlocked = ctx.state === "running";
    return ctx;
  }
}

export function bindAudioUnlock(engine: AudioEngine, onUnlocked?: () => void): void {
  const unlock = () => {
    void engine.unlock().then(() => {
      if (engine.unlocked) onUnlocked?.();
    });
  };
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener("pointerdown", unlock, opts);
  window.addEventListener("touchstart", unlock, opts);
  window.addEventListener("keydown", unlock, opts);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && engine.ctx?.state === "suspended") {
      void engine.unlock();
    }
  });
}
