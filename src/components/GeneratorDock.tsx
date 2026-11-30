import { useEffect } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Pause,
  Play,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { PALETTES, type PaletteId } from '../lib/prng';
import type { GeneratorParams } from './ArborVortexCanvas';

interface GeneratorDockProps {
  params: GeneratorParams;
  onChange: (patch: Partial<GeneratorParams>) => void;
  onExportPng: () => void;
  open: boolean;
  onToggleOpen: () => void;
}

const PALETTE_LIST = Object.values(PALETTES);

export function GeneratorDock({
  params,
  onChange,
  onExportPng,
  open,
  onToggleOpen,
}: GeneratorDockProps) {
  // Keyboard shortcut: H to toggle controls drawer, Space to pause/resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        onToggleOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleOpen]);

  const randomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 8999);
    onChange({ seed: nextSeed });
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center w-[min(920px,calc(100vw-24px))] pointer-events-none">
      {/* Collapse / expand handle (always clean, no backdrop-filter over WebGL) */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-t-lg rounded-b-lg border border-white/12 bg-[#0a0b0e]/95 text-[12px] font-medium text-white/75 hover:text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-white/65" />
        <span>{open ? 'Hide Generator Controls' : 'Generator Controls'}</span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-white/55" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-white/55" />
        )}
      </button>

      {/* Collapsible horizontal control dock */}
      {open && (
        <div
          role="region"
          aria-label="Generative art controls"
          className="pointer-events-auto mt-2 w-full rounded-xl border border-white/12 bg-[#090a0d]/96 px-4 py-3.5 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
            {/* Seed Navigator (Art Blocks / algorithmic-art inspired reproducibility) */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-white/45 whitespace-nowrap">Seed</span>
              <div className="flex items-center rounded-lg border border-white/12 bg-black/80 overflow-hidden">
                <button
                  type="button"
                  onClick={() => onChange({ seed: Math.max(1, params.seed - 1) })}
                  aria-label="Previous seed"
                  className="p-1.5 text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-[12px] font-mono tabular-nums text-white select-all">
                  #{params.seed}
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ seed: params.seed + 1 })}
                  aria-label="Next seed"
                  className="p-1.5 text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={randomizeSeed}
                aria-label="Randomize seed"
                title="Randomize seed"
                className="p-1.5 rounded-lg border border-white/12 bg-black/80 text-white/70 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Palette Selector */}
            <div className="flex items-center gap-1.5">
              {PALETTE_LIST.map((p) => {
                const active = params.paletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChange({ paletteId: p.id as PaletteId })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-black'
                        : 'bg-white/[0.05] text-white/70 hover:text-white hover:bg-white/[0.1]'
                    }`}
                  >
                    <span className="flex items-center -space-x-1" aria-hidden="true">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.swatch[0] }}
                      />
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.swatch[2] }}
                      />
                    </span>
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sliders: Orbit Speed, Canopy Density, Luminance */}
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Orbit</span>
                <input
                  type="range"
                  min={0}
                  max={2.4}
                  step={0.05}
                  value={params.speed}
                  onChange={(e) => onChange({ speed: parseFloat(e.target.value) })}
                  className="arbor-slider w-20"
                />
                <span className="font-mono tabular-nums text-white/75 w-7 text-right">
                  {params.speed.toFixed(1)}x
                </span>
              </label>

              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Canopy</span>
                <input
                  type="range"
                  min={0.55}
                  max={1.35}
                  step={0.1}
                  value={params.density}
                  onChange={(e) => onChange({ density: parseFloat(e.target.value) })}
                  className="arbor-slider w-20"
                />
                <span className="font-mono tabular-nums text-white/75 w-8 text-right">
                  {Math.round(params.density * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Glow</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={params.glow}
                  onChange={(e) => onChange({ glow: parseFloat(e.target.value) })}
                  className="arbor-slider w-16"
                />
              </label>
            </div>

            {/* Playback & Export Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange({ paused: !params.paused })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/12 bg-black/80 text-[12px] text-white/80 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {params.paused ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Play</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onExportPng}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/12 bg-black/80 text-[12px] text-white/80 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
