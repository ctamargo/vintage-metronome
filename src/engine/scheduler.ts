import {
  collectDrumEvents,
  getGroove,
  type GrooveId,
  type PlayMode,
} from "./drums";
import {
  LOOKAHEAD_MS,
  SCHEDULE_AHEAD_SEC,
  describeTick,
  secondsPerTick,
  type SubdivisionId,
  type TickInfo,
  type TimeSignatureId,
  type VoiceId,
} from "./timing";
import { playClick, playDrumHits } from "./sounds";

export interface SchedulerSettings {
  bpm: number;
  subdivision: SubdivisionId;
  signature: TimeSignatureId;
  accentEnabled: boolean;
  voice: VoiceId;
  mode: PlayMode;
  grooveId: GrooveId;
  layerClick: boolean;
}

export interface ScheduledVisual {
  time: number;
  info: TickInfo;
}

export class MetronomeScheduler {
  private timer: number | null = null;
  private nextNoteTime = 0;
  private tickIndex = 0;
  private drumStep = 0;
  private drumBarStart = 0;
  private startTime = 0;
  private running = false;
  readonly visuals: ScheduledVisual[] = [];

  constructor(
    private readonly getContext: () => AudioContext,
    private readonly getDestination: () => AudioNode,
    private readonly getSettings: () => SchedulerSettings,
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  get beatStartTime(): number {
    return this.startTime;
  }

  start(): void {
    if (this.running) return;
    const ctx = this.getContext();
    this.running = true;
    this.tickIndex = 0;
    this.drumStep = 0;
    this.visuals.length = 0;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.startTime = this.nextNoteTime;
    this.drumBarStart = this.nextNoteTime;
    this.schedulerTick();
    this.timer = window.setInterval(() => this.schedulerTick(), LOOKAHEAD_MS);
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.visuals.length = 0;
  }

  /** Consume visual events whose audio time has arrived. */
  takeDueVisuals(audioTime: number): ScheduledVisual[] {
    const due: ScheduledVisual[] = [];
    while (this.visuals.length > 0 && this.visuals[0]!.time <= audioTime + 0.012) {
      due.push(this.visuals.shift()!);
    }
    return due;
  }

  private schedulerTick(): void {
    if (!this.running) return;
    const ctx = this.getContext();
    const settings = this.getSettings();
    const horizon = ctx.currentTime + SCHEDULE_AHEAD_SEC;
    const playClickLayer = settings.mode === "metronome" || settings.layerClick;
    const playDrums = settings.mode === "drums";

    if (this.nextNoteTime < ctx.currentTime - 0.02) {
      while (this.nextNoteTime < ctx.currentTime) {
        this.nextNoteTime += secondsPerTick(settings.bpm, settings.subdivision);
        this.tickIndex += 1;
      }
    }

    if (playClickLayer) {
      while (this.nextNoteTime < horizon) {
        this.scheduleClick(this.nextNoteTime, settings, settings.mode === "drums");
        this.nextNoteTime += secondsPerTick(settings.bpm, settings.subdivision);
        this.tickIndex += 1;
      }
    } else {
      while (this.nextNoteTime < horizon) {
        this.nextNoteTime += secondsPerTick(settings.bpm, settings.subdivision);
        this.tickIndex += 1;
      }
    }

    if (playDrums) {
      const groove = getGroove(settings.grooveId);
      const events = collectDrumEvents(groove, settings.bpm, this.drumBarStart, this.drumStep, horizon);
      for (const event of events) {
        if (event.time >= ctx.currentTime - 0.02) {
          playDrumHits(ctx, this.getDestination(), event.time, event.hits);
          if (!playClickLayer && event.isMainBeat) {
            this.visuals.push({
              time: event.time,
              info: {
                tickIndex: event.stepIndex,
                beatIndex: event.beatIndex,
                tickInBeat: 0,
                isMainBeat: true,
                isDownbeat: event.isDownbeat,
                playBell: false,
                velocity: event.isDownbeat ? 1 : 0.78,
              },
            });
          }
        }
        this.drumStep = event.stepIndex + 1;
      }
    } else {
      const groove = getGroove(settings.grooveId);
      const events = collectDrumEvents(groove, settings.bpm, this.drumBarStart, this.drumStep, horizon);
      if (events.length > 0) this.drumStep = events[events.length - 1]!.stepIndex + 1;
    }
  }

  private scheduleClick(time: number, settings: SchedulerSettings, layered: boolean): void {
    const info = describeTick({
      tickIndex: this.tickIndex,
      subdivision: settings.subdivision,
      signature: settings.signature,
      accentEnabled: settings.accentEnabled,
    });
    playClick(this.getContext(), this.getDestination(), {
      time,
      velocity: layered ? info.velocity * 0.38 : info.velocity,
      accent: info.isDownbeat && settings.accentEnabled,
      bell: info.playBell && !layered,
      tock: info.isMainBeat ? info.beatIndex % 2 === 1 : info.tickInBeat % 2 === 1,
      voice: settings.voice,
    });
    this.visuals.push({ time, info });
  }
}
