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
  Tag,
  Trash2,
} from 'lucide-react';
import { PALETTES, type PaletteId } from '../lib/prng';
import {
  PRESET_TAGS,
  paramsMatchPreset,
  type PresetTag,
  type UserPreset,
} from '../lib/presets';
import type { GeneratorParams } from './ArborVortexCanvas';

interface GeneratorDockProps {
  params: GeneratorParams;
  onChange: (patch: Partial<GeneratorParams>) => void;
  onReset: () => void;
  onExportPng: () => void;
  presets: UserPreset[];
  onSavePreset: (name: string, tags: PresetTag[]) => void;
  onApplyPreset: (preset: UserPreset) => void;
  onUpdatePresetTags: (id: string, tags: PresetTag[]) => void;
  onDeletePreset: (id: string) => void;
  open: boolean;
  onToggleOpen: () => void;
}

const PALETTE_LIST = Object.values(PALETTES);

function getSliderTrackBackground(
  value: number,
  min: number,
  max: number,
  bipolar = false
): string {
  const pct = ((value - min) / (max - min)) * 100;
  if (bipolar) {
    const start = Math.min(50, pct);
    const end = Math.max(50, pct);
    return `linear-gradient(to right, rgba(255,255,255,0.14) ${start}%, rgba(255,255,255,0.62) ${start}%, rgba(255,255,255,0.62) ${end}%, rgba(255,255,255,0.14) ${end}%)`;
  }
  return `linear-gradient(to right, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) ${pct}%, rgba(255,255,255,0.14) ${pct}%, rgba(255,255,255,0.14) 100%)`;
}

export function GeneratorDock({
  params,
  onChange,
  onReset,
  onExportPng,
  presets,
  onSavePreset,
  onApplyPreset,
  onUpdatePresetTags,
  onDeletePreset,
  open,
  onToggleOpen,
}: GeneratorDockProps) {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [selectedSaveTags, setSelectedSaveTags] = useState<PresetTag[]>([]);
  const [activeTagFilter, setActiveTagFilter] = useState<'All' | PresetTag>('All');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);

  const themeDropdownRef = useRef<HTMLDivElement | null>(null);
  const presetDropdownRef = useRef<HTMLDivElement | null>(null);

  const activePalette = PALETTES[params.paletteId];
  const matchedPreset = presets.find((p) => paramsMatchPreset(params, p.params));
  const filteredPresets =
    activeTagFilter === 'All'
      ? presets
      : presets.filter((p) => p.tags.includes(activeTagFilter));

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
      setEditingPresetId(null);
    }
  }, [open]);

  // Clear inline tag edit state when preset menu closes
  useEffect(() => {
    if (!presetMenuOpen) {
      setEditingPresetId(null);
    }
  }, [presetMenuOpen]);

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

  const toggleSaveTag = (tag: PresetTag) => {
    setSelectedSaveTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const toggleExistingPresetTag = (preset: UserPreset, tag: PresetTag) => {
    const nextTags = preset.tags.includes(tag)
      ? preset.tags.filter((item) => item !== tag)
      : [...preset.tags, tag];
    onUpdatePresetTags(preset.id, nextTags);
  };

  const handleSaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSavePreset(presetName, selectedSaveTags);
    if (
      activeTagFilter !== 'All' &&
      !selectedSaveTags.includes(activeTagFilter)
    ) {
      setActiveTagFilter('All');
    }
    setPresetName('');
    setSelectedSaveTags([]);
  };

  const sliderItems = [
    {
      id: 'orbit',
      label: 'Orbit',
      value: params.speed,
      min: 0,
      max: 2.4,
      step: 0.05,
      display: `${params.speed.toFixed(1)}x`,
      bipolar: false,
      onUpdate: (v: number) => onChange({ speed: v }),
    },
    {
      id: 'canopy',
      label: 'Canopy',
      value: params.density,
      min: 0.55,
      max: 1.35,
      step: 0.1,
      display: `${Math.round(params.density * 100)}%`,
      bipolar: false,
      onUpdate: (v: number) => onChange({ density: v }),
    },
    {
      id: 'glow',
      label: 'Glow',
      value: params.glow,
      min: 0.6,
      max: 1.5,
      step: 0.05,
      display: params.glow.toFixed(2),
      bipolar: false,
      onUpdate: (v: number) => onChange({ glow: v }),
    },
    {
      id: 'blur',
      label: 'Blur',
      value: params.motionBlur,
      min: 0,
      max: 1,
      step: 0.05,
      display: params.motionBlur.toFixed(2),
      bipolar: false,
      onUpdate: (v: number) => onChange({ motionBlur: v }),
    },
    {
      id: 'rotate',
      label: 'Rotate',
      value: params.rotationSpeed,
      min: -2,
      max: 2,
      step: 0.1,
      display:
        params.rotationSpeed > 0
          ? `+${params.rotationSpeed.toFixed(1)}`
          : params.rotationSpeed.toFixed(1),
      bipolar: true,
      onUpdate: (v: number) => onChange({ rotationSpeed: v }),
    },
    {
      id: 'pointSize',
      label: 'Point Size',
      value: params.pointSize,
      min: 1,
      max: 10,
      step: 0.5,
      display: params.pointSize.toFixed(1),
      bipolar: false,
      onUpdate: (v: number) => onChange({ pointSize: v }),
    },
  ];

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center w-[min(860px,calc(100vw-24px))] pointer-events-none">
      {/* Seamlessly docked collapse/expand handle (solid dark surface — zero backdrop-filter over WebGL) */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className={`pointer-events-auto relative z-10 inline-flex items-center gap-2 px-3.5 py-1.5 border border-white/12 bg-[#0a0b0e] text-[12px] font-medium text-white/75 hover:text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer ${
          open ? 'rounded-t-lg border-b-[#0a0b0e] -mb-px' : 'rounded-lg'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-white/60" />
        <span>{open ? 'Hide Controls' : 'Generator Controls'}</span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-white/50" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 text-white/50" />
        )}
      </button>

      {/* Structured Two-Row Studio Control Dock */}
      {open && (
        <div
          role="region"
          aria-label="Generative art controls"
          className="pointer-events-auto w-full rounded-2xl border border-white/12 bg-[#0a0b0e] px-4 py-3.5 shadow-2xl"
        >
          {/* Row 1: Theme, Seed, Presets (left) — Playback & Export Actions (right) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            {/* Left Identity & Preset Group */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Theme Dropdown */}
              <div ref={themeDropdownRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={themeMenuOpen}
                  aria-label="Select Arbor color theme"
                  onClick={() => {
                    setPresetMenuOpen(false);
                    setThemeMenuOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center justify-between gap-2.5 min-w-[168px] h-8 px-2.5 rounded-lg border border-white/12 bg-[#12141a] text-[12px] font-medium text-white hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                      {activePalette.swatch.map((hex, i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-[#12141a]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <span className="truncate">{activePalette.label}</span>
                  </span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 text-white/50 transition-transform duration-150 shrink-0 ${
                      themeMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {themeMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Arbor color themes"
                    className="absolute bottom-full left-0 mb-2 w-[220px] max-h-[280px] overflow-y-auto rounded-xl border border-white/15 bg-[#0d0f14] p-1 shadow-2xl z-40"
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
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-white/12 text-white font-medium'
                              : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 truncate">
                            <span
                              className="flex items-center -space-x-1 shrink-0"
                              aria-hidden="true"
                            >
                              {p.swatch.map((hex, idx) => (
                                <span
                                  key={idx}
                                  className="w-2.5 h-2.5 rounded-full ring-1 ring-[#0d0f14]"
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

              {/* Compact Seed Stepper + Shuffle */}
              <div className="flex items-center h-8 rounded-lg border border-white/12 bg-[#12141a] overflow-hidden">
                <button
                  type="button"
                  onClick={() => onChange({ seed: Math.max(1, params.seed - 1) })}
                  aria-label="Previous seed"
                  className="h-full px-1.5 text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span
                  title="Current deterministic seed"
                  className="px-1.5 text-[12px] font-mono tabular-nums text-white/90 select-all"
                >
                  #{params.seed}
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ seed: params.seed + 1 })}
                  aria-label="Next seed"
                  className="h-full px-1.5 text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                <button
                  type="button"
                  onClick={randomizeSeed}
                  aria-label="Randomize seed"
                  title="Randomize seed"
                  className="h-full px-2 text-white/65 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Custom User Presets Popover */}
              <div ref={presetDropdownRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={presetMenuOpen}
                  aria-label="Manage custom presets"
                  onClick={() => {
                    setThemeMenuOpen(false);
                    setPresetMenuOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 h-8 max-w-[164px] px-2.5 rounded-lg border text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0 cursor-pointer ${
                    matchedPreset || presetMenuOpen
                      ? 'border-white/25 bg-white/12 text-white'
                      : 'border-white/12 bg-[#12141a] text-white/80 hover:text-white hover:border-white/25'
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
                    className={`w-3.5 h-3.5 text-white/50 transition-transform duration-150 shrink-0 ${
                      presetMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {presetMenuOpen && (
                  <div
                    role="dialog"
                    aria-label="Custom presets"
                    className="absolute bottom-full left-0 mb-2 w-[348px] max-w-[calc(100vw-32px)] rounded-xl border border-white/15 bg-[#0d0f14] p-3 shadow-2xl z-40"
                  >
                    <form onSubmit={handleSaveSubmit} className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={presetName}
                          onChange={(e) => setPresetName(e.target.value)}
                          maxLength={32}
                          placeholder="Save current preset..."
                          aria-label="Preset name"
                          className="flex-1 min-w-0 h-8 rounded-lg border border-white/12 bg-[#08090c] px-2.5 text-[12px] text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white text-black text-[12px] font-medium hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>

                      {/* Category Tag Selector for New Preset */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-white/45 shrink-0">Tags</span>
                        <div
                          className="flex flex-wrap items-center justify-end gap-1"
                          role="group"
                          aria-label="Choose tags for new preset"
                        >
                          {PRESET_TAGS.map((tag) => {
                            const selected = selectedSaveTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => toggleSaveTag(tag)}
                                className={`h-6 px-2 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                  selected
                                    ? 'border-white/30 bg-white/16 text-white'
                                    : 'border-white/10 bg-[#12141a] text-white/55 hover:text-white hover:border-white/20'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </form>

                    {/* Category Filter Bar */}
                    <div
                      role="group"
                      aria-label="Filter presets by category"
                      className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-1"
                    >
                      {(['All', ...PRESET_TAGS] as const).map((filterOption) => {
                        const isSelected = activeTagFilter === filterOption;
                        const count =
                          filterOption === 'All'
                            ? presets.length
                            : presets.filter((p) => p.tags.includes(filterOption)).length;
                        return (
                          <button
                            key={filterOption}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setActiveTagFilter((prev) =>
                                prev === filterOption && filterOption !== 'All'
                                  ? 'All'
                                  : filterOption
                              )
                            }
                            className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                              isSelected
                                ? 'bg-white/15 text-white'
                                : 'text-white/55 hover:text-white hover:bg-white/[0.06]'
                            }`}
                          >
                            <span>{filterOption}</span>
                            {count > 0 && (
                              <span
                                className={`font-mono tabular-nums text-[10px] ${
                                  isSelected ? 'text-white/75' : 'text-white/35'
                                }`}
                              >
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Saved Presets List */}
                    <div className="mt-2 pt-2 border-t border-white/[0.08] max-h-[220px] overflow-y-auto space-y-1">
                      {presets.length === 0 ? (
                        <p className="px-2 py-3 text-[12px] leading-relaxed text-white/45 text-center">
                          No saved presets yet. Tune the controls, tag your setup, and save it here.
                        </p>
                      ) : filteredPresets.length === 0 ? (
                        <div className="px-2 py-3 text-center space-y-1.5">
                          <p className="text-[12px] text-white/50">
                            No presets tagged {activeTagFilter}.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTagFilter('All')}
                            className="text-[11px] font-medium text-white/80 hover:text-white underline underline-offset-2 cursor-pointer"
                          >
                            Show all presets
                          </button>
                        </div>
                      ) : (
                        filteredPresets.map((preset) => {
                          const pal = PALETTES[preset.params.paletteId];
                          const isActive = paramsMatchPreset(params, preset.params);
                          const isEditingTags = editingPresetId === preset.id;
                          return (
                            <div
                              key={preset.id}
                              className={`rounded-lg transition-colors ${
                                isActive
                                  ? 'bg-white/12 text-white'
                                  : 'text-white/80 hover:bg-white/[0.06]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 px-2 py-1.5">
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
                                        className="w-2.5 h-2.5 rounded-full ring-1 ring-[#0d0f14]"
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                  </span>
                                  <span className="min-w-0 flex flex-col">
                                    <span className="text-[12px] font-medium text-white truncate">
                                      {preset.name}
                                    </span>
                                    <span className="text-[11px] text-white/45 truncate">
                                      {preset.tags.length > 0 && (
                                        <>
                                          <span className="text-white/70">
                                            {preset.tags.join(' · ')}
                                          </span>
                                          <span aria-hidden="true"> · </span>
                                        </>
                                      )}
                                      <span className="font-mono tabular-nums">
                                        #{preset.params.seed} · {preset.params.speed.toFixed(1)}x
                                      </span>
                                    </span>
                                  </span>
                                </button>

                                <div className="flex items-center gap-0.5 shrink-0">
                                  {isActive && (
                                    <Check
                                      className="w-3.5 h-3.5 text-white/85 mr-0.5"
                                      aria-label="Active preset"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingPresetId((prev) =>
                                        prev === preset.id ? null : preset.id
                                      );
                                    }}
                                    aria-expanded={isEditingTags}
                                    aria-label={`Edit tags for ${preset.name}`}
                                    title="Edit tags"
                                    className={`p-1 rounded transition-colors cursor-pointer ${
                                      isEditingTags
                                        ? 'text-white bg-white/15'
                                        : 'text-white/40 hover:text-white hover:bg-white/10'
                                    }`}
                                  >
                                    <Tag className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (editingPresetId === preset.id) {
                                        setEditingPresetId(null);
                                      }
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

                              {isEditingTags && (
                                <div
                                  role="group"
                                  aria-label={`Tags for ${preset.name}`}
                                  className="px-2 pb-2 pt-1 border-t border-white/[0.06] flex flex-wrap items-center gap-1"
                                >
                                  {PRESET_TAGS.map((tag) => {
                                    const hasTag = preset.tags.includes(tag);
                                    return (
                                      <button
                                        key={tag}
                                        type="button"
                                        aria-pressed={hasTag}
                                        onClick={() => toggleExistingPresetTag(preset, tag)}
                                        className={`h-6 px-2 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                          hasTag
                                            ? 'border-white/30 bg-white/16 text-white'
                                            : 'border-white/10 bg-[#08090c] text-white/50 hover:text-white hover:border-white/20'
                                        }`}
                                      >
                                        {tag}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Playback, Parallax, Reset & Export Group */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ parallax: !params.parallax })}
                aria-pressed={params.parallax}
                title={params.parallax ? 'Disable mouse parallax' : 'Enable mouse parallax'}
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  params.parallax
                    ? 'border-white/25 bg-white/12 text-white'
                    : 'border-white/12 bg-[#12141a] text-white/55 hover:text-white hover:border-white/25'
                }`}
              >
                <Move3d className="w-3.5 h-3.5" />
                <span>Parallax</span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ paused: !params.paused })}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-white/12 bg-[#12141a] text-[12px] font-medium text-white/85 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-[#12141a] text-white/70 hover:text-white hover:border-white/25 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onExportPng}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-white/12 bg-[#12141a] text-[12px] font-medium text-white/85 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>
            </div>
          </div>

          {/* Row 2: Balanced 6-Column Precision Parameter Sliders */}
          <div className="pt-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-5 gap-y-3">
            {sliderItems.map((item) => (
              <label key={item.id} className="flex flex-col gap-2 cursor-pointer">
                <span className="flex items-center justify-between gap-2 text-[11px] leading-none">
                  <span className="text-white/55 font-medium">{item.label}</span>
                  <span className="font-mono tabular-nums text-white/85">{item.display}</span>
                </span>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={item.value}
                  onChange={(e) => item.onUpdate(parseFloat(e.target.value))}
                  style={{
                    background: getSliderTrackBackground(
                      item.value,
                      item.min,
                      item.max,
                      item.bipolar
                    ),
                  }}
                  className="arbor-slider w-full"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
