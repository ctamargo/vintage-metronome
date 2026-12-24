import { describe, expect, it } from "vitest";
import {
  bpmToScaleT,
  bpmToWeightT,
  clampBpm,
  describeTick,
  nextTickTime,
  secondsPerBeat,
  secondsPerTick,
  shouldSchedule,
  tempoWordForBpm,
  ticksPerBeat,
  scaleTToBpm,
  weightTToBpm,
  SCHEDULE_AHEAD_SEC,
} from "./timing";
import { bpmFromTaps, createTapTempo, registerTap, TAP_RESET_MS } from "./tapTempo";
import { elapsedBeats, pendulumAngleDeg } from "./pendulum";

describe("clampBpm", () => {
  it("rounds and clamps to 30–240", () => {
    expect(clampBpm(119.6)).toBe(120);
    expect(clampBpm(12)).toBe(30);
    expect(clampBpm(400)).toBe(240);
    expect(clampBpm(Number.NaN)).toBe(120);
  });
});

describe("tempo words", () => {
  it("maps classic Italian markings", () => {
    expect(tempoWordForBpm(50)).toBe("Largo");
    expect(tempoWordForBpm(63)).toBe("Larghetto");
    expect(tempoWordForBpm(70)).toBe("Adagio");
    expect(tempoWordForBpm(90)).toBe("Andante");
    expect(tempoWordForBpm(112)).toBe("Moderato");
    expect(tempoWordForBpm(140)).toBe("Allegro");
    expect(tempoWordForBpm(180)).toBe("Presto");
    expect(tempoWordForBpm(220)).toBe("Prestissimo");
  });
});

describe("intervals", () => {
  it("computes beat and subdivision durations", () => {
    expect(secondsPerBeat(120)).toBeCloseTo(0.5);
    expect(secondsPerTick(120, "quarter")).toBeCloseTo(0.5);
    expect(secondsPerTick(120, "eighth")).toBeCloseTo(0.25);
    expect(secondsPerTick(120, "triplet")).toBeCloseTo(0.5 / 3);
    expect(secondsPerTick(120, "sixteenth")).toBeCloseTo(0.125);
    expect(ticksPerBeat("triplet")).toBe(3);
  });

  it("advances scheduled tick times without drift from rounding the BPM", () => {
    let t = 0;
    for (let i = 0; i < 8; i += 1) t = nextTickTime(t, 120, "eighth");
    expect(t).toBeCloseTo(2);
  });
});

describe("describeTick", () => {
  it("accents beat 1 in 4/4 and cycles the bar", () => {
    const beats = [0, 1, 2, 3, 4].map((tickIndex) =>
      describeTick({ tickIndex, subdivision: "quarter", signature: "4/4", accentEnabled: true }),
    );
    expect(beats.map((b) => b.beatIndex)).toEqual([0, 1, 2, 3, 0]);
    expect(beats[0]?.isDownbeat).toBe(true);
    expect(beats[0]?.playBell).toBe(true);
    expect(beats[1]?.isDownbeat).toBe(false);
    expect(beats[1]?.playBell).toBe(false);
    expect(beats[4]?.isDownbeat).toBe(true);
  });

  it("counts 6/8 and 7/8 bars", () => {
    const six = describeTick({ tickIndex: 6, subdivision: "quarter", signature: "6/8", accentEnabled: true });
    const seven = describeTick({ tickIndex: 7, subdivision: "quarter", signature: "7/8", accentEnabled: true });
    expect(six.beatIndex).toBe(0);
    expect(six.isDownbeat).toBe(true);
    expect(seven.beatIndex).toBe(0);
  });

  it("never accents in Free time", () => {
    const tick = describeTick({ tickIndex: 0, subdivision: "quarter", signature: "free", accentEnabled: true });
    expect(tick.isDownbeat).toBe(false);
    expect(tick.playBell).toBe(false);
    expect(tick.isMainBeat).toBe(true);
  });

  it("marks softer subdivision ticks between main beats", () => {
    const main = describeTick({ tickIndex: 0, subdivision: "eighth", signature: "4/4", accentEnabled: true });
    const sub = describeTick({ tickIndex: 1, subdivision: "eighth", signature: "4/4", accentEnabled: true });
    const next = describeTick({ tickIndex: 2, subdivision: "eighth", signature: "4/4", accentEnabled: true });
    expect(main.isMainBeat).toBe(true);
    expect(sub.isMainBeat).toBe(false);
    expect(sub.velocity).toBeLessThan(main.velocity);
    expect(next.beatIndex).toBe(1);
    expect(next.isMainBeat).toBe(true);
  });

  it("honors the accent toggle", () => {
    const tick = describeTick({ tickIndex: 0, subdivision: "quarter", signature: "3/4", accentEnabled: false });
    expect(tick.playBell).toBe(false);
    expect(tick.isDownbeat).toBe(true);
  });
});

describe("weight mapping", () => {
  it("places higher BPM lower on the rod", () => {
    expect(bpmToWeightT(30)).toBeCloseTo(0);
    expect(bpmToWeightT(240)).toBeCloseTo(1);
    expect(bpmToWeightT(120)).toBeGreaterThan(bpmToWeightT(60));
  });

  it("round-trips BPM through weight travel", () => {
    for (const bpm of [30, 60, 88, 120, 168, 208, 240]) {
      expect(weightTToBpm(bpmToWeightT(bpm))).toBe(bpm);
    }
  });

  it("insets scale travel so end marks stay on the plate", () => {
    expect(bpmToScaleT(30)).toBeGreaterThan(0);
    expect(bpmToScaleT(240)).toBeLessThan(1);
    for (const bpm of [30, 60, 120, 200, 240]) {
      expect(scaleTToBpm(bpmToScaleT(bpm))).toBe(bpm);
    }
  });
});

describe("lookahead window", () => {
  it("schedules notes inside the 100 ms horizon", () => {
    expect(shouldSchedule(1.05, 1.0, SCHEDULE_AHEAD_SEC)).toBe(true);
    expect(shouldSchedule(1.2, 1.0, SCHEDULE_AHEAD_SEC)).toBe(false);
  });
});

describe("tap tempo", () => {
  it("averages recent taps into BPM", () => {
    const state = createTapTempo();
    expect(registerTap(state, 0)).toBeNull();
    expect(registerTap(state, 500)).toBe(120);
    expect(registerTap(state, 1000)).toBe(120);
    expect(registerTap(state, 1500)).toBe(120);
  });

  it("ignores long pauses by restarting the series", () => {
    const state = createTapTempo();
    registerTap(state, 0);
    registerTap(state, 500);
    expect(registerTap(state, 500 + TAP_RESET_MS + 10)).toBeNull();
    expect(registerTap(state, 500 + TAP_RESET_MS + 510)).toBe(120);
  });

  it("rejects double-bounce taps closer than 80 ms", () => {
    const state = createTapTempo();
    registerTap(state, 0);
    registerTap(state, 500);
    expect(registerTap(state, 540)).toBe(120);
    expect(state.taps).toHaveLength(2);
  });

  it("returns null until two taps exist", () => {
    expect(bpmFromTaps([1000])).toBeNull();
  });
});

describe("pendulum phase lock", () => {
  it("hits an extreme on every integer beat", () => {
    expect(pendulumAngleDeg(0)).toBeCloseTo(26);
    expect(pendulumAngleDeg(1)).toBeCloseTo(-26);
    expect(pendulumAngleDeg(2)).toBeCloseTo(26);
    expect(pendulumAngleDeg(0.5)).toBeCloseTo(0);
  });

  it("derives elapsed beats from audio time", () => {
    expect(elapsedBeats(1.5, 0.5, 0.5)).toBeCloseTo(2);
  });
});
