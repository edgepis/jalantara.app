import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { computeBanjarbaruInstances } from "../src/components/three/instancing";
import { cinematicEase, dampProgress, dynamicFov, flightDuration } from "../src/components/three/motion";
import { createProceduralPbrPack } from "../src/components/three/pbrTextures";
import { colorGradeAt } from "../src/components/three/postprocessing";
import { cameraAt } from "../src/components/three/route";
import { createGoldenHourSky, GOLDEN_HOUR_SUN_DIR, sampleGoldenHourSky } from "../src/components/three/sky";

function hasVariance(data: Uint8Array): boolean {
  const first = data[0];
  for (let i = 4; i < data.length; i += 4) {
    if (data[i] !== first) return true;
  }
  return false;
}

test("procedural PBR pack generates deterministic linear seamless 256x256 textures", () => {
  const packA = createProceduralPbrPack(4);
  const packB = createProceduralPbrPack(4);

  const keys = Object.keys(packA.textures) as Array<keyof typeof packA.textures>;
  assert.ok(keys.length >= 18, `expected >= 18 PBR textures, got ${keys.length}`);
  assert.ok(keys.includes("asphaltNormal"));
  assert.ok(keys.includes("pavingNormal"));
  assert.ok(keys.includes("tilesNormal"));

  for (const key of keys) {
    const texA = packA.textures[key];
    const texB = packB.textures[key];
    const imgA = texA.image as { width: number; height: number; data: Uint8Array };
    const imgB = texB.image as { width: number; height: number; data: Uint8Array };

    assert.equal(imgA.width, 256, `${key} width`);
    assert.equal(imgA.height, 256, `${key} height`);
    assert.equal(texA.colorSpace, THREE.NoColorSpace, `${key} linear colorSpace`);
    assert.equal(texA.wrapS, THREE.RepeatWrapping, `${key} wrapS`);
    assert.equal(texA.wrapT, THREE.RepeatWrapping, `${key} wrapT`);
    assert.ok(hasVariance(imgA.data), `${key} must not be uniform`);
    assert.deepEqual(imgA.data, imgB.data, `${key} must be deterministic`);

    if (key.endsWith("Ao")) {
      assert.equal(texA.channel, 0, `${key} AO channel`);
    }
  }

  packA.dispose();
  packB.dispose();
});

test("procedural instances are deterministic, dense scales properly, and clear the camera corridor", () => {
  const denseA = computeBanjarbaruInstances({ dense: true });
  const denseB = computeBanjarbaruInstances({ dense: true });
  const compact = computeBanjarbaruInstances({ dense: false });

  assert.deepEqual(denseA, denseB);
  assert.ok(denseA.streetlamps.length >= 20);
  assert.ok(denseA.roadStuds.length >= 40);
  assert.ok(denseA.bollards.length >= 12);
  assert.ok(denseA.grassTufts.length > compact.grassTufts.length);
  assert.ok(denseA.shrubs.length > compact.shrubs.length);
  assert.ok(denseA.palms.length >= 16);
  assert.ok(denseA.safetyCones.length >= 4);
  assert.ok(denseA.motes.length > compact.motes.length);

  for (const stud of denseA.roadStuds) {
    assert.ok(stud.y >= 0.02 && stud.y <= 0.05, `road stud y out of range: ${stud.y}`);
  }

  for (const tuft of denseA.grassTufts) {
    const onNorthPlaza =
      tuft.x >= -8 && tuft.x <= 56 && tuft.z >= -396 && tuft.z <= -260;
    assert.ok(
      !onNorthPlaza,
      `grass tuft must not spawn on Murjani northern asphalt plaza: (${tuft.x.toFixed(1)}, ${tuft.z.toFixed(1)})`,
    );
  }

  const cameraPts: Array<{ x: number; y: number; z: number }> = [];
  for (let p = 0; p <= 0.8801; p += 0.005) {
    const { position } = cameraAt(p);
    if (position.y <= 18) {
      cameraPts.push({ x: position.x, y: position.y, z: position.z });
    }
  }

  const obstacles = [
    ...denseA.streetlamps.map((p) => ({ kind: "streetlamp", ...p })),
    ...denseA.palms.map((p) => ({ kind: "palm", ...p })),
    ...denseA.bollards.map((p) => ({ kind: "bollard", ...p })),
    ...denseA.safetyCones.map((p) => ({ kind: "cone", ...p })),
  ];

  for (const item of obstacles) {
    let minDist = Infinity;
    for (const cam of cameraPts) {
      const dist = Math.hypot(item.x - cam.x, item.z - cam.z);
      if (dist < minDist) minDist = dist;
    }
    assert.ok(
      minDist >= 3.2,
      `${item.kind} at (${item.x.toFixed(1)}, ${item.z.toFixed(1)}) too close to camera: ${minDist.toFixed(2)}m`,
    );
  }
});

test("color grading parameters are bounded and relax for the top-down map handoff", () => {
  for (const p of [-0.1, 0, 0.25, 0.5, 0.75, 0.9, 1, 1.1]) {
    const g = colorGradeAt(p);
    for (const [k, v] of Object.entries(g)) {
      assert.ok(Number.isFinite(v), `${k} finite at ${p}`);
    }
    assert.ok(g.exposure >= 0.9 && g.exposure <= 1.2);
    assert.ok(g.contrast >= 1.0 && g.contrast <= 1.2);
    assert.ok(g.vignette >= 0 && g.vignette <= 0.4);
    assert.ok(g.bloomStrength >= 0.1 && g.bloomStrength <= 0.6);
  }

  const street = colorGradeAt(0.5);
  const topDown = colorGradeAt(1);
  assert.ok(topDown.vignette < street.vignette);
  assert.ok(topDown.bloomStrength < street.bloomStrength);
});

test("cinematicEase is clamped, exact at endpoints, symmetric, and strictly increasing", () => {
  assert.equal(cinematicEase(-0.5), 0);
  assert.equal(cinematicEase(0), 0);
  assert.equal(cinematicEase(1), 1);
  assert.equal(cinematicEase(1.4), 1);
  assert.ok(Math.abs(cinematicEase(0.5) - 0.5) < 1e-6);

  let prev = -1;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const v = cinematicEase(t);
    assert.ok(v > prev, `cinematicEase must increase at t=${t}: ${v} <= ${prev}`);
    assert.ok(Math.abs(v + cinematicEase(1 - t) - 1) < 1e-6, `symmetry at t=${t}`);
    prev = v;
  }
});

test("flightDuration returns 0 for noop moves and scales smoothly inside [1.5, 3.9]", () => {
  assert.equal(flightDuration(0.43, 0.43), 0);
  assert.equal(flightDuration(0.5, 0.50005), 0);

  const shortHop = flightDuration(0, 0.05);
  const mediumHop = flightDuration(0, 0.43);
  const fullHop = flightDuration(0, 1);

  assert.ok(shortHop >= 1.5 && shortHop <= 3.9);
  assert.ok(mediumHop > shortHop && mediumHop < fullHop);
  assert.ok(fullHop >= 1.5 && fullHop <= 3.9);
  assert.equal(flightDuration(0.85, 0.18), flightDuration(0.18, 0.85));
});

test("dampProgress converges monotonically without overshoot and snaps when settled", () => {
  assert.equal(dampProgress(0.43, 0.43005, 0.016), 0.43005);

  let current = 0;
  const target = 0.66;
  for (let i = 0; i < 120; i++) {
    const next = dampProgress(current, target, 1 / 60, 7.5);
    assert.ok(next >= current && next <= target, `monotonic no-overshoot at frame ${i}: ${next}`);
    current = next;
  }
  assert.equal(current, target);

  // dt clamped to 0.1s so tab resume never teleports in one step.
  const hugeDt = dampProgress(0, 1, 5.0, 7.5);
  const clampedDt = dampProgress(0, 1, 0.1, 7.5);
  assert.equal(hugeDt, clampedDt);
  assert.ok(hugeDt < 1);
});

test("dynamicFov increases with speed magnitude and caps at +2.6 degrees", () => {
  assert.equal(dynamicFov(57, 0), 57);
  assert.equal(dynamicFov(57, -0.1), dynamicFov(57, 0.1));
  assert.ok(dynamicFov(57, 0.1) > 57);
  assert.equal(dynamicFov(57, 5), 59.6);
  assert.equal(dynamicFov(72, -10), 74.6);
});

test("golden-hour HDR sky is deterministic, warm at horizon, cool at zenith, and peaks at sun", () => {
  const [sunR, sunG, sunB] = sampleGoldenHourSky(
    GOLDEN_HOUR_SUN_DIR.x,
    GOLDEN_HOUR_SUN_DIR.y,
    GOLDEN_HOUR_SUN_DIR.z,
  );
  assert.ok(sunR > 2.5, `sun disk HDR radiance expected > 2.5, got ${sunR}`);
  assert.ok(sunR > sunG && sunG > sunB, "golden sun disk must be warm");

  const [horR, , horB] = sampleGoldenHourSky(
    GOLDEN_HOUR_SUN_DIR.x,
    0.04,
    GOLDEN_HOUR_SUN_DIR.z,
  );
  assert.ok(horR > horB, `horizon should be warm (R > B), got R=${horR}, B=${horB}`);

  const [zenR, , zenB] = sampleGoldenHourSky(0, 1, 0);
  assert.ok(zenB > zenR, `zenith should be cool (B > R), got R=${zenR}, B=${zenB}`);

  const skyA = createGoldenHourSky(64, 32);
  const skyB = createGoldenHourSky(64, 32);
  assert.equal(skyA.texture.type, THREE.HalfFloatType);
  assert.equal(skyA.texture.mapping, THREE.EquirectangularReflectionMapping);
  assert.equal(skyA.texture.colorSpace, THREE.LinearSRGBColorSpace);
  assert.equal(skyA.texture.flipY, false);
  const imgA = skyA.texture.image as { width: number; height: number; data: Uint16Array };
  const imgB = skyB.texture.image as { width: number; height: number; data: Uint16Array };
  assert.equal(imgA.width, 64);
  assert.equal(imgA.height, 32);
  assert.deepEqual(imgA.data, imgB.data);

  skyA.dispose();
  skyB.dispose();
});
