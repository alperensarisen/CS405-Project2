import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bernstein3,
  cubicBezier,
  deCasteljau,
  cubicBezierDerivative,
  c1NextControl,
  makeC1Segment,
  evalPiecewise,
  evalPiecewiseDerivative,
} from '../src/math/bezier.js';

function approxArray(a, b, eps = 1e-6) {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    assert.ok(Math.abs(a[i] - b[i]) <= eps, `expected ${a[i]} ≈ ${b[i]}`);
  }
}

test('Bernstein weights sum to 1 and match endpoints', () => {
  for (const t of [0, 0.25, 0.5, 0.73, 1]) {
    const w = bernstein3(t);
    const sum = w.reduce((acc, v) => acc + v, 0);
    assert.ok(Math.abs(sum - 1) < 1e-12);
  }
  const p0 = [0, 1, 2], p1 = [2, 5, -1], p2 = [6, 4, -3], p3 = [8, 0, -5];
  approxArray(cubicBezier(p0, p1, p2, p3, 0), p0);
  approxArray(cubicBezier(p0, p1, p2, p3, 1), p3);
});

test('Bernstein and de Casteljau produce identical points', () => {
  const pts = [[1, -2, 3], [4, 6, -1], [7, 2, -8], [10, 0, -12]];
  for (const t of [0, 0.15, 0.4, 0.5, 0.85, 1]) {
    approxArray(cubicBezier(...pts, t), deCasteljau(pts, t), 1e-9);
  }
});

test('Piecewise cubic Bézier with c1NextControl is C1 across joint', () => {
  const seg0 = [[0, 0, 0], [2, 4, -3], [5, 5, -8], [8, 2, -12]];
  const q1 = c1NextControl(seg0[2], seg0[3]);
  const seg1 = [seg0[3], q1, [14, -2, -18], [16, 0, -24]];
  const segments = [seg0, seg1];

  const eps = 1e-6;
  approxArray(evalPiecewise(segments, 0.5 - eps), evalPiecewise(segments, 0.5 + eps), 1e-4);
  approxArray(
    evalPiecewiseDerivative(segments, 0.5 - eps),
    evalPiecewiseDerivative(segments, 0.5 + eps),
    1e-3,
  );
});

test('makeC1Segment matches requested initial and final world velocities', () => {
  const p0 = [1, 2, 3];
  const v0 = [4, -2, -30];
  const p3 = [5, 0, -20];
  const v3 = [0, 0, -40];
  const T = 0.6;
  const seg = makeC1Segment(p0, v0, p3, v3, T);

  const velStart = cubicBezierDerivative(...seg, 0).map((x) => x / T);
  const velEnd = cubicBezierDerivative(...seg, 1).map((x) => x / T);
  approxArray(velStart, v0, 1e-9);
  approxArray(velEnd, v3, 1e-9);
});
