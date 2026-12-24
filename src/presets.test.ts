import { describe, expect, it } from "vitest";
import { REGGAE_PRESET, REGGAE_PRESET_ID, mergeFactoryPresets, normalizePreset } from "./presets";

describe("preset groove fields", () => {
  it("fills metronome defaults for older saved songs", () => {
    const preset = normalizePreset({
      id: "old",
      name: "Ballad",
      bpm: 72,
      signature: "4/4",
      subdivision: "quarter",
      voice: "mechanical",
      accent: true,
    });
    expect(preset.mode).toBe("metronome");
    expect(preset.grooveId).toBe("rock");
    expect(preset.layerClick).toBe(false);
  });

  it("keeps drum groove choices on saved songs", () => {
    const preset = normalizePreset({
      id: "song",
      name: "Pocket",
      bpm: 94,
      signature: "4/4",
      subdivision: "eighth",
      voice: "rim",
      accent: false,
      mode: "drums",
      grooveId: "reggae",
      layerClick: true,
    });
    expect(preset.mode).toBe("drums");
    expect(preset.grooveId).toBe("reggae");
    expect(preset.layerClick).toBe(true);
  });
});

describe("factory reggae preset", () => {
  it("seeds a Sheriff-style one-drop song on first run", () => {
    const merged = mergeFactoryPresets([], false);
    expect(merged[0]?.id).toBe(REGGAE_PRESET_ID);
    expect(merged[0]?.bpm).toBe(94);
    expect(merged[0]?.grooveId).toBe("reggae");
    expect(merged[0]?.mode).toBe("drums");
    expect(REGGAE_PRESET.name).toBe("Reggae One-Drop");
  });

  it("does not restore the factory song after the list was already seeded", () => {
    expect(mergeFactoryPresets([], true)).toEqual([]);
  });
});
