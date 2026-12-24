export const MIN_BPM = 30;
export const MAX_BPM = 240;
export const DEFAULT_BPM = 120;

export const LOOKAHEAD_MS = 25;
export const SCHEDULE_AHEAD_SEC = 0.1;

export type TimeSignatureId = "2/4" | "3/4" | "4/4" | "5/4" | "6/8" | "7/8" | "free";
export type SubdivisionId = "quarter" | "eighth" | "triplet" | "sixteenth";
export type VoiceId = "mechanical" | "woodblock" | "rim" | "beep";

export const TIME_SIGNATURES: { id: TimeSignatureId; label: string; beats: number }[] = [
  { id: "2/4", label: "2/4", beats: 2 },
  { id: "3/4", label: "3/4", beats: 3 },
  { id: "4/4", label: "4/4", beats: 4 },
  { id: "5/4", label: "5/4", beats: 5 },
  { id: "6/8", label: "6/8", beats: 6 },
  { id: "7/8", label: "7/8", beats: 7 },
  { id: "free", label: "Free", beats: 0 },
];

export const SUBDIVISIONS: { id: SubdivisionId; label: string; ticks: number }[] = [
  { id: "quarter", label: "Quarter", ticks: 1 },
  { id: "eighth", label: "Eighth", ticks: 2 },
  { id: "triplet", label: "Triplet", ticks: 3 },
  { id: "sixteenth", label: "Sixteenth", ticks: 4 },
];

export const VOICES: { id: VoiceId; label: string }[] = [
  { id: "mechanical", label: "Mechanical" },
  { id: "woodblock", label: "Woodblock" },
  { id: "rim", label: "Rim Click" },
  { id: "beep", label: "Studio Beep" },
];

/** Traditional Maelzel / Wittner scale marks, extended to the app's 30–240 range. */
export const MAELZEL_MARKS = [
  30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 63, 66, 69, 72, 76, 80, 84, 88,
  92, 96, 100, 104, 108, 112, 116, 120, 126, 132, 138, 144, 152, 160, 168, 176, 184, 192, 200, 208,
  216, 224, 232, 240,
] as const;

export const TEMPO_WORDS: { name: string; min: number; max: number }[] = [
  { name: "Largo", min: 30, max: 60 },
  { name: "Larghetto", min: 60, max: 66 },
  { name: "Adagio", min: 66, max: 76 },
  { name: "Andante", min: 76, max: 108 },
  { name: "Moderato", min: 108, max: 120 },
  { name: "Allegro", min: 120, max: 168 },
  { name: "Presto", min: 168, max: 200 },
  { name: "Prestissimo", min: 200, max: 240 },
];

/** Wider bands used on the ivory scale plate so labels stay readable. */
export const SCALE_WORDS: { name: string; bpm: number }[] = [
  { name: "Largo", bpm: 46 },
  { name: "Adagio", bpm: 70 },
  { name: "Andante", bpm: 92 },
  { name: "Moderato", bpm: 114 },
  { name: "Allegro", bpm: 144 },
];

export function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
}

export function beatsPerBar(signature: TimeSignatureId): number {
  return TIME_SIGNATURES.find((item) => item.id === signature)?.beats ?? 4;
}

export function ticksPerBeat(subdivision: SubdivisionId): number {
  return SUBDIVISIONS.find((item) => item.id === subdivision)?.ticks ?? 1;
}

export function secondsPerBeat(bpm: number): number {
  return 60 / clampBpm(bpm);
}

export function secondsPerTick(bpm: number, subdivision: SubdivisionId): number {
  return secondsPerBeat(bpm) / ticksPerBeat(subdivision);
}

export function tempoWordForBpm(bpm: number): string {
  const value = clampBpm(bpm);
  for (const word of TEMPO_WORDS) {
    if (value >= word.min && value < word.max) return word.name;
  }
  return "Prestissimo";
}

export interface TickState {
  tickIndex: number;
  subdivision: SubdivisionId;
  signature: TimeSignatureId;
  accentEnabled: boolean;
}

export interface TickInfo {
  tickIndex: number;
  beatIndex: number;
  tickInBeat: number;
  isMainBeat: boolean;
  isDownbeat: boolean;
  playBell: boolean;
  velocity: number;
}

export function describeTick(state: TickState): TickInfo {
  const ticks = ticksPerBeat(state.subdivision);
  const beats = beatsPerBar(state.signature);
  const tickInBeat = ((state.tickIndex % ticks) + ticks) % ticks;
  const beatNumber = Math.floor(state.tickIndex / ticks);
  const beatIndex = beats > 0 ? ((beatNumber % beats) + beats) % beats : 0;
  const isMainBeat = tickInBeat === 0;
  const isDownbeat = isMainBeat && beats > 0 && beatIndex === 0;
  const playBell = Boolean(state.accentEnabled && isDownbeat);
  let velocity = 0.42;
  if (isMainBeat) velocity = isDownbeat && state.accentEnabled ? 1 : 0.78;
  else if (ticks === 3) velocity = tickInBeat === 1 ? 0.4 : 0.34;
  else velocity = 0.36;
  return {
    tickIndex: state.tickIndex,
    beatIndex,
    tickInBeat,
    isMainBeat,
    isDownbeat,
    playBell,
    velocity,
  };
}

/**
 * Map BPM onto the sliding-weight travel.
 * Mechanical Maelzel metronomes put slow tempi at the TOP of the rod
 * and fast tempi at the BOTTOM, with marks spaced by period.
 * Returns 0 at the top of travel (MIN_BPM) and 1 at the bottom (MAX_BPM).
 */
function periodWeightT(bpm: number): number {
  const value = clampBpm(bpm);
  const slowPeriod = 60 / MIN_BPM;
  const fastPeriod = 60 / MAX_BPM;
  const period = 60 / value;
  return (slowPeriod - period) / (slowPeriod - fastPeriod);
}

function linearWeightT(bpm: number): number {
  return (clampBpm(bpm) - MIN_BPM) / (MAX_BPM - MIN_BPM);
}

/** Blend linear spacing with Maelzel period spacing so fast marks stay readable. */
export function bpmToWeightT(bpm: number): number {
  return 0.74 * linearWeightT(bpm) + 0.26 * periodWeightT(bpm);
}

export function weightTToBpm(t: number): number {
  const target = Math.min(1, Math.max(0, t));
  let lo = MIN_BPM;
  let hi = MAX_BPM;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (bpmToWeightT(mid) < target) lo = mid + 1;
    else hi = mid;
  }
  const prev = Math.max(MIN_BPM, lo - 1);
  return Math.abs(bpmToWeightT(prev) - target) <= Math.abs(bpmToWeightT(lo) - target) ? prev : lo;
}

/** Keep 30 and 240 off the plate edges so the printed marks stay readable. */
export const SCALE_INSET = 0.1;

export function bpmToScaleT(bpm: number): number {
  return SCALE_INSET + bpmToWeightT(bpm) * (1 - 2 * SCALE_INSET);
}

export function scaleTToBpm(t: number): number {
  const inner = (t - SCALE_INSET) / (1 - 2 * SCALE_INSET);
  return weightTToBpm(inner);
}

export function nextTickTime(previousTime: number, bpm: number, subdivision: SubdivisionId): number {
  return previousTime + secondsPerTick(bpm, subdivision);
}

export function shouldSchedule(noteTime: number, currentTime: number, scheduleAhead = SCHEDULE_AHEAD_SEC): boolean {
  return noteTime < currentTime + scheduleAhead;
}
