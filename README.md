# Arbor Generative WebGL

An interactive, full-bleed **Three.js + custom GLSL** generative artwork rendering a procedural 3D point-cloud tree floating above a concentric, long-exposure orbital light-trail vortex and stippled outer starfield.

Built as a standalone, drop-in React component ready for hero sections, editorial backgrounds, or interactive creative studios—complete with deterministic seeded generation, 10 shader color themes, real-time GLSL motion controls, tagged custom presets, and PNG export.

---

## Table of Contents

- [Features](#features)
- [Quick Start](#quick-start)
- [Drop-In Usage](#drop-in-usage)
- [Controls & Parameters](#controls--parameters)
- [Color Themes](#color-themes)
- [Custom Presets & Category Tagging](#custom-presets--category-tagging)
- [Keyboard Shortcuts & Accessibility](#keyboard-shortcuts--accessibility)
- [AI Agent & Maintainer Reference](#ai-agent--maintainer-reference)
  - [Repository Map](#repository-map)
  - [WebGL & Shader Architecture](#webgl--shader-architecture)
  - [Data Flow: Live Uniforms vs. Geometry Rebuilds](#data-flow-live-uniforms-vs-geometry-rebuilds)
  - [Engineering Invariants & Performance Rules](#engineering-invariants--performance-rules)
  - [Extension Playbooks](#extension-playbooks)

---

## Features

- **Procedural 3D Point-Cloud Tree**: ~38,900 additive particles (at 100% density) generated recursively with flared roots, gnarled trunk, 9 alternating sweeping lower boughs and crown limbs, canopy foliage clusters, and under-canopy bounce lighting.
- **Polar-Coordinate Orbital Light-Trail Shader**: Custom three-harmonic GLSL disk shader with distance-based analytical anti-aliasing, molten warm core ribbons, outer cobalt/ice filaments, and a 76-ring (~36,000-point) stippled outer dot-matrix.
- **Velocity-Aligned Motion Blur**: Screen-space velocity projection in vertex shaders paired with asymmetric directional trailing streaks in fragment shaders across the tree, outer dots, and rising sparks.
- **Deterministic Seeded PRNG**: Mulberry32 generator ensures every seed reproduces the exact same branch structure, ring distribution, and starfield.
- **10 Curated Shader Color Themes**: Instant live palette switching across all layers, including `Arbor Solar`, `Arbor Monochrome`, `Arbor Deep Sea`, `Arbor Nebula`, `Arbor Sakura`, `Arbor Gilded`, `Arbor Crimson`, `Arbor Ultraviolet`, `Arbor Amber Gold`, and `Arbor Aurora`.
- **Tagged Custom Presets**: Save, tag (`Ambient`, `High-Energy`, `Minimalist`, `Cinematic`), filter, edit tags inline, apply, and delete configurations persisted in `localStorage`.
- **High-Resolution Export & Motion Comfort**: Synchronous PNG frame capture, smooth pointer camera parallax (toggleable), software-WebGL pacing fallback, and automatic `prefers-reduced-motion` adaptation.

---

## Quick Start

### Prerequisites

- Node.js 18+ (or Bun)
- A WebGL / WebGL2-capable browser

### Commands

```bash
# Install dependencies
npm install

# Start development server on http://localhost:3000
npm run dev

# Type-check with TypeScript (no emit)
npm run lint

# Build production bundle to dist/
npm run build

# Preview production build locally
npm run preview
```

---

## Drop-In Usage

`ArborVortexCanvas` is designed as a self-contained, responsive component that fills whatever parent container you place it in (for example, a landing page hero section).

```tsx
import { useRef } from 'react';
import {
  ArborVortexCanvas,
  type ArborCanvasHandle,
  type GeneratorParams,
} from './components/ArborVortexCanvas';

const HERO_PARAMS: GeneratorParams = {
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

export function HeroSection() {
  const canvasRef = useRef<ArborCanvasHandle | null>(null);

  return (
    <section className="relative h-screen w-full overflow-hidden bg-black">
      <ArborVortexCanvas
        ref={canvasRef}
        params={HERO_PARAMS}
        className="absolute inset-0 h-full w-full"
        topFade
      />
      {/* Place hero typography or actions above with z-10 */}
    </section>
  );
}
```

### `ArborVortexCanvas` Props & Ref Handle

| Prop / Method | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `params` | `GeneratorParams` | *required* | Live scene configuration (seed, theme, motion, and point parameters). |
| `className` | `string` | `''` | Additional CSS classes applied to the outer container. |
| `topFade` | `boolean` | `false` | Adds a subtle top-edge black gradient vignette (`h-24`) for seamless transitions below page sections. |
| `ref.exportPng()` | `() => void` | — | Renders synchronously and downloads `arbor-vortex-seed-<seed>.png`. |

---

## Controls & Parameters

Open the collapsible **Generator Controls** dock at the bottom of the viewport (or press `H`) to tune parameters in real time.

| Param (`GeneratorParams`) | Dock Label | Range | Step | Default | Effect |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `seed` | Seed (`#2026`) | `1` – `∞` | `1` / Shuffle | `2026` | Seeds Mulberry32 PRNG for tree branching, disk wave offsets, and dot/spark placement. |
| `paletteId` | Theme | 10 `PaletteId` values | Select | `'arbor-solar'` | Sets RGB color uniforms and procedural vertex colors across all layers. |
| `speed` | Orbit | `0.0` – `2.4` | `0.05` | `1.0` | Controls Keplerian orbital velocity of light-trail filaments, outer dots, sparks, and canopy breeze. |
| `density` | Canopy | `0.55` – `1.35` (`55%–135%`) | `0.10` | `1.0` | Scales the procedural point count of trunk, foliage clusters, and atmospheric crown mist. |
| `glow` | Glow | `0.60` – `1.50` | `0.05` | `1.05` | Adjusts additive luminance across disk, root glow, tree, dots, and sparks. |
| `motionBlur` | Blur | `0.00` – `1.00` | `0.05` | `0.35` | Stretches directional light trails in GLSL fragment shaders and lengthens disk exposure arcs. |
| `rotationSpeed` | Rotate | `-2.0` – `+2.0` | `0.1` | `0.15` | Controls Y-axis rotation rate and direction of the 3D tree structure (`rad/s = rotationSpeed * 0.45`). |
| `pointSize` | Point Size | `1.0` – `10.0` | `0.5` | `3.5` | Dynamically scales `gl_PointSize` in vertex shaders (normalized around `3.5`) with additive alpha compensation. |
| `parallax` | Parallax | `boolean` | Toggle | `true` | Enables exponentially damped pointer-driven camera offset. |
| `paused` | Play / Pause | `boolean` | Toggle | `false` | Freezes simulation time (`simTime`) and tree rotation while keeping UI responsive. |

---

## Color Themes

Defined in `PALETTES` inside `src/lib/prng.ts`:

| `PaletteId` | Display Label | Character |
| :--- | :--- | :--- |
| `arbor-solar` | Arbor Solar | Signature molten vermilion/gold inner vortex with electric cobalt & ice-white outer rings. |
| `monochrome` | Arbor Monochrome | Pure silver, graphite, and high-contrast white editorial monochrome. |
| `deep-sea` | Arbor Deep Sea | Bioluminescent turquoise core with abyssal sapphire outer orbits. |
| `nebula` | Arbor Nebula | Magenta-rose inner rings framed by deep cosmic indigo and violet. |
| `sakura` | Arbor Sakura | Blossom rose inner glow paired with soft twilight lavender outer rings. |
| `obsidian-gold` | Arbor Gilded | Warm champagne gold filaments suspended over dark bronze-obsidian shadows. |
| `ember-ash` | Arbor Crimson | Intense crimson-scarlet core contrasted against cool slate-silver orbits. |
| `prism-violet` | Arbor Ultraviolet | Ultraviolet-amber core radiating into crisp cyan-periwinkle outer bands. |
| `amber-monograph` | Arbor Amber Gold | Burnt sienna and honey-amber rings with warm parchment outer dust. |
| `aurora-frost` | Arbor Aurora | Emerald-mint northern-lights core blending into glacial sky-blue bands. |

---

## Custom Presets & Category Tagging

Custom presets are stored client-side in `localStorage` under the key `arbor_vortex_user_presets_v1` (`src/lib/presets.ts`).

- **Saving**: Enter an optional name (defaults to `<Theme> #<Seed>`), toggle one or more category tags (`Ambient`, `High-Energy`, `Minimalist`, `Cinematic`), and click **Save**.
- **Filtering**: Use the category filter bar (`All`, `Ambient`, `High-Energy`, `Minimalist`, `Cinematic`) inside the **Presets** popover to filter saved setups with live category counts.
- **Editing Tags**: Click the tag icon on any saved preset row to add or remove category tags inline without overwriting its parameters.
- **Backward Compatibility**: `loadUserPresets()` sanitizes and clamps all fields and defaults missing newer fields (`motionBlur`, `rotationSpeed`, `pointSize`, `tags`) so older saved presets continue to load cleanly.

---

## Keyboard Shortcuts & Accessibility

| Key | Action |
| :--- | :--- |
| `H` | Toggle the Generator Controls dock open/closed (ignored while typing in inputs). |
| `Space` | Toggle Play / Pause (ignored while focused on inputs or buttons). |
| `Escape` | Close open Theme or Presets popovers. |

- **`prefers-reduced-motion`**: On mount, `src/App.tsx` checks `(prefers-reduced-motion: reduce)` and automatically lowers `speed` to `0.15`, sets `rotationSpeed` to `0`, and disables `parallax`.
- **WebGL Fallback**: If WebGL context creation fails, `ArborVortexCanvas` renders an accessible fallback message instead of crashing.

---

## AI Agent & Maintainer Reference

This section gives coding agents and maintainers an exact map of the codebase, shader contracts, invariants, and step-by-step extension playbooks.

### Repository Map

```text
/
├── index.html                        # Entry HTML, Google Fonts (Lora, Plus Jakarta Sans, JetBrains Mono), OG metadata
├── metadata.json                     # App name & description metadata
├── package.json                      # Vite 8, React 19, Three.js, Tailwind CSS v4, Lucide icons, TypeScript
├── vite.config.ts                    # Vite + React + Tailwind v4 plugin; HMR respects DISABLE_HMR env var
└── src/
    ├── main.tsx                      # React root mount
    ├── index.css                     # @import "tailwindcss", @theme font tokens, .arbor-slider styles
    ├── App.tsx                       # Root state (DEFAULT_PARAMS, params, presets, dockOpen, reduced-motion effect)
    ├── components/
    │   ├── ArborVortexCanvas.tsx     # Three.js lifecycle, telephoto camera, ResizeObserver, tick loop, PNG export
    │   └── GeneratorDock.tsx         # Collapsible 2-row studio dock: theme dropdown, seed stepper, tagged presets, 6 sliders
    └── lib/
        ├── prng.ts                   # createRng() Mulberry32 PRNG, PaletteId, PaletteConfig, PALETTES (10 themes)
        ├── presets.ts                # PRESET_TAGS, PresetTag, UserPreset, localStorage load/save/sanitize, paramsMatchPreset
        ├── treeGenerator.ts          # Recursive 3D point-cloud tree builder + TREE_VERTEX_SHADER / TREE_FRAGMENT_SHADER
        └── vortexGenerator.ts        # Multi-layer vortex system (disk, dots, sparks, root glow) + 4 GLSL shader pairs
```

### WebGL & Shader Architecture

#### Scene & Camera (`src/components/ArborVortexCanvas.tsx`)
- **Renderer**: `THREE.WebGLRenderer` with `SRGBColorSpace`, `ACESFilmicToneMapping` (`toneMappingExposure = 1.08`), pure black clear color (`0x000000`), pixel ratio capped at `Math.min(devicePixelRatio, 2)` (`1` on software WebGL).
- **Fog**: `THREE.FogExp2(0x000000, 0.0115)`.
- **Camera**: `THREE.PerspectiveCamera(25, aspect, 0.2, 180)`, base position `(0, 6.2, 38.0)`, look target `(0, -0.45, 0)`. On narrow viewports (`aspect < 2.05`), `baseCamPos.z` and `baseCamPos.y` pull back proportionally inside `handleResize()`.
- **Parallax**: Damped via `THREE.MathUtils.damp(cur, target, 3.0, dt)` with amplitude `±2.1` on X and `±0.72` on Y.

#### Render Layers (`renderOrder` 0 → 4, all `AdditiveBlending`, `depthWrite: false`)

| Order | Layer | Source File | Geometry | Key Uniforms |
| :--- | :--- | :--- | :--- | :--- |
| `0` | Root Bounce Glow | `vortexGenerator.ts` | `PlaneGeometry(19.5, 19.5)` at `y = 0.03` | `uColorInner`, `uColorOuter`, `uGlow` |
| `1` | Concentric Vortex Disk | `vortexGenerator.ts` | `PlaneGeometry(42, 42)` at `y = 0` | `uTime`, `uSpeed`, `uGlow`, `uMotionBlur`, `uSeedOffset`, 7 palette `vec3` uniforms |
| `2` | Outer Stippled Dot-Matrix | `vortexGenerator.ts` | `Points` (~36,000 vertices across 76 rings, `r = 14.1..33.1`) | `uTime`, `uSpeed`, `uPixelRatio`, `uGlow`, `uMotionBlur`, `uPointSize`, `uDotNear`, `uDotFar`, `uWarmAccent` |
| `3` | Rising Vortex Sparks | `vortexGenerator.ts` | `Points` (1,500 vertices, `r = 1.6..16.5`, looped `y = 0..5.8`) | `uTime`, `uSpeed`, `uPixelRatio`, `uGlow`, `uMotionBlur`, `uPointSize` |
| `4` | Procedural 3D Tree | `treeGenerator.ts` | `Points` (`~(7600 + 26500 + 4800) * density` vertices) | `uTime`, `uPixelRatio`, `uGlowIntensity`, `uSpeed`, `uMotionBlur`, `uRotationSpeed`, `uRotationAngle`, `uPointSize` |

### Data Flow: Live Uniforms vs. Geometry Rebuilds

Understanding which parameters trigger a buffer rebuild vs. a cheap per-frame uniform update is critical when extending the app:

- **Per-Frame Uniform Updates (zero geometry allocation)**: `speed`, `glow`, `motionBlur`, `rotationSpeed`, `pointSize`, `paused`, `parallax`. Read from `paramsRef.current` inside the `tick()` loop in `ArborVortexCanvas.tsx` so the animation loop never tears down on slider drags.
- **Full Procedural Rebuild (`useEffect` dependency `[params.seed, params.density, params.paletteId]`)**: Disposes and recreates both `TreeSystem` and `VortexSystem` because vertex positions (`seed`, `density`) and per-vertex `aColor` attributes (`paletteId`) are baked into `BufferAttribute` arrays at build time.

### Engineering Invariants & Performance Rules

1. **No `fwidth()` or WebGL1 derivative extensions in GLSL**: `DISK_FRAGMENT_SHADER` computes analytical anti-aliasing from `camDist = length(cameraPosition - vWorldPos)` so it compiles identically across WebGL1, WebGL2, and software rasterizers.
2. **No `backdrop-filter` over the WebGL canvas**: `GeneratorDock.tsx` intentionally uses solid dark surfaces (`bg-[#0a0b0e]`, `bg-[#0d0f14]`, `bg-[#12141a]`) to avoid expensive full-canvas blur compositing every frame.
3. **Software WebGL pacing**: `detectSoftwareGl()` detects `SwiftShader` / `llvmpipe` / `softpipe`, disables MSAA, locks DPR to `1`, skips synchronous `renderer.compile`, and paces frames using `gl.fenceSync` + `setTimeout(..., 80)` instead of saturating the main thread.
4. **Strict GPU resource cleanup**: Every `BufferGeometry` and `ShaderMaterial` is tracked and disposed on rebuild (`[seed, density, paletteId]`) and on component unmount, along with `renderer.dispose()` and DOM canvas removal.
5. **Single-line dock controls & unboxed metadata**: Buttons and filter tabs use `whitespace-nowrap shrink-0`; static preset metadata (tags, seed, orbit speed) renders as unboxed inline typography separated by `·`.
6. **Accumulated Rotation Angle**: Tree Y-axis rotation integrates `treeRotationAngle += dt * cur.rotationSpeed * 0.45` in JS and passes `uRotationAngle` to `TREE_VERTEX_SHADER` (rather than multiplying `uTime * uRotationSpeed`), preventing sudden jumps when scrubbing the Rotate slider.

### Extension Playbooks

#### 1. Adding a New `GeneratorParams` Control
Update these files in lockstep:
1. `src/components/ArborVortexCanvas.tsx`: Add the field to `GeneratorParams`, then pass it inside `tick()` to `vortexRef.current.updateUniforms(...)` and/or `treeRef.current.material.uniforms`. (Add to the rebuild `useEffect` dependency array only if geometry attributes depend on it.)
2. `src/App.tsx`: Add the default value to `DEFAULT_PARAMS`.
3. `src/lib/presets.ts`: Clamp and default the field in `sanitizeParams()` (keep fallback default for backward compatibility with stored JSON) and compare it in `paramsMatchPreset()`.
4. `src/lib/treeGenerator.ts` and/or `src/lib/vortexGenerator.ts`: Declare the uniform in `ShaderMaterial.uniforms` and consume it in GLSL.
5. `src/components/GeneratorDock.tsx`: Add the control entry to `sliderItems` (or Row 1 action group) and verify responsive grid column count (`lg:grid-cols-*`).
6. Run `npm run lint && npm run build`.

#### 2. Adding a New Color Theme
1. Add the new ID to the `PaletteId` union in `src/lib/prng.ts`.
2. Add its `PaletteConfig` entry (normalized `0..1` RGB triples + 3 hex `swatch` strings) to `PALETTES`.
3. The Theme dropdown in `GeneratorDock.tsx`, preset validation in `presets.ts`, and all shaders pick it up automatically.

#### 3. Adding a New Preset Category Tag
1. Append the tag string to `PRESET_TAGS` in `src/lib/presets.ts`.
2. The save-form tag toggles, filter bar buttons, inline tag editor, and `localStorage` sanitizer update automatically.
