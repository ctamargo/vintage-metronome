import "./styles.css";
import { AudioEngine, bindAudioUnlock } from "./engine/audio";
import {
  GROOVES,
  getGroove,
  grooveForSignature,
  isGrooveId,
  signatureSupportsDrums,
  type GrooveId,
  type PlayMode,
} from "./engine/drums";
import { pendulumAngleDeg, restAngleDeg } from "./engine/pendulum";
import { MetronomeScheduler } from "./engine/scheduler";
import { createTapTempo, registerTap } from "./engine/tapTempo";
import {
  DEFAULT_BPM,
  MAELZEL_MARKS,
  SCALE_WORDS,
  SUBDIVISIONS,
  TIME_SIGNATURES,
  VOICES,
  beatsPerBar,
  bpmToScaleT,
  clampBpm,
  scaleTToBpm,
  secondsPerBeat,
  tempoWordForBpm,
  type SubdivisionId,
  type TimeSignatureId,
  type VoiceId,
} from "./engine/timing";
import { WakeLockController } from "./engine/wakeLock";
import {
  loadPresets,
  loadSettings,
  makePresetId,
  savePresets,
  saveSettings,
  type MetronomePreset,
} from "./presets";

const audio = new AudioEngine();
const wakeLock = new WakeLockController();
const tapState = createTapTempo();

const state = {
  bpm: DEFAULT_BPM,
  signature: "4/4" as TimeSignatureId,
  subdivision: "quarter" as SubdivisionId,
  voice: "mechanical" as VoiceId,
  accent: true,
  volume: 0.8,
  visualFlash: true,
  running: false,
  mode: "metronome" as PlayMode,
  grooveId: "rock" as GrooveId,
  layerClick: false,
};

const els = {
  pendulum: document.getElementById("pendulum")!,
  weight: document.getElementById("weight")!,
  rod: document.getElementById("rod")!,
  scalePlate: document.getElementById("scalePlate")!,
  scaleMarks: document.getElementById("scaleMarks")!,
  scaleWords: document.getElementById("scaleWords")!,
  jewels: document.getElementById("jewels")!,
  bpmInput: document.getElementById("bpmInput") as HTMLInputElement,
  bpmRange: document.getElementById("bpmRange") as HTMLInputElement,
  tempoWord: document.getElementById("tempoWord")!,
  headerTempo: document.getElementById("headerTempo")!,
  brandSub: document.getElementById("brandSub")!,
  startBtn: document.getElementById("startBtn")!,
  startLabel: document.getElementById("startLabel")!,
  tapBtn: document.getElementById("tapBtn")!,
  signatureRow: document.getElementById("signatureRow")!,
  subdivRow: document.getElementById("subdivRow")!,
  voiceRow: document.getElementById("voiceRow")!,
  volume: document.getElementById("volume") as HTMLInputElement,
  accentBtn: document.getElementById("accentBtn")!,
  flashBtn: document.getElementById("flashBtn")!,
  flash: document.getElementById("flash")!,
  presetName: document.getElementById("presetName") as HTMLInputElement,
  savePreset: document.getElementById("savePreset")!,
  presetSelect: document.getElementById("presetSelect") as HTMLSelectElement,
  loadPreset: document.getElementById("loadPreset")!,
  deletePreset: document.getElementById("deletePreset")!,
  modeMetronome: document.getElementById("modeMetronome")!,
  modeDrums: document.getElementById("modeDrums")!,
  drumsPlaque: document.getElementById("drumsPlaque")!,
  grooveSelect: document.getElementById("grooveSelect") as HTMLSelectElement,
  grooveSub: document.getElementById("grooveSub")!,
  sheriffBtn: document.getElementById("sheriffBtn")!,
  layerClickBtn: document.getElementById("layerClickBtn")!,
};

const scheduler = new MetronomeScheduler(
  () => audio.ensure(),
  () => audio.master!,
  () => ({
    bpm: state.bpm,
    subdivision: state.subdivision,
    signature: state.signature,
    accentEnabled: state.accent,
    voice: state.voice,
    mode: state.mode,
    grooveId: state.grooveId,
    layerClick: state.layerClick,
  }),
);

let presets = loadPresets();
let currentBeat = -1;

function persist(): void {
  saveSettings({
    bpm: state.bpm,
    signature: state.signature,
    subdivision: state.subdivision,
    voice: state.voice,
    accent: state.accent,
    volume: state.volume,
    visualFlash: state.visualFlash,
    mode: state.mode,
    grooveId: state.grooveId,
    layerClick: state.layerClick,
  });
}

function applySaved(): void {
  const saved = loadSettings();
  if (saved.bpm) state.bpm = clampBpm(saved.bpm);
  if (saved.signature) state.signature = saved.signature;
  if (saved.subdivision) state.subdivision = saved.subdivision;
  if (saved.voice) state.voice = saved.voice;
  if (typeof saved.accent === "boolean") state.accent = saved.accent;
  if (typeof saved.volume === "number") state.volume = saved.volume;
  if (typeof saved.visualFlash === "boolean") state.visualFlash = saved.visualFlash;
  if (saved.mode === "drums" || saved.mode === "metronome") state.mode = saved.mode;
  if (saved.grooveId && isGrooveId(saved.grooveId)) state.grooveId = saved.grooveId;
  if (typeof saved.layerClick === "boolean") state.layerClick = saved.layerClick;
}

function renderScale(): void {
  els.scaleMarks.innerHTML = "";
  els.scaleWords.innerHTML = "";
  for (const mark of MAELZEL_MARKS) {
    const t = bpmToScaleT(mark);
    const el = document.createElement("div");
    const major = [30, 40, 60, 80, 100, 120, 160, 200, 240].includes(mark);
    const compact = [40, 60, 80, 120, 160, 200, 240].includes(mark);
    el.className = `mark${major ? " major" : ""}${compact ? " compact" : ""}`;
    el.style.top = `${t * 100}%`;
    el.innerHTML = `<span>${major ? mark : ""}</span><i></i>`;
    els.scaleMarks.appendChild(el);
  }
  for (const word of SCALE_WORDS) {
    const el = document.createElement("div");
    el.className = "tempo-label";
    el.style.top = `${bpmToScaleT(word.bpm) * 100}%`;
    el.textContent = word.name;
    els.scaleWords.appendChild(el);
  }
}

function renderJewels(): void {
  const beats = Math.max(1, beatsPerBar(state.signature) || 1);
  els.jewels.innerHTML = "";
  for (let i = 0; i < beats; i += 1) {
    const jewel = document.createElement("span");
    jewel.className = `jewel${i === 0 && state.signature !== "free" ? " downbeat" : ""}`;
    els.jewels.appendChild(jewel);
  }
}

function setJewel(beatIndex: number, downbeat: boolean): void {
  const jewels = [...els.jewels.querySelectorAll(".jewel")];
  jewels.forEach((jewel, index) => {
    jewel.classList.toggle("lit", index === beatIndex);
  });
  if (state.visualFlash) {
    els.flash.classList.add("on");
    els.flash.classList.toggle("downbeat", downbeat);
    window.setTimeout(() => els.flash.classList.remove("on"), 70);
  }
}

function placeWeight(): void {
  const t = bpmToScaleT(state.bpm);
  els.weight.style.top = `calc(${t * 100}% - 13px)`;
}

function renderChips(
  row: HTMLElement,
  items: { id: string; label: string }[],
  active: string,
  onPick: (id: string) => void,
): void {
  row.innerHTML = "";
  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip${item.id === active ? " active" : ""}`;
    btn.textContent = item.label;
    btn.addEventListener("click", () => onPick(item.id));
    row.appendChild(btn);
  }
}

function renderGrooveSelect(): void {
  const current = state.grooveId;
  els.grooveSelect.innerHTML = "";
  for (const groove of GROOVES) {
    const option = document.createElement("option");
    option.value = groove.id;
    option.textContent = groove.label;
    els.grooveSelect.appendChild(option);
  }
  els.grooveSelect.value = current;
  els.grooveSub.textContent = getGroove(state.grooveId).subtitle;
}

function applyGroove(id: GrooveId, useDefaultBpm = false): void {
  const groove = getGroove(id);
  state.mode = "drums";
  state.grooveId = groove.id;
  state.signature = groove.signature;
  if (useDefaultBpm && groove.defaultBpm) state.bpm = clampBpm(groove.defaultBpm);
  renderJewels();
  renderControls();
  persist();
}

function setMode(mode: PlayMode): void {
  state.mode = mode;
  if (mode === "drums") {
    if (!signatureSupportsDrums(state.signature)) {
      state.signature = getGroove(state.grooveId).signature;
    } else {
      state.grooveId = grooveForSignature(state.signature, state.grooveId);
      state.signature = getGroove(state.grooveId).signature;
    }
    renderJewels();
  }
  renderControls();
  persist();
}

function renderControls(): void {
  els.bpmInput.value = String(state.bpm);
  els.bpmRange.value = String(state.bpm);
  const word = tempoWordForBpm(state.bpm);
  els.tempoWord.textContent = `${word} · ${state.bpm}`;
  els.headerTempo.textContent = word;
  els.volume.value = String(state.volume);
  els.accentBtn.setAttribute("aria-pressed", String(state.accent));
  els.flashBtn.setAttribute("aria-pressed", String(state.visualFlash));
  els.startBtn.setAttribute("aria-pressed", String(state.running));
  els.startLabel.textContent = state.running ? "Stop" : "Start";
  els.modeMetronome.setAttribute("aria-pressed", String(state.mode === "metronome"));
  els.modeDrums.setAttribute("aria-pressed", String(state.mode === "drums"));
  els.layerClickBtn.setAttribute("aria-pressed", String(state.layerClick));
  els.drumsPlaque.hidden = state.mode !== "drums";
  document.body.classList.toggle("drums-mode", state.mode === "drums");
  document.body.classList.toggle("layer-click", state.mode === "drums" && state.layerClick);
  els.brandSub.textContent =
    state.mode === "drums" ? "Vintage Kit · Drum Grooves" : "Maelzel System · Mechanical Tempo";
  renderGrooveSelect();
  renderChips(els.signatureRow, TIME_SIGNATURES, state.signature, (id) => {
    state.signature = id as TimeSignatureId;
    if (state.mode === "drums") {
      if (signatureSupportsDrums(state.signature)) {
        state.grooveId = grooveForSignature(state.signature, state.grooveId);
      } else {
        state.mode = "metronome";
      }
    }
    renderJewels();
    renderControls();
    persist();
  });
  renderChips(els.subdivRow, SUBDIVISIONS, state.subdivision, (id) => {
    state.subdivision = id as SubdivisionId;
    renderControls();
    persist();
  });
  renderChips(els.voiceRow, VOICES, state.voice, (id) => {
    state.voice = id as VoiceId;
    renderControls();
    persist();
  });
  placeWeight();
}

function renderPresets(): void {
  const current = els.presetSelect.value;
  els.presetSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = presets.length ? "Load a saved song" : "No saved songs yet";
  els.presetSelect.appendChild(placeholder);
  for (const preset of presets) {
    const option = document.createElement("option");
    option.value = preset.id;
    const groove = preset.mode === "drums" && preset.grooveId ? ` · ${getGroove(preset.grooveId).label}` : "";
    option.textContent = `${preset.name} · ${preset.bpm} · ${preset.signature}${groove}`;
    els.presetSelect.appendChild(option);
  }
  if ([...els.presetSelect.options].some((option) => option.value === current)) {
    els.presetSelect.value = current;
  }
}

function loadPreset(preset: MetronomePreset): void {
  state.bpm = clampBpm(preset.bpm);
  state.signature = preset.signature;
  state.subdivision = preset.subdivision;
  state.voice = preset.voice;
  state.accent = preset.accent;
  state.mode = preset.mode === "drums" ? "drums" : "metronome";
  state.grooveId = preset.grooveId && isGrooveId(preset.grooveId) ? preset.grooveId : "rock";
  state.layerClick = Boolean(preset.layerClick);
  renderJewels();
  renderControls();
  persist();
}

function setBpm(value: number): void {
  state.bpm = clampBpm(value);
  renderControls();
  persist();
}

async function start(): Promise<void> {
  await audio.unlock();
  audio.setVolume(state.volume);
  scheduler.start();
  state.running = true;
  currentBeat = -1;
  renderControls();
  void wakeLock.enable();
  loop();
}

function stop(): void {
  scheduler.stop();
  state.running = false;
  currentBeat = -1;
  els.pendulum.style.transform = `rotate(${restAngleDeg()}deg)`;
  [...els.jewels.querySelectorAll(".jewel")].forEach((jewel) => jewel.classList.remove("lit"));
  renderControls();
  void wakeLock.disable();
}

function toggle(): void {
  if (state.running) stop();
  else void start();
}

function loop(): void {
  if (!state.running || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const due = scheduler.takeDueVisuals(now);
  for (const event of due) {
    if (event.info.isMainBeat) {
      currentBeat = event.info.beatIndex;
      setJewel(currentBeat, event.info.isDownbeat && (state.accent || state.mode === "drums"));
    } else if (state.visualFlash) {
      els.flash.classList.add("on");
      window.setTimeout(() => els.flash.classList.remove("on"), 40);
    }
  }
  const beats = (now - scheduler.beatStartTime) / secondsPerBeat(state.bpm);
  const angle = pendulumAngleDeg(Math.max(0, beats));
  els.pendulum.style.transform = `rotate(${angle}deg)`;
  window.requestAnimationFrame(loop);
}

function bindWeightDrag(): void {
  let dragging = false;
  const updateFromPointer = (clientY: number) => {
    const rect = els.scalePlate.getBoundingClientRect();
    const t = (clientY - rect.top) / rect.height;
    setBpm(scaleTToBpm(t));
  };
  els.weight.addEventListener("pointerdown", (event) => {
    dragging = true;
    els.weight.setPointerCapture(event.pointerId);
    updateFromPointer(event.clientY);
    event.preventDefault();
  });
  els.weight.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    updateFromPointer(event.clientY);
  });
  const end = () => {
    dragging = false;
  };
  els.weight.addEventListener("pointerup", end);
  els.weight.addEventListener("pointercancel", end);
}

function bindUi(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((btn) => {
    btn.addEventListener("click", () => setBpm(state.bpm + Number(btn.dataset.step)));
  });
  els.bpmRange.addEventListener("input", () => setBpm(Number(els.bpmRange.value)));
  els.bpmInput.addEventListener("change", () => setBpm(Number(els.bpmInput.value)));
  els.bpmInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      setBpm(Number(els.bpmInput.value));
      els.bpmInput.blur();
    }
  });
  els.startBtn.addEventListener("click", () => toggle());
  els.tapBtn.addEventListener("click", () => {
    const bpm = registerTap(tapState, performance.now());
    if (bpm) setBpm(bpm);
  });
  els.volume.addEventListener("input", () => {
    state.volume = Number(els.volume.value);
    audio.setVolume(state.volume);
    persist();
  });
  els.accentBtn.addEventListener("click", () => {
    state.accent = !state.accent;
    renderControls();
    persist();
  });
  els.flashBtn.addEventListener("click", () => {
    state.visualFlash = !state.visualFlash;
    renderControls();
    persist();
  });
  els.modeMetronome.addEventListener("click", () => setMode("metronome"));
  els.modeDrums.addEventListener("click", () => setMode("drums"));
  els.grooveSelect.addEventListener("change", () => {
    const id = els.grooveSelect.value;
    if (isGrooveId(id)) applyGroove(id, id === "reggae");
  });
  els.sheriffBtn.addEventListener("click", () => applyGroove("reggae", true));
  els.layerClickBtn.addEventListener("click", () => {
    state.layerClick = !state.layerClick;
    renderControls();
    persist();
  });
  els.savePreset.addEventListener("click", () => {
    const name = els.presetName.value.trim() || `Song ${presets.length + 1}`;
    const preset = {
      id: makePresetId(),
      name,
      bpm: state.bpm,
      signature: state.signature,
      subdivision: state.subdivision,
      voice: state.voice,
      accent: state.accent,
      mode: state.mode,
      grooveId: state.grooveId,
      layerClick: state.layerClick,
    };
    presets = [preset, ...presets].slice(0, 24);
    savePresets(presets);
    els.presetName.value = "";
    renderPresets();
    els.presetSelect.value = preset.id;
  });
  els.loadPreset.addEventListener("click", () => {
    const preset = presets.find((item) => item.id === els.presetSelect.value);
    if (preset) loadPreset(preset);
  });
  els.presetSelect.addEventListener("change", () => {
    const preset = presets.find((item) => item.id === els.presetSelect.value);
    if (preset) loadPreset(preset);
  });
  els.deletePreset.addEventListener("click", () => {
    const id = els.presetSelect.value;
    if (!id) return;
    presets = presets.filter((item) => item.id !== id);
    savePresets(presets);
    renderPresets();
  });
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" && !(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      toggle();
    }
  });
  bindWeightDrag();
}

function registerWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js", { scope: "./" });
  });
}

applySaved();
renderScale();
renderJewels();
renderControls();
renderPresets();
bindUi();
bindAudioUnlock(audio);
wakeLock.bindVisibility();
registerWorker();
