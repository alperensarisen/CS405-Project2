export function sphereSphereOverlap(c1, r1, c2, r2) {
  const dx = c1[0] - c2[0];
  const dy = c1[1] - c2[1];
  const dz = c1[2] - c2[2];
  const rSum = r1 + r2;
  return dx * dx + dy * dy + dz * dz < rSum * rSum;
}

export function segmentSphereHit(segStart, segEnd, center, radius) {
  const dx = segEnd[0] - segStart[0];
  const dy = segEnd[1] - segStart[1];
  const dz = segEnd[2] - segStart[2];

  const mx = segStart[0] - center[0];
  const my = segStart[1] - center[1];
  const mz = segStart[2] - center[2];

  const a = dx * dx + dy * dy + dz * dz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - radius * radius;

  if (c <= 0) {
    return { t: 0, point: [segStart[0], segStart[1], segStart[2]] };
  }

  if (a < 1e-12) return null;

  if (b > 0) return null;

  const disc = b * b - a * c;
  if (disc < 0) return null;

  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return null;

  return {
    t,
    point: [
      segStart[0] + dx * t,
      segStart[1] + dy * t,
      segStart[2] + dz * t,
    ],
  };
}
