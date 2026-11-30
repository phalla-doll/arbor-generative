import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArborVortexCanvas,
  type ArborCanvasHandle,
  type GeneratorParams,
} from './components/ArborVortexCanvas';
import { GeneratorDock } from './components/GeneratorDock';
import { PALETTES } from './lib/prng';
import {
  loadUserPresets,
  saveUserPresets,
  type PresetTag,
  type UserPreset,
} from './lib/presets';

const DEFAULT_PARAMS: GeneratorParams = {
  seed: 2026,
  paletteId: 'arbor-solar',
  speed: 1.0,
  glow: 1.05,
  density: 1.0,
  motionBlur: 0.35,
  rotationSpeed: 0.15,
  pointSize: 3.5,
  paused: false,
  parallax: true,
};

export default function App() {
  const canvasRef = useRef<ArborCanvasHandle | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [params, setParams] = useState<GeneratorParams>(DEFAULT_PARAMS);
  const [presets, setPresets] = useState<UserPreset[]>(() => loadUserPresets());

  // Respect prefers-reduced-motion on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setParams((prev) => ({
        ...prev,
        speed: 0.15,
        rotationSpeed: 0,
        parallax: false,
      }));
    }
  }, []);

  const handlePatch = useCallback((patch: Partial<GeneratorParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_PARAMS);
  }, []);

  const handleSavePreset = useCallback(
    (rawName: string, tags: PresetTag[]) => {
      const paletteLabel = PALETTES[params.paletteId].label.replace(/^Arbor\s+/, '');
      const name = rawName.trim() || `${paletteLabel} #${params.seed}`;
      const nextPreset: UserPreset = {
        id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        tags,
        params: { ...params, paused: false },
        createdAt: Date.now(),
      };
      setPresets((prev) => {
        const updated = [nextPreset, ...prev];
        saveUserPresets(updated);
        return updated;
      });
    },
    [params]
  );

  const handleApplyPreset = useCallback((preset: UserPreset) => {
    setParams((prev) => ({
      ...preset.params,
      paused: prev.paused,
    }));
  }, []);

  const handleUpdatePresetTags = useCallback((id: string, tags: PresetTag[]) => {
    setPresets((prev) => {
      const updated = prev.map((item) =>
        item.id === id ? { ...item, tags } : item
      );
      saveUserPresets(updated);
      return updated;
    });
  }, []);

  const handleDeletePreset = useCallback((id: string) => {
    setPresets((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveUserPresets(updated);
      return updated;
    });
  }, []);

  const handleExportPng = useCallback(() => {
    canvasRef.current?.exportPng();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <ArborVortexCanvas ref={canvasRef} params={params} className="h-full w-full" />
      <GeneratorDock
        params={params}
        onChange={handlePatch}
        onReset={handleReset}
        onExportPng={handleExportPng}
        presets={presets}
        onSavePreset={handleSavePreset}
        onApplyPreset={handleApplyPreset}
        onUpdatePresetTags={handleUpdatePresetTags}
        onDeletePreset={handleDeletePreset}
        open={dockOpen}
        onToggleOpen={() => setDockOpen((v) => !v)}
      />
    </main>
  );
}
