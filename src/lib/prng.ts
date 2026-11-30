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

export type PaletteId =
  | 'arbor-solar'
  | 'deep-sea'
  | 'nebula'
  | 'amber-monograph'
  | 'aurora-frost';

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
  'deep-sea': {
    id: 'deep-sea',
    label: 'Arbor Deep Sea',
    innerGlow: [0.35, 0.95, 0.88],
    warmCoreA: [0.02, 0.64, 0.76],
    warmCoreB: [0.16, 0.92, 0.78],
    warmHighlight: [0.84, 1.0, 0.97],
    outerBandA: [0.07, 0.28, 0.86],
    outerBandB: [0.32, 0.72, 1.0],
    outerHighlight: [0.92, 0.98, 1.0],
    dotNear: [0.46, 0.92, 0.94],
    dotFar: [0.08, 0.24, 0.68],
    treeWarmAccent: [0.18, 0.92, 0.8],
    treeCoolAccent: [0.38, 0.68, 1.0],
    swatch: ['#09b8c7', '#6bf0dc', '#1c56e8'],
  },
  nebula: {
    id: 'nebula',
    label: 'Arbor Nebula',
    innerGlow: [0.68, 0.56, 1.0],
    warmCoreA: [0.92, 0.14, 0.48],
    warmCoreB: [1.0, 0.42, 0.62],
    warmHighlight: [1.0, 0.86, 0.94],
    outerBandA: [0.34, 0.22, 0.94],
    outerBandB: [0.58, 0.68, 1.0],
    outerHighlight: [0.96, 0.96, 1.0],
    dotNear: [0.76, 0.68, 1.0],
    dotFar: [0.24, 0.16, 0.68],
    treeWarmAccent: [0.98, 0.34, 0.58],
    treeCoolAccent: [0.58, 0.64, 1.0],
    swatch: ['#eb247a', '#ff8fb8', '#6847ff'],
  },
  'amber-monograph': {
    id: 'amber-monograph',
    label: 'Arbor Amber Gold',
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
  'aurora-frost': {
    id: 'aurora-frost',
    label: 'Arbor Aurora',
    innerGlow: [0.55, 1.0, 0.78],
    warmCoreA: [0.1, 0.76, 0.46],
    warmCoreB: [0.42, 0.96, 0.64],
    warmHighlight: [0.88, 1.0, 0.92],
    outerBandA: [0.12, 0.52, 0.88],
    outerBandB: [0.62, 0.9, 1.0],
    outerHighlight: [0.96, 1.0, 1.0],
    dotNear: [0.6, 0.96, 0.88],
    dotFar: [0.1, 0.36, 0.66],
    treeWarmAccent: [0.34, 0.94, 0.62],
    treeCoolAccent: [0.54, 0.88, 1.0],
    swatch: ['#1ac275', '#8ef5c4', '#4caeff'],
  },
};

export const OBSERVER_ANGLE = 2.06; // Front-left (~7:30 o'clock from viewer)
export const OBSERVER_RADIUS = 15.15;
