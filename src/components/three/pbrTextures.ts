import * as THREE from "three";

export interface ProceduralPbrPack {
  textures: {
    asphaltRoughness: THREE.DataTexture;
    asphaltAo: THREE.DataTexture;
    asphaltNormal: THREE.DataTexture;
    pavingRoughness: THREE.DataTexture;
    pavingAo: THREE.DataTexture;
    pavingNormal: THREE.DataTexture;
    plasterRoughness: THREE.DataTexture;
    plasterAo: THREE.DataTexture;
    tilesRoughness: THREE.DataTexture;
    tilesAo: THREE.DataTexture;
    tilesNormal: THREE.DataTexture;
    grassNormal: THREE.DataTexture;
    grassRoughness: THREE.DataTexture;
    copperNormal: THREE.DataTexture;
    copperRoughness: THREE.DataTexture;
    barkRoughness: THREE.DataTexture;
    barkAo: THREE.DataTexture;
    waterRippleNormal: THREE.DataTexture;
  };
  dispose: () => void;
}

export interface MaterialUpgradeHandle {
  createdMaterials: THREE.Material[];
  dispose: () => void;
}

const TEX_SIZE = 256;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(clamp01(v) * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function hashGrid(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function periodicValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hashGrid(ix, iy, period, seed);
  const b = hashGrid(ix + 1, iy, period, seed);
  const c = hashGrid(ix, iy + 1, period, seed);
  const d = hashGrid(ix + 1, iy + 1, period, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

function periodicFbm(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
  stretchX = 1,
  stretchY = 1,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const px = Math.max(1, Math.round(basePeriod * stretchX)) << i;
    const py = Math.max(1, Math.round(basePeriod * stretchY)) << i;
    // Use isotropic periodic grid per axis via independent integer wrapping.
    const x = u * px;
    const y = v * py;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = fade(x - ix);
    const fy = fade(y - iy);
    const h = (cx: number, cy: number) => {
      const wx = ((cx % px) + px) % px;
      const wy = ((cy % py) + py) % py;
      let k =
        (Math.imul(wx, 374761393) +
          Math.imul(wy, 668265263) +
          Math.imul(seed + i * 97, 1442695041)) >>>
        0;
      k = Math.imul(k ^ (k >>> 13), 1274126177) >>> 0;
      return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
    };
    const n = lerp(lerp(h(ix, iy), h(ix + 1, iy), fx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), fx), fy);
    sum += n * amp;
    norm += amp;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function periodicWorley(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let minDist = 999;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const ox = hashGrid(cx, cy, cells, seed);
      const oy = hashGrid(cx, cy, cells, seed + 131);
      const ddx = cx + ox - x;
      const ddy = cy + oy - y;
      const dist = Math.sqrt(ddx * ddx + ddy * ddy);
      if (dist < minDist) minDist = dist;
    }
  }
  return clamp01(minDist);
}

function makeLinearDataTexture(
  data: Uint8Array,
  size: number,
  maxAnisotropy: number,
): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

function scalarToRgba(field: Float32Array, size: number, minByte: number, maxByte: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const byte = Math.round(lerp(minByte, maxByte, clamp01(field[i])));
    const o = i * 4;
    out[o] = byte;
    out[o + 1] = byte;
    out[o + 2] = byte;
    out[o + 3] = 255;
  }
  return out;
}

function heightToNormalRgba(height: Float32Array, size: number, strength: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Seamless Sobel filter in tangent space.
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const o = (y * size + x) * 4;
      out[o] = clampByte((nx * invLen) * 0.5 + 0.5);
      out[o + 1] = clampByte((ny * invLen) * 0.5 + 0.5);
      out[o + 2] = clampByte((nz * invLen) * 0.5 + 0.5);
      out[o + 3] = 255;
    }
  }
  return out;
}

function buildAsphaltFields(size: number) {
  const rng = mulberry32(104729);
  const roughness = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const coarse = periodicFbm(u, v, 4, 4, 11);
      const agg = periodicWorley(u, v, 24, 29);
      const fine = periodicValueNoise(u, v, 64, 53);
      // Subtle worn bitumen wheel-track bands along U/V + micro aggregate speckle.
      const dampPatch = smoothstep(0.56, 0.80, coarse);
      const wheelWear = 0.5 + 0.5 * Math.sin((u * Math.PI * 2) * 2 - 0.5);
      const micro = (rng() - 0.5) * 0.08;
      // High roughness on aggregate peaks, lower in damp/worn bitumen streaks.
      const r = 0.72 + (1 - agg) * 0.24 + (fine - 0.5) * 0.14 - dampPatch * 0.42 - wheelWear * 0.14 + micro;
      roughness[idx] = clamp01(r);
      ao[idx] = clamp01(0.68 + agg * 0.26 + coarse * 0.08 - (1 - fine) * 0.06);
      height[idx] = clamp01(0.45 + (1 - agg) * 0.34 + (fine - 0.5) * 0.16 - wheelWear * 0.12 - dampPatch * 0.08);
    }
  }
  return { roughness, ao, height };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildPavingFields(size: number) {
  const roughness = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const cols = 6;
  const rows = 12;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowF = v * rows;
    const row = Math.floor(rowF);
    const rv = rowF - row;
    const stagger = (row & 1) * 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const colF = u * cols + stagger;
      const col = Math.floor(colF);
      const cu = colF - col;
      const edgeDist = Math.min(cu, 1 - cu, rv, 1 - rv);
      const mortar = 1 - smoothstep(0.045, 0.105, edgeDist);
      const bevel = smoothstep(0.055, 0.16, edgeDist);
      const blockTint = hashGrid(col, row, cols * 2, 71);
      const stoneNoise = periodicFbm(u, v, 8, 3, 89);
      const r = lerp(0.56 + blockTint * 0.14 + (stoneNoise - 0.5) * 0.12, 0.94, mortar);
      roughness[idx] = clamp01(r);
      ao[idx] = clamp01(lerp(0.84 + stoneNoise * 0.14, 0.34, mortar));
      height[idx] = clamp01(lerp(0.22, 0.72 + (blockTint - 0.5) * 0.08 + (stoneNoise - 0.5) * 0.12, bevel));
    }
  }
  return { roughness, ao, height };
}

function buildPlasterFields(size: number) {
  const roughness = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const stucco = periodicFbm(u, v, 6, 4, 137);
      // Subtle vertical tropical rain streaks.
      const streaks = periodicFbm(u, v, 6, 3, 163, 2, 0.5);
      const micro = periodicValueNoise(u, v, 48, 191);
      roughness[idx] = clamp01(0.72 + stucco * 0.18 + (streaks - 0.5) * 0.10 + (micro - 0.5) * 0.08);
      ao[idx] = clamp01(0.76 + stucco * 0.18 - streaks * 0.12);
    }
  }
  return { roughness, ao };
}

function buildTilesFields(size: number) {
  const roughness = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const courses = 10;
  const cols = 14;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const courseF = v * courses;
    const course = Math.floor(courseF);
    const cv = courseF - course;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const colF = u * cols + (course & 1) * 0.5;
      const col = Math.floor(colF);
      const cu = colF - col;
      // Curved terracotta barrel ridge profile.
      const ridge = Math.sin(cu * Math.PI);
      const lip = 1 - smoothstep(0.0, 0.14, cv);
      const tileVar = hashGrid(col, course, cols * 2, 223);
      const weathering = periodicFbm(u, v, 6, 3, 241);
      roughness[idx] = clamp01(0.50 + (1 - ridge) * 0.22 + tileVar * 0.12 + weathering * 0.12 + lip * 0.08);
      ao[idx] = clamp01(0.56 + ridge * 0.34 - lip * 0.36 + weathering * 0.10);
      height[idx] = clamp01(0.24 + ridge * 0.56 - lip * 0.26 + (weathering - 0.5) * 0.10);
    }
  }
  return { roughness, ao, height };
}

function buildGrassFields(size: number) {
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const broad = periodicFbm(u, v, 3, 4, 277);
      const mid = periodicFbm(u + 0.37, v - 0.21, 7, 3, 307);
      const fine = periodicValueNoise(u, v, 24, 331);
      // Soft isotropic turf variation (no directional corduroy stripes or Worley dots).
      height[idx] = clamp01(0.5 + (broad - 0.5) * 0.42 + (mid - 0.5) * 0.32 + (fine - 0.5) * 0.16);
      roughness[idx] = clamp01(0.84 + (1 - broad) * 0.08 + (fine - 0.5) * 0.06);
    }
  }
  return { height, roughness };
}

function buildCopperFields(size: number) {
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      // Directional brushed bronze streaks along U.
      const brush = periodicFbm(u, v, 4, 4, 349, 0.5, 8);
      const patina = periodicFbm(u, v, 5, 3, 379);
      const patinaMask = smoothstep(0.55, 0.85, patina);
      height[idx] = clamp01(brush * 0.72 + patina * 0.28);
      roughness[idx] = clamp01(lerp(0.20 + brush * 0.14, 0.66, patinaMask));
    }
  }
  return { height, roughness };
}

function buildBarkFields(size: number) {
  const roughness = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      // Vertical bark fissures.
      const fissure = periodicFbm(u, v, 6, 4, 419, 3, 0.5);
      const crack = smoothstep(0.32, 0.55, fissure);
      roughness[idx] = clamp01(0.78 + (1 - crack) * 0.18);
      ao[idx] = clamp01(0.36 + crack * 0.60);
    }
  }
  return { roughness, ao };
}

function buildWaterRippleHeight(size: number): Float32Array {
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const a = Math.sin((u * 4 + v * 2) * Math.PI * 2);
      const b = Math.sin((u * -3 + v * 5) * Math.PI * 2 + 1.1);
      const n1 = periodicFbm(u, v, 5, 3, 509);
      const n2 = periodicFbm(u, v, 10, 2, 541);
      height[y * size + x] = clamp01(0.5 + a * 0.08 + b * 0.07 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.30);
    }
  }
  return height;
}

export function createProceduralPbrPack(maxAnisotropy = 4): ProceduralPbrPack {
  const asphalt = buildAsphaltFields(TEX_SIZE);
  const paving = buildPavingFields(TEX_SIZE);
  const plaster = buildPlasterFields(TEX_SIZE);
  const tiles = buildTilesFields(TEX_SIZE);
  const grass = buildGrassFields(TEX_SIZE);
  const copper = buildCopperFields(TEX_SIZE);
  const bark = buildBarkFields(TEX_SIZE);
  const rippleHeight = buildWaterRippleHeight(TEX_SIZE);

  // Byte range mapping: roughness maps multiply material.roughness (= 1.0).
  const asphaltRoughness = makeLinearDataTexture(scalarToRgba(asphalt.roughness, TEX_SIZE, 72, 242), TEX_SIZE, maxAnisotropy);
  const asphaltAo = makeLinearDataTexture(scalarToRgba(asphalt.ao, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const asphaltNormal = makeLinearDataTexture(heightToNormalRgba(asphalt.height, TEX_SIZE, 2.0), TEX_SIZE, maxAnisotropy);
  const pavingRoughness = makeLinearDataTexture(scalarToRgba(paving.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const pavingAo = makeLinearDataTexture(scalarToRgba(paving.ao, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const pavingNormal = makeLinearDataTexture(heightToNormalRgba(paving.height, TEX_SIZE, 2.4), TEX_SIZE, maxAnisotropy);
  const plasterRoughness = makeLinearDataTexture(scalarToRgba(plaster.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const plasterAo = makeLinearDataTexture(scalarToRgba(plaster.ao, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const tilesRoughness = makeLinearDataTexture(scalarToRgba(tiles.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const tilesAo = makeLinearDataTexture(scalarToRgba(tiles.ao, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const tilesNormal = makeLinearDataTexture(heightToNormalRgba(tiles.height, TEX_SIZE, 2.6), TEX_SIZE, maxAnisotropy);
  const grassNormal = makeLinearDataTexture(heightToNormalRgba(grass.height, TEX_SIZE, 0.75), TEX_SIZE, maxAnisotropy);
  const grassRoughness = makeLinearDataTexture(scalarToRgba(grass.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const copperNormal = makeLinearDataTexture(heightToNormalRgba(copper.height, TEX_SIZE, 1.8), TEX_SIZE, maxAnisotropy);
  const copperRoughness = makeLinearDataTexture(scalarToRgba(copper.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const barkRoughness = makeLinearDataTexture(scalarToRgba(bark.roughness, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const barkAo = makeLinearDataTexture(scalarToRgba(bark.ao, TEX_SIZE, 0, 255), TEX_SIZE, maxAnisotropy);
  const waterRippleNormal = makeLinearDataTexture(heightToNormalRgba(rippleHeight, TEX_SIZE, 2.8), TEX_SIZE, maxAnisotropy);

  const textures = {
    asphaltRoughness,
    asphaltAo,
    asphaltNormal,
    pavingRoughness,
    pavingAo,
    pavingNormal,
    plasterRoughness,
    plasterAo,
    tilesRoughness,
    tilesAo,
    tilesNormal,
    grassNormal,
    grassRoughness,
    copperNormal,
    copperRoughness,
    barkRoughness,
    barkAo,
    waterRippleNormal,
  };

  return {
    textures,
    dispose() {
      for (const texture of Object.values(textures)) {
        texture.dispose();
      }
    },
  };
}

function attachAo(material: THREE.MeshStandardMaterial, map: THREE.DataTexture, intensity: number) {
  // Channel 0 reuses existing TEXCOORD_0 since GLB meshes do not ship uv1.
  map.channel = 0;
  material.aoMap = map;
  material.aoMapIntensity = intensity;
}

export function enhanceCityMaterials(
  root: THREE.Object3D,
  pbr: ProceduralPbrPack,
  maxAnisotropy = 4,
): MaterialUpgradeHandle {
  const createdMaterials: THREE.Material[] = [];
  const upgradedShared = new Set<THREE.MeshStandardMaterial>();
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  function clonePhysical(
    source: THREE.MeshStandardMaterial,
    hasVertexColors: boolean,
    params: THREE.MeshPhysicalMaterialParameters,
  ): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color: source.color.clone(),
      vertexColors: hasVertexColors,
      side: source.side,
      ...params,
    });
    createdMaterials.push(mat);
    return mat;
  }

  function cloneStandard(
    source: THREE.MeshStandardMaterial,
    hasVertexColors: boolean,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: source.color.clone(),
      vertexColors: hasVertexColors,
      side: source.side,
      ...params,
    });
    createdMaterials.push(mat);
    return mat;
  }

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const rawMat = Array.isArray(object.material) ? object.material[0] : object.material;
    if (!(rawMat instanceof THREE.MeshStandardMaterial)) return;

    const hasUv = Boolean(object.geometry.attributes.uv);
    const hasVertexColors = Boolean(object.geometry.attributes.color);
    const meshName = object.name || "";
    const matName = (rawMat.name || "").toLowerCase();

    if (matName === "glass") {
      const isWarmInterior = meshName.startsWith("Balai Kota") || meshName.startsWith("Minggu Raya");
      object.material = clonePhysical(rawMat, hasVertexColors, {
        roughness: 0.08,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.98,
        envMapIntensity: 2.1,
        emissive: new THREE.Color(isWarmInterior ? 0xffa642 : 0xff9838),
        emissiveIntensity: isWarmInterior ? 0.44 : 0.20,
      });
      return;
    }

    if (matName === "paint") {
      if (meshName.startsWith("Traffic")) {
        object.material = clonePhysical(rawMat, hasVertexColors, {
          roughness: 0.24,
          metalness: 0.36,
          clearcoat: 1.0,
          clearcoatRoughness: 0.07,
          envMapIntensity: 1.45,
        });
      } else if (meshName.startsWith("Bangkal sculpture")) {
        object.material = cloneStandard(rawMat, hasVertexColors, {
          roughness: 0.24,
          metalness: 0.82,
          envMapIntensity: 1.85,
          emissive: new THREE.Color(0x5c3608),
          emissiveIntensity: 0.24,
        });
      } else if (meshName.startsWith("Street furniture") || meshName.startsWith("Murjani western fence")) {
        object.material = cloneStandard(rawMat, hasVertexColors, {
          roughness: 0.4,
          metalness: 0.45,
          envMapIntensity: 1.15,
        });
      } else if (meshName.startsWith("Roads") || meshName.startsWith("Antasari")) {
        object.material = cloneStandard(rawMat, hasVertexColors, {
          roughness: 0.62,
          metalness: 0.02,
          envMapIntensity: 0.72,
        });
      } else if (meshName.startsWith("Repair")) {
        object.material = cloneStandard(rawMat, hasVertexColors, {
          roughness: 0.68,
          metalness: 0.04,
          envMapIntensity: 0.72,
        });
      } else {
        object.material = cloneStandard(rawMat, hasVertexColors, {
          roughness: 0.68,
          metalness: 0.04,
          envMapIntensity: 0.9,
        });
      }
      return;
    }

    // Shared textured materials: upgrade once when UVs exist.
    rawMat.vertexColors = hasVertexColors;
    if (upgradedShared.has(rawMat)) return;

    if (rawMat.map) rawMat.map.anisotropy = Math.max(rawMat.map.anisotropy, aniso);
    if (rawMat.normalMap) rawMat.normalMap.anisotropy = Math.max(rawMat.normalMap.anisotropy, aniso);

    switch (matName) {
      case "asphalt":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.asphaltRoughness;
          attachAo(rawMat, pbr.textures.asphaltAo, 0.52);
          if (!rawMat.normalMap) rawMat.normalMap = pbr.textures.asphaltNormal;
          rawMat.normalScale.set(0.92, 0.92);
        }
        rawMat.envMapIntensity = 1.42;
        upgradedShared.add(rawMat);
        break;
      case "paving":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.pavingRoughness;
          attachAo(rawMat, pbr.textures.pavingAo, 0.56);
          if (!rawMat.normalMap) rawMat.normalMap = pbr.textures.pavingNormal;
          rawMat.normalScale.set(0.84, 0.84);
        }
        rawMat.envMapIntensity = 1.18;
        upgradedShared.add(rawMat);
        break;
      case "plaster":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.plasterRoughness;
          attachAo(rawMat, pbr.textures.plasterAo, 0.4);
          rawMat.normalScale.set(0.42, 0.42);
        }
        rawMat.envMapIntensity = 0.85;
        upgradedShared.add(rawMat);
        break;
      case "tiles":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.tilesRoughness;
          attachAo(rawMat, pbr.textures.tilesAo, 0.62);
          if (!rawMat.normalMap) rawMat.normalMap = pbr.textures.tilesNormal;
          rawMat.normalScale.set(0.95, 0.95);
        }
        rawMat.envMapIntensity = 1.3;
        upgradedShared.add(rawMat);
        break;
      case "grass":
        if (hasUv) {
          rawMat.normalMap = pbr.textures.grassNormal;
          rawMat.normalScale.set(0.32, 0.32);
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.grassRoughness;
        }
        rawMat.envMapIntensity = 0.68;
        upgradedShared.add(rawMat);
        break;
      case "copper":
        if (hasUv) {
          rawMat.normalMap = pbr.textures.copperNormal;
          rawMat.normalScale.set(0.58, 0.58);
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.copperRoughness;
        }
        rawMat.metalness = 0.88;
        rawMat.envMapIntensity = 1.9;
        upgradedShared.add(rawMat);
        break;
      case "bark":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.barkRoughness;
          attachAo(rawMat, pbr.textures.barkAo, 0.5);
          rawMat.normalScale.set(0.8, 0.8);
        }
        upgradedShared.add(rawMat);
        break;
      case "foliage":
        rawMat.roughness = 0.76;
        rawMat.envMapIntensity = 0.84;
        upgradedShared.add(rawMat);
        break;
      case "metal_roof":
        rawMat.metalness = 0.32;
        rawMat.roughness = 0.56;
        rawMat.envMapIntensity = 1.12;
        upgradedShared.add(rawMat);
        break;
      case "dark_shingle":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.tilesRoughness;
          attachAo(rawMat, pbr.textures.tilesAo, 0.62);
          if (!rawMat.normalMap) rawMat.normalMap = pbr.textures.tilesNormal;
          rawMat.normalScale.set(0.95, 0.95);
        }
        rawMat.envMapIntensity = 1.3;
        upgradedShared.add(rawMat);
        break;
      case "murjani_asphalt":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.asphaltRoughness;
          attachAo(rawMat, pbr.textures.asphaltAo, 0.52);
          if (!rawMat.normalMap) rawMat.normalMap = pbr.textures.asphaltNormal;
          rawMat.normalScale.set(0.92, 0.92);
        }
        rawMat.envMapIntensity = 1.42;
        upgradedShared.add(rawMat);
        break;
      case "ruko_facade":
      case "house_facade":
        if (hasUv) {
          rawMat.roughness = 1.0;
          rawMat.roughnessMap = pbr.textures.plasterRoughness;
          attachAo(rawMat, pbr.textures.plasterAo, 0.35);
        }
        rawMat.envMapIntensity = 0.85;
        upgradedShared.add(rawMat);
        break;
      case "bangkal_leaf":
        rawMat.metalness = 0.82;
        rawMat.roughness = 0.24;
        rawMat.envMapIntensity = 1.85;
        rawMat.emissive = new THREE.Color(0x5c3608);
        rawMat.emissiveIntensity = 0.24;
        upgradedShared.add(rawMat);
        break;
      case "chainlink":
        rawMat.metalness = 0.38;
        rawMat.roughness = 0.46;
        rawMat.envMapIntensity = 1.0;
        upgradedShared.add(rawMat);
        break;
      case "curb":
        rawMat.roughness = 0.78;
        rawMat.envMapIntensity = 0.7;
        upgradedShared.add(rawMat);
        break;
      case "signage":
        rawMat.roughness = 0.55;
        rawMat.envMapIntensity = 0.65;
        upgradedShared.add(rawMat);
        break;
      default:
        break;
    }

    rawMat.needsUpdate = true;
  });

  return {
    createdMaterials,
    dispose() {
      for (const material of createdMaterials) {
        material.dispose();
      }
    },
  };
}
