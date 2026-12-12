import test from 'node:test';
import assert from 'node:assert/strict';
import { sphereSphereOverlap, segmentSphereHit } from '../src/math/collision.js';

test('sphereSphereOverlap detects overlapping and separated spheres', () => {
  assert.equal(sphereSphereOverlap([0, 0, 0], 2, [3, 0, 0], 2), true);
  assert.equal(sphereSphereOverlap([0, 0, 0], 2, [4.01, 0, 0], 2), false);
  assert.equal(sphereSphereOverlap([0, 0, 0], 2, [4, 0, 0], 2), false);
});

test('segmentSphereHit catches a fast bolt that jumps past an asteroid in one frame', () => {

  const hit = segmentSphereHit([0, 0, 0], [0, 0, -100], [0, 0, -50], 3);
  assert.ok(hit !== null);
  assert.ok(Math.abs(hit.t - 0.47) < 1e-6);
  assert.ok(Math.abs(hit.point[2] - (-47)) < 1e-6);
});

test('segmentSphereHit returns null when ray misses or sphere is beyond segment end', () => {
  assert.equal(segmentSphereHit([0, 0, 0], [0, 0, -20], [0, 0, -50], 3), null);
  assert.equal(segmentSphereHit([0, 0, 0], [0, 0, -100], [5, 0, -50], 3), null);
  assert.equal(segmentSphereHit([0, 0, 0], [0, 0, -100], [0, 0, 10], 3), null);
});

test('segmentSphereHit handles starting inside sphere', () => {
  const hit = segmentSphereHit([0, 0, -49], [0, 0, -100], [0, 0, -50], 3);
  assert.ok(hit !== null);
  assert.equal(hit.t, 0);
});
