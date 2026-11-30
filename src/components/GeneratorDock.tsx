import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Move3d,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { PALETTES, type PaletteId } from '../lib/prng';
import type { GeneratorParams } from './ArborVortexCanvas';

interface GeneratorDockProps {
  params: GeneratorParams;
  onChange: (patch: Partial<GeneratorParams>) => void;
  onReset: () => void;
  onExportPng: () => void;
  open: boolean;
  onToggleOpen: () => void;
}

const PALETTE_LIST = Object.values(PALETTES);

export function GeneratorDock({
  params,
  onChange,
  onReset,
  onExportPng,
  open,
  onToggleOpen,
}: GeneratorDockProps) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeDropdownRef = useRef<HTMLDivElement | null>(null);
  const activePalette = PALETTES[params.paletteId];

  // Keyboard shortcuts: H toggles dock, Space toggles play/pause, Escape closes dropdown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && themeMenuOpen) {
        setThemeMenuOpen(false);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLButtonElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        onToggleOpen();
      } else if (e.code === 'Space') {
        e.preventDefault();
        onChange({ paused: !params.paused });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleOpen, onChange, params.paused, themeMenuOpen]);

  // Close theme dropdown when clicking outside or collapsing dock
  useEffect(() => {
    if (!open) {
      setThemeMenuOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        themeDropdownRef.current &&
        !themeDropdownRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [themeMenuOpen]);

  const randomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 8999);
    onChange({ seed: nextSeed });
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center w-[min(980px,calc(100vw-24px))] pointer-events-none">
      {/* Collapse / expand handle (solid dark surface — zero backdrop-filter over WebGL) */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-white/12 bg-[#0a0b0e]/95 text-[12px] font-medium text-white/75 hover:text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer"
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
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            {/* Seed Navigator */}
            <div className="flex items-center gap-1.5">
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
                <span className="px-2 text-[12px] font-mono tabular-nums text-white select-all">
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

            {/* Pre-defined Arbor Color Theme Dropdown */}
            <div ref={themeDropdownRef} className="relative flex items-center gap-2">
              <span className="text-[11px] font-medium text-white/45 whitespace-nowrap">Theme</span>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={themeMenuOpen}
                aria-label="Select Arbor color theme"
                onClick={() => setThemeMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-between gap-2.5 min-w-[168px] px-3 py-1.5 rounded-lg border border-white/12 bg-black/85 text-[12px] font-medium text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                    {activePalette.swatch.map((hex, i) => (
                      <span
                        key={i}
                        className="w-2.5 h-2.5 rounded-full ring-1 ring-black/80"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  <span className="truncate">{activePalette.label}</span>
                </span>
                <ChevronUp
                  className={`w-3.5 h-3.5 text-white/55 transition-transform duration-150 shrink-0 ${
                    themeMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {themeMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Arbor color themes"
                  className="absolute bottom-full left-0 mb-2 w-[212px] rounded-lg border border-white/15 bg-[#0a0b0e] p-1 shadow-2xl z-40"
                >
                  {PALETTE_LIST.map((p) => {
                    const selected = params.paletteId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          onChange({ paletteId: p.id as PaletteId });
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-white/12 text-white font-medium'
                            : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 truncate">
                          <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                            {p.swatch.map((hex, idx) => (
                              <span
                                key={idx}
                                className="w-2.5 h-2.5 rounded-full ring-1 ring-[#0a0b0e]"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <span className="truncate">{p.label}</span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sliders: Orbit Speed, Canopy Density, Luminance */}
            <div className="flex flex-wrap items-center gap-3.5">
              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Orbit</span>
                <input
                  type="range"
                  min={0}
                  max={2.4}
                  step={0.05}
                  value={params.speed}
                  onChange={(e) => onChange({ speed: parseFloat(e.target.value) })}
                  className="arbor-slider w-16"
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
                  className="arbor-slider w-16"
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
                  className="arbor-slider w-14"
                />
              </label>
            </div>

            {/* Playback, Parallax, Reset & Export Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ parallax: !params.parallax })}
                aria-pressed={params.parallax}
                title={params.parallax ? 'Disable mouse parallax' : 'Enable mouse parallax'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  params.parallax
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-white/12 bg-black/80 text-white/55 hover:text-white'
                }`}
              >
                <Move3d className="w-3.5 h-3.5" />
                <span>Parallax</span>
              </button>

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
                onClick={onReset}
                aria-label="Reset generator defaults"
                title="Reset defaults"
                className="p-1.5 rounded-lg border border-white/12 bg-black/80 text-white/70 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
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
