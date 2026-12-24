import { beatsPerBar, secondsPerBeat, type TimeSignatureId } from "./timing";

export type PlayMode = "metronome" | "drums";
export type DrumVoiceId = "kick" | "snare" | "hat" | "openHat" | "ride" | "stick";
export type GrooveId =
  | "rock"
  | "fourOnFloor"
  | "pop"
  | "funk"
  | "shuffle"
  | "jazz"
  | "bossa"
  | "waltz"
  | "ballad"
  | "reggae";

export interface GrooveHit {
  step: number;
  voice: DrumVoiceId;
  velocity: number;
}

export interface Groove {
  id: GrooveId;
  label: string;
  subtitle: string;
  signature: TimeSignatureId;
  defaultBpm?: number;
  stepsPerBeat: number;
  /** 0.5 is straight; higher values delay the offbeat eighth. */
  swing: number;
  hits: GrooveHit[];
}

export const GROOVES: Groove[] = [
  {
    id: "rock",
    label: "Basic Rock",
    subtitle: "4/4 · kick 1 & 3, snare 2 & 4",
    signature: "4/4",
    stepsPerBeat: 2,
    swing: 0.5,
    hits: [
      ...eighthHats(8, 0.62),
      hit(0, "kick", 0.95),
      hit(4, "kick", 0.9),
      hit(2, "snare", 0.92),
      hit(6, "snare", 0.92),
    ],
  },
  {
    id: "fourOnFloor",
    label: "Four-on-the-Floor",
    subtitle: "4/4 · kick every beat",
    signature: "4/4",
    stepsPerBeat: 2,
    swing: 0.5,
    hits: [
      ...eighthHats(8, 0.5, 0.78),
      hit(0, "kick", 0.95),
      hit(2, "kick", 0.92),
      hit(4, "kick", 0.95),
      hit(6, "kick", 0.92),
      hit(2, "snare", 0.9),
      hit(6, "snare", 0.9),
    ],
  },
  {
    id: "pop",
    label: "Pop / Indie",
    subtitle: "4/4 · driving syncopated kick",
    signature: "4/4",
    stepsPerBeat: 2,
    swing: 0.5,
    hits: [
      ...eighthHats(8, 0.58),
      hit(0, "kick", 0.95),
      hit(3, "kick", 0.82),
      hit(4, "kick", 0.9),
      hit(7, "kick", 0.7),
      hit(2, "snare", 0.92),
      hit(6, "snare", 0.92),
    ],
  },
  {
    id: "funk",
    label: "Funk",
    subtitle: "4/4 · 16th-note ghost groove",
    signature: "4/4",
    stepsPerBeat: 4,
    swing: 0.5,
    hits: [
      ...sixteenthHats(16),
      hit(0, "kick", 0.96),
      hit(3, "kick", 0.7),
      hit(6, "kick", 0.78),
      hit(8, "kick", 0.9),
      hit(10, "kick", 0.62),
      hit(14, "kick", 0.58),
      hit(4, "snare", 0.94),
      hit(12, "snare", 0.94),
      hit(7, "snare", 0.28),
      hit(9, "snare", 0.22),
      hit(15, "snare", 0.26),
    ],
  },
  {
    id: "shuffle",
    label: "Blues Shuffle",
    subtitle: "4/4 · triplet swing",
    signature: "4/4",
    stepsPerBeat: 3,
    swing: 0.5,
    hits: [
      ...shuffleHats(4),
      hit(0, "kick", 0.95),
      hit(2, "kick", 0.55),
      hit(6, "kick", 0.9),
      hit(8, "kick", 0.5),
      hit(3, "snare", 0.92),
      hit(9, "snare", 0.92),
    ],
  },
  {
    id: "jazz",
    label: "Jazz Swing",
    subtitle: "4/4 · ride ding-ding-da-ding",
    signature: "4/4",
    stepsPerBeat: 3,
    swing: 0.5,
    hits: [
      ...jazzRide(4),
      hit(3, "hat", 0.55),
      hit(9, "hat", 0.55),
      hit(0, "kick", 0.28),
      hit(6, "kick", 0.22),
      hit(3, "snare", 0.2),
      hit(9, "snare", 0.2),
    ],
  },
  {
    id: "bossa",
    label: "Bossa Nova",
    subtitle: "4/4 · cross-stick and ride",
    signature: "4/4",
    stepsPerBeat: 2,
    swing: 0.5,
    hits: [
      ...rideEighths(8, 0.58),
      hit(0, "kick", 0.88),
      hit(3, "kick", 0.7),
      hit(4, "kick", 0.84),
      hit(7, "kick", 0.68),
      hit(2, "stick", 0.86),
      hit(6, "stick", 0.86),
      hit(0, "stick", 0.42),
    ],
  },
  {
    id: "waltz",
    label: "Waltz",
    subtitle: "3/4 · boom-chick-chick",
    signature: "3/4",
    stepsPerBeat: 2,
    swing: 0.5,
    hits: [
      hit(0, "kick", 0.95),
      hit(2, "snare", 0.62),
      hit(4, "snare", 0.58),
      hit(2, "hat", 0.7),
      hit(4, "hat", 0.66),
    ],
  },
  {
    id: "ballad",
    label: "Slow Ballad",
    subtitle: "6/8 · rock and soul lilt",
    signature: "6/8",
    stepsPerBeat: 1,
    swing: 0.5,
    hits: [
      hit(0, "kick", 0.95),
      hit(3, "kick", 0.42),
      hit(3, "snare", 0.92),
      hit(0, "hat", 0.7),
      hit(1, "hat", 0.48),
      hit(2, "hat", 0.52),
      hit(3, "hat", 0.68),
      hit(4, "hat", 0.48),
      hit(5, "hat", 0.52),
    ],
  },
  {
    id: "reggae",
    label: "Reggae One-Drop",
    subtitle: "Sheriff-style · 94 BPM",
    signature: "4/4",
    defaultBpm: 94,
    stepsPerBeat: 2,
    swing: 0.56,
    hits: [
      hit(0, "hat", 0.36),
      hit(1, "hat", 0.74),
      hit(2, "hat", 0.34),
      hit(3, "hat", 0.76),
      hit(4, "hat", 0.38),
      hit(5, "hat", 0.78),
      hit(6, "hat", 0.34),
      hit(7, "hat", 0.74),
      hit(4, "kick", 0.96),
      hit(4, "stick", 0.9),
    ],
  },
];

export const GROOVE_IDS = GROOVES.map((groove) => groove.id);

function hit(step: number, voice: DrumVoiceId, velocity: number): GrooveHit {
  return { step, voice, velocity };
}

function eighthHats(steps: number, downbeat: number, offbeat = downbeat): GrooveHit[] {
  const hits: GrooveHit[] = [];
  for (let step = 0; step < steps; step += 1) {
    hits.push(hit(step, "hat", step % 2 === 0 ? downbeat : offbeat));
  }
  return hits;
}

function sixteenthHats(steps: number): GrooveHit[] {
  const hits: GrooveHit[] = [];
  for (let step = 0; step < steps; step += 1) {
    const accent = step % 2 === 0 ? 0.62 : 0.34;
    hits.push(hit(step, "hat", accent));
  }
  return hits;
}

function shuffleHats(beats: number): GrooveHit[] {
  const hits: GrooveHit[] = [];
  for (let beat = 0; beat < beats; beat += 1) {
    hits.push(hit(beat * 3, "hat", 0.7));
    hits.push(hit(beat * 3 + 2, "hat", 0.58));
  }
  return hits;
}

function jazzRide(beats: number): GrooveHit[] {
  const hits: GrooveHit[] = [];
  for (let beat = 0; beat < beats; beat += 1) {
    hits.push(hit(beat * 3, "ride", 0.78));
    hits.push(hit(beat * 3 + 2, "ride", 0.62));
  }
  return hits;
}

function rideEighths(steps: number, velocity: number): GrooveHit[] {
  const hits: GrooveHit[] = [];
  for (let step = 0; step < steps; step += 1) {
    hits.push(hit(step, "ride", step % 2 === 0 ? velocity : velocity * 0.82));
  }
  return hits;
}

export function isGrooveId(value: string): value is GrooveId {
  return GROOVE_IDS.includes(value as GrooveId);
}

export function getGroove(id: GrooveId): Groove {
  return GROOVES.find((groove) => groove.id === id) ?? GROOVES[0]!;
}

export function grooveLength(groove: Groove): number {
  return Math.max(1, beatsPerBar(groove.signature) * groove.stepsPerBeat);
}

export function hitsAtStep(groove: Groove, stepIndex: number): GrooveHit[] {
  const length = grooveLength(groove);
  const step = ((stepIndex % length) + length) % length;
  return groove.hits.filter((item) => item.step === step);
}

export function grooveForSignature(signature: TimeSignatureId, current: GrooveId): GrooveId {
  const groove = getGroove(current);
  if (groove.signature === signature) return current;
  if (signature === "3/4") return "waltz";
  if (signature === "6/8") return "ballad";
  if (signature === "4/4") return "rock";
  return current;
}

export function signatureSupportsDrums(signature: TimeSignatureId): boolean {
  return signature === "3/4" || signature === "4/4" || signature === "6/8";
}

/** Seconds from the start of the current bar to this step, including swing. */
export function secondsFromBarStart(stepIndex: number, groove: Groove, bpm: number): number {
  const length = grooveLength(groove);
  const step = ((stepIndex % length) + length) % length;
  const beat = Math.floor(step / groove.stepsPerBeat);
  const stepInBeat = step % groove.stepsPerBeat;
  let fraction = stepInBeat / groove.stepsPerBeat;
  if (groove.stepsPerBeat === 2 && groove.swing !== 0.5) {
    fraction = stepInBeat === 0 ? 0 : groove.swing;
  }
  return (beat + fraction) * secondsPerBeat(bpm);
}

export function barDuration(groove: Groove, bpm: number): number {
  return beatsPerBar(groove.signature) * secondsPerBeat(bpm);
}

export function drumStepTime(barStartTime: number, stepIndex: number, groove: Groove, bpm: number): number {
  const length = grooveLength(groove);
  const bars = Math.floor(stepIndex / length);
  return barStartTime + bars * barDuration(groove, bpm) + secondsFromBarStart(stepIndex, groove, bpm);
}

export function drumStepDuration(stepIndex: number, groove: Groove, bpm: number): number {
  const next = drumStepTime(0, stepIndex + 1, groove, bpm);
  const current = drumStepTime(0, stepIndex, groove, bpm);
  return next - current;
}

export function isMainBeatStep(stepIndex: number, groove: Groove): boolean {
  return ((stepIndex % groove.stepsPerBeat) + groove.stepsPerBeat) % groove.stepsPerBeat === 0;
}

export function beatIndexForStep(stepIndex: number, groove: Groove): number {
  const beats = Math.max(1, beatsPerBar(groove.signature));
  const beat = Math.floor(stepIndex / groove.stepsPerBeat);
  return ((beat % beats) + beats) % beats;
}

export interface DrumScheduleEvent {
  time: number;
  stepIndex: number;
  beatIndex: number;
  isMainBeat: boolean;
  isDownbeat: boolean;
  hits: GrooveHit[];
}

/** Collect groove events from `fromStep` whose times fall before `untilTime`. */
export function collectDrumEvents(
  groove: Groove,
  bpm: number,
  barStartTime: number,
  fromStep: number,
  untilTime: number,
): DrumScheduleEvent[] {
  const events: DrumScheduleEvent[] = [];
  let step = fromStep;
  let guard = 0;
  while (guard < 512) {
    const time = drumStepTime(barStartTime, step, groove, bpm);
    if (time >= untilTime) break;
    const beatIndex = beatIndexForStep(step, groove);
    const main = isMainBeatStep(step, groove);
    events.push({
      time,
      stepIndex: step,
      beatIndex,
      isMainBeat: main,
      isDownbeat: main && beatIndex === 0,
      hits: hitsAtStep(groove, step),
    });
    step += 1;
    guard += 1;
  }
  return events;
}
