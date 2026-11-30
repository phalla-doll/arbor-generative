import { useCallback, useEffect, useRef, useState } from 'react';
import { ArborFooter } from './components/ArborFooter';
import { GeneratorDock } from './components/GeneratorDock';
import type { ArborCanvasHandle, GeneratorParams } from './components/ArborVortexCanvas';

const DEFAULT_PARAMS: GeneratorParams = {
  seed: 2026,
  paletteId: 'arbor-solar',
  speed: 1.0,
  glow: 1.05,
  density: 1.0,
  paused: false,
  parallax: true,
};

export default function App() {
  const canvasRef = useRef<ArborCanvasHandle | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [params, setParams] = useState<GeneratorParams>(DEFAULT_PARAMS);

  // Respect prefers-reduced-motion on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setParams((prev) => ({ ...prev, speed: 0.15, parallax: false }));
    }
  }, []);

  const handlePatch = useCallback((patch: Partial<GeneratorParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_PARAMS);
  }, []);

  const handleExportPng = useCallback(() => {
    canvasRef.current?.exportPng();
  }, []);

  return (
    <main id="top" className="min-h-screen w-full bg-black text-white">
      <ArborFooter canvasRef={canvasRef} params={params} />
      <GeneratorDock
        params={params}
        onChange={handlePatch}
        onReset={handleReset}
        onExportPng={handleExportPng}
        open={dockOpen}
        onToggleOpen={() => setDockOpen((v) => !v)}
      />
    </main>
  );
}
