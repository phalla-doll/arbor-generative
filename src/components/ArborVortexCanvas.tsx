import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { PALETTES, type PaletteId } from '../lib/prng';
import { createPointCloudTree, type TreeSystem } from '../lib/treeGenerator';
import { createVortexSystem, type VortexSystem } from '../lib/vortexGenerator';

export interface GeneratorParams {
  seed: number;
  paletteId: PaletteId;
  speed: number;
  glow: number;
  density: number;
  motionBlur: number;
  rotationSpeed: number;
  pointSize: number;
  paused: boolean;
  parallax: boolean;
}

export interface ArborCanvasHandle {
  exportPng: () => void;
}

interface ArborVortexCanvasProps {
  params: GeneratorParams;
  className?: string;
  topFade?: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ArborVortexCanvas = forwardRef<ArborCanvasHandle, ArborVortexCanvasProps>(
  function ArborVortexCanvas({ params, className = '', topFade = false }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const paramsRef = useRef<GeneratorParams>(params);
    paramsRef.current = params;

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const treeRef = useRef<TreeSystem | null>(null);
    const vortexRef = useRef<VortexSystem | null>(null);
    const isSoftwareGlRef = useRef<boolean>(false);

    const [webglUnavailable, setWebglUnavailable] = useState(false);

    useImperativeHandle(ref, () => ({
      exportPng: () => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return;

        // Render synchronously right before reading the drawing buffer
        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `arbor-vortex-seed-${paramsRef.current.seed}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      },
    }));

    // Mount WebGL renderer & animation loop once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      isSoftwareGlRef.current = isSoftwareGl;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: false,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(pixelRatio);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor(0x000000, 1);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || 620;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);
      scene.fog = new THREE.FogExp2(0x000000, 0.0115);

      // Telephoto low-angle camera matching the iconic perspective & deep stippled foreground
      const camera = new THREE.PerspectiveCamera(25, width / Math.max(1, height), 0.2, 180);
      const baseCamPos = new THREE.Vector3(0, 6.2, 38.0);
      const lookTarget = new THREE.Vector3(0, -0.45, 0);
      camera.position.copy(baseCamPos);
      camera.lookAt(lookTarget);

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;

      // Initial generative build
      const initialPalette = PALETTES[paramsRef.current.paletteId];
      const vortex = createVortexSystem(paramsRef.current.seed, initialPalette);
      const tree = createPointCloudTree(
        paramsRef.current.seed,
        paramsRef.current.density,
        initialPalette
      );
      scene.add(vortex.group);
      scene.add(tree.points);
      vortexRef.current = vortex;
      treeRef.current = tree;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Pointer tracking for subtle camera parallax
      const pointerTarget = { x: 0, y: 0 };
      const pointerCurrent = { x: 0, y: 0 };

      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
        pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
      };

      const onPointerLeave = () => {
        pointerTarget.x = 0;
        pointerTarget.y = 0;
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });

      // Context loss & restore resilience
      const onContextLost = (event: Event) => {
        event.preventDefault();
      };
      const onContextRestored = () => {
        renderer.setClearColor(0x000000, 1);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

      // Responsive container resize
      const handleResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || 620;
        const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        const aspect = w / Math.max(1, h);
        camera.aspect = aspect;
        // Gracefully widen distance on narrower viewports so the luminous ring span stays framed
        const aspectDeficit = Math.max(0, 2.05 - aspect);
        baseCamPos.z = 38.0 + aspectDeficit * 14.5;
        baseCamPos.y = 6.2 + aspectDeficit * 1.9;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
      };

      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      handleResize();

      // Continuous render loop with software-WebGL afterDraw pacing
      let frameId = 0;
      let disposed = false;
      let simTime = 0;
      let treeRotationAngle = 0;
      let lastNow = performance.now();

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const dt = Math.min(0.05, (now - lastNow) / 1000);
        lastNow = now;

        const cur = paramsRef.current;
        if (!cur.paused) {
          simTime += dt;
          treeRotationAngle += dt * cur.rotationSpeed * 0.45;
        }

        // Smooth exponential damping for mouse parallax
        const tx = cur.parallax ? pointerTarget.x : 0;
        const ty = cur.parallax ? pointerTarget.y : 0;
        pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, tx, 3.0, dt);
        pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, ty, 3.0, dt);

        camera.position.x = baseCamPos.x + pointerCurrent.x * 2.1;
        camera.position.y = baseCamPos.y - pointerCurrent.y * 0.72;
        camera.position.z = baseCamPos.z;
        camera.lookAt(lookTarget);

        const activePalette = PALETTES[cur.paletteId];
        const currentPixelRatio = renderer.getPixelRatio();

        if (vortexRef.current) {
          vortexRef.current.updateUniforms({
            time: simTime,
            speed: cur.speed,
            glow: cur.glow,
            motionBlur: cur.motionBlur,
            pointSize: cur.pointSize,
            pixelRatio: currentPixelRatio,
            palette: activePalette,
          });
        }

        if (treeRef.current) {
          treeRef.current.material.uniforms.uTime.value = simTime;
          treeRef.current.material.uniforms.uPixelRatio.value = currentPixelRatio;
          treeRef.current.material.uniforms.uGlowIntensity.value = cur.glow;
          treeRef.current.material.uniforms.uSpeed.value = cur.speed;
          treeRef.current.material.uniforms.uMotionBlur.value = cur.motionBlur;
          treeRef.current.material.uniforms.uRotationSpeed.value = cur.rotationSpeed;
          treeRef.current.material.uniforms.uRotationAngle.value = treeRotationAngle;
          treeRef.current.material.uniforms.uPointSize.value = cur.pointSize;
        }

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        if (treeRef.current) {
          scene.remove(treeRef.current.points);
          treeRef.current.dispose();
          treeRef.current = null;
        }
        if (vortexRef.current) {
          scene.remove(vortexRef.current.group);
          vortexRef.current.dispose();
          vortexRef.current = null;
        }

        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        sceneRef.current = null;
        cameraRef.current = null;
        rendererRef.current = null;
      };
    }, []);

    // Rebuild procedural geometry cleanly when seed, density, or palette changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      const palette = PALETTES[params.paletteId];

      if (treeRef.current) {
        scene.remove(treeRef.current.points);
        treeRef.current.dispose();
      }
      const nextTree = createPointCloudTree(params.seed, params.density, palette);
      scene.add(nextTree.points);
      treeRef.current = nextTree;

      if (vortexRef.current) {
        scene.remove(vortexRef.current.group);
        vortexRef.current.dispose();
      }
      const nextVortex = createVortexSystem(params.seed, palette);
      scene.add(nextVortex.group);
      vortexRef.current = nextVortex;
    }, [params.seed, params.density, params.paletteId]);

    if (webglUnavailable) {
      return (
        <div className="relative w-full h-full flex items-center justify-center bg-black text-white/60 text-sm">
          <div className="text-center px-6">
            <p className="font-serif text-white text-base mb-1">WebGL preview unavailable</p>
            <p className="text-xs text-white/50">
              Enable hardware acceleration or WebGL2 in your browser to render the generative light-trail scene.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className={`relative w-full h-full overflow-hidden bg-black ${className}`}>
        {/* Dedicated empty mount node for Three.js WebGL canvas */}
        <div ref={mountRef} className="w-full h-full" />

        {topFade && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black via-black/45 to-transparent"
          />
        )}
      </div>
    );
  }
);
