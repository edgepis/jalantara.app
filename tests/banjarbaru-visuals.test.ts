import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { computeBanjarbaruInstances } from "../src/components/three/instancing";
import { createProceduralPbrPack } from "../src/components/three/pbrTextures";
import { colorGradeAt } from "../src/components/three/postprocessing";
import { cameraAt } from "../src/components/three/route";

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
  assert.ok(keys.length >= 15);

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
