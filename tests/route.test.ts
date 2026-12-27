import assert from "node:assert/strict";
import { test } from "node:test";
import { cameraAt } from "../src/components/three/route";

test("the northbound journey descends, follows Murjani and finishes looking down", () => {
  const opening = cameraAt(0);
  assert.ok(opening.position.y >= 65 && opening.position.y <= 80);
  const street = cameraAt(0.55);
  assert.ok(street.position.x > -20 && street.position.x < -14);
  assert.ok(street.position.y < 3);
  const end = cameraAt(1);
  assert.ok(end.position.y > 150);
  assert.ok(end.target.z < end.position.z);
  assert.ok(end.position.z - end.target.z < 3);
  assert.equal(end.position.x, end.target.x);
  assert.deepEqual(cameraAt(0.55), street);
});

test("poses are bounded and continuous, including at section boundaries", () => {
  assert.deepEqual(cameraAt(-0.1), cameraAt(0));
  assert.deepEqual(cameraAt(1.1), cameraAt(1));
  let previous = cameraAt(0);
  for (let i = 1; i <= 1000; i++) {
    const pose = cameraAt(i / 1000);
    assert.ok(pose.position.y >= 1.5);
    assert.ok(pose.position.distanceTo(previous.position) < 5);
    assert.ok(pose.target.distanceTo(pose.position) > 2);
    previous = pose;
  }
});

test("the map settles north without a spin at the end", () => {
  const heading = (progress: number) => {
    const { position, target } = cameraAt(progress);
    return Math.atan2(target.x - position.x, position.z - target.z) * 180 / Math.PI;
  };
  assert.equal(heading(1), 0);
  assert.ok(Math.abs(heading(0.99)) < 5);
});
