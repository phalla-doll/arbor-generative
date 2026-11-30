export interface Rng {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  gaussian: () => number;
}

/**
 * Deterministic Mulberry32 PRNG for Art-Blocks-style seeded reproducibility.
 */
export function createRng(seed: number): Rng {
  let state = (seed >>> 0) || 1;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => min + (max - min) * next();

  const int = (min: number, max: number): number =>
    Math.floor(range(min, max + 1));

  const gaussian = (): number => {
    const u1 = Math.max(1e-7, next());
    const u2 = next();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  };

  return { next, range, int, gaussian };
}

export type PaletteId = 'arbor-solar' | 'deep-biolume' | 'amber-monograph';

export interface PaletteConfig {
  id: PaletteId;
  label: string;
  innerGlow: [number, number, number];
  warmCoreA: [number, number, number];
  warmCoreB: [number, number, number];
  warmHighlight: [number, number, number];
  outerBandA: [number, number, number];
  outerBandB: [number, number, number];
  outerHighlight: [number, number, number];
  dotNear: [number, number, number];
  dotFar: [number, number, number];
  treeWarmAccent: [number, number, number];
  treeCoolAccent: [number, number, number];
  swatch: [string, string, string];
}

export const PALETTES: Record<PaletteId, PaletteConfig> = {
  'arbor-solar': {
    id: 'arbor-solar',
    label: 'Arbor Solar',
    innerGlow: [0.46, 0.78, 1.0],
    warmCoreA: [1.0, 0.16, 0.04],
    warmCoreB: [1.0, 0.48, 0.1],
    warmHighlight: [1.0, 0.91, 0.68],
    outerBandA: [0.12, 0.44, 0.98],
    outerBandB: [0.56, 0.84, 1.0],
    outerHighlight: [0.97, 0.99, 1.0],
    dotNear: [0.68, 0.88, 1.0],
    dotFar: [0.12, 0.34, 0.82],
    treeWarmAccent: [1.0, 0.42, 0.14],
    treeCoolAccent: [0.48, 0.78, 1.0],
    swatch: ['#ff3b14', '#ffe19c', '#5cb6ff'],
  },
  'deep-biolume': {
    id: 'deep-biolume',
    label: 'Deep Biolume',
    innerGlow: [0.35, 0.95, 0.86],
    warmCoreA: [0.04, 0.68, 0.78],
    warmCoreB: [0.18, 0.94, 0.74],
    warmHighlight: [0.85, 1.0, 0.96],
    outerBandA: [0.14, 0.32, 0.92],
    outerBandB: [0.42, 0.72, 1.0],
    outerHighlight: [0.94, 0.98, 1.0],
    dotNear: [0.5, 0.94, 0.9],
    dotFar: [0.12, 0.28, 0.74],
    treeWarmAccent: [0.22, 0.92, 0.76],
    treeCoolAccent: [0.45, 0.68, 1.0],
    swatch: ['#14d9b5', '#7beeff', '#2b5cff'],
  },
  'amber-monograph': {
    id: 'amber-monograph',
    label: 'Amber Gold',
    innerGlow: [1.0, 0.86, 0.64],
    warmCoreA: [0.88, 0.28, 0.05],
    warmCoreB: [0.98, 0.64, 0.18],
    warmHighlight: [1.0, 0.95, 0.82],
    outerBandA: [0.48, 0.38, 0.28],
    outerBandB: [0.86, 0.76, 0.62],
    outerHighlight: [1.0, 0.97, 0.92],
    dotNear: [0.96, 0.84, 0.64],
    dotFar: [0.42, 0.3, 0.18],
    treeWarmAccent: [1.0, 0.68, 0.24],
    treeCoolAccent: [0.86, 0.82, 0.76],
    swatch: ['#e04d0d', '#f7b249', '#e6d7c3'],
  },
};

export const OBSERVER_ANGLE = 2.24; // Front-left (~7:30 o'clock from viewer)
export const OBSERVER_RADIUS = 8.15;
