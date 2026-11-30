import * as THREE from 'three';
import {
  createRng,
  OBSERVER_ANGLE,
  OBSERVER_RADIUS,
  type PaletteConfig,
} from './prng';

export interface VortexSystem {
  group: THREE.Group;
  updateUniforms: (params: {
    time: number;
    speed: number;
    glow: number;
    pixelRatio: number;
    palette: PaletteConfig;
  }) => void;
  dispose: () => void;
}

const DISK_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const DISK_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSpeed;
  uniform float uGlow;
  uniform float uSeedOffset;

  uniform vec3 uInnerGlow;
  uniform vec3 uWarmCoreA;
  uniform vec3 uWarmCoreB;
  uniform vec3 uWarmHighlight;
  uniform vec3 uOuterBandA;
  uniform vec3 uOuterBandB;
  uniform vec3 uOuterHighlight;

  varying vec3 vWorldPos;

  const float PI = 3.14159265359;
  const float TAU = 6.28318530718;
  const float OBSERVER_ANGLE = ${OBSERVER_ANGLE.toFixed(4)};
  const float OBSERVER_RADIUS = ${OBSERVER_RADIUS.toFixed(4)};

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), u);
  }

  // Smooth circular angular noise (seamlessly wraps at 0 / 2*PI)
  float angularStreak(float rId, float angle, float freq, float speedDir, float timeVal) {
    float rot = angle + timeVal * speedDir;
    float s1 = sin(rot * freq + rId * 11.7 + uSeedOffset);
    float s2 = sin(rot * (freq * 2.0) - rId * 7.3 + 1.4);
    float s3 = cos(rot * (freq * 3.0) + rId * 5.1);
    float val = s1 * 0.55 + s2 * 0.3 + s3 * 0.15;
    return smoothstep(-0.35, 0.78, val);
  }

  // Computes a crisp multi-layered concentric light-painting filament signal
  float ringFilaments(float r, float angle, float density, float speedScale, float timeVal) {
    // Organic subtle radial breathing so rings feel hand-painted / long-exposure
    float warp = sin(angle * 2.0 + r * 0.75 + uSeedOffset) * 0.025
               + cos(angle * 3.0 - r * 1.15) * 0.015;
    float rw = r + warp;

    // Layer A: Primary crisp tracks
    float trackA = rw * density;
    float idA = floor(trackA);
    float fA = fract(trackA) - 0.5;
    float lineWidthA = mix(0.08, 0.34, hash11(idA + 17.3 + uSeedOffset));
    float radialA = exp(-(fA * fA) / (lineWidthA * lineWidthA));
    float keplerA = speedScale / pow(max(0.7, r), 0.55);
    float arcA = mix(0.32, 1.0, angularStreak(idA, angle, 1.0 + floor(hash11(idA + 3.1) * 3.0), keplerA, timeVal));

    // Layer B: Fine hair-thin bright filaments offset in frequency
    float trackB = rw * (density * 1.93) + 0.37;
    float idB = floor(trackB);
    float fB = fract(trackB) - 0.5;
    float radialB = exp(-(fB * fB) / 0.022);
    float keplerB = speedScale * 1.35 / pow(max(0.7, r), 0.5);
    float arcB = angularStreak(idB + 41.0, angle, 2.0 + floor(hash11(idB + 9.7) * 3.0), keplerB, timeVal);

    return radialA * arcA * 0.78 + radialB * arcB * 0.65;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    // Slight subtle ellipticity in world space matches the sweeping horizon feel
    float r = length(p);
    if (r > 13.5) discard;

    float angle = atan(p.y, p.x);
    float t = uTime * (0.38 * uSpeed);

    vec3 col = vec3(0.0);

    // 1. Innermost cool eye & swirling ice-white rings around the tree roots (r: 0.25 -> 1.85)
    float rootMask = smoothstep(0.18, 0.65, r) * (1.0 - smoothstep(1.35, 2.15, r));
    float rootSoftGlow = exp(-pow((r - 0.55) / 0.72, 2.0)) * 0.42;
    float rootRings = ringFilaments(r, angle, 8.2, 1.4, t);
    vec3 rootCol = mix(uInnerGlow, uOuterHighlight, smoothstep(0.75, 1.55, r));
    col += uInnerGlow * rootSoftGlow * 0.75;
    col += rootCol * rootRings * rootMask * 1.25;

    // 2. Fiery warm core band (r: 1.45 -> 4.75): golden-white inner edge -> fiery red-orange accretion disk
    float warmIn = smoothstep(1.25, 1.95, r);
    float warmOut = 1.0 - smoothstep(4.35, 5.15, r);
    float warmBand = warmIn * warmOut;

    float warmFilaments = ringFilaments(r, angle, 9.6, 0.95, t);
    float warmBaseBed = smoothstep(1.4, 2.2, r) * (1.0 - smoothstep(4.1, 4.95, r)) * 0.48;

    // Color progression across the warm core:
    // Inner rim (1.5-2.5): hot gold/amber/cream -> Mid/Outer (2.5-4.6): vivid vermilion-orange-red
    float warmGrad = smoothstep(1.55, 3.65, r);
    vec3 warmTone = mix(uWarmHighlight, uWarmCoreB, smoothstep(1.45, 2.45, r));
    warmTone = mix(warmTone, uWarmCoreA, smoothstep(2.35, 3.95, r));

    // Hot filament peaks lift toward incandescent gold-white
    vec3 warmStreakColor = mix(warmTone, uWarmHighlight, smoothstep(0.72, 1.35, warmFilaments) * (1.0 - warmGrad * 0.45));
    col += (warmTone * warmBaseBed + warmStreakColor * warmFilaments * 1.32) * warmBand;

    // Crisp bright golden-white inner accent ribbon around r ~ 2.05
    float innerRibbon = exp(-pow((r - 2.08) / 0.24, 2.0));
    float innerRibbonArc = 0.65 + 0.35 * sin(angle * 2.0 + t * 0.95);
    col += uWarmHighlight * innerRibbon * innerRibbonArc * 0.78;

    // 3. Dark chromatic valley + razor-thin bridging filaments (r: 4.65 -> 5.45)
    float bridgeMask = exp(-pow((r - 5.02) / 0.38, 2.0));
    float bridgeLines = ringFilaments(r, angle, 12.0, 0.68, t);
    col += mix(uWarmCoreA, uOuterBandA, smoothstep(4.65, 5.35, r)) * bridgeLines * bridgeMask * 0.55;

    // 4. Outer luminous electric-white & cobalt-blue light-trail band (r: 5.20 -> 9.20)
    float blueIn = smoothstep(5.05, 5.75, r);
    float blueOut = 1.0 - smoothstep(8.15, 9.65, r);
    float blueBand = blueIn * blueOut;

    float blueFilaments = ringFilaments(r, angle, 8.8, 0.58, t);
    float blueFine = ringFilaments(r, angle + 1.2, 14.5, 0.42, -t * 0.65);

    // Sculpt distinct bright sweeping white-ice tracks interlaced with deep cobalt channels
    float channelMod = 0.52 + 0.48 * sin(r * 4.8 + noise1D(r * 2.2 + uSeedOffset) * 2.5);
    vec3 blueTone = mix(uOuterBandA, uOuterBandB, smoothstep(5.3, 7.6, r));
    vec3 blueStreakColor = mix(
      blueTone,
      uOuterHighlight,
      smoothstep(0.35, 1.08, blueFilaments * channelMod + blueFine * 0.45)
    );

    float blueBase = smoothstep(5.35, 6.2, r) * (1.0 - smoothstep(7.9, 9.1, r)) * 0.26;
    col += (blueTone * blueBase + blueStreakColor * (blueFilaments * 1.18 + blueFine * 0.42)) * blueBand;

    // Subtle secondary fiery red-orange outer ghost rings peeking through at r ~ 8.35 - 9.15 (signature detail from reference!)
    float outerRedBand = exp(-pow((r - 8.65) / 0.48, 2.0));
    float outerRedLine = ringFilaments(r, angle, 11.2, 0.35, t);
    col += mix(uWarmCoreA, uWarmCoreB, 0.3) * outerRedLine * outerRedBand * 0.72;

    // 5. Outer soft blue glow bed transitioning seamlessly into the stippled dot grid
    float outerHalo = smoothstep(7.2, 8.8, r) * (1.0 - smoothstep(9.0, 12.8, r));
    col += uOuterBandA * outerHalo * 0.14;

    // 6. Radial shadow cast by the lone observer standing on the outer white ring
    float dAngle = atan(sin(angle - OBSERVER_ANGLE), cos(angle - OBSERVER_ANGLE));
    // Narrow razor shadow widening slightly as it extends outward past the observer
    float halfWidth = mix(0.011, 0.026, smoothstep(OBSERVER_RADIUS, 13.5, r));
    float radialShadowMask = smoothstep(OBSERVER_RADIUS - 0.08, OBSERVER_RADIUS + 0.14, r)
                           * (1.0 - smoothstep(halfWidth * 0.35, halfWidth, abs(dAngle)));
    col *= (1.0 - radialShadowMask * 0.94);

    // Master glow & radial vignette fade
    col *= (0.86 + 0.28 * uGlow);
    float outerClip = 1.0 - smoothstep(10.8, 13.4, r);
    float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 1.0) * outerClip;

    gl_FragColor = vec4(col * outerClip, alpha);
  }
`;

const DOTS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform vec3 uDotNear;
  uniform vec3 uDotFar;
  uniform vec3 uWarmAccent;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aSize;
  attribute float aBandType;

  varying vec3 vColor;
  varying float vAlpha;

  const float OBSERVER_ANGLE = ${OBSERVER_ANGLE.toFixed(4)};
  const float OBSERVER_RADIUS = ${OBSERVER_RADIUS.toFixed(4)};

  void main() {
    // Slow Keplerian orbital drift
    float angularVel = (0.042 * uSpeed) / pow(max(1.0, aRadius), 0.72);
    float theta = aAngle + uTime * angularVel;

    vec3 pos = vec3(
      cos(theta) * aRadius,
      0.018,
      sin(theta) * aRadius
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float tRad = smoothstep(7.2, 21.5, aRadius);
    vec3 baseCol = mix(uDotNear, uDotFar, tRad);

    // Subtle warm ember tracks woven into select outer rings
    if (aBandType > 0.5) {
      baseCol = mix(baseCol, uWarmAccent, 0.72);
    }

    // Subtle twinkling wave along each dotted orbit
    float wave = 0.72 + 0.28 * sin(theta * 5.0 + aRadius * 1.7 - uTime * 0.65);

    // Apply the lone observer's long radial shadow slicing through the outer dotted rings!
    float dAngle = atan(sin(theta - OBSERVER_ANGLE), cos(theta - OBSERVER_ANGLE));
    float halfWidth = mix(0.012, 0.036, smoothstep(OBSERVER_RADIUS, 22.0, aRadius));
    float inShadow = smoothstep(OBSERVER_RADIUS - 0.05, OBSERVER_RADIUS + 0.15, aRadius)
                   * (1.0 - smoothstep(halfWidth * 0.35, halfWidth, abs(dAngle)));

    // Fade outer edge smoothly into pure black
    float edgeFade = (1.0 - smoothstep(16.5, 23.0, aRadius)) * smoothstep(6.8, 8.2, aRadius);

    vColor = baseCol * (0.85 + 0.3 * uGlow) * wave * (1.0 - inShadow * 0.96);
    vAlpha = edgeFade * (0.48 + 0.52 * wave) * (1.0 - inShadow * 0.92);

    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp((aSize * uPixelRatio * 240.0) / dist, 1.1, 7.5);
  }
`;

const DOTS_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float disc = smoothstep(0.5, 0.12, d);
    gl_FragColor = vec4(vColor * disc, vAlpha * disc);
  }
`;

const SPARKS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPixelRatio;
  uniform float uGlow;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float drift = uTime * (0.14 * uSpeed) / pow(max(1.0, aRadius), 0.6);
    float theta = aAngle + drift;

    // Gentle upward float & loop
    float yLoop = mod(aHeight + uTime * (0.08 + aPhase * 0.08) * max(0.25, uSpeed), 4.8);
    float fadeY = smoothstep(0.0, 0.55, yLoop) * (1.0 - smoothstep(3.0, 4.8, yLoop));

    vec3 pos = vec3(
      cos(theta) * aRadius,
      yLoop + 0.05,
      sin(theta) * aRadius
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + aPhase * 3.0) + aPhase * 24.0);
    vColor = aColor * (0.85 + 0.35 * uGlow) * twinkle;
    vAlpha = fadeY * twinkle * 0.65;

    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp((aSize * uPixelRatio * 210.0) / dist, 1.0, 9.0);
  }
`;

const SPARKS_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 20.0);
    gl_FragColor = vec4(vColor * glow, vAlpha * glow);
  }
`;

const ROOT_GLOW_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROOT_GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColorInner;
  uniform vec3 uColorOuter;
  uniform float uGlow;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float inner = exp(-d * d * 9.5);
    float outer = exp(-d * d * 2.4) * 0.28;
    vec3 col = uColorInner * inner * 0.62 + uColorOuter * outer;
    col *= (0.8 + 0.3 * uGlow);
    float alpha = clamp(inner * 0.55 + outer * 0.6, 0.0, 1.0) * smoothstep(1.0, 0.4, d);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createVortexSystem(
  seed: number,
  palette: PaletteConfig
): VortexSystem {
  const rng = createRng(seed * 3571 + 29);
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Primary Concentric Light-Trail Shader Disk
  const diskGeo = new THREE.PlaneGeometry(28, 28, 1, 1);
  diskGeo.rotateX(-Math.PI / 2);

  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uGlow: { value: 1.0 },
      uSeedOffset: { value: (seed % 997) * 0.37 },
      uInnerGlow: { value: new THREE.Vector3(...palette.innerGlow) },
      uWarmCoreA: { value: new THREE.Vector3(...palette.warmCoreA) },
      uWarmCoreB: { value: new THREE.Vector3(...palette.warmCoreB) },
      uWarmHighlight: { value: new THREE.Vector3(...palette.warmHighlight) },
      uOuterBandA: { value: new THREE.Vector3(...palette.outerBandA) },
      uOuterBandB: { value: new THREE.Vector3(...palette.outerBandB) },
      uOuterHighlight: { value: new THREE.Vector3(...palette.outerHighlight) },
    },
    vertexShader: DISK_VERTEX_SHADER,
    fragmentShader: DISK_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.position.y = 0;
  diskMesh.renderOrder = 1;
  group.add(diskMesh);
  disposables.push(diskGeo, diskMat);

  // 2. Stippled Concentric Outer Dot-Matrix Field (sweeping foreground & perimeter rings)
  const ringCount = 66;
  const dotRadii: number[] = [];
  const dotAngles: number[] = [];
  const dotSizes: number[] = [];
  const dotTypes: number[] = [];

  for (let ringIdx = 0; ringIdx < ringCount; ringIdx++) {
    const t = ringIdx / (ringCount - 1);
    const radius = 7.35 + Math.pow(t, 1.15) * 15.2;
    // More dots per ring as circumference grows so spacing stays crisp & uniform
    const dotsInRing = Math.floor(195 + radius * 16.5);
    const ringPhaseOffset = rng.range(0, Math.PI * 2);
    const isWarmAccentRing =
      (radius > 8.15 && radius < 8.85 && ringIdx % 2 === 0) ||
      (radius > 10.1 && radius < 10.65 && ringIdx % 3 === 0);

    for (let j = 0; j < dotsInRing; j++) {
      const angle = (j / dotsInRing) * Math.PI * 2 + ringPhaseOffset;
      dotRadii.push(radius + rng.range(-0.015, 0.015));
      dotAngles.push(angle);
      dotSizes.push(
        radius < 9.6 ? rng.range(0.11, 0.18) : rng.range(0.085, 0.145)
      );
      dotTypes.push(isWarmAccentRing ? 1.0 : 0.0);
    }
  }

  const dotCount = dotRadii.length;
  const dummyPos = new Float32Array(dotCount * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  dotGeo.setAttribute('aRadius', new THREE.BufferAttribute(new Float32Array(dotRadii), 1));
  dotGeo.setAttribute('aAngle', new THREE.BufferAttribute(new Float32Array(dotAngles), 1));
  dotGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(dotSizes), 1));
  dotGeo.setAttribute('aBandType', new THREE.BufferAttribute(new Float32Array(dotTypes), 1));

  const dotMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlow: { value: 1.0 },
      uDotNear: { value: new THREE.Vector3(...palette.dotNear) },
      uDotFar: { value: new THREE.Vector3(...palette.dotFar) },
      uWarmAccent: { value: new THREE.Vector3(...palette.warmCoreA) },
    },
    vertexShader: DOTS_VERTEX_SHADER,
    fragmentShader: DOTS_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dotPoints = new THREE.Points(dotGeo, dotMat);
  dotPoints.frustumCulled = false;
  dotPoints.renderOrder = 2;
  group.add(dotPoints);
  disposables.push(dotGeo, dotMat);

  // 3. Ambient Rising Vortex Sparks & Floating Starlight
  const sparkCount = 1400;
  const sPos = new Float32Array(sparkCount * 3);
  const sRadii = new Float32Array(sparkCount);
  const sAngles = new Float32Array(sparkCount);
  const sHeights = new Float32Array(sparkCount);
  const sSizes = new Float32Array(sparkCount);
  const sPhases = new Float32Array(sparkCount);
  const sColors = new Float32Array(sparkCount * 3);

  const warmCol = new THREE.Color(...palette.warmHighlight);
  const coolCol = new THREE.Color(...palette.outerBandB);
  const sparkColor = new THREE.Color();

  for (let i = 0; i < sparkCount; i++) {
    const r = rng.range(1.1, 10.2);
    sRadii[i] = r;
    sAngles[i] = rng.range(0, Math.PI * 2);
    sHeights[i] = rng.range(0, 4.8);
    sSizes[i] = rng.range(0.06, 0.14);
    sPhases[i] = rng.next();

    if (r < 5.0 && rng.next() < 0.65) {
      sparkColor.copy(warmCol);
    } else {
      sparkColor.copy(coolCol);
    }
    sColors[i * 3] = sparkColor.r;
    sColors[i * 3 + 1] = sparkColor.g;
    sColors[i * 3 + 2] = sparkColor.b;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('aRadius', new THREE.BufferAttribute(sRadii, 1));
  sparkGeo.setAttribute('aAngle', new THREE.BufferAttribute(sAngles, 1));
  sparkGeo.setAttribute('aHeight', new THREE.BufferAttribute(sHeights, 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sSizes, 1));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhases, 1));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sColors, 3));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlow: { value: 1.0 },
    },
    vertexShader: SPARKS_VERTEX_SHADER,
    fragmentShader: SPARKS_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 3;
  group.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  // 4. Soft Grounded Radial Glow Under Tree Base
  const glowGeo = new THREE.PlaneGeometry(11.5, 11.5);
  glowGeo.rotateX(-Math.PI / 2);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {
      uColorInner: { value: new THREE.Vector3(...palette.innerGlow) },
      uColorOuter: { value: new THREE.Vector3(...palette.warmCoreA) },
      uGlow: { value: 1.0 },
    },
    vertexShader: ROOT_GLOW_VERTEX,
    fragmentShader: ROOT_GLOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.position.y = 0.03;
  glowMesh.renderOrder = 0;
  group.add(glowMesh);
  disposables.push(glowGeo, glowMat);

  // 5. The Lone Observer Silhouette (composite 5-part procedural figure standing on the outer rim)
  const observerGroup = new THREE.Group();
  const silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  disposables.push(silhouetteMat);

  const legGeo = new THREE.CylinderGeometry(0.016, 0.014, 0.16, 6);
  const torsoGeo = new THREE.CylinderGeometry(0.032, 0.024, 0.15, 8);
  const headGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const cloakGeo = new THREE.ConeGeometry(0.042, 0.21, 8, 1, true);
  disposables.push(legGeo, torsoGeo, headGeo, cloakGeo);

  const leftLeg = new THREE.Mesh(legGeo, silhouetteMat);
  leftLeg.position.set(-0.016, 0.08, 0);
  const rightLeg = new THREE.Mesh(legGeo, silhouetteMat);
  rightLeg.position.set(0.016, 0.08, 0);
  const torso = new THREE.Mesh(torsoGeo, silhouetteMat);
  torso.position.set(0, 0.22, 0);
  const cloak = new THREE.Mesh(cloakGeo, silhouetteMat);
  cloak.position.set(0, 0.16, 0);
  const head = new THREE.Mesh(headGeo, silhouetteMat);
  head.position.set(0, 0.325, 0);

  observerGroup.add(leftLeg, rightLeg, torso, cloak, head);
  observerGroup.position.set(
    Math.cos(OBSERVER_ANGLE) * OBSERVER_RADIUS,
    0.02,
    Math.sin(OBSERVER_ANGLE) * OBSERVER_RADIUS
  );
  observerGroup.lookAt(0, 0.18, 0);
  observerGroup.renderOrder = 6;
  group.add(observerGroup);

  const updateUniforms = ({
    time,
    speed,
    glow,
    pixelRatio,
    palette: activePalette,
  }: {
    time: number;
    speed: number;
    glow: number;
    pixelRatio: number;
    palette: PaletteConfig;
  }) => {
    diskMat.uniforms.uTime.value = time;
    diskMat.uniforms.uSpeed.value = speed;
    diskMat.uniforms.uGlow.value = glow;
    diskMat.uniforms.uInnerGlow.value.set(...activePalette.innerGlow);
    diskMat.uniforms.uWarmCoreA.value.set(...activePalette.warmCoreA);
    diskMat.uniforms.uWarmCoreB.value.set(...activePalette.warmCoreB);
    diskMat.uniforms.uWarmHighlight.value.set(...activePalette.warmHighlight);
    diskMat.uniforms.uOuterBandA.value.set(...activePalette.outerBandA);
    diskMat.uniforms.uOuterBandB.value.set(...activePalette.outerBandB);
    diskMat.uniforms.uOuterHighlight.value.set(...activePalette.outerHighlight);

    dotMat.uniforms.uTime.value = time;
    dotMat.uniforms.uSpeed.value = speed;
    dotMat.uniforms.uPixelRatio.value = pixelRatio;
    dotMat.uniforms.uGlow.value = glow;
    dotMat.uniforms.uDotNear.value.set(...activePalette.dotNear);
    dotMat.uniforms.uDotFar.value.set(...activePalette.dotFar);
    dotMat.uniforms.uWarmAccent.value.set(...activePalette.warmCoreA);

    sparkMat.uniforms.uTime.value = time;
    sparkMat.uniforms.uSpeed.value = speed;
    sparkMat.uniforms.uPixelRatio.value = pixelRatio;
    sparkMat.uniforms.uGlow.value = glow;

    glowMat.uniforms.uColorInner.value.set(...activePalette.innerGlow);
    glowMat.uniforms.uColorOuter.value.set(...activePalette.warmCoreA);
    glowMat.uniforms.uGlow.value = glow;
  };

  return {
    group,
    updateUniforms,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
