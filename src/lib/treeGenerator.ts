import * as THREE from 'three';
import { createRng, type PaletteConfig } from './prng';

interface BranchSegment {
  start: THREE.Vector3;
  end: THREE.Vector3;
  ctrl: THREE.Vector3;
  radiusStart: number;
  radiusEnd: number;
  depth: number;
}

export interface TreeSystem {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

const TREE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlowIntensity;
  uniform float uSpeed;

  attribute float aSize;
  attribute float aPhase;
  attribute float aHeightNorm;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Gentle organic breeze: anchored at trunk base, softly swaying in upper canopy
    float swayStrength = pow(clamp(aHeightNorm, 0.0, 1.0), 1.65) * 0.11;
    float t = uTime * (0.42 + uSpeed * 0.18);
    pos.x += sin(t * 0.9 + aPhase * 6.2831 + pos.y * 0.65) * swayStrength;
    pos.z += cos(t * 0.72 + aPhase * 4.7123 + pos.x * 0.45) * swayStrength * 0.75;
    pos.y += sin(t * 1.15 + aPhase * 9.4247) * swayStrength * 0.22;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Subtle starlight shimmer per particle
    float twinkle = 0.72 + 0.28 * sin(uTime * (1.2 + fract(aPhase * 13.37) * 2.2) + aPhase * 31.415);

    // Upper outer crown subtly dims into atmospheric starlight
    float canopyFade = mix(1.0, 0.72, smoothstep(0.52, 1.0, aHeightNorm));

    vColor = aColor * (0.85 + 0.35 * uGlowIntensity) * twinkle;
    vAlpha = canopyFade * (0.68 + 0.32 * twinkle);

    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp((aSize * uPixelRatio * 290.0) / dist, 1.15, 22.0);
  }
`;

const TREE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp luminous core with soft additive halo
    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.05, d) * 0.38;
    float strength = core + halo;

    gl_FragColor = vec4(vColor * strength, vAlpha * strength);
  }
`;

/**
 * Generates a realistic wide-canopy ancient oak/banyan point-cloud tree
 * with flared roots, gnarled trunk, recursive 3D branching, and multi-spectral
 * under-canopy bounce illumination from the luminous accretion disk below.
 */
export function createPointCloudTree(
  seed: number,
  densityScale: number,
  palette: PaletteConfig
): TreeSystem {
  const rng = createRng(seed * 7919 + 101);
  const branches: BranchSegment[] = [];

  // 1. Build gnarled central trunk (slightly curved)
  const trunkTop = new THREE.Vector3(
    rng.range(-0.12, 0.12),
    1.55 + rng.range(-0.08, 0.14),
    rng.range(-0.1, 0.1)
  );
  const trunkCtrl = new THREE.Vector3(
    rng.range(-0.18, 0.18),
    0.78,
    rng.range(-0.14, 0.14)
  );
  branches.push({
    start: new THREE.Vector3(0, 0, 0),
    end: trunkTop,
    ctrl: trunkCtrl,
    radiusStart: 0.44,
    radiusEnd: 0.23,
    depth: 0,
  });

  // 2. Recursive branching builder
  const spawnBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
    maxDepth: number
  ) => {
    const end = origin.clone().addScaledVector(dir, length);
    // Keep canopy spreading broadly in an iconic wide umbrella arch
    if (depth >= 1) {
      end.y = Math.min(end.y, 5.45);
    }

    const mid = origin.clone().lerp(end, 0.5);
    mid.x += rng.range(-0.22, 0.22) * (length * 0.32);
    mid.y += rng.range(0.04, 0.24) * (length * 0.28);
    mid.z += rng.range(-0.22, 0.22) * (length * 0.32);

    const endRadius = radius * rng.range(0.56, 0.68);
    branches.push({
      start: origin,
      end,
      ctrl: mid,
      radiusStart: radius,
      radiusEnd: endRadius,
      depth,
    });

    if (depth >= maxDepth) return;

    const childCount = depth === 1 ? rng.int(3, 4) : depth === 2 ? rng.int(2, 3) : 2;
    for (let i = 0; i < childCount; i++) {
      // Spread children outward with organic elevation variation
      const spreadYaw = ((i / childCount) - 0.5) * rng.range(1.1, 1.85) + rng.range(-0.35, 0.35);
      const childDir = dir.clone();

      // Rotate slightly around Y and pitch outward
      const cosY = Math.cos(spreadYaw);
      const sinY = Math.sin(spreadYaw);
      const rx = childDir.x * cosY - childDir.z * sinY;
      const rz = childDir.x * sinY + childDir.z * cosY;
      childDir.x = rx;
      childDir.z = rz;

      // Encourage graceful upward-then-outward dome arch
      const radialDist = Math.hypot(end.x, end.z);
      const targetUp = radialDist > 3.2 ? rng.range(0.05, 0.42) : rng.range(0.28, 0.72);
      childDir.y = THREE.MathUtils.lerp(childDir.y, targetUp, 0.52) + rng.range(-0.14, 0.18);
      childDir.x += rng.range(-0.28, 0.28);
      childDir.z += rng.range(-0.22, 0.22);
      childDir.normalize();

      const tOrigin = i === 0 ? rng.range(0.68, 0.92) : rng.range(0.84, 1.0);
      const childOrigin = evalQuadratic(origin, mid, end, tOrigin);

      spawnBranch(
        childOrigin,
        childDir,
        length * rng.range(0.62, 0.78),
        endRadius * rng.range(0.85, 1.02),
        depth + 1,
        maxDepth
      );
    }
  };

  // Spawn 8 primary sweeping boughs around 360° (with slight front-to-back flatness for majestic silhouette)
  const primaryCount = 8;
  for (let i = 0; i < primaryCount; i++) {
    const baseAngle = (i / primaryCount) * Math.PI * 2 + rng.range(-0.22, 0.22);
    const isOuterLimb = i % 2 === 0;
    const pitch = isOuterLimb ? rng.range(0.26, 0.48) : rng.range(0.55, 0.85);
    const dir = new THREE.Vector3(
      Math.cos(baseAngle) * Math.cos(pitch) * 1.18,
      Math.sin(pitch),
      Math.sin(baseAngle) * Math.cos(pitch) * 0.78
    ).normalize();

    const originT = rng.range(0.76, 1.0);
    const startPt = evalQuadratic(new THREE.Vector3(0, 0, 0), trunkCtrl, trunkTop, originT);
    const len = isOuterLimb ? rng.range(2.15, 2.75) : rng.range(1.85, 2.35);

    spawnBranch(startPt, dir, len, 0.2, 1, 4);
  }

  // Add subtle flared roots gripping the center vortex
  for (let r = 0; r < 7; r++) {
    const angle = (r / 7) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const rootLen = rng.range(0.65, 1.15);
    const end = new THREE.Vector3(Math.cos(angle) * rootLen, 0.02, Math.sin(angle) * rootLen * 0.85);
    const ctrl = new THREE.Vector3(
      Math.cos(angle) * rootLen * 0.45,
      0.24,
      Math.sin(angle) * rootLen * 0.38
    );
    branches.push({
      start: new THREE.Vector3(0, 0.38, 0),
      end,
      ctrl,
      radiusStart: 0.16,
      radiusEnd: 0.04,
      depth: 0,
    });
  }

  // 3. Allocate point buffers
  const scale = THREE.MathUtils.clamp(densityScale, 0.45, 1.45);
  const trunkWoodBudget = Math.floor(6800 * scale);
  const canopyFoliageBudget = Math.floor(24500 * scale);
  const mistCrownBudget = Math.floor(4200 * scale);
  const totalPoints = trunkWoodBudget + canopyFoliageBudget + mistCrownBudget;

  const positions = new Float32Array(totalPoints * 3);
  const colors = new Float32Array(totalPoints * 3);
  const sizes = new Float32Array(totalPoints);
  const phases = new Float32Array(totalPoints);
  const heights = new Float32Array(totalPoints);

  const warmA = new THREE.Color(...palette.warmCoreA);
  const warmB = new THREE.Color(...palette.warmCoreB);
  const warmHi = new THREE.Color(...palette.warmHighlight);
  const coolA = new THREE.Color(...palette.treeCoolAccent);
  const coolDeep = new THREE.Color(0.24, 0.36, 0.62);
  const coolDim = new THREE.Color(0.16, 0.22, 0.34);
  const pureWhite = new THREE.Color(0.96, 0.98, 1.0);
  const tealJewel = new THREE.Color(0.25, 0.84, 0.92);
  const tmpColor = new THREE.Color();

  let cursor = 0;

  const pushPoint = (
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
    size: number
  ) => {
    if (cursor >= totalPoints) return;
    const i3 = cursor * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    colors[i3] = color.r;
    colors[i3 + 1] = color.g;
    colors[i3 + 2] = color.b;

    sizes[cursor] = size;
    phases[cursor] = rng.next();
    heights[cursor] = THREE.MathUtils.clamp(y / 6.0, 0, 1);
    cursor++;
  };

  // Helper: colorize a canopy point based on its 3D location (under-canopy bounce vs dark starlight crown)
  const computeCanopyColor = (x: number, y: number, z: number, out: THREE.Color) => {
    const heightNorm = THREE.MathUtils.clamp((y - 1.15) / 4.75, 0, 1);
    const radialNorm = THREE.MathUtils.clamp(Math.hypot(x, z * 1.1) / 5.4, 0, 1);

    // Lower canopy & inner underside catches vibrant multi-spectral reflection from the vortex
    const undersideWeight = Math.pow(1.0 - heightNorm, 1.75) * (0.65 + 0.35 * (1.0 - radialNorm * 0.45));
    const roll = rng.next();

    if (roll < undersideWeight * 0.54) {
      // Warm embers: vermilion, tangerine, gold-white
      const warmPick = rng.next();
      if (warmPick < 0.36) {
        out.copy(warmA).lerp(warmB, rng.next());
      } else if (warmPick < 0.78) {
        out.copy(warmB).lerp(warmHi, rng.next() * 0.85);
      } else {
        out.copy(warmHi).lerp(pureWhite, rng.next() * 0.5);
      }
      out.multiplyScalar(rng.range(0.85, 1.38));
    } else if (roll < undersideWeight * 0.88) {
      // Luminous cyan / ice-blue / turquoise sparks reflecting the inner eye & outer ring
      const coolPick = rng.next();
      if (coolPick < 0.45) {
        out.copy(tealJewel).lerp(coolA, rng.next());
      } else {
        out.copy(coolA).lerp(pureWhite, rng.next() * 0.55);
      }
      out.multiplyScalar(rng.range(0.72, 1.25));
    } else if (roll < 0.945) {
      // Atmospheric twilight indigo/silver canopy mist (upper crown silhouette)
      out.copy(coolDim).lerp(coolDeep, rng.next() * 0.75);
      // Darker and subtler near the very top crown so it dissolves gently into black
      const crownDim = THREE.MathUtils.lerp(0.75, 0.34, smoothstep(0.45, 0.98, heightNorm));
      out.multiplyScalar(crownDim * rng.range(0.6, 1.15));
    } else {
      // Rare crisp starlight pinpricks scattered across the upper tree like constellations
      out.copy(rng.next() < 0.55 ? pureWhite : warmHi);
      out.multiplyScalar(rng.range(0.65, 1.15));
    }
  };

  // 4. Sample trunk and structural branches (gives crisp sculptural tree skeleton)
  const totalBranchWeight = branches.reduce(
    (acc, b) => acc + b.start.distanceTo(b.end) * (b.radiusStart + 0.06),
    0
  );

  for (const b of branches) {
    const len = b.start.distanceTo(b.end);
    const weight = (len * (b.radiusStart + 0.06)) / totalBranchWeight;
    const count = Math.max(18, Math.floor(trunkWoodBudget * weight));

    for (let i = 0; i < count; i++) {
      const t = rng.next();
      const pt = evalQuadratic(b.start, b.ctrl, b.end, t);
      const rad = THREE.MathUtils.lerp(b.radiusStart, b.radiusEnd, t);

      // Concentrate points near bark surface for readable volume
      const shell = Math.pow(rng.next(), 0.35) * rad;
      const phi = rng.range(0, Math.PI * 2);
      const ox = Math.cos(phi) * shell;
      const oz = Math.sin(phi) * shell;
      const oy = rng.range(-shell * 0.35, shell * 0.35);

      const x = pt.x + ox;
      const y = Math.max(0.01, pt.y + oy);
      const z = pt.z + oz;

      if (b.depth === 0) {
        // Trunk & root flare: glowing cool cyan-white reflection at roots, warm amber/crimson catching upper bark
        const rootGlow = 1.0 - smoothstep(0.0, 0.75, y);
        const midWarm = smoothstep(0.35, 1.45, y);
        const pick = rng.next();
        if (rootGlow > 0.35 && pick < 0.72) {
          tmpColor.copy(coolA).lerp(pureWhite, rng.next() * 0.55);
          tmpColor.multiplyScalar(rng.range(0.65, 1.15));
        } else if (pick < 0.55) {
          tmpColor.copy(warmA).lerp(warmB, rng.next() * midWarm);
          tmpColor.multiplyScalar(rng.range(0.45, 0.92));
        } else {
          tmpColor.copy(coolDeep).lerp(coolA, rng.next() * 0.65);
          tmpColor.multiplyScalar(rng.range(0.35, 0.75));
        }
        pushPoint(x, y, z, tmpColor, rng.range(0.11, 0.24));
      } else {
        // Boughs and twigs
        computeCanopyColor(x, y, z, tmpColor);
        tmpColor.multiplyScalar(b.depth === 1 ? 0.82 : 0.95);
        pushPoint(x, y, z, tmpColor, rng.range(0.09, 0.21));
      }
    }
  }

  // 5. Sample lush volumetric foliage clusters around depth 2–4 branch tips
  const foliageAnchors = branches.filter((b) => b.depth >= 2);
  for (let i = 0; i < canopyFoliageBudget; i++) {
    const anchor = foliageAnchors[rng.int(0, foliageAnchors.length - 1)];
    const t = anchor.depth >= 3 ? rng.range(0.25, 1.0) : rng.range(0.55, 1.0);
    const center = evalQuadratic(anchor.start, anchor.ctrl, anchor.end, t);

    // Flattened organic leaf-cluster ellipsoid
    const clusterRx = anchor.depth === 4 ? rng.range(0.45, 1.05) : rng.range(0.35, 0.85);
    const clusterRy = clusterRx * rng.range(0.42, 0.68);
    const clusterRz = clusterRx * rng.range(0.65, 0.9);

    const gx = rng.gaussian() * clusterRx * 0.52;
    const gy = rng.gaussian() * clusterRy * 0.52;
    const gz = rng.gaussian() * clusterRz * 0.52;

    const x = center.x + gx;
    const y = Math.max(1.05, center.y + gy);
    const z = center.z + gz;

    computeCanopyColor(x, y, z, tmpColor);

    // Larger sparkling motes mostly along lower illuminated edge, tiny starlight dust higher up
    const isBrightSpark = rng.next() < 0.08 && y < 3.85;
    const size = isBrightSpark
      ? rng.range(0.24, 0.4)
      : rng.range(0.075, 0.19);
    if (isBrightSpark) {
      tmpColor.multiplyScalar(1.32);
    }

    pushPoint(x, y, z, tmpColor, size);
  }

  // 6. Outer atmospheric dome halo (fine dim celestial crown that creates the majestic wide oak dome silhouette)
  for (let i = 0; i < mistCrownBudget; i++) {
    // Sample inside an upper dome centered at (0, 3.35, 0)
    const theta = rng.range(0, Math.PI * 2);
    const phi = Math.acos(rng.range(-0.12, 1.0));
    const r = Math.pow(rng.next(), 0.58);

    const rx = 5.45 * r;
    const ry = 3.15 * r;
    const rz = 3.85 * r;

    const x = Math.sin(phi) * Math.cos(theta) * rx;
    const y = 2.65 + Math.cos(phi) * ry;
    const z = Math.sin(phi) * Math.sin(theta) * rz;

    if (y < 1.35) continue;

    const edgeFactor = smoothstep(0.4, 1.0, r);
    const roll = rng.next();
    if (roll < 0.07) {
      tmpColor.copy(pureWhite).lerp(warmHi, rng.next() * 0.4);
      tmpColor.multiplyScalar(rng.range(0.45, 0.85) * (1.0 - edgeFactor * 0.4));
    } else {
      tmpColor.copy(coolDim).lerp(coolDeep, rng.next() * 0.7);
      tmpColor.multiplyScalar(rng.range(0.24, 0.58) * (1.0 - edgeFactor * 0.45));
    }

    pushPoint(x, y, z, tmpColor, rng.range(0.07, 0.16));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, cursor * 3), 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors.subarray(0, cursor * 3), 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes.subarray(0, cursor), 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases.subarray(0, cursor), 1));
  geometry.setAttribute('aHeightNorm', new THREE.BufferAttribute(heights.subarray(0, cursor), 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlowIntensity: { value: 1.0 },
      uSpeed: { value: 1.0 },
    },
    vertexShader: TREE_VERTEX_SHADER,
    fragmentShader: TREE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;

  return {
    points,
    material,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function evalQuadratic(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number
): THREE.Vector3 {
  const inv = 1 - t;
  return new THREE.Vector3(
    inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    inv * inv * p0.z + 2 * inv * t * p1.z + t * t * p2.z
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
