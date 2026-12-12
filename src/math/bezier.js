export function bernstein3(t) {
  const u = 1 - t;
  return [
    u * u * u,
    3 * u * u * t,
    3 * u * t * t,
    t * t * t,
  ];
}

export function cubicBezier(p0, p1, p2, p3, t) {
  const [b0, b1, b2, b3] = bernstein3(t);
  return p0.map((_, i) => b0 * p0[i] + b1 * p1[i] + b2 * p2[i] + b3 * p3[i]);
}

export function deCasteljau(points, t) {
  let cur = points.map((p) => [...p]);
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length - 1; i++) {
      next.push(cur[i].map((x, d) => x + (cur[i + 1][d] - x) * t));
    }
    cur = next;
  }
  return cur[0];
}

export function cubicBezierDerivative(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const c0 = 3 * u * u;
  const c1 = 6 * u * t;
  const c2 = 3 * t * t;
  return p0.map((_, i) =>
    c0 * (p1[i] - p0[i]) + c1 * (p2[i] - p1[i]) + c2 * (p3[i] - p2[i])
  );
}

export function c1NextControl(p2, p3) {
  return p3.map((x, i) => 2 * x - p2[i]);
}

export function makeC1Segment(p0, v0, p3, v3, duration) {
  const k = duration / 3;
  const p1 = p0.map((x, i) => x + v0[i] * k);
  const p2 = p3.map((x, i) => x - v3[i] * k);
  return [[...p0], p1, p2, [...p3]];
}

export function evalPiecewise(segments, u) {
  const n = segments.length;
  const clamped = Math.max(0, Math.min(1, u));
  const scaled = clamped * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const t = scaled - idx;
  const [p0, p1, p2, p3] = segments[idx];
  return cubicBezier(p0, p1, p2, p3, t);
}

export function evalPiecewiseDerivative(segments, u) {
  const n = segments.length;
  const clamped = Math.max(0, Math.min(1, u));
  const scaled = clamped * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const t = scaled - idx;
  const [p0, p1, p2, p3] = segments[idx];
  return cubicBezierDerivative(p0, p1, p2, p3, t).map((v) => v * n);
}
