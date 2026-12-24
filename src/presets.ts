import { isGrooveId, type GrooveId, type PlayMode } from "./engine/drums";
import type { SubdivisionId, TimeSignatureId, VoiceId } from "./engine/timing";

export interface MetronomePreset {
  id: string;
  name: string;
  bpm: number;
  signature: TimeSignatureId;
  subdivision: SubdivisionId;
  voice: VoiceId;
  accent: boolean;
  mode?: PlayMode;
  grooveId?: GrooveId;
  layerClick?: boolean;
}

const KEY = "heirloom-metronome-presets-v1";
const SETTINGS_KEY = "heirloom-metronome-settings-v1";
const SEEDED_KEY = "heirloom-metronome-presets-seeded-v1";
const REGGAE_SEEDED_KEY = "heirloom-metronome-reggae-preset-v1";

export const REGGAE_PRESET_ID = "factory-reggae-one-drop";

export const REGGAE_PRESET: MetronomePreset = {
  id: REGGAE_PRESET_ID,
  name: "Reggae One-Drop",
  bpm: 94,
  signature: "4/4",
  subdivision: "eighth",
  voice: "rim",
  accent: false,
  mode: "drums",
  grooveId: "reggae",
  layerClick: false,
};

export interface SavedSettings {
  bpm: number;
  signature: TimeSignatureId;
  subdivision: SubdivisionId;
  voice: VoiceId;
  accent: boolean;
  volume: number;
  visualFlash: boolean;
  mode: PlayMode;
  grooveId: GrooveId;
  layerClick: boolean;
}

export function normalizePreset(preset: MetronomePreset): MetronomePreset {
  return {
    ...preset,
    mode: preset.mode === "drums" ? "drums" : "metronome",
    grooveId: preset.grooveId && isGrooveId(preset.grooveId) ? preset.grooveId : "rock",
    layerClick: Boolean(preset.layerClick),
  };
}

export function mergeFactoryPresets(stored: MetronomePreset[], alreadySeeded: boolean): MetronomePreset[] {
  const normalized = stored.map(normalizePreset);
  if (alreadySeeded) return normalized;
  if (normalized.some((preset) => preset.id === REGGAE_PRESET_ID)) return normalized;
  return [REGGAE_PRESET, ...normalized];
}

export function loadPresets(): MetronomePreset[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as MetronomePreset[]) : [];
    const stored = Array.isArray(parsed) ? parsed : [];
    const reggaeSeeded = localStorage.getItem(REGGAE_SEEDED_KEY) === "1";
    const merged = mergeFactoryPresets(stored, reggaeSeeded);
    if (!reggaeSeeded) {
      savePresets(merged);
      localStorage.setItem(REGGAE_SEEDED_KEY, "1");
      localStorage.setItem(SEEDED_KEY, "1");
    }
    return merged;
  } catch {
    return [REGGAE_PRESET];
  }
}

export function savePresets(presets: MetronomePreset[]): void {
  localStorage.setItem(KEY, JSON.stringify(presets.map(normalizePreset)));
}

export function loadSettings(): Partial<SavedSettings> {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SavedSettings>;
  } catch {
    return {};
  }
}

export function saveSettings(settings: SavedSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function makePresetId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
