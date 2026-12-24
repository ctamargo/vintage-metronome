import { clampBpm } from "./timing";

export const TAP_RESET_MS = 2000;
export const TAP_HISTORY = 6;

export interface TapTempoState {
  taps: number[];
}

export function createTapTempo(): TapTempoState {
  return { taps: [] };
}

export function resetTapTempo(state: TapTempoState): void {
  state.taps = [];
}

/**
 * Record a tap at `nowMs` (performance.now()-style).
 * Long pauses restart the series. BPM is the average of recent intervals.
 */
export function registerTap(state: TapTempoState, nowMs: number): number | null {
  const last = state.taps[state.taps.length - 1];
  if (last !== undefined && nowMs - last > TAP_RESET_MS) {
    state.taps = [];
  }
  if (last !== undefined && nowMs - last < 80) {
    return bpmFromTaps(state.taps);
  }
  state.taps.push(nowMs);
  if (state.taps.length > TAP_HISTORY) {
    state.taps.shift();
  }
  return bpmFromTaps(state.taps);
}

export function bpmFromTaps(taps: number[]): number | null {
  if (taps.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < taps.length; i += 1) {
    const gap = taps[i]! - taps[i - 1]!;
    if (gap > 0) intervals.push(gap);
  }
  if (intervals.length === 0) return null;
  const mean = intervals.reduce((sum, gap) => sum + gap, 0) / intervals.length;
  if (mean <= 0) return null;
  return clampBpm(60000 / mean);
}
