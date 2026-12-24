import { describe, expect, it } from "vitest";
import {
  GROOVES,
  beatIndexForStep,
  collectDrumEvents,
  drumStepDuration,
  drumStepTime,
  getGroove,
  grooveForSignature,
  grooveLength,
  hitsAtStep,
  isMainBeatStep,
  secondsFromBarStart,
} from "./drums";
import { secondsPerBeat } from "./timing";

function voicesAt(id: Parameters<typeof getGroove>[0], step: number): string[] {
  return hitsAtStep(getGroove(id), step)
    .map((hit) => hit.voice)
    .sort();
}

function velocityAt(id: Parameters<typeof getGroove>[0], step: number, voice: string): number | undefined {
  return hitsAtStep(getGroove(id), step).find((hit) => hit.voice === voice)?.velocity;
}

describe("groove catalog", () => {
  it("includes the requested built-in grooves plus reggae one-drop", () => {
    expect(GROOVES.map((groove) => groove.id)).toEqual([
      "rock",
      "fourOnFloor",
      "pop",
      "funk",
      "shuffle",
      "jazz",
      "bossa",
      "waltz",
      "ballad",
      "reggae",
    ]);
  });

  it("keeps every hit inside the bar grid", () => {
    for (const groove of GROOVES) {
      const length = grooveLength(groove);
      expect(length).toBeGreaterThan(0);
      for (const hit of groove.hits) {
        expect(hit.step).toBeGreaterThanOrEqual(0);
        expect(hit.step).toBeLessThan(length);
        expect(hit.velocity).toBeGreaterThan(0);
        expect(hit.velocity).toBeLessThanOrEqual(1);
      }
    }
  });

  it("matches natural time signatures", () => {
    expect(getGroove("waltz").signature).toBe("3/4");
    expect(getGroove("ballad").signature).toBe("6/8");
    expect(getGroove("reggae").signature).toBe("4/4");
    expect(grooveLength(getGroove("waltz"))).toBe(6);
    expect(grooveLength(getGroove("ballad"))).toBe(6);
    expect(grooveLength(getGroove("funk"))).toBe(16);
    expect(grooveLength(getGroove("jazz"))).toBe(12);
  });
});

describe("pattern steps", () => {
  it("plays basic rock as kick 1/3, snare 2/4, and eighth hats", () => {
    expect(voicesAt("rock", 0)).toEqual(["hat", "kick"]);
    expect(voicesAt("rock", 2)).toEqual(["hat", "snare"]);
    expect(voicesAt("rock", 4)).toEqual(["hat", "kick"]);
    expect(voicesAt("rock", 6)).toEqual(["hat", "snare"]);
    expect(voicesAt("rock", 1)).toEqual(["hat"]);
  });

  it("puts a kick on every four-on-the-floor beat", () => {
    for (const step of [0, 2, 4, 6]) {
      expect(voicesAt("fourOnFloor", step)).toContain("kick");
    }
    expect(voicesAt("fourOnFloor", 2)).toContain("snare");
    expect(voicesAt("fourOnFloor", 1)).toContain("hat");
  });

  it("syncopates the pop kick and keeps the backbeat", () => {
    expect(voicesAt("pop", 0)).toContain("kick");
    expect(voicesAt("pop", 3)).toContain("kick");
    expect(voicesAt("pop", 2)).toContain("snare");
    expect(voicesAt("pop", 6)).toContain("snare");
  });

  it("uses 16th hats and ghost snares in funk", () => {
    expect(grooveLength(getGroove("funk"))).toBe(16);
    expect(voicesAt("funk", 1)).toEqual(["hat"]);
    expect(velocityAt("funk", 7, "snare")).toBeLessThan(0.4);
    expect(velocityAt("funk", 4, "snare")).toBeGreaterThan(0.8);
  });

  it("swings blues shuffle hats onto the triplet grid", () => {
    expect(voicesAt("shuffle", 0)).toContain("hat");
    expect(voicesAt("shuffle", 1)).not.toContain("hat");
    expect(voicesAt("shuffle", 2)).toContain("hat");
    expect(voicesAt("shuffle", 3)).toContain("snare");
  });

  it("plays jazz ride ding-ding-da-ding with hats on 2 and 4", () => {
    expect(voicesAt("jazz", 0)).toContain("ride");
    expect(voicesAt("jazz", 1)).not.toContain("ride");
    expect(voicesAt("jazz", 2)).toContain("ride");
    expect(voicesAt("jazz", 3)).toContain("hat");
    expect(voicesAt("jazz", 9)).toContain("hat");
  });

  it("uses cross-stick, syncopated kick, and ride for bossa", () => {
    expect(voicesAt("bossa", 2)).toContain("stick");
    expect(voicesAt("bossa", 3)).toContain("kick");
    expect(voicesAt("bossa", 0)).toContain("ride");
  });

  it("plays waltz as boom-chick-chick", () => {
    expect(voicesAt("waltz", 0)).toEqual(["kick"]);
    expect(voicesAt("waltz", 2)).toContain("snare");
    expect(voicesAt("waltz", 4)).toContain("hat");
  });

  it("places the 6/8 ballad snare on beat 4", () => {
    expect(voicesAt("ballad", 0)).toContain("kick");
    expect(voicesAt("ballad", 3)).toContain("snare");
    expect(voicesAt("ballad", 1)).toEqual(["hat"]);
  });
});

describe("reggae one-drop", () => {
  it("labels a Sheriff-style 94 BPM groove without claiming a transcription", () => {
    const groove = getGroove("reggae");
    expect(groove.label).toBe("Reggae One-Drop");
    expect(groove.subtitle).toBe("Sheriff-style · 94 BPM");
    expect(groove.defaultBpm).toBe(94);
    expect(groove.subtitle.toLowerCase()).not.toContain("clapton");
    expect(groove.label.toLowerCase()).not.toContain("transcription");
  });

  it("drops kick and cross-stick together on beat 3", () => {
    expect(voicesAt("reggae", 0)).toEqual(["hat"]);
    expect(voicesAt("reggae", 2)).toEqual(["hat"]);
    expect(voicesAt("reggae", 4)).toEqual(["hat", "kick", "stick"]);
    expect(voicesAt("reggae", 6)).toEqual(["hat"]);
    expect(hitsAtStep(getGroove("reggae"), 4).some((hit) => hit.voice === "snare")).toBe(false);
  });

  it("accents the offbeat hat skank", () => {
    expect(velocityAt("reggae", 1, "hat")!).toBeGreaterThan(velocityAt("reggae", 0, "hat")!);
    expect(velocityAt("reggae", 3, "hat")!).toBeGreaterThan(velocityAt("reggae", 2, "hat")!);
    expect(velocityAt("reggae", 5, "hat")!).toBeGreaterThan(velocityAt("reggae", 4, "hat")!);
    expect(velocityAt("reggae", 7, "hat")!).toBeGreaterThan(velocityAt("reggae", 6, "hat")!);
  });

  it("lays the offbeats back with a slight swing", () => {
    const groove = getGroove("reggae");
    expect(groove.swing).toBeGreaterThan(0.5);
    expect(secondsFromBarStart(1, groove, 94)).toBeGreaterThan(0.5 * secondsPerBeat(94));
    expect(drumStepDuration(0, groove, 94)).toBeGreaterThan(drumStepDuration(1, groove, 94));
  });
});

describe("drum scheduling", () => {
  it("aligns main-beat steps with the bar", () => {
    const groove = getGroove("rock");
    expect(isMainBeatStep(0, groove)).toBe(true);
    expect(isMainBeatStep(1, groove)).toBe(false);
    expect(beatIndexForStep(0, groove)).toBe(0);
    expect(beatIndexForStep(2, groove)).toBe(1);
    expect(beatIndexForStep(8, groove)).toBe(0);
  });

  it("collects sample-accurate events inside the lookahead window", () => {
    const groove = getGroove("rock");
    const events = collectDrumEvents(groove, 120, 1, 0, 1.1);
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]?.time).toBeCloseTo(1);
    expect(events.every((event) => event.time < 1.1)).toBe(true);
    const later = collectDrumEvents(groove, 120, 1, events.length, 1.1);
    expect(later).toHaveLength(0);
  });

  it("advances swung reggae steps without overlapping", () => {
    const groove = getGroove("reggae");
    const t0 = drumStepTime(0, 0, groove, 94);
    const t1 = drumStepTime(0, 1, groove, 94);
    const t2 = drumStepTime(0, 2, groove, 94);
    expect(t1).toBeGreaterThan(t0);
    expect(t2).toBeGreaterThan(t1);
    expect(t2).toBeCloseTo(secondsPerBeat(94));
  });

  it("picks a matching groove when the time signature changes", () => {
    expect(grooveForSignature("3/4", "rock")).toBe("waltz");
    expect(grooveForSignature("6/8", "jazz")).toBe("ballad");
    expect(grooveForSignature("4/4", "waltz")).toBe("rock");
    expect(grooveForSignature("4/4", "reggae")).toBe("reggae");
  });
});
