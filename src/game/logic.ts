import { GAME_CONFIG } from "./config";

export interface TargetPosition {
  x: number;
  y: number;
  z: number;
}

function randomBetween(min: number, max: number, random: () => number): number {
  return min + (max - min) * random();
}

/**
 * Pure gameplay logic: no Three.js or DOM dependency, so rules can be
 * unit-tested and reused if the renderer changes later.
 */
export function nextTargetPosition(
  previous: TargetPosition,
  random: () => number = Math.random,
): TargetPosition {
  const { bounds } = GAME_CONFIG.target;
  let next: TargetPosition = previous;

  // Avoid respawning almost exactly where the player just clicked.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    next = {
      x: randomBetween(-bounds.x, bounds.x, random),
      y: randomBetween(bounds.yMin, bounds.yMax, random),
      z: randomBetween(bounds.zMin, bounds.zMax, random),
    };

    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const dz = next.z - previous.z;
    if (dx * dx + dy * dy + dz * dz >= 2.25) break;
  }

  return next;
}
