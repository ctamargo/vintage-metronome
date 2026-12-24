import type { DrumVoiceId, GrooveHit } from "./drums";
import type { VoiceId } from "./timing";

export interface ClickRequest {
  time: number;
  velocity: number;
  accent: boolean;
  bell: boolean;
  tock: boolean;
  voice: VoiceId;
}

function envGain(ctx: AudioContext, time: number, peak: number, attack: number, decay: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  return gain;
}

const noiseCache = new WeakMap<AudioContext, AudioBuffer>();

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function sharedNoise(ctx: AudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx);
  if (!buffer) {
    buffer = noiseBuffer(ctx, 1);
    noiseCache.set(ctx, buffer);
  }
  return buffer;
}

function playNoise(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  duration: number,
  peak: number,
  filterType: BiquadFilterType,
  frequency: number,
  q = 0.8,
): void {
  const src = ctx.createBufferSource();
  src.buffer = sharedNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, time);
  filter.Q.setValueAtTime(q, time);
  const gain = envGain(ctx, time, peak, 0.0015, duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + duration + 0.03);
}

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  type: OscillatorType,
  freq: number,
  peak: number,
  decay: number,
  freqEnd?: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), time + decay);
  }
  const gain = envGain(ctx, time, peak, 0.002, decay);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + decay + 0.03);
}

function playBell(ctx: AudioContext, dest: AudioNode, time: number, velocity: number): void {
  const partials = [
    { f: 987.8, a: 0.22, d: 0.85 },
    { f: 1480, a: 0.12, d: 0.62 },
    { f: 1975, a: 0.08, d: 0.48 },
    { f: 2637, a: 0.05, d: 0.32 },
    { f: 3120, a: 0.03, d: 0.22 },
  ];
  for (const partial of partials) {
    playTone(ctx, dest, time, "sine", partial.f, partial.a * velocity, partial.d);
  }
}

function mechanical(ctx: AudioContext, dest: AudioNode, req: ClickRequest): void {
  const wood = req.tock ? 920 : 1180;
  playNoise(ctx, dest, req.time, 0.028, 0.55 * req.velocity, "bandpass", wood, 1.4);
  playTone(ctx, dest, req.time, "triangle", req.tock ? 186 : 248, 0.28 * req.velocity, 0.045, req.tock ? 140 : 190);
  playTone(ctx, dest, req.time, "sine", req.tock ? 740 : 980, 0.08 * req.velocity, 0.03);
  if (req.bell) playBell(ctx, dest, req.time, req.velocity);
}

function woodblock(ctx: AudioContext, dest: AudioNode, req: ClickRequest): void {
  const base = req.accent ? 980 : 820;
  playTone(ctx, dest, req.time, "sine", base, 0.55 * req.velocity, 0.07, base * 0.55);
  playTone(ctx, dest, req.time, "triangle", base * 1.7, 0.18 * req.velocity, 0.04);
  playNoise(ctx, dest, req.time, 0.02, 0.28 * req.velocity, "bandpass", 1600, 1.1);
  if (req.bell) playBell(ctx, dest, req.time, req.velocity * 0.85);
}

function rim(ctx: AudioContext, dest: AudioNode, req: ClickRequest): void {
  playNoise(ctx, dest, req.time, 0.018, 0.7 * req.velocity, "highpass", 1800, 0.7);
  playTone(ctx, dest, req.time, "square", req.accent ? 2100 : 1750, 0.12 * req.velocity, 0.025, 900);
  playTone(ctx, dest, req.time, "sine", 3200, 0.08 * req.velocity, 0.015);
  if (req.bell) playBell(ctx, dest, req.time, req.velocity * 0.8);
}

function beep(ctx: AudioContext, dest: AudioNode, req: ClickRequest): void {
  const freq = req.accent ? 1320 : req.velocity < 0.5 ? 880 : 1040;
  playTone(ctx, dest, req.time, "sine", freq, 0.42 * req.velocity, 0.055);
  playTone(ctx, dest, req.time, "sine", freq * 2, 0.08 * req.velocity, 0.03);
  if (req.bell) playBell(ctx, dest, req.time, req.velocity * 0.75);
}

export function playClick(ctx: AudioContext, dest: AudioNode, req: ClickRequest): void {
  switch (req.voice) {
    case "woodblock":
      woodblock(ctx, dest, req);
      break;
    case "rim":
      rim(ctx, dest, req);
      break;
    case "beep":
      beep(ctx, dest, req);
      break;
    default:
      mechanical(ctx, dest, req);
  }
}

function playKick(ctx: AudioContext, dest: AudioNode, time: number, velocity: number): void {
  playTone(ctx, dest, time, "sine", 148, 0.92 * velocity, 0.22, 42);
  playTone(ctx, dest, time, "triangle", 78, 0.28 * velocity, 0.12, 46);
  playNoise(ctx, dest, time, 0.018, 0.32 * velocity, "highpass", 1800, 0.7);
}

function playSnare(ctx: AudioContext, dest: AudioNode, time: number, velocity: number): void {
  playTone(ctx, dest, time, "triangle", 186, 0.34 * velocity, 0.09, 140);
  playNoise(ctx, dest, time, 0.16, 0.62 * velocity, "bandpass", 1800, 0.85);
  playNoise(ctx, dest, time, 0.08, 0.38 * velocity, "highpass", 2400, 0.7);
}

function playHat(ctx: AudioContext, dest: AudioNode, time: number, velocity: number, open: boolean): void {
  const decay = open ? 0.28 : 0.045;
  playNoise(ctx, dest, time, decay, (open ? 0.28 : 0.34) * velocity, "highpass", open ? 6200 : 7400, 0.7);
  playTone(ctx, dest, time, "square", 6800, 0.035 * velocity, open ? 0.12 : 0.025);
  playTone(ctx, dest, time, "square", 9200, 0.025 * velocity, open ? 0.1 : 0.02);
}

function playRide(ctx: AudioContext, dest: AudioNode, time: number, velocity: number): void {
  playNoise(ctx, dest, time, 0.42, 0.2 * velocity, "bandpass", 5200, 0.9);
  playTone(ctx, dest, time, "sine", 420, 0.08 * velocity, 0.38);
  playTone(ctx, dest, time, "sine", 545, 0.06 * velocity, 0.32);
  playTone(ctx, dest, time, "sine", 812, 0.045 * velocity, 0.24);
  playTone(ctx, dest, time, "triangle", 1240, 0.03 * velocity, 0.16);
}

function playStick(ctx: AudioContext, dest: AudioNode, time: number, velocity: number): void {
  playNoise(ctx, dest, time, 0.035, 0.55 * velocity, "bandpass", 1450, 1.3);
  playTone(ctx, dest, time, "triangle", 820, 0.22 * velocity, 0.04, 420);
  playTone(ctx, dest, time, "sine", 1680, 0.08 * velocity, 0.025);
}

export function playDrumVoice(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  voice: DrumVoiceId,
  velocity: number,
): void {
  switch (voice) {
    case "kick":
      playKick(ctx, dest, time, velocity);
      break;
    case "snare":
      playSnare(ctx, dest, time, velocity);
      break;
    case "hat":
      playHat(ctx, dest, time, velocity, false);
      break;
    case "openHat":
      playHat(ctx, dest, time, velocity, true);
      break;
    case "ride":
      playRide(ctx, dest, time, velocity);
      break;
    case "stick":
      playStick(ctx, dest, time, velocity);
      break;
  }
}

export function playDrumHits(ctx: AudioContext, dest: AudioNode, time: number, hits: GrooveHit[]): void {
  for (const hit of hits) {
    playDrumVoice(ctx, dest, time, hit.voice, hit.velocity);
  }
}
