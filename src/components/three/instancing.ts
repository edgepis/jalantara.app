import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cameraAt } from "./route";
import { GOLDEN_HOUR_SUN_DIR } from "./sky";

export interface Placement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  colorHex?: number;
}

export interface BanjarbaruInstanceData {
  streetlamps: Placement[];
  roadStuds: Placement[];
  bollards: Placement[];
  grassTufts: Placement[];
  shrubs: Placement[];
  palms: Placement[];
  safetyCones: Placement[];
  motes: Placement[];
}

export interface InstancesHandle {
  group: THREE.Group;
  simulationGroup: THREE.Group;
  counts: Record<keyof BanjarbaruInstanceData, number>;
  update: (progress: number, time: number) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function xAntasari(z: number): number {
  return -20 + ((-177 - z) / 198) * 5;
}

// Pre-sample low-altitude camera corridor for strict lateral clearance checks.
function sampleCameraPath(): Array<{ x: number; y: number; z: number }> {
  const pts: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i <= 220; i++) {
    const p = (i / 220) * 0.88;
    const { position } = cameraAt(p);
    pts.push({ x: position.x, y: position.y, z: position.z });
  }
  return pts;
}

function hasHorizontalClearance(
  x: number,
  z: number,
  minDist: number,
  path: Array<{ x: number; y: number; z: number }>,
): boolean {
  const minSq = minDist * minDist;
  for (const pt of path) {
    if (pt.y > 18) continue;
    const dx = x - pt.x;
    const dz = z - pt.z;
    if (dx * dx + dz * dz < minSq) return false;
  }
  return true;
}

const GRASS_PALETTE = [0x6e8b52, 0x769458, 0x7f9c5d, 0x86a363, 0x67854b, 0x799658];
const SHRUB_PALETTE = [0x455f2c, 0x4e6830, 0x567134, 0x3e5628, 0x5f7637];

export function computeBanjarbaruInstances(options: { dense?: boolean } = {}): BanjarbaruInstanceData {
  const dense = options.dense ?? true;
  const rng = mulberry32(20261229);
  const path = sampleCameraPath();

  const streetlamps: Placement[] = [];
  const roadStuds: Placement[] = [];
  const bollards: Placement[] = [];
  const grassTufts: Placement[] = [];
  const shrubs: Placement[] = [];
  const palms: Placement[] = [];
  const safetyCones: Placement[] = [];
  const motes: Placement[] = [];

  // 1. Corridor Streetlamps (PJU) facing toward the carriageway.
  // Access road from Jl. A. Yani toward Taman Idaman bend (centerline x = -1).
  for (let z = -22; z >= -106; z -= 21) {
    const eastX = 5.2;
    const westX = -7.8;
    if (hasHorizontalClearance(eastX, z, 4.5, path)) {
      streetlamps.push({ x: eastX, y: 0.08, z, rotY: Math.PI, scale: 1.0 });
    }
    if (hasHorizontalClearance(westX, z, 4.5, path)) {
      streetlamps.push({ x: westX, y: 0.08, z, rotY: 0, scale: 1.0 });
    }
  }

  // Jl. Pangeran Antasari sidewalks along Lapangan Murjani & Minggu Raya.
  for (let z = -164; z >= -386; z -= 22) {
    const cx = xAntasari(z);
    const westX = cx - 6.6;
    const eastX = cx + 5.8;
    if (hasHorizontalClearance(westX, z, 4.5, path)) {
      streetlamps.push({ x: westX, y: 0.1, z, rotY: 0, scale: 1.0 });
    }
    if (hasHorizontalClearance(eastX, z, 4.5, path)) {
      streetlamps.push({ x: eastX, y: 0.1, z, rotY: Math.PI, scale: 1.0 });
    }
  }

  // Panglima Batur / Balai Kota forecourt frontage.
  for (let x = -18; x <= 72; x += 18) {
    if (hasHorizontalClearance(x, -416.5, 4.5, path)) {
      streetlamps.push({ x, y: 0.06, z: -416.5, rotY: Math.PI * 0.5, scale: 1.05 });
    }
  }

  // Tugu Nol Kilometer perimeter.
  for (const x of [-6, 11.6, 29]) {
    if (hasHorizontalClearance(x, 16.8, 4.5, path)) {
      streetlamps.push({ x, y: 0.16, z: 16.8, rotY: -Math.PI * 0.5, scale: 0.96 });
    }
    if (hasHorizontalClearance(x, 30.2, 4.5, path)) {
      streetlamps.push({ x, y: 0.16, z: 30.2, rotY: Math.PI * 0.5, scale: 0.96 });
    }
  }

  // 2. Cat's-Eye Road Studs along the bend and Antasari lane edges.
  for (let z = -112; z > -164; z -= 10.5) {
    const t = (-112 - z) / (164 - 112);
    const s = t * t * (3 - 2 * t);
    const cx = -1 + s * (xAntasari(-164) - -1);
    roadStuds.push({ x: cx - 3.3, y: 0.032, z, rotY: 0, scale: 1 });
    roadStuds.push({ x: cx + 3.3, y: 0.032, z, rotY: 0, scale: 1 });
  }
  for (let z = -164; z >= -396; z -= 11) {
    const cx = xAntasari(z);
    roadStuds.push({ x: cx - 3.3, y: 0.032, z, rotY: 0, scale: 1 });
    roadStuds.push({ x: cx + 3.3, y: 0.032, z, rotY: 0, scale: 1 });
  }

  // 3. Civic Plaza Bollards along Balai Kota forecourt (Tugu Nol Km already has baked real 9 white concrete sphere bollards).
  for (let x = -20; x <= 74; x += 5.2) {
    if (x > 21 && x < 33) continue; // Keep Balai Kota grand steps open.
    if (hasHorizontalClearance(x, -418.2, 3.6, path)) {
      bollards.push({ x, y: 0.085, z: -418.2, rotY: 0, scale: 1 });
    }
  }

  // 4. Grass Tufts strictly on Lapangan Murjani's SOUTHERN grass football pitch (never on the northern asphalt plaza!).
  const murjaniTarget = dense ? 780 : 340;
  for (let i = 0; i < murjaniTarget; i++) {
    const x = -3.2 + rng() * (50.8 - -3.2);
    const z = -258.5 + rng() * (-159.5 - -258.5);
    const scale = 0.72 + rng() * 0.72;
    grassTufts.push({
      x,
      y: 0.058,
      z,
      rotY: rng() * Math.PI * 2,
      scale,
      colorHex: GRASS_PALETTE[Math.floor(rng() * GRASS_PALETTE.length)],
    });
  }
  const parkBedsTarget = dense ? 220 : 110;
  for (let i = 0; i < parkBedsTarget; i++) {
    const inTaman = i % 2 === 0;
    const x = inTaman ? 6 + rng() * 27 : 7 + rng() * 24;
    const z = inTaman ? -53 + rng() * 41 : -112 + rng() * 52;
    if (!hasHorizontalClearance(x, z, 4.0, path)) continue;
    grassTufts.push({
      x,
      y: 0.025,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.78 + rng() * 0.65,
      colorHex: GRASS_PALETTE[Math.floor(rng() * GRASS_PALETTE.length)],
    });
  }

  // 5. Tropical Ornamental Shrubs along planters & civic edges.
  for (let z = -152; z >= -388; z -= dense ? 5.2 : 9.0) {
    const x = xAntasari(z) + 6.8 + (rng() - 0.5) * 0.6;
    if (hasHorizontalClearance(x, z, 4.2, path)) {
      shrubs.push({
        x,
        y: 0.05,
        z,
        rotY: rng() * Math.PI * 2,
        scale: 0.75 + rng() * 0.55,
        colorHex: SHRUB_PALETTE[Math.floor(rng() * SHRUB_PALETTE.length)],
      });
    }
  }
  // Tugu plaza beds.
  for (let x = -7.5; x <= 30.5; x += dense ? 3.8 : 6.0) {
    if (Math.abs(x - 11.6) < 4.8) continue;
    shrubs.push({
      x,
      y: 0.16,
      z: 27.6 + (rng() - 0.5) * 0.5,
      rotY: rng() * Math.PI * 2,
      scale: 0.7 + rng() * 0.45,
      colorHex: SHRUB_PALETTE[Math.floor(rng() * SHRUB_PALETTE.length)],
    });
  }
  // Taman Idaman & Minggu Raya garden clusters.
  const gardenShrubs = dense ? 46 : 24;
  for (let i = 0; i < gardenShrubs; i++) {
    const inTaman = i % 2 === 0;
    const x = inTaman ? 10 + rng() * 23 : 9 + rng() * 22;
    const z = inTaman ? -50 + rng() * 34 : -110 + rng() * 48;
    if (!hasHorizontalClearance(x, z, 4.8, path)) continue;
    shrubs.push({
      x,
      y: 0.03,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.8 + rng() * 0.6,
      colorHex: SHRUB_PALETTE[Math.floor(rng() * SHRUB_PALETTE.length)],
    });
  }
  // Balai Kota forecourt wing planters.
  for (const x of [-18, -12, -5, 58, 65, 72]) {
    for (const z of [-429.5, -422.5]) {
      if (!hasHorizontalClearance(x, z, 5.0, path)) continue;
      shrubs.push({
        x: x + (rng() - 0.5) * 0.8,
        y: 0.085,
        z,
        rotY: rng() * Math.PI * 2,
        scale: 0.85 + rng() * 0.45,
        colorHex: SHRUB_PALETTE[Math.floor(rng() * SHRUB_PALETTE.length)],
      });
    }
  }

  // 6. Procedural Tropical Royal Palms framing key landmarks.
  const palmCandidates: Array<[number, number, number]> = [
    // Tugu Nol Kilometer flanks.
    [-12.5, 0.05, 19.5],
    [-12.0, 0.05, 29.0],
    [35.2, 0.05, 19.5],
    [35.6, 0.05, 29.0],
    // Taman Idaman east edge.
    [31.0, 0.02, -16.0],
    [33.5, 0.02, -26.5],
    [31.5, 0.02, -37.5],
    [33.8, 0.02, -48.5],
    [28.5, 0.02, -62.0],
    [31.0, 0.02, -76.0],
    [29.5, 0.02, -94.0],
    // Lapangan Murjani corners.
    [-1.2, 0.02, -158.0],
    [49.5, 0.02, -158.0],
    [49.5, 0.02, -268.0],
    [-1.0, 0.02, -379.0],
    [49.5, 0.02, -379.0],
    // Balai Kota forecourt flanks.
    [-16.0, 0.085, -424.0],
    [-8.0, 0.085, -424.0],
    [62.0, 0.085, -424.0],
    [70.0, 0.085, -424.0],
  ];
  for (const [x, y, z] of palmCandidates) {
    if (!hasHorizontalClearance(x, z, 6.0, path)) continue;
    palms.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.88 + rng() * 0.28,
    });
  }

  // 7. Safety Cones around the simulated damage / repair zone (outside camera line).
  const conePositions: Array<[number, number]> = [
    [-12.2, -305.5],
    [-11.8, -307.1],
    [-12.2, -308.6],
    [-11.8, -335.8],
    [-11.8, -340.0],
    [-11.8, -344.2],
  ];
  for (const [x, z] of conePositions) {
    if (hasHorizontalClearance(x, z, 3.3, path)) {
      safetyCones.push({ x, y: 0.03, z, rotY: 0, scale: 1 });
    }
  }

  // 8. Floating Golden-Hour Atmospheric Motes hovering gently along the street corridor.
  const moteCount = dense ? 140 : 54;
  for (let i = 0; i < moteCount; i++) {
    const z = -20 - rng() * 390;
    const baseCx = z > -130 ? -1 : xAntasari(Math.max(-390, Math.min(-160, z)));
    const x = baseCx + (rng() - 0.5) * 20;
    const y = 1.5 + rng() * 7.2;
    // Keep floating motes away from the camera lens so none render as large bokeh blobs.
    if (!hasHorizontalClearance(x, z, 2.8, path)) continue;
    motes.push({
      x,
      y,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.65 + rng() * 0.85,
    });
  }

  return {
    streetlamps,
    roadStuds,
    bollards,
    grassTufts,
    shrubs,
    palms,
    safetyCones,
    motes,
  };
}

function buildCrossTuftGeometry(): THREE.BufferGeometry {
  // Build a cluster of 5 tapered curved grass blades (no rectangular card edges).
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;
  const bladeCount = 5;

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2 + (i % 2) * 0.35;
    const lean = 0.08 + (i % 3) * 0.045;
    const height = 0.16 + (i % 3) * 0.05;
    const halfBase = 0.032;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const sideX = -sin;
    const sideZ = cos;
    const baseX = cos * 0.06;
    const baseZ = sin * 0.06;

    // 3 vertices per blade: base-left, base-right, curved tip.
    positions.push(
      baseX - sideX * halfBase, 0, baseZ - sideZ * halfBase,
      baseX + sideX * halfBase, 0, baseZ + sideZ * halfBase,
      baseX + cos * lean, height, baseZ + sin * lean,
    );
    // Point normals predominantly upward so blades blend cleanly into the lawn turf.
    normals.push(
      0, 1, 0,
      0, 1, 0,
      cos * 0.18, 0.98, sin * 0.18,
    );
    indices.push(vertOffset, vertOffset + 1, vertOffset + 2);
    vertOffset += 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function buildShrubGeometry(): THREE.BufferGeometry {
  // Multi-lobe faceted organic tropical foliage cluster (avoids smooth balloon look).
  const rng = mulberry32(99173);
  const lobes: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number]> = [
    [0, 0.38, 0, 0.44],
    [0.32, 0.28, 0.16, 0.32],
    [-0.3, 0.3, -0.18, 0.33],
    [0.08, 0.26, -0.3, 0.28],
    [-0.14, 0.28, 0.28, 0.27],
    [0.2, 0.52, -0.06, 0.24],
    [-0.16, 0.49, 0.1, 0.22],
  ];
  for (const [x, y, z, r] of specs) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const wave = 0.88 + 0.24 * (0.5 + 0.5 * Math.sin(px * 9.3 + pz * 7.1 + py * 5.7));
      const jitter = 0.94 + (rng() - 0.5) * 0.1;
      pos.setXYZ(i, px * wave * jitter * 1.1, Math.max(-0.22, py * wave * 0.82), pz * wave * jitter * 1.06);
    }
    g.translate(x, y, z);
    g.computeVertexNormals();
    lobes.push(g);
  }
  const merged = mergeGeometries(lobes, false);
  for (const g of lobes) g.dispose();
  if (!merged) throw new Error("Failed to build shrub geometry");
  return merged;
}

function buildPalmTrunkGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 2.8, 0.08),
    new THREE.Vector3(0.32, 5.8, 0.18),
    new THREE.Vector3(0.24, 8.6, 0.12),
    new THREE.Vector3(0.1, 10.6, 0.04),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 12, 0.21, 7, false);
  // Subtle natural taper from base to crown.
  const pos = trunk.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / 10.6));
    const center = curve.getPoint(t);
    const taper = 1.25 - 0.58 * t;
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * taper,
      y,
      center.z + (pos.getZ(i) - center.z) * taper,
    );
  }
  trunk.computeVertexNormals();
  return trunk;
}

function buildPalmCrownGeometry(): THREE.BufferGeometry {
  // Build 9 layered arched pinnate fronds with ribbed leaf serration.
  const fronds: THREE.BufferGeometry[] = [];
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const isUpper = i % 3 === 0;
    const length = isUpper ? 3.5 : 4.25;
    const archGain = isUpper ? 1.55 : 1.0;
    const droop = isUpper ? 1.05 : 1.75;
    const g = new THREE.PlaneGeometry(1.12, length, 4, 8);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v) + length * 0.5;
      const t = py / length;
      const envelope = Math.sin(Math.pow(Math.max(0.03, Math.min(0.99, t)), 0.82) * Math.PI);
      const serration = 1 - 0.14 * Math.abs(Math.sin(t * Math.PI * 10));
      const vFold = Math.abs(px) * -0.22; // Slight natural V-fold down the midrib
      const archY = Math.sin(t * Math.PI * 0.84) * archGain - t * t * droop + vFold;
      pos.setXYZ(v, px * envelope * serration, archY, py);
    }
    g.rotateY(angle);
    g.translate(0.1, 10.58, 0.04);
    g.computeVertexNormals();
    const normals = g.attributes.normal;
    for (let v = 0; v < normals.count; v++) {
      const nx = normals.getX(v);
      const ny = Math.abs(normals.getY(v)) * 0.72 + 0.38;
      const nz = normals.getZ(v);
      const inv = 1 / Math.hypot(nx, ny, nz);
      normals.setXYZ(v, nx * inv, ny * inv, nz * inv);
    }
    fronds.push(g);
  }
  const merged = mergeGeometries(fronds, false);
  for (const g of fronds) g.dispose();
  if (!merged) throw new Error("Failed to build palm crown geometry");
  return merged;
}

function populateInstanced(
  mesh: THREE.InstancedMesh,
  items: Placement[],
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0,
  useColors = false,
) {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.setScalar(p.scale);
    if (offsetX !== 0 || offsetY !== 0 || offsetZ !== 0) {
      const localOffset = new THREE.Vector3(offsetX, offsetY, offsetZ)
        .multiplyScalar(p.scale)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.rotY);
      dummy.position.add(localOffset);
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (useColors && p.colorHex !== undefined) {
      color.setHex(p.colorHex);
      mesh.setColorAt(i, color);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (useColors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}

export function createBanjarbaruInstances(options: { dense: boolean }): InstancesHandle {
  const data = computeBanjarbaruInstances(options);
  const group = new THREE.Group();
  group.name = "ProceduralBanjarbaruInstances";
  const simulationGroup = new THREE.Group();
  simulationGroup.name = "SimulationAccents";
  group.add(simulationGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared materials.
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x26312e, roughness: 0.42, metalness: 0.72 }),
  );
  const aluminumMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.34, metalness: 0.8 }),
  );
  const lampLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe8b0,
      emissive: new THREE.Color(0xffb94d),
      emissiveIntensity: 3.05,
      roughness: 0.2,
      toneMapped: false,
    }),
  );
  const studGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd98a,
      emissive: new THREE.Color(0xffb830),
      emissiveIntensity: 2.65,
      roughness: 0.2,
      toneMapped: false,
    }),
  );
  const bollardGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe6a6,
      emissive: new THREE.Color(0xffc64a),
      emissiveIntensity: 2.75,
      roughness: 0.22,
      toneMapped: false,
    }),
  );
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
  );
  const shrubMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
      flatShading: true,
    }),
  );
  const palmTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b5d4f,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  const palmFrondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b6a32,
      roughness: 0.78,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
  );

  // 1. Streetlamps (pole + arm + HDR glowing lantern lens).
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 8));
  poleGeo.translate(0, 3.6, 0);
  const armGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.1, 0.12));
  armGeo.rotateZ(0.14);
  const lensGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.1, 0.26));

  const poles = new THREE.InstancedMesh(poleGeo, darkMetalMat, data.streetlamps.length);
  poles.castShadow = true;
  poles.receiveShadow = true;
  populateInstanced(poles, data.streetlamps);

  const arms = new THREE.InstancedMesh(armGeo, darkMetalMat, data.streetlamps.length);
  arms.castShadow = true;
  populateInstanced(arms, data.streetlamps, 0.82, 7.22, 0);

  const lenses = new THREE.InstancedMesh(lensGeo, lampLensMat, data.streetlamps.length);
  populateInstanced(lenses, data.streetlamps, 1.48, 7.26, 0);

  // Soft dusk-activated volumetric amber light cones beneath each streetlamp lantern.
  const coneShaderVert = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;
    void main() {
      #ifdef USE_INSTANCING
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 worldN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
      #else
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec3 worldN = normalize(mat3(modelMatrix) * normal);
      #endif
      vUv = uv;
      vWorldNormal = worldN;
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;
  const coneShaderFrag = /* glsl */ `
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uFade;
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;
    void main() {
      float vert = pow(clamp(vUv.y, 0.0, 1.0), 1.65) * smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
      float edge = pow(abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.85);
      float alpha = vert * edge * uOpacity * uFade;
      if (alpha < 0.002) discard;
      gl_FragColor = vec4(uColor * alpha, 1.0);
    }
  `;
  const lampConeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffb454) },
        uOpacity: { value: 0.13 },
        uFade: { value: 1.0 },
      },
      vertexShader: coneShaderVert,
      fragmentShader: coneShaderFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const lampConeGeo = trackGeo(new THREE.CylinderGeometry(0.18, 2.35, 6.9, 14, 1, true));
  const lampCones = new THREE.InstancedMesh(lampConeGeo, lampConeMat, data.streetlamps.length);
  populateInstanced(lampCones, data.streetlamps, 1.48, 3.75, 0);

  group.add(poles, arms, lenses, lampCones);

  // 2. Cat's-Eye Road Studs.
  const studBodyGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.028, 0.22));
  const studGlowGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.016, 0.05));
  const studBodies = new THREE.InstancedMesh(studBodyGeo, aluminumMat, data.roadStuds.length);
  const studGlows = new THREE.InstancedMesh(studGlowGeo, studGlowMat, data.roadStuds.length);
  populateInstanced(studBodies, data.roadStuds);
  populateInstanced(studGlows, data.roadStuds, 0, 0.014, 0.07);
  group.add(studBodies, studGlows);

  // 3. Civic Plaza Bollards.
  const bollardBodyGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.86, 10));
  bollardBodyGeo.translate(0, 0.43, 0);
  const bollardCollarGeo = trackGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.1, 10));
  const bollardBodies = new THREE.InstancedMesh(bollardBodyGeo, darkMetalMat, data.bollards.length);
  bollardBodies.castShadow = true;
  bollardBodies.receiveShadow = true;
  const bollardCollars = new THREE.InstancedMesh(bollardCollarGeo, bollardGlowMat, data.bollards.length);
  populateInstanced(bollardBodies, data.bollards);
  populateInstanced(bollardCollars, data.bollards, 0, 0.72, 0);
  group.add(bollardBodies, bollardCollars);

  // 4. Grass Tufts.
  const tuftGeo = trackGeo(buildCrossTuftGeometry());
  const tufts = new THREE.InstancedMesh(tuftGeo, grassMat, data.grassTufts.length);
  tufts.castShadow = false;
  tufts.receiveShadow = true;
  populateInstanced(tufts, data.grassTufts, 0, 0, 0, true);
  group.add(tufts);

  // 5. Ornamental Shrubs.
  const shrubGeo = trackGeo(buildShrubGeometry());
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, data.shrubs.length);
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;
  populateInstanced(shrubs, data.shrubs, 0, 0, 0, true);
  group.add(shrubs);

  // 6. Procedural Tropical Royal Palms.
  const trunkGeo = trackGeo(buildPalmTrunkGeometry());
  const crownGeo = trackGeo(buildPalmCrownGeometry());
  const palmTrunks = new THREE.InstancedMesh(trunkGeo, palmTrunkMat, data.palms.length);
  palmTrunks.castShadow = true;
  palmTrunks.receiveShadow = true;
  const palmCrowns = new THREE.InstancedMesh(crownGeo, palmFrondMat, data.palms.length);
  palmCrowns.castShadow = true;
  palmCrowns.receiveShadow = true;
  populateInstanced(palmTrunks, data.palms);
  populateInstanced(palmCrowns, data.palms);
  group.add(palmTrunks, palmCrowns);

  // 7. Landmark Emissive Accents (Tugu Nol Kilometer & Balai Kota portico).
  const tuguGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffdf90,
      emissive: new THREE.Color(0xffba3b),
      emissiveIntensity: 2.75,
      roughness: 0.25,
      toneMapped: false,
    }),
  );
  const tuguRingGeo = trackGeo(new THREE.RingGeometry(1.38, 1.52, 48));
  tuguRingGeo.rotateX(-Math.PI / 2);
  const tuguRing = new THREE.Mesh(tuguRingGeo, tuguGlowMat);
  // Centered on Tugu Nol Kilometer's stepped circular dark-stone medallion (6.2, 21.8).
  tuguRing.position.set(6.2, 0.62, 21.8);
  group.add(tuguRing);

  const pillarGlowGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12));
  const pillarUplights = new THREE.InstancedMesh(pillarGlowGeo, tuguGlowMat, 8);
  const uplightDummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const x = -4.5 + t * 28.0;
    const z = 25.0 - Math.sin(t * Math.PI) * 2.4;
    uplightDummy.position.set(x, 0.74, z);
    uplightDummy.updateMatrix();
    pillarUplights.setMatrixAt(i, uplightDummy.matrix);
  }
  pillarUplights.instanceMatrix.needsUpdate = true;
  group.add(pillarUplights);

  // Subtle LED floodlight accents on the 4 Murjani 17m T-head high-mast towers.
  const floodGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.62, 2.9));
  const floodMasts = new THREE.InstancedMesh(floodGeo, lampLensMat, 4);
  const floodPositions: Array<[number, number, number]> = [
    [-9.0, 17.45, -268.0],
    [-8.6, 17.45, -372.0],
    [56.4, 17.45, -268.0],
    [57.0, 17.45, -372.0],
  ];
  for (let i = 0; i < floodPositions.length; i++) {
    const [fx, fy, fz] = floodPositions[i];
    uplightDummy.position.set(fx, fy, fz);
    uplightDummy.updateMatrix();
    floodMasts.setMatrixAt(i, uplightDummy.matrix);
  }
  floodMasts.instanceMatrix.needsUpdate = true;

  // Volumetric floodlight cones beneath the 4 Murjani 17m high-mast towers.
  const floodConeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffb95e) },
        uOpacity: { value: 0.11 },
        uFade: { value: 1.0 },
      },
      vertexShader: coneShaderVert,
      fragmentShader: coneShaderFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const floodConeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 7.5, 16.5, 16, 1, true));
  const floodCones = new THREE.InstancedMesh(floodConeGeo, floodConeMat, 4);
  for (let i = 0; i < floodPositions.length; i++) {
    const [fx, fy, fz] = floodPositions[i];
    const inwardX = fx < 24 ? 1.8 : -1.8;
    uplightDummy.position.set(fx + inwardX, fy - 8.2, fz);
    uplightDummy.rotation.set(0, 0, fx < 24 ? 0.18 : -0.18);
    uplightDummy.scale.setScalar(1);
    uplightDummy.updateMatrix();
    floodCones.setMatrixAt(i, uplightDummy.matrix);
  }
  floodCones.instanceMatrix.needsUpdate = true;
  group.add(floodMasts, floodCones);

  const balaiGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe8b0,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 2.75,
      roughness: 0.25,
      toneMapped: false,
    }),
  );
  const balaiStripUpperGeo = trackGeo(new THREE.BoxGeometry(26, 0.18, 0.22));
  const balaiUpper = new THREE.Mesh(balaiStripUpperGeo, balaiGlowMat);
  balaiUpper.position.set(27, 12.65, -434.05);
  const balaiStripLowerGeo = trackGeo(new THREE.BoxGeometry(24, 0.14, 0.22));
  const balaiLower = new THREE.Mesh(balaiStripLowerGeo, balaiGlowMat);
  balaiLower.position.set(27, 2.9, -434.05);
  group.add(balaiUpper, balaiLower);

  // 8. Titik Laporan Simulation Group (faded & hidden before top-down map transition).
  const simInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffc61a,
      emissive: new THREE.Color(0xffb414),
      emissiveIntensity: 1.95,
      roughness: 0.25,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  const simOuterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffcf40,
      emissive: new THREE.Color(0xffbc1f),
      emissiveIntensity: 1.8,
      roughness: 0.25,
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  const simInnerGeo = trackGeo(new THREE.RingGeometry(1.48, 1.58, 64));
  simInnerGeo.rotateX(-Math.PI / 2);
  const simInnerRing = new THREE.Mesh(simInnerGeo, simInnerMat);
  simInnerRing.position.set(-14.87, 0.046, -308.4);

  const simOuterGeo = trackGeo(new THREE.RingGeometry(1.88, 1.96, 64));
  simOuterGeo.rotateX(-Math.PI / 2);
  const simOuterRing = new THREE.Mesh(simOuterGeo, simOuterMat);
  simOuterRing.position.set(-14.87, 0.047, -308.4);
  simulationGroup.add(simInnerRing, simOuterRing);

  const coneBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xea5514,
      roughness: 0.56,
      metalness: 0.05,
      transparent: true,
      opacity: 1,
    }),
  );
  const coneStrobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffcc48,
      emissive: new THREE.Color(0xff9e18),
      emissiveIntensity: 1.85,
      roughness: 0.25,
      transparent: true,
      opacity: 1,
      toneMapped: false,
    }),
  );
  const coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.21, 0.7, 12));
  coneBodyGeo.translate(0, 0.35, 0);
  const coneCapGeo = trackGeo(new THREE.SphereGeometry(0.058, 10, 8));
  const coneBodies = new THREE.InstancedMesh(coneBodyGeo, coneBodyMat, data.safetyCones.length);
  coneBodies.castShadow = true;
  const coneCaps = new THREE.InstancedMesh(coneCapGeo, coneStrobeMat, data.safetyCones.length);
  populateInstanced(coneBodies, data.safetyCones);
  populateInstanced(coneCaps, data.safetyCones, 0, 0.73, 0);
  simulationGroup.add(coneBodies, coneCaps);

  // 9. Floating Golden-Hour Atmospheric Motes.
  const moteGeo = trackGeo(new THREE.SphereGeometry(0.032, 6, 5));
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd17a,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, data.motes.length);
  populateInstanced(motesMesh, data.motes);
  group.add(motesMesh);

  // 10. Volumetric Golden-Hour Sun Shafts (soft diagonal god-ray curtains aligned to sun direction).
  const sunShaftMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffb862) },
        uTime: { value: 0 },
        uFade: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        varying float vDist;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec3 toCam = cameraPosition - worldPos.xyz;
          vDist = length(toCam);
          vViewDir = toCam / max(vDist, 0.001);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uFade;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        varying float vDist;
        void main() {
          float sx = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
          float sy = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
          float mask = pow(max(sx, 0.0), 2.2) * pow(max(sy, 0.0), 1.6);
          float shimmer = 0.68 + 0.32 * sin(vUv.x * 22.0 + uTime * 0.25) * cos(vUv.x * 9.0 - uTime * 0.18);
          float facing = pow(abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 0.85);
          float distFade = smoothstep(8.0, 26.0, vDist);
          float alpha = mask * shimmer * facing * distFade * uFade * 0.095;
          if (alpha < 0.0015) discard;
          gl_FragColor = vec4(uColor * alpha, 1.0);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const sunShaftsGroup = new THREE.Group();
  sunShaftsGroup.name = "GoldenHourSunShafts";
  const shaftSpecs: Array<[number, number, number, number, number]> = [
    [10, 14, -46, 22, 68],
    [4, 15, -96, 24, 72],
    [-4, 13, -158, 22, 66],
    [14, 15, -214, 28, 76],
    [10, 16, -278, 30, 80],
    [18, 15, -342, 26, 74],
    [26, 17, -412, 34, 82],
  ];
  const shaftUp = GOLDEN_HOUR_SUN_DIR.clone().normalize();
  const shaftRefForward = new THREE.Vector3(0, 0, 1);
  const shaftRight = new THREE.Vector3().crossVectors(shaftUp, shaftRefForward).normalize();
  const shaftForward = new THREE.Vector3().crossVectors(shaftRight, shaftUp).normalize();
  const shaftBasis = new THREE.Matrix4().makeBasis(shaftRight, shaftUp, shaftForward);
  const shaftQuat = new THREE.Quaternion().setFromRotationMatrix(shaftBasis);

  for (const [sx, sy, sz, width, length] of shaftSpecs) {
    const geo = trackGeo(new THREE.PlaneGeometry(width, length));
    const mesh = new THREE.Mesh(geo, sunShaftMat);
    mesh.position.set(sx, sy, sz);
    mesh.quaternion.copy(shaftQuat);
    mesh.renderOrder = 3;
    sunShaftsGroup.add(mesh);
  }
  group.add(sunShaftsGroup);

  const moteDummy = new THREE.Object3D();
  const palmDummy = new THREE.Object3D();

  function update(progress: number, time: number) {
    // Pulse and fade the simulation markers cleanly before the top-down map handoff.
    const simFade = 1 - THREE.MathUtils.smoothstep(progress, 0.83, 0.91);
    simulationGroup.visible = progress < 0.91;
    if (simulationGroup.visible) {
      const pulse = 2.1 + 0.35 * Math.sin(time * 2.6);
      simInnerMat.emissiveIntensity = pulse * simFade;
      simInnerMat.opacity = 0.9 * simFade;
      simOuterMat.emissiveIntensity = (pulse * 0.92) * simFade;
      simOuterMat.opacity = (0.34 + 0.32 * (0.5 + 0.5 * Math.sin(time * 2.6 - 0.8))) * simFade;
      const ringScale = 1 + 0.14 * (0.5 + 0.5 * Math.sin(time * 2.6));
      simOuterRing.scale.set(ringScale, 1, ringScale);
      coneBodyMat.opacity = simFade;
      coneStrobeMat.emissiveIntensity = (2.05 + 0.45 * (0.5 + 0.5 * Math.sin(time * 4.2))) * simFade;
      coneStrobeMat.opacity = simFade;
    }

    // Subtle golden-hour breathing on landmark lights and streetlamps.
    lampLensMat.emissiveIntensity = 3.25 + 0.18 * Math.sin(time * 1.4);
    tuguGlowMat.emissiveIntensity = 3.0 + 0.2 * Math.sin(time * 1.8);

    const camY = cameraAt(progress).position.y;

    // Fade volumetric lamp cones & sun shafts cleanly before top-down map handoff.
    const volFade = 1 - THREE.MathUtils.smoothstep(camY, 18, 34);
    lampCones.visible = volFade > 0.01;
    floodCones.visible = volFade > 0.01;
    sunShaftsGroup.visible = volFade > 0.01;
    if (volFade > 0.01) {
      lampConeMat.uniforms.uFade.value = volFade;
      floodConeMat.uniforms.uFade.value = volFade;
      sunShaftMat.uniforms.uFade.value = volFade;
      sunShaftMat.uniforms.uTime.value = time;
    }

    // Gentle tropical afternoon breeze on royal palm crowns.
    if (camY < 45) {
      for (let i = 0; i < data.palms.length; i++) {
        const p = data.palms[i];
        palmDummy.position.set(p.x, p.y, p.z);
        palmDummy.rotation.set(
          Math.cos(time * 0.92 + i * 1.3) * 0.018,
          p.rotY,
          Math.sin(time * 1.15 + i * 0.9) * 0.025,
        );
        palmDummy.scale.setScalar(p.scale);
        palmDummy.updateMatrix();
        palmCrowns.setMatrixAt(i, palmDummy.matrix);
      }
      palmCrowns.instanceMatrix.needsUpdate = true;
    }

    // Drift golden-hour dust motes gently and fade them out when climbing above street level.
    const moteFade = 1 - THREE.MathUtils.smoothstep(camY, 12, 22);
    motesMesh.visible = moteFade > 0.01;
    if (motesMesh.visible) {
      moteMat.opacity = (0.36 + 0.06 * Math.sin(time * 0.9)) * moteFade;
      for (let i = 0; i < data.motes.length; i++) {
        const m = data.motes[i];
        const phase = m.rotY;
        moteDummy.position.set(
          m.x + Math.sin(time * 0.35 + phase) * 0.55,
          m.y + Math.sin(time * 0.5 + phase * 1.7) * 0.28,
          m.z + Math.cos(time * 0.3 + phase * 0.9) * 0.55,
        );
        moteDummy.scale.setScalar(m.scale * (0.9 + 0.14 * Math.sin(time * 1.8 + phase * 2.1)));
        moteDummy.updateMatrix();
        motesMesh.setMatrixAt(i, moteDummy.matrix);
      }
      motesMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  }

  return {
    group,
    simulationGroup,
    counts: {
      streetlamps: data.streetlamps.length,
      roadStuds: data.roadStuds.length,
      bollards: data.bollards.length,
      grassTufts: data.grassTufts.length,
      shrubs: data.shrubs.length,
      palms: data.palms.length,
      safetyCones: data.safetyCones.length,
      motes: data.motes.length,
    },
    update,
    dispose,
  };
}
