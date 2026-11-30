import * as THREE from 'three';
import { createRng, type PaletteConfig } from './prng';

export interface VortexSystem {
  group: THREE.Group;
  updateUniforms: (params: {
    time: number;
    speed: number;
    glow: number;
    motionBlur: number;
    pointSize: number;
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
  uniform float uMotionBlur;
  uniform float uSeedOffset;

  uniform vec3 uInnerGlow;
  uniform vec3 uWarmCoreA;
  uniform vec3 uWarmCoreB;
  uniform vec3 uWarmHighlight;
  uniform vec3 uOuterBandA;
  uniform vec3 uOuterBandB;
  uniform vec3 uOuterHighlight;

  varying vec3 vWorldPos;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), u);
  }

  // Smooth circular angular light-painting streak (wraps seamlessly around 2*PI)
  float angularStreak(float rId, float angle, float freq, float speedDir, float timeVal) {
    float rot = angle + timeVal * speedDir;
    float s1 = sin(rot * freq + rId * 13.7 + uSeedOffset);
    float s2 = sin(rot * (freq * 2.0) - rId * 7.3 + 1.25);
    float s3 = cos(rot * (freq * 3.0) + rId * 5.9);
    float val = s1 * 0.56 + s2 * 0.29 + s3 * 0.15;
    // Longer exposure stretches orbital arcs smoothly as uMotionBlur increases
    return smoothstep(-0.38 - uMotionBlur * 0.24, 0.8 - uMotionBlur * 0.14, val);
  }

  // Three-harmonic razor-sharp concentric orbital filament synthesis
  float ringFilaments(float r, float angle, float density, float speedScale, float timeVal, float camDist) {
    // Delicate organic radial waviness so tracks feel photographic rather than rigid
    float warp = sin(angle * 2.0 + r * 0.42 + uSeedOffset) * 0.035
               + cos(angle * 3.0 - r * 0.65) * 0.02;
    float rw = r + warp;

    // Universal distance-based anti-aliasing (zero WebGL derivative extension reliance)
    float aa = clamp(camDist * 0.00055 * density, 0.024, 0.18);

    // Layer A: Broad luminous ribbon grooves
    float trackA = rw * density;
    float idA = floor(trackA);
    float fA = fract(trackA) - 0.5;
    float wA = max(aa, mix(0.075, 0.3, hash11(idA + 17.3 + uSeedOffset)));
    float radA = exp(-(fA * fA) / (wA * wA));
    float velA = speedScale / pow(max(1.2, r), 0.55);
    float arcA = mix(0.35, 1.0, angularStreak(idA, angle, 1.0 + floor(hash11(idA + 3.1) * 3.0), velA, timeVal));

    // Layer B: Hair-thin bright incandescent threads
    float trackB = rw * (density * 2.08) + 0.31;
    float idB = floor(trackB);
    float fB = fract(trackB) - 0.5;
    float wB = max(aa * 1.15, 0.11);
    float radB = exp(-(fB * fB) / (wB * wB));
    float velB = speedScale * 1.32 / pow(max(1.2, r), 0.52);
    float arcB = angularStreak(idB + 43.0, angle, 2.0 + floor(hash11(idB + 9.7) * 3.0), velB, timeVal);

    // Layer C: Ultra-fine crisp harmonic shimmer grooves
    float trackC = rw * (density * 3.45) + 0.67;
    float idC = floor(trackC);
    float fC = fract(trackC) - 0.5;
    float wC = max(aa * 1.35, 0.12);
    float radC = exp(-(fC * fC) / (wC * wC));
    float velC = -speedScale * 0.45 / pow(max(1.2, r), 0.58);
    float arcC = angularStreak(idC + 91.0, angle, 3.0, velC, timeVal);

    return radA * arcA * 0.74 + radB * arcB * 0.58 + radC * arcC * 0.28;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float r = length(p);
    if (r > 20.5) discard;

    float camDist = length(cameraPosition - vWorldPos);
    float angle = atan(p.y, p.x);
    float t = uTime * (0.42 * uSpeed);

    vec3 col = vec3(0.0);

    // 1. Innermost cool eye & swirling ice-white rings hugging the tree roots (r: 0.4 -> 3.65)
    float rootMask = smoothstep(0.35, 1.25, r) * (1.0 - smoothstep(2.75, 4.05, r));
    float rootSoftGlow = exp(-pow((r - 1.1) / 1.35, 2.0)) * 0.44;
    float rootRings = ringFilaments(r, angle, 4.6, 2.1, t, camDist);
    vec3 rootCol = mix(uInnerGlow, uOuterHighlight, smoothstep(1.3, 3.0, r));
    col += uInnerGlow * rootSoftGlow * 0.8;
    col += rootCol * rootRings * rootMask * 1.28;

    // 2. Fiery luminous warm core (r: 2.95 -> 9.05): cream-gold inner rim -> molten orange -> vermilion red
    float warmIn = smoothstep(2.55, 3.75, r);
    float warmOut = 1.0 - smoothstep(8.15, 9.35, r);
    float warmBand = warmIn * warmOut;

    float warmFilaments = ringFilaments(r, angle, 5.2, 1.45, t, camDist);
    float warmBaseBed = smoothstep(2.9, 4.3, r) * (1.0 - smoothstep(7.7, 9.1, r)) * 0.46;

    // Crisp concentric dark groove modulation inside the red band for photographic depth
    float warmGroove = 0.76 + 0.24 * sin(r * 6.4 + noise1D(r * 1.4 + uSeedOffset) * 2.2);

    vec3 warmTone = mix(uWarmHighlight, uWarmCoreB, smoothstep(2.85, 4.75, r));
    warmTone = mix(warmTone, uWarmCoreA, smoothstep(4.55, 7.25, r));

    float innerRatio = 1.0 - smoothstep(3.2, 7.0, r);
    vec3 warmStreakColor = mix(
      warmTone,
      uWarmHighlight,
      smoothstep(0.68, 1.38, warmFilaments) * (0.45 + 0.55 * innerRatio)
    );
    col += (warmTone * warmBaseBed + warmStreakColor * warmFilaments * 1.34) * warmGroove * warmBand;

    // Blazing cream-gold inner ribbon right around r ~ 3.85 (echoing the intense bright inner ring in reference)
    float innerRibbon = exp(-pow((r - 3.85) / 0.45, 2.0));
    float innerRibbonArc = 0.72 + 0.28 * sin(angle * 2.0 + t * 1.15);
    col += uWarmHighlight * innerRibbon * innerRibbonArc * 0.85;

    // 3. Dark chromatic valley + razor-thin bridging filaments (r: 8.8 -> 10.1)
    float bridgeMask = exp(-pow((r - 9.42) / 0.62, 2.0));
    float bridgeLines = ringFilaments(r, angle, 6.4, 0.92, t, camDist);
    col += mix(uWarmCoreA, uOuterBandA, smoothstep(8.8, 10.0, r)) * bridgeLines * bridgeMask * 0.52;

    // 4. Sweeping outer electric ice-white & cobalt-blue light-trail band (r: 9.75 -> 16.5)
    float blueIn = smoothstep(9.55, 10.7, r);
    float blueOut = 1.0 - smoothstep(14.85, 17.2, r);
    float blueBand = blueIn * blueOut;

    float blueFilaments = ringFilaments(r, angle, 4.9, 0.82, t, camDist);
    float blueFine = ringFilaments(r, angle + 1.35, 8.2, 0.56, -t * 0.6, camDist);

    // Distinct bright sweeping white-ice tracks separated by deep cobalt channels
    float channelMod = 0.48 + 0.52 * sin(r * 2.85 + noise1D(r * 1.2 + uSeedOffset) * 2.4);
    vec3 blueTone = mix(uOuterBandA, uOuterBandB, smoothstep(9.9, 14.2, r));
    vec3 blueStreakColor = mix(
      blueTone,
      uOuterHighlight,
      smoothstep(0.32, 1.02, blueFilaments * channelMod + blueFine * 0.42)
    );

    float blueBase = smoothstep(10.0, 11.4, r) * (1.0 - smoothstep(14.6, 16.6, r)) * 0.24;
    col += (blueTone * blueBase + blueStreakColor * (blueFilaments * 1.22 + blueFine * 0.44)) * blueBand;

    // Signature outer warm vermilion-orange ghost streak woven along the outer perimeter (r ~ 15.6 - 16.8)
    float outerRedBand = exp(-pow((r - 16.15) / 0.72, 2.0));
    float outerRedLine = ringFilaments(r, angle, 6.2, 0.46, t, camDist);
    col += mix(uWarmCoreA, uWarmCoreB, 0.28) * outerRedLine * outerRedBand * 0.78;

    // 5. Soft sapphire bed transitioning cleanly into the outer stippled dot-matrix
    float outerHalo = smoothstep(13.5, 16.2, r) * (1.0 - smoothstep(16.5, 20.2, r));
    col += uOuterBandA * outerHalo * 0.14;

    col *= (0.86 + 0.28 * uGlow);
    float outerClip = 1.0 - smoothstep(17.5, 20.4, r);
    float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 1.0) * outerClip;

    gl_FragColor = vec4(col * outerClip, alpha);
  }
`;

const DOTS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uMotionBlur;
  uniform float uPointSize;
  uniform vec3 uDotNear;
  uniform vec3 uDotFar;
  uniform vec3 uWarmAccent;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aSize;
  attribute float aBandType;

  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    // Slow Keplerian orbital drift
    float angularVel = (0.048 * uSpeed) / pow(max(1.5, aRadius), 0.72);
    float theta = aAngle + uTime * angularVel;

    vec3 pos = vec3(
      cos(theta) * aRadius,
      0.02,
      sin(theta) * aRadius
    );

    // Project orbital tangent into screen space for true perspective-accurate light trails
    vec3 tangentDir = vec3(-sin(theta), 0.0, cos(theta));
    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    vec4 clipPrev = projectionMatrix * modelViewMatrix * vec4(pos - tangentDir * 0.35, 1.0);
    vec2 ndcCur = clipPos.xy / max(0.0001, clipPos.w);
    vec2 ndcPrev = clipPrev.xy / max(0.0001, clipPrev.w);
    vec2 screenVel = ndcCur - ndcPrev;
    // Flip Y for gl_PointCoord (which runs top-to-bottom)
    screenVel.y = -screenVel.y;
    float velLen = length(screenVel);
    vTrailDir = velLen > 1e-5 ? (screenVel / velLen) : vec2(1.0, 0.0);

    // Scale blur gracefully with speed and perspective foreshortening
    float speedFactor = clamp(0.45 + abs(uSpeed) * 0.55, 0.0, 1.35);
    vBlurStrength = clamp(uMotionBlur * speedFactor * smoothstep(0.0005, 0.008, velLen), 0.0, 1.0);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = clipPos;

    float tRad = smoothstep(14.0, 31.5, aRadius);
    vec3 baseCol = mix(uDotNear, uDotFar, tRad);

    // Subtle warm ember tracks woven into select outer rings
    if (aBandType > 0.5) {
      baseCol = mix(baseCol, uWarmAccent, 0.72);
    }

    // Subtle undulating luminance wave along concentric tracks
    float wave = 0.74 + 0.26 * sin(theta * 6.0 + aRadius * 1.1 - uTime * 0.6);

    // Smooth atmospheric fade into pure black at far horizon and extreme edges
    float edgeFade = (1.0 - smoothstep(25.5, 33.5, aRadius)) * smoothstep(13.2, 15.2, aRadius);

    float sizeScale = uPointSize / 3.5;
    float alphaComp = mix(1.0, 0.76, clamp((uPointSize - 3.5) / 6.5, 0.0, 1.0));

    vColor = baseCol * (0.86 + 0.3 * uGlow) * wave;
    vAlpha = edgeFade * (0.52 + 0.48 * wave) * alphaComp;

    float dist = max(1.0, -mvPosition.z);
    float basePointSize = clamp((aSize * sizeScale * uPixelRatio * 480.0) / dist, 0.85, 18.0);
    // Expand sprite quad proportionally to hold the directional trailing streak cleanly
    gl_PointSize = clamp(basePointSize * (1.0 + vBlurStrength * 3.4), 0.85, 48.0);
  }
`;

const DOTS_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);

    // Transform into local motion-aligned frame: along (+head / -tail) and perp
    vec2 dir = normalize(vTrailDir);
    float along = dot(uv, dir);
    float perp = dot(uv, vec2(-dir.y, dir.x));

    // Compensate perpendicular thickness for sprite expansion so streaks stay razor-thin
    float quadScale = 1.0 + vBlurStrength * 3.4;
    float perpScaled = perp * quadScale;

    // Shift bright incandescent head slightly forward as trail lengthens
    float headOffset = vBlurStrength * 0.24;
    float a = along - headOffset;

    float trail;
    if (a >= 0.0) {
      // Crisp circular leading head
      float rHead = length(vec2(a * quadScale, perpScaled));
      trail = smoothstep(0.5, 0.12, rHead);
    } else {
      // Asymmetric tapering trailing light streak behind the leading point
      float tailDist = -a;
      float maxTail = mix(0.22, 0.72, vBlurStrength);
      float alongFade = exp(-tailDist / max(0.05, maxTail * 0.42)) * smoothstep(maxTail, 0.0, tailDist);
      float perpProfile = smoothstep(0.5, 0.08, abs(perpScaled) * (1.0 + tailDist * 0.85));
      trail = alongFade * perpProfile;
    }

    if (trail < 0.004) discard;
    // Slight luminance boost on the head, silky energy conservation across the tail
    float headCore = exp(-(a * a * quadScale * quadScale + perpScaled * perpScaled) * 14.0) * 0.35;
    float energy = (trail + headCore) * mix(1.0, 0.92, vBlurStrength);

    gl_FragColor = vec4(vColor * energy, vAlpha * energy);
  }
`;

const SPARKS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPixelRatio;
  uniform float uGlow;
  uniform float uMotionBlur;
  uniform float uPointSize;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    float angRate = (0.16 * uSpeed) / pow(max(1.2, aRadius), 0.62);
    float theta = aAngle + uTime * angRate;

    float upRate = (0.09 + aPhase * 0.09) * max(0.25, uSpeed);
    float yLoop = mod(aHeight + uTime * upRate, 5.8);
    float fadeY = smoothstep(0.0, 0.65, yLoop) * (1.0 - smoothstep(3.6, 5.8, yLoop));

    vec3 pos = vec3(
      cos(theta) * aRadius,
      yLoop + 0.08,
      sin(theta) * aRadius
    );

    // 3D velocity vector (orbital sweep + upward rise) projected into screen space
    vec3 vel3D = vec3(-sin(theta) * aRadius * angRate, upRate * 1.4, cos(theta) * aRadius * angRate);
    float velMag = length(vel3D);
    vec3 velStep = velMag > 1e-4 ? (vel3D / velMag) * 0.4 : vec3(0.0, 0.4, 0.0);

    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    vec4 clipPrev = projectionMatrix * modelViewMatrix * vec4(pos - velStep, 1.0);
    vec2 ndcCur = clipPos.xy / max(0.0001, clipPos.w);
    vec2 ndcPrev = clipPrev.xy / max(0.0001, clipPrev.w);
    vec2 screenVel = ndcCur - ndcPrev;
    screenVel.y = -screenVel.y;
    float sLen = length(screenVel);
    vTrailDir = sLen > 1e-5 ? (screenVel / sLen) : vec2(0.0, -1.0);
    vBlurStrength = clamp(uMotionBlur * clamp(0.5 + abs(uSpeed) * 0.5, 0.0, 1.25), 0.0, 1.0);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = clipPos;

    float sizeScale = uPointSize / 3.5;
    float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + aPhase * 3.0) + aPhase * 24.0);
    vColor = aColor * (0.85 + 0.35 * uGlow) * twinkle;
    vAlpha = fadeY * twinkle * 0.62;

    float dist = max(1.0, -mvPosition.z);
    float baseSize = clamp((aSize * sizeScale * uPixelRatio * 440.0) / dist, 0.85, 22.0);
    gl_PointSize = clamp(baseSize * (1.0 + vBlurStrength * 3.2), 0.85, 52.0);
  }
`;

const SPARKS_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vTrailDir;
  varying float vBlurStrength;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    vec2 dir = normalize(vTrailDir);
    float along = dot(uv, dir);
    float perp = dot(uv, vec2(-dir.y, dir.x));

    float quadScale = 1.0 + vBlurStrength * 3.2;
    float perpScaled = perp * quadScale;
    float headOffset = vBlurStrength * 0.24;
    float a = along - headOffset;

    float glow;
    if (a >= 0.0) {
      float d2 = a * a * quadScale * quadScale + perpScaled * perpScaled;
      if (d2 > 0.25) discard;
      glow = exp(-d2 * 22.0);
    } else {
      float tailDist = -a;
      float maxTail = mix(0.24, 0.72, vBlurStrength);
      float alongFade = exp(-tailDist / max(0.05, maxTail * 0.38)) * smoothstep(maxTail, 0.0, tailDist);
      float perpGlow = exp(-perpScaled * perpScaled * 22.0);
      glow = alongFade * perpGlow;
    }

    if (glow < 0.004) discard;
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
    float inner = exp(-d * d * 10.5);
    float outer = exp(-d * d * 2.6) * 0.28;
    vec3 col = uColorInner * inner * 0.64 + uColorOuter * outer;
    col *= (0.82 + 0.28 * uGlow);
    float alpha = clamp(inner * 0.58 + outer * 0.58, 0.0, 1.0) * smoothstep(1.0, 0.38, d);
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

  // 1. Primary Concentric Light-Trail Shader Disk (world radius ~ 20.5)
  const diskGeo = new THREE.PlaneGeometry(42, 42, 1, 1);
  diskGeo.rotateX(-Math.PI / 2);

  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uGlow: { value: 1.0 },
      uMotionBlur: { value: 0.35 },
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

  // 2. Stippled Concentric Outer Dot-Matrix Field (~36,000 crisp dots across 76 concentric tracks)
  const ringCount = 76;
  const dotRadii: number[] = [];
  const dotAngles: number[] = [];
  const dotSizes: number[] = [];
  const dotTypes: number[] = [];

  for (let ringIdx = 0; ringIdx < ringCount; ringIdx++) {
    const t = ringIdx / (ringCount - 1);
    const radius = 14.1 + Math.pow(t, 1.08) * 19.0;
    const dotsInRing = Math.floor(280 + radius * 14.5);
    const ringPhaseOffset = rng.range(0, Math.PI * 2);
    const isWarmAccentRing =
      (radius > 15.4 && radius < 16.5 && ringIdx % 2 === 0) ||
      (radius > 18.2 && radius < 19.0 && ringIdx % 3 === 0);

    for (let j = 0; j < dotsInRing; j++) {
      const angle = (j / dotsInRing) * Math.PI * 2 + ringPhaseOffset;
      dotRadii.push(radius + rng.range(-0.018, 0.018));
      dotAngles.push(angle);
      dotSizes.push(
        radius < 17.5 ? rng.range(0.11, 0.175) : rng.range(0.085, 0.145)
      );
      dotTypes.push(isWarmAccentRing ? 1.0 : 0.0);
    }
  }

  const dotCount = dotRadii.length;
  const dummyPos = new Float32Array(dotCount * 3);
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  dotGeo.setAttribute(
    'aRadius',
    new THREE.BufferAttribute(new Float32Array(dotRadii), 1)
  );
  dotGeo.setAttribute(
    'aAngle',
    new THREE.BufferAttribute(new Float32Array(dotAngles), 1)
  );
  dotGeo.setAttribute(
    'aSize',
    new THREE.BufferAttribute(new Float32Array(dotSizes), 1)
  );
  dotGeo.setAttribute(
    'aBandType',
    new THREE.BufferAttribute(new Float32Array(dotTypes), 1)
  );

  const dotMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlow: { value: 1.0 },
      uMotionBlur: { value: 0.35 },
      uPointSize: { value: 3.5 },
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

  // 3. Ambient Rising Vortex Sparks
  const sparkCount = 1500;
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
    const r = rng.range(1.6, 16.5);
    sRadii[i] = r;
    sAngles[i] = rng.range(0, Math.PI * 2);
    sHeights[i] = rng.range(0, 5.8);
    sSizes[i] = rng.range(0.06, 0.14);
    sPhases[i] = rng.next();

    if (r < 9.2 && rng.next() < 0.65) {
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
      uMotionBlur: { value: 0.35 },
      uPointSize: { value: 3.5 },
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

  // 4. Soft Grounded Radial Bounce Glow Under Tree Roots
  const glowGeo = new THREE.PlaneGeometry(19.5, 19.5);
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

  const updateUniforms = ({
    time,
    speed,
    glow,
    motionBlur,
    pointSize,
    pixelRatio,
    palette: activePalette,
  }: {
    time: number;
    speed: number;
    glow: number;
    motionBlur: number;
    pointSize: number;
    pixelRatio: number;
    palette: PaletteConfig;
  }) => {
    diskMat.uniforms.uTime.value = time;
    diskMat.uniforms.uSpeed.value = speed;
    diskMat.uniforms.uGlow.value = glow;
    diskMat.uniforms.uMotionBlur.value = motionBlur;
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
    dotMat.uniforms.uMotionBlur.value = motionBlur;
    dotMat.uniforms.uPointSize.value = pointSize;
    dotMat.uniforms.uDotNear.value.set(...activePalette.dotNear);
    dotMat.uniforms.uDotFar.value.set(...activePalette.dotFar);
    dotMat.uniforms.uWarmAccent.value.set(...activePalette.warmCoreA);

    sparkMat.uniforms.uTime.value = time;
    sparkMat.uniforms.uSpeed.value = speed;
    sparkMat.uniforms.uPixelRatio.value = pixelRatio;
    sparkMat.uniforms.uGlow.value = glow;
    sparkMat.uniforms.uMotionBlur.value = motionBlur;
    sparkMat.uniforms.uPointSize.value = pointSize;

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
