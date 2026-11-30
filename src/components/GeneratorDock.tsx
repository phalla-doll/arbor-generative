import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Move3d,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { PALETTES, type PaletteId } from '../lib/prng';
import { paramsMatchPreset, type UserPreset } from '../lib/presets';
import type { GeneratorParams } from './ArborVortexCanvas';

interface GeneratorDockProps {
  params: GeneratorParams;
  onChange: (patch: Partial<GeneratorParams>) => void;
  onReset: () => void;
  onExportPng: () => void;
  presets: UserPreset[];
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: UserPreset) => void;
  onDeletePreset: (id: string) => void;
  open: boolean;
  onToggleOpen: () => void;
}

const PALETTE_LIST = Object.values(PALETTES);

export function GeneratorDock({
  params,
  onChange,
  onReset,
  onExportPng,
  presets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  open,
  onToggleOpen,
}: GeneratorDockProps) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const themeDropdownRef = useRef<HTMLDivElement | null>(null);
  const presetDropdownRef = useRef<HTMLDivElement | null>(null);

  const activePalette = PALETTES[params.paletteId];
  const matchedPreset = presets.find((p) => paramsMatchPreset(params, p.params));

  // Keyboard shortcuts: H toggles dock, Space toggles play/pause, Escape closes popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (themeMenuOpen || presetMenuOpen)) {
        setThemeMenuOpen(false);
        setPresetMenuOpen(false);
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
  }, [onToggleOpen, onChange, params.paused, themeMenuOpen, presetMenuOpen]);

  // Close popovers when dock collapses
  useEffect(() => {
    if (!open) {
      setThemeMenuOpen(false);
      setPresetMenuOpen(false);
    }
  }, [open]);

  // Close popovers when clicking outside
  useEffect(() => {
    if (!themeMenuOpen && !presetMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        themeMenuOpen &&
        themeDropdownRef.current &&
        !themeDropdownRef.current.contains(target)
      ) {
        setThemeMenuOpen(false);
      }
      if (
        presetMenuOpen &&
        presetDropdownRef.current &&
        !presetDropdownRef.current.contains(target)
      ) {
        setPresetMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [themeMenuOpen, presetMenuOpen]);

  const randomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 8999);
    onChange({ seed: nextSeed });
  };

  const handleSaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSavePreset(presetName);
    setPresetName('');
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center w-[min(1080px,calc(100vw-24px))] pointer-events-none">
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
                onClick={() => {
                  setPresetMenuOpen(false);
                  setThemeMenuOpen((prev) => !prev);
                }}
                className="inline-flex items-center justify-between gap-2 min-w-[162px] px-2.5 py-1.5 rounded-lg border border-white/12 bg-black/85 text-[12px] font-medium text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="absolute bottom-full left-0 mb-2 w-[220px] max-h-[280px] overflow-y-auto rounded-lg border border-white/15 bg-[#0a0b0e] p-1 shadow-2xl z-40"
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

            {/* Custom User Presets Popover */}
            <div ref={presetDropdownRef} className="relative flex items-center">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={presetMenuOpen}
                aria-label="Manage custom presets"
                onClick={() => {
                  setThemeMenuOpen(false);
                  setPresetMenuOpen((prev) => !prev);
                }}
                className={`inline-flex items-center gap-2 max-w-[172px] px-2.5 py-1.5 rounded-lg border text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer ${
                  matchedPreset || presetMenuOpen
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-white/12 bg-black/85 text-white/80 hover:text-white hover:border-white/25'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 text-white/65 shrink-0" />
                <span className="truncate">
                  {matchedPreset ? matchedPreset.name : 'Presets'}
                </span>
                {presets.length > 0 && !matchedPreset && (
                  <span className="text-[11px] font-mono tabular-nums text-white/45 shrink-0">
                    {presets.length}
                  </span>
                )}
                <ChevronUp
                  className={`w-3.5 h-3.5 text-white/55 transition-transform duration-150 shrink-0 ${
                    presetMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {presetMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Custom presets"
                  className="absolute bottom-full left-0 mb-2 w-[284px] rounded-lg border border-white/15 bg-[#0a0b0e] p-2.5 shadow-2xl z-40"
                >
                  {/* Save current GeneratorParams form */}
                  <form onSubmit={handleSaveSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      maxLength={32}
                      placeholder="Save current preset..."
                      aria-label="Preset name"
                      className="flex-1 min-w-0 rounded-md border border-white/12 bg-black px-2.5 py-1.5 text-[12px] text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white text-black text-[12px] font-medium hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </form>

                  {/* Saved presets list */}
                  <div className="mt-2.5 pt-2 border-t border-white/10 max-h-[220px] overflow-y-auto space-y-1">
                    {presets.length === 0 ? (
                      <p className="px-2 py-3 text-[12px] leading-relaxed text-white/45 text-center">
                        No saved presets yet. Tune the controls and save your favorite setups.
                      </p>
                    ) : (
                      presets.map((preset) => {
                        const pal = PALETTES[preset.params.paletteId];
                        const isActive = paramsMatchPreset(params, preset.params);
                        return (
                          <div
                            key={preset.id}
                            className={`group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors ${
                              isActive
                                ? 'bg-white/12 text-white'
                                : 'text-white/80 hover:bg-white/[0.06]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onApplyPreset(preset);
                                setPresetMenuOpen(false);
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
                            >
                              <span
                                className="flex items-center -space-x-1 shrink-0"
                                aria-hidden="true"
                              >
                                {pal.swatch.map((hex, idx) => (
                                  <span
                                    key={idx}
                                    className="w-2.5 h-2.5 rounded-full ring-1 ring-[#0a0b0e]"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                              <span className="min-w-0 flex flex-col">
                                <span className="text-[12px] font-medium text-white truncate">
                                  {preset.name}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-white/45 truncate">
                                  #{preset.params.seed} · {preset.params.speed.toFixed(1)}x ·{' '}
                                  {Math.round(preset.params.density * 100)}%
                                </span>
                              </span>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {isActive && (
                                <Check
                                  className="w-3.5 h-3.5 text-white/85"
                                  aria-label="Active preset"
                                />
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeletePreset(preset.id);
                                }}
                                aria-label={`Delete preset ${preset.name}`}
                                title="Delete preset"
                                className="p-1 rounded text-white/40 hover:text-red-400 hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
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

              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Blur</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.motionBlur}
                  onChange={(e) => onChange({ motionBlur: parseFloat(e.target.value) })}
                  className="arbor-slider w-14"
                />
                <span className="font-mono tabular-nums text-white/75 w-7 text-right">
                  {params.motionBlur.toFixed(2)}
                </span>
              </label>

              <label className="flex items-center gap-2 text-[11px] text-white/55 whitespace-nowrap">
                <span>Rotate</span>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={0.1}
                  value={params.rotationSpeed}
                  onChange={(e) => onChange({ rotationSpeed: parseFloat(e.target.value) })}
                  className="arbor-slider w-16"
                />
                <span className="font-mono tabular-nums text-white/75 w-8 text-right">
                  {params.rotationSpeed > 0
                    ? `+${params.rotationSpeed.toFixed(1)}`
                    : params.rotationSpeed.toFixed(1)}
                </span>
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
