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
  uniform float uMotionBlur;
  uniform float uRotationSpeed;
  uniform float uRotationAngle;
  uniform float uPointSize;

  attribute float aSize;
  attribute float aPhase;
  attribute float aHeightNorm;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    vec3 pos = position;

    // Gentle organic breeze: anchored at trunk base, softly swaying in upper canopy
    float swayStrength = pow(clamp(aHeightNorm, 0.0, 1.0), 1.65) * 0.14;
    float t = uTime * (0.4 + uSpeed * 0.16);
    float phaseX = t * 0.85 + aPhase * 6.2831 + pos.y * 0.55;
    float phaseZ = t * 0.68 + aPhase * 4.7123 + pos.x * 0.35;
    float phaseY = t * 1.05 + aPhase * 9.4247;

    pos.x += sin(phaseX) * swayStrength;
    pos.z += cos(phaseZ) * swayStrength * 0.7;
    pos.y += sin(phaseY) * swayStrength * 0.2;

    // Local breeze velocity before tree rotation
    vec3 breezeVel = vec3(
      cos(phaseX) * 0.85 * swayStrength,
      cos(phaseY) * 1.05 * swayStrength * 0.2,
      -sin(phaseZ) * 0.68 * swayStrength * 0.7
    );

    // Rotate the entire Arbor tree structure around the Y-axis
    float c = cos(uRotationAngle);
    float s = sin(uRotationAngle);
    pos.xz = vec2(
      pos.x * c - pos.z * s,
      pos.x * s + pos.z * c
    );
    breezeVel.xz = vec2(
      breezeVel.x * c - breezeVel.z * s,
      breezeVel.x * s + breezeVel.z * c
    );

    // Tangential world velocity from Y-axis rotation (rad/s = uRotationSpeed * 0.45)
    float omega = uRotationSpeed * 0.45;
    vec3 rotVel = vec3(-pos.z * omega, 0.0, pos.x * omega);
    vec3 vel = breezeVel + rotVel;

    float velLen3 = length(vel);
    vec3 stepBack = velLen3 > 1e-5 ? (vel / velLen3) * 0.32 : vec3(0.0, 0.28, 0.0);

    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    vec4 clipPrev = projectionMatrix * modelViewMatrix * vec4(pos - stepBack, 1.0);
    vec2 ndcCur = clipPos.xy / max(0.0001, clipPos.w);
    vec2 ndcPrev = clipPrev.xy / max(0.0001, clipPrev.w);
    vec2 screenVel = ndcCur - ndcPrev;
    screenVel.y = -screenVel.y;
    float sLen = length(screenVel);
    vTrailDir = sLen > 1e-5 ? (screenVel / sLen) : vec2(1.0, 0.0);

    float rotBoost = clamp(abs(uRotationSpeed) * 0.35 * (length(pos.xz) / 5.5), 0.0, 0.55);
    vBlurStrength = clamp(uMotionBlur * (0.28 + 0.72 * aHeightNorm + rotBoost), 0.0, 1.0);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = clipPos;

    // Delicate constellation shimmer per particle
    float twinkle = 0.74 + 0.26 * sin(uTime * (1.1 + fract(aPhase * 17.31) * 2.1) + aPhase * 31.415);

    // Upper outer crown softly dims into atmospheric starlight
    float canopyFade = mix(1.0, 0.68, smoothstep(0.48, 1.0, aHeightNorm));

    float sizeScale = uPointSize / 3.5;
    float alphaComp = mix(1.0, 0.72, clamp((uPointSize - 3.5) / 6.5, 0.0, 1.0));

    vColor = aColor * (0.86 + 0.34 * uGlowIntensity) * twinkle;
    vAlpha = canopyFade * (0.7 + 0.3 * twinkle) * alphaComp;

    float dist = max(1.0, -mvPosition.z);
    float basePointSize = clamp((aSize * sizeScale * uPixelRatio * 560.0) / dist, 0.85, 42.0);
    gl_PointSize = clamp(basePointSize * (1.0 + vBlurStrength * 1.9), 0.85, 64.0);
  }
`;

const TREE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    vec2 dir = normalize(vTrailDir);
    float along = dot(uv, dir);
    float perp = dot(uv, vec2(-dir.y, dir.x));

    float quadScale = 1.0 + vBlurStrength * 1.9;
    float perpScaled = perp * quadScale;
    float headOffset = vBlurStrength * 0.18;
    float a = along - headOffset;

    float strength;
    if (a >= 0.0) {
      float d = length(vec2(a * quadScale, perpScaled));
      if (d > 0.5) discard;
      float core = exp(-d * d * 28.0);
      float halo = smoothstep(0.5, 0.04, d) * 0.32;
      strength = core + halo;
    } else {
      float tailDist = -a;
      float maxTail = mix(0.24, 0.64, vBlurStrength);
      float alongFade = exp(-tailDist / max(0.05, maxTail * 0.36)) * smoothstep(maxTail, 0.0, tailDist);
      float corePerp = exp(-perpScaled * perpScaled * 28.0);
      float haloPerp = smoothstep(0.5, 0.04, abs(perpScaled)) * 0.32;
      strength = alongFade * (corePerp + haloPerp);
    }

    if (strength < 0.004) discard;
    gl_FragColor = vec4(vColor * strength, vAlpha * strength);
  }
`;

/**
 * Generates a wide-canopy ancient oak/banyan point-cloud tree with flared roots,
 * gnarled sculptural trunk, wide sweeping horizontal lower boughs, dark interior
 * branch windows, and multi-spectral under-canopy bounce glow from the vortex below.
 */
export function createPointCloudTree(
  seed: number,
  densityScale: number,
  palette: PaletteConfig
): TreeSystem {
  const rng = createRng(seed * 7919 + 101);
  const branches: BranchSegment[] = [];

  // 1. Gnarled sculptural trunk rising from the glowing root eye
  const trunkTop = new THREE.Vector3(
    rng.range(-0.14, 0.14),
    1.78 + rng.range(-0.08, 0.14),
    rng.range(-0.1, 0.1)
  );
  const trunkCtrl = new THREE.Vector3(
    rng.range(-0.22, 0.22),
    0.88,
    rng.range(-0.15, 0.15)
  );
  branches.push({
    start: new THREE.Vector3(0, 0, 0),
    end: trunkTop,
    ctrl: trunkCtrl,
    radiusStart: 0.56,
    radiusEnd: 0.27,
    depth: 0,
  });

  // 2. Recursive organic 3D branching with graceful umbrella dome constraint
  const spawnBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
    maxDepth: number
  ) => {
    const end = origin.clone().addScaledVector(dir, length);
    if (depth >= 1) {
      // Sculpt a broad ancient dome silhouette (~12.4 wide × ~6.2 tall)
      end.y = Math.min(end.y, 5.85);
      const horiz = Math.hypot(end.x, end.z);
      if (horiz > 5.95) {
        const shrink = 5.95 / horiz;
        end.x *= shrink;
        end.z *= shrink;
      }
    }

    const mid = origin.clone().lerp(end, 0.5);
    mid.x += rng.range(-0.26, 0.26) * (length * 0.3);
    mid.y += rng.range(0.06, 0.28) * (length * 0.28);
    mid.z += rng.range(-0.22, 0.22) * (length * 0.26);

    const endRadius = radius * rng.range(0.55, 0.67);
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
      const spreadYaw =
        (i / Math.max(1, childCount - 1) - 0.5) * rng.range(1.15, 1.85) +
        rng.range(-0.32, 0.32);
      const childDir = dir.clone();

      const cosY = Math.cos(spreadYaw);
      const sinY = Math.sin(spreadYaw);
      const rx = childDir.x * cosY - childDir.z * sinY;
      const rz = childDir.x * sinY + childDir.z * cosY;
      childDir.x = rx;
      childDir.z = rz;

      // Outer boughs flatten gracefully into sweeping horizontal shelves
      const radialDist = Math.hypot(end.x, end.z);
      const targetUp =
        radialDist > 3.6 ? rng.range(0.02, 0.34) : rng.range(0.28, 0.72);
      childDir.y =
        THREE.MathUtils.lerp(childDir.y, targetUp, 0.54) + rng.range(-0.12, 0.16);
      childDir.x += rng.range(-0.26, 0.26);
      childDir.z += rng.range(-0.2, 0.2);
      childDir.normalize();

      const tOrigin = i === 0 ? rng.range(0.66, 0.88) : rng.range(0.84, 1.0);
      const childOrigin = evalQuadratic(origin, mid, end, tOrigin);

      spawnBranch(
        childOrigin,
        childDir,
        length * rng.range(0.63, 0.78),
        endRadius * rng.range(0.84, 1.0),
        depth + 1,
        maxDepth
      );
    }
  };

  // Spawn 9 primary limbs: alternating bold horizontal-spreading lower boughs & lofty crown limbs
  const primaryCount = 9;
  for (let i = 0; i < primaryCount; i++) {
    const baseAngle = (i / primaryCount) * Math.PI * 2 + rng.range(-0.18, 0.18);
    const isSweepingBough = i % 2 === 0;
    const pitch = isSweepingBough ? rng.range(0.22, 0.42) : rng.range(0.56, 0.88);
    const dir = new THREE.Vector3(
      Math.cos(baseAngle) * Math.cos(pitch) * 1.24,
      Math.sin(pitch),
      Math.sin(baseAngle) * Math.cos(pitch) * 0.74
    ).normalize();

    const originT = isSweepingBough ? rng.range(0.72, 0.92) : rng.range(0.86, 1.0);
    const startPt = evalQuadratic(
      new THREE.Vector3(0, 0, 0),
      trunkCtrl,
      trunkTop,
      originT
    );
    const len = isSweepingBough ? rng.range(2.45, 3.15) : rng.range(2.05, 2.55);

    spawnBranch(startPt, dir, len, 0.24, 1, 4);
  }

  // Flared sculptural roots gripping the luminous eye
  for (let r = 0; r < 8; r++) {
    const angle = (r / 8) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const rootLen = rng.range(0.85, 1.45);
    const end = new THREE.Vector3(
      Math.cos(angle) * rootLen,
      0.03,
      Math.sin(angle) * rootLen * 0.85
    );
    const ctrl = new THREE.Vector3(
      Math.cos(angle) * rootLen * 0.44,
      0.3,
      Math.sin(angle) * rootLen * 0.36
    );
    branches.push({
      start: new THREE.Vector3(0, 0.48, 0),
      end,
      ctrl,
      radiusStart: 0.21,
      radiusEnd: 0.045,
      depth: 0,
    });
  }

  // 3. Allocate point buffers (~38,000 crisp luminous particles at 100% density)
  const scale = THREE.MathUtils.clamp(densityScale, 0.45, 1.45);
  const trunkWoodBudget = Math.floor(7600 * scale);
  const canopyFoliageBudget = Math.floor(26500 * scale);
  const mistCrownBudget = Math.floor(4800 * scale);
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
  const coolDeep = new THREE.Color(...palette.outerBandA)
    .lerp(new THREE.Color(...palette.outerBandB), 0.28)
    .multiplyScalar(0.62);
  const coolDim = new THREE.Color(...palette.dotFar).multiplyScalar(0.58);
  const pureWhite = new THREE.Color(...palette.outerHighlight);
  const tealJewel = new THREE.Color(...palette.innerGlow).lerp(
    new THREE.Color(...palette.treeCoolAccent),
    0.45
  );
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
    heights[cursor] = THREE.MathUtils.clamp(y / 6.5, 0, 1);
    cursor++;
  };

  // Multi-spectral bounce light: lower underside catches fiery embers + cyan/gold sparkles,
  // upper crown dissolves into dim indigo/silver starlight dust
  const computeCanopyColor = (x: number, y: number, z: number, out: THREE.Color) => {
    const heightNorm = THREE.MathUtils.clamp((y - 1.25) / 5.1, 0, 1);
    const radialNorm = THREE.MathUtils.clamp(Math.hypot(x, z * 1.15) / 6.2, 0, 1);

    const undersideWeight =
      Math.pow(1.0 - heightNorm, 1.85) * (0.68 + 0.32 * (1.0 - radialNorm * 0.4));
    const roll = rng.next();

    if (roll < undersideWeight * 0.56) {
      const warmPick = rng.next();
      if (warmPick < 0.38) {
        out.copy(warmA).lerp(warmB, rng.next());
      } else if (warmPick < 0.8) {
        out.copy(warmB).lerp(warmHi, rng.next() * 0.85);
      } else {
        out.copy(warmHi).lerp(pureWhite, rng.next() * 0.45);
      }
      out.multiplyScalar(rng.range(0.88, 1.42));
    } else if (roll < undersideWeight * 0.9) {
      const coolPick = rng.next();
      if (coolPick < 0.48) {
        out.copy(tealJewel).lerp(coolA, rng.next());
      } else {
        out.copy(coolA).lerp(pureWhite, rng.next() * 0.58);
      }
      out.multiplyScalar(rng.range(0.75, 1.3));
    } else if (roll < 0.945) {
      out.copy(coolDim).lerp(coolDeep, rng.next() * 0.72);
      const crownDim = THREE.MathUtils.lerp(
        0.74,
        0.3,
        smoothstep(0.42, 0.98, heightNorm)
      );
      out.multiplyScalar(crownDim * rng.range(0.55, 1.12));
    } else {
      // Crisp isolated constellation stars in the upper tree crown
      out.copy(rng.next() < 0.55 ? pureWhite : warmHi);
      out.multiplyScalar(rng.range(0.68, 1.22));
    }
  };

  // 4. Sample trunk, flared roots, and structural boughs
  const totalBranchWeight = branches.reduce(
    (acc, b) => acc + b.start.distanceTo(b.end) * (b.radiusStart + 0.06),
    0
  );

  for (const b of branches) {
    const len = b.start.distanceTo(b.end);
    const weight = (len * (b.radiusStart + 0.06)) / totalBranchWeight;
    const count = Math.max(20, Math.floor(trunkWoodBudget * weight));

    for (let i = 0; i < count; i++) {
      const t = rng.next();
      const pt = evalQuadratic(b.start, b.ctrl, b.end, t);
      const rad = THREE.MathUtils.lerp(b.radiusStart, b.radiusEnd, t);

      // Concentrate points along bark silhouette for crisp sculptural volume
      const shell = Math.pow(rng.next(), 0.28) * rad;
      const phi = rng.range(0, Math.PI * 2);
      const ox = Math.cos(phi) * shell;
      const oz = Math.sin(phi) * shell;
      const oy = rng.range(-shell * 0.3, shell * 0.3);

      const x = pt.x + ox;
      const y = Math.max(0.02, pt.y + oy);
      const z = pt.z + oz;

      if (b.depth === 0) {
        const rootGlow = 1.0 - smoothstep(0.0, 0.92, y);
        const midWarm = smoothstep(0.4, 1.65, y);
        const pick = rng.next();
        if (rootGlow > 0.32 && pick < 0.76) {
          tmpColor.copy(coolA).lerp(pureWhite, rng.next() * 0.62);
          tmpColor.multiplyScalar(rng.range(0.75, 1.25));
        } else if (pick < 0.58) {
          tmpColor.copy(warmA).lerp(warmB, rng.next() * midWarm);
          tmpColor.multiplyScalar(rng.range(0.45, 0.96));
        } else {
          tmpColor.copy(coolDeep).lerp(coolA, rng.next() * 0.62);
          tmpColor.multiplyScalar(rng.range(0.32, 0.72));
        }
        pushPoint(x, y, z, tmpColor, rng.range(0.11, 0.24));
      } else {
        computeCanopyColor(x, y, z, tmpColor);
        tmpColor.multiplyScalar(b.depth === 1 ? 0.8 : 0.95);
        pushPoint(x, y, z, tmpColor, rng.range(0.09, 0.2));
      }
    }
  }

  // 5. Sample lush foliage clusters around outer branch tips (preserving dark inner bough windows)
  const foliageAnchors = branches.filter((b) => b.depth >= 2);
  for (let i = 0; i < canopyFoliageBudget; i++) {
    const anchor = foliageAnchors[rng.int(0, foliageAnchors.length - 1)];
    const t = anchor.depth >= 3 ? rng.range(0.32, 1.0) : rng.range(0.65, 1.0);
    const center = evalQuadratic(anchor.start, anchor.ctrl, anchor.end, t);

    const clusterRx =
      anchor.depth === 4 ? rng.range(0.48, 1.15) : rng.range(0.36, 0.88);
    const clusterRy = clusterRx * rng.range(0.4, 0.64);
    const clusterRz = clusterRx * rng.range(0.6, 0.86);

    const gx = rng.gaussian() * clusterRx * 0.52;
    const gy = rng.gaussian() * clusterRy * 0.52;
    const gz = rng.gaussian() * clusterRz * 0.52;

    const x = center.x + gx;
    const y = Math.max(1.25, center.y + gy);
    const z = center.z + gz;

    computeCanopyColor(x, y, z, tmpColor);

    const isBrightJewel = rng.next() < 0.085 && y < 4.1;
    const size = isBrightJewel ? rng.range(0.24, 0.42) : rng.range(0.075, 0.19);
    if (isBrightJewel) {
      tmpColor.multiplyScalar(1.36);
    }

    pushPoint(x, y, z, tmpColor, size);
  }

  // 6. Outer atmospheric crown dome (delicate twilight silhouette dissolving into black space)
  for (let i = 0; i < mistCrownBudget; i++) {
    const theta = rng.range(0, Math.PI * 2);
    const phi = Math.acos(rng.range(-0.08, 1.0));
    const r = Math.pow(rng.next(), 0.56);

    const rx = 6.25 * r;
    const ry = 3.65 * r;
    const rz = 4.25 * r;

    const x = Math.sin(phi) * Math.cos(theta) * rx;
    const y = 2.95 + Math.cos(phi) * ry;
    const z = Math.sin(phi) * Math.sin(theta) * rz;

    if (y < 1.55) continue;

    const edgeFactor = smoothstep(0.38, 1.0, r);
    const roll = rng.next();
    if (roll < 0.075) {
      tmpColor.copy(pureWhite).lerp(warmHi, rng.next() * 0.4);
      tmpColor.multiplyScalar(rng.range(0.45, 0.88) * (1.0 - edgeFactor * 0.4));
    } else {
      tmpColor.copy(coolDim).lerp(coolDeep, rng.next() * 0.72);
      tmpColor.multiplyScalar(rng.range(0.22, 0.54) * (1.0 - edgeFactor * 0.48));
    }

    pushPoint(x, y, z, tmpColor, rng.range(0.07, 0.16));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions.subarray(0, cursor * 3), 3)
  );
  geometry.setAttribute(
    'aColor',
    new THREE.BufferAttribute(colors.subarray(0, cursor * 3), 3)
  );
  geometry.setAttribute(
    'aSize',
    new THREE.BufferAttribute(sizes.subarray(0, cursor), 1)
  );
  geometry.setAttribute(
    'aPhase',
    new THREE.BufferAttribute(phases.subarray(0, cursor), 1)
  );
  geometry.setAttribute(
    'aHeightNorm',
    new THREE.BufferAttribute(heights.subarray(0, cursor), 1)
  );

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlowIntensity: { value: 1.0 },
      uSpeed: { value: 1.0 },
      uMotionBlur: { value: 0.35 },
      uRotationSpeed: { value: 0.15 },
      uRotationAngle: { value: 0 },
      uPointSize: { value: 3.5 },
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
