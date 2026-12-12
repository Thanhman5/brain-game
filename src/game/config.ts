export const GAME_CONFIG = {
  camera: {
    fov: 52,
    near: 0.1,
    far: 100,
    position: [0, 4.2, 10.5] as const,
  },
  renderer: {
    // Capping DPR keeps mobile GPUs from rendering at an excessive
    // resolution while retaining a crisp image on most screens.
    maxPixelRatio: 2,
  },
  target: {
    radius: 0.58,
    bounds: {
      x: 3.6,
      yMin: 0.8,
      yMax: 3.8,
      zMin: -2.4,
      zMax: 1.6,
    },
  },
  colors: {
    background: 0x0b1020,
    fog: 0x0b1020,
    target: 0xf97316,
    targetEmissive: 0x9a3412,
    decoy: 0x38bdf8,
    accent: 0xa78bfa,
    floor: 0x111827,
  },
} as const;
