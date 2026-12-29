import * as THREE from "three";

/**
 * Late-afternoon golden-hour sun direction (West-Northwest, ~16° elevation).
 * Casts long dramatic warm shadows eastward across Jl. A. Yani and Lapangan Murjani
 * while grazing Balai Kota's front portico.
 */
export const GOLDEN_HOUR_SUN_DIR = new THREE.Vector3(-0.85, 0.275, -0.45).normalize();

const SUN_X = GOLDEN_HOUR_SUN_DIR.x;
const SUN_Y = GOLDEN_HOUR_SUN_DIR.y;
const SUN_Z = GOLDEN_HOUR_SUN_DIR.z;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number, seed: number): number {
  let h =
    (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm2(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, y * freq, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return norm > 0 ? sum / norm : 0;
}

function henyeyGreenstein(cosTheta: number, g: number): number {
  const g2 = g * g;
  const denom = 1 + g2 - 2 * g * cosTheta;
  return (1 - g2) / (4 * Math.PI * Math.pow(Math.max(0.001, denom), 1.5));
}

/**
 * Pure deterministic linear HDR sampler for a tropical Banjarbaru golden-hour sky.
 * Guarantees cool zenith (B > R), warm molten-apricot horizon (R > B), Belt-of-Venus
 * anti-solar contrast, HDR solar disk & Mie aureole aligned with GOLDEN_HOUR_SUN_DIR,
 * and forward-scattered sunlit tropical clouds.
 */
export function sampleGoldenHourSky(
  dirX: number,
  dirY: number,
  dirZ: number,
): [number, number, number] {
  const invLen = 1 / Math.max(1e-6, Math.hypot(dirX, dirY, dirZ));
  const dx = dirX * invLen;
  const dy = dirY * invLen;
  const dz = dirZ * invLen;

  const cosSun = dx * SUN_X + dy * SUN_Y + dz * SUN_Z;

  // Lower hemisphere: warm dusk ground bounce.
  if (dy < 0) {
    const downT = clamp01(-dy * 4.5);
    const horR = lerp(1.22, 0.58, smoothstep(0.4, -0.8, cosSun));
    const horG = lerp(0.68, 0.36, smoothstep(0.4, -0.8, cosSun));
    const horB = lerp(0.38, 0.44, smoothstep(0.4, -0.8, cosSun));
    return [lerp(horR, 0.13, downT), lerp(horG, 0.09, downT), lerp(horB, 0.08, downT)];
  }

  // Zenith-to-horizon Rayleigh gradient.
  const h = clamp01(dy);
  const tLow = smoothstep(0.0, 0.16, h);
  const tMid = smoothstep(0.10, 0.42, h);
  const tHigh = smoothstep(0.32, 0.92, h);

  // Horizon -> peach-coral -> dusty violet-rose -> deep twilight cerulean zenith.
  let r = lerp(1.70, 1.20, tLow);
  let g = lerp(0.88, 0.56, tLow);
  let b = lerp(0.42, 0.29, tLow);

  r = lerp(r, 0.42, tMid);
  g = lerp(g, 0.30, tMid);
  b = lerp(b, 0.44, tMid);

  r = lerp(r, 0.09, tHigh);
  g = lerp(g, 0.17, tHigh);
  b = lerp(b, 0.36, tHigh);

  // Anti-solar Belt-of-Venus cool mauve-violet horizon glow on the eastern side.
  const antiSolar = smoothstep(-0.1, -0.95, cosSun) * (1 - smoothstep(0.0, 0.34, h));
  r = lerp(r, 0.52, antiSolar * 0.55);
  g = lerp(g, 0.32, antiSolar * 0.55);
  b = lerp(b, 0.54, antiSolar * 0.65);

  // Horizon solar blush warm-up on the western half.
  const solarHorizon = smoothstep(-0.15, 0.95, cosSun) * (1 - smoothstep(0.0, 0.45, h));
  r += solarHorizon * 0.58;
  g += solarHorizon * 0.24;
  b += solarHorizon * 0.04;

  // Dual-lobe Henyey-Greenstein Mie golden aureole + tight corona.
  const mieWide = henyeyGreenstein(cosSun, 0.76) * 0.58;
  const mieTight = henyeyGreenstein(cosSun, 0.96) * 0.16;
  const mieFade = smoothstep(-0.02, 0.06, dy);
  r += (mieWide * 1.15 + mieTight * 1.65) * mieFade;
  g += (mieWide * 0.66 + mieTight * 0.98) * mieFade;
  b += (mieWide * 0.26 + mieTight * 0.40) * mieFade;

  // Tropical high-altitude cirrus & stratocumulus clouds lit with molten-gold forward-scattered rims.
  if (dy > 0.015) {
    const cloudScale = 1.05 / (dy + 0.14);
    const cu = dx * cloudScale + 2.4;
    const cv = dz * cloudScale - 1.3;
    const shape = fbm2(cu * 0.78, cv * 0.78, 4, 719);
    const detail = fbm2(cu * 2.0 + 5.7, cv * 2.0 - 3.2, 3, 911);
    const density = smoothstep(0.41, 0.74, shape * 0.72 + detail * 0.28);
    const cloudFade = smoothstep(0.015, 0.14, dy) * (1 - smoothstep(0.72, 0.99, dy) * 0.32);
    const alpha = density * cloudFade * 0.84;

    if (alpha > 0.002) {
      // Approximate sun-facing density gradient for rim-lighting.
      const cuSun = (dx + SUN_X * 0.12) * cloudScale + 2.4;
      const cvSun = (dz + SUN_Z * 0.12) * cloudScale - 1.3;
      const sunSample = fbm2(cuSun * 0.82, cvSun * 0.82, 3, 719);
      const rim = clamp01((density - sunSample) * 2.6 + 0.35);
      const fwd = smoothstep(-0.2, 0.98, cosSun);

      // Soft plum-violet undersides transitioning to warm peach-gold sunlit edges.
      const baseR = lerp(0.28, 1.05, fwd * 0.7 + rim * 0.3);
      const baseG = lerp(0.20, 0.58, fwd * 0.68 + rim * 0.32);
      const baseB = lerp(0.32, 0.30, fwd * 0.6 + rim * 0.4);

      const silver = Math.pow(clamp01(cosSun), 6.0) * (1 - density * 0.6) * rim;
      const cR = baseR + silver * 1.9 + rim * 0.35 * fwd;
      const cG = baseG + silver * 1.15 + rim * 0.18 * fwd;
      const cB = baseB + silver * 0.45 + rim * 0.05 * fwd;

      r = lerp(r, cR, alpha);
      g = lerp(g, cG, alpha);
      b = lerp(b, cB, alpha);
    }
  }

  // Crisp HDR solar disk (triggers selective bloom cleanly around the sun).
  const disk = smoothstep(0.9984, 0.99945, cosSun);
  if (disk > 0) {
    r += disk * 8.5;
    g += disk * 5.2;
    b += disk * 2.2;
  }

  return [r, g, b];
}

export interface GoldenHourSkyHandle {
  texture: THREE.DataTexture;
  sunDir: THREE.Vector3;
  dispose: () => void;
}

/**
 * Generates a deterministic HalfFloat equirectangular HDR sky texture aligned 1:1
 * with Three.js `equirectUv(dir)` so `backgroundRotation.y = 0` and
 * `environmentRotation.y = 0` match `GOLDEN_HOUR_SUN_DIR`.
 */
export function createGoldenHourSky(width = 512, height = 256): GoldenHourSkyHandle {
  const data = new Uint16Array(width * height * 4);
  const halfOne = THREE.DataUtils.toHalfFloat(1.0);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = (u - 0.5) * Math.PI * 2;
      const dx = cosPhi * Math.cos(theta);
      const dz = cosPhi * Math.sin(theta);

      const [r, g, b] = sampleGoldenHourSky(dx, sinPhi, dz);
      const o = (y * width + x) * 4;
      data[o] = THREE.DataUtils.toHalfFloat(Math.min(60000, Math.max(0, r)));
      data[o + 1] = THREE.DataUtils.toHalfFloat(Math.min(60000, Math.max(0, g)));
      data[o + 2] = THREE.DataUtils.toHalfFloat(Math.min(60000, Math.max(0, b)));
      data[o + 3] = halfOne;
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return {
    texture,
    sunDir: GOLDEN_HOUR_SUN_DIR.clone(),
    dispose() {
      texture.dispose();
    },
  };
}
