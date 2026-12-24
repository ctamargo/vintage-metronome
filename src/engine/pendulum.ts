/**
 * Phase-locked pendulum angle in degrees.
 * At each integer beat the rod is at an extreme, matching the audible tick.
 * elapsedBeats = (audioTime - startTime) / secondsPerBeat
 */
export function pendulumAngleDeg(elapsedBeats: number, maxAngle = 26): number {
  return maxAngle * Math.cos(Math.PI * elapsedBeats);
}

export function elapsedBeats(audioTime: number, startTime: number, secondsPerBeat: number): number {
  if (secondsPerBeat <= 0) return 0;
  return (audioTime - startTime) / secondsPerBeat;
}

export function restAngleDeg(): number {
  return 0;
}
