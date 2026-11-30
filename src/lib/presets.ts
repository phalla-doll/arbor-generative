import { PALETTES, type PaletteId } from './prng';
import type { GeneratorParams } from '../components/ArborVortexCanvas';

export const PRESET_TAGS = [
  'Ambient',
  'High-Energy',
  'Minimalist',
  'Cinematic',
] as const;

export type PresetTag = (typeof PRESET_TAGS)[number];

export interface UserPreset {
  id: string;
  name: string;
  tags: PresetTag[];
  params: GeneratorParams;
  createdAt: number;
}

const STORAGE_KEY = 'arbor_vortex_user_presets_v1';

function isValidPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && value in PALETTES;
}

function isValidPresetTag(value: unknown): value is PresetTag {
  return (
    typeof value === 'string' &&
    (PRESET_TAGS as readonly string[]).includes(value)
  );
}

function sanitizeTags(raw: unknown): PresetTag[] {
  if (!Array.isArray(raw)) return [];
  const unique: PresetTag[] = [];
  for (const item of raw) {
    if (isValidPresetTag(item) && !unique.includes(item)) {
      unique.push(item);
    }
  }
  return unique;
}

function sanitizeParams(raw: unknown): GeneratorParams | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.seed !== 'number' ||
    !isValidPaletteId(obj.paletteId) ||
    typeof obj.speed !== 'number' ||
    typeof obj.glow !== 'number' ||
    typeof obj.density !== 'number'
  ) {
    return null;
  }

  return {
    seed: Math.max(1, Math.floor(obj.seed)),
    paletteId: obj.paletteId,
    speed: Math.min(2.4, Math.max(0, obj.speed)),
    glow: Math.min(1.5, Math.max(0.6, obj.glow)),
    density: Math.min(1.35, Math.max(0.55, obj.density)),
    motionBlur:
      typeof obj.motionBlur === 'number'
        ? Math.min(1, Math.max(0, obj.motionBlur))
        : 0.35,
    rotationSpeed:
      typeof obj.rotationSpeed === 'number'
        ? Math.min(2, Math.max(-2, obj.rotationSpeed))
        : 0.15,
    pointSize:
      typeof obj.pointSize === 'number'
        ? Math.min(10, Math.max(1, obj.pointSize))
        : 3.5,
    paused: Boolean(obj.paused),
    parallax: typeof obj.parallax === 'boolean' ? obj.parallax : true,
  };
}

export function loadUserPresets(): UserPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: UserPreset[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const params = sanitizeParams(rec.params);
      if (
        typeof rec.id === 'string' &&
        typeof rec.name === 'string' &&
        rec.name.trim().length > 0 &&
        params
      ) {
        valid.push({
          id: rec.id,
          name: rec.name.trim(),
          tags: sanitizeTags(rec.tags),
          params,
          createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: UserPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function paramsMatchPreset(a: GeneratorParams, b: GeneratorParams): boolean {
  return (
    a.seed === b.seed &&
    a.paletteId === b.paletteId &&
    Math.abs(a.speed - b.speed) < 0.001 &&
    Math.abs(a.glow - b.glow) < 0.001 &&
    Math.abs(a.density - b.density) < 0.001 &&
    Math.abs(a.motionBlur - b.motionBlur) < 0.001 &&
    Math.abs(a.rotationSpeed - b.rotationSpeed) < 0.001 &&
    Math.abs(a.pointSize - b.pointSize) < 0.001 &&
    a.parallax === b.parallax
  );
}
