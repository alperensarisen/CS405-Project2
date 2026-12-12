import * as THREE from 'three/webgpu';
import { rng, makeNoise3, makeAsteroidTextures } from '../textures/procedural.js';

export const ASTEROID_COUNT = 110;
const FIELD_Z_NEAR = -125;
const FIELD_Z_FAR = -3760;
const BOUNDS_X = 56;
const BOUNDS_Y = 36;

function createRockyGeometry() {
  const geo = new THREE.SphereGeometry(1, 16, 12);
  const pos = geo.attributes.position;
  const noise = makeNoise3(3031);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const f = 0.65 * noise(dir.x * 1.8 + 2.1, dir.y * 1.8 + 4.7, dir.z * 1.8 + 1.3)
            + 0.35 * noise(dir.x * 3.6 + 2.1, dir.y * 3.6 + 4.7, dir.z * 3.6 + 1.3);
    const r = 0.82 + f * 0.36;
    pos.setXYZ(i, dir.x * r, dir.y * r, dir.z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createAsteroidField(scene, maxAnisotropy = 8) {
  const tex = makeAsteroidTextures(maxAnisotropy);
  const geometry = createRockyGeometry();

  const material = new THREE.MeshStandardNodeMaterial({
    map: tex.colorMap,
    normalMap: tex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: tex.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
    envMapIntensity: 0.18,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, ASTEROID_COUNT);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const R = rng(2026405);
  const palette = [
    0xc9beb0,
    0x9b8f84,
    0xb88b6d,
    0x7c7570,
    0xa99e92,
    0xc49c7e,
  ];

  const initialConfigs = [];
  const items = [];

  for (let i = 0; i < ASTEROID_COUNT; i++) {

    const frac = (i + 0.35 + R() * 0.55) / ASTEROID_COUNT;
    const z = FIELD_Z_NEAR + frac * (FIELD_Z_FAR - FIELD_Z_NEAR);
    const central = i % 2 === 0;
    const x = (R() * 2 - 1) * (central ? 30 : BOUNDS_X);
    const y = (R() * 2 - 1) * (central ? 19 : BOUNDS_Y);

    const baseScale = 2.6 + Math.pow(R(), 1.4) * 5.6;
    const sx = baseScale * (0.78 + R() * 0.42);
    const sy = baseScale * (0.78 + R() * 0.42);
    const sz = baseScale * (0.78 + R() * 0.42);
    const radius = Math.max(sx, sy, sz) * 0.94;

    const drifting = R() < 0.62;
    const vx = drifting ? (R() * 2 - 1) * 7.5 : 0;
    const vy = drifting ? (R() * 2 - 1) * 4.5 : 0;

    const color = new THREE.Color(palette[i % palette.length]);
    color.offsetHSL((R() - 0.5) * 0.04, (R() - 0.5) * 0.08, (R() - 0.5) * 0.14);
    mesh.setColorAt(i, color);

    initialConfigs.push({
      x, y, z,
      sx, sy, sz,
      radius,
      rx: R() * Math.PI * 2,
      ry: R() * Math.PI * 2,
      rz: R() * Math.PI * 2,
      wx: (R() * 2 - 1) * 1.15,
      wy: (R() * 2 - 1) * 1.15,
      wz: (R() * 2 - 1) * 0.9,
      vx, vy,
      color,
    });
    items.push({
      pos: [x, y, z],
      scale: [sx, sy, sz],
      rot: [0, 0, 0],
      omega: [0, 0, 0],
      vel: [vx, vy, 0],
      radius,
      alive: true,
    });
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummyMat = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyEuler = new THREE.Euler();
  const dummyScale = new THREE.Vector3();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  function syncInstance(i) {
    const a = items[i];
    if (!a.alive) {
      mesh.setMatrixAt(i, zeroMat);
      return;
    }
    dummyPos.set(a.pos[0], a.pos[1], a.pos[2]);
    dummyEuler.set(a.rot[0], a.rot[1], a.rot[2]);
    dummyQuat.setFromEuler(dummyEuler);
    dummyScale.set(a.scale[0], a.scale[1], a.scale[2]);
    dummyMat.compose(dummyPos, dummyQuat, dummyScale);
    mesh.setMatrixAt(i, dummyMat);
  }

  function reset() {
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const cfg = initialConfigs[i];
      const a = items[i];
      a.pos[0] = cfg.x; a.pos[1] = cfg.y; a.pos[2] = cfg.z;
      a.scale[0] = cfg.sx; a.scale[1] = cfg.sy; a.scale[2] = cfg.sz;
      a.rot[0] = cfg.rx; a.rot[1] = cfg.ry; a.rot[2] = cfg.rz;
      a.omega[0] = cfg.wx; a.omega[1] = cfg.wy; a.omega[2] = cfg.wz;
      a.vel[0] = cfg.vx; a.vel[1] = cfg.vy; a.vel[2] = 0;
      a.radius = cfg.radius;
      a.alive = true;
      syncInstance(i);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt) {
    if (dt <= 0) return;
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const a = items[i];
      if (!a.alive) continue;

      a.rot[0] += a.omega[0] * dt;
      a.rot[1] += a.omega[1] * dt;
      a.rot[2] += a.omega[2] * dt;

      if (a.vel[0] !== 0 || a.vel[1] !== 0) {
        a.pos[0] += a.vel[0] * dt;
        a.pos[1] += a.vel[1] * dt;
        if (a.pos[0] > BOUNDS_X) { a.pos[0] = BOUNDS_X; a.vel[0] = -Math.abs(a.vel[0]); }
        if (a.pos[0] < -BOUNDS_X) { a.pos[0] = -BOUNDS_X; a.vel[0] = Math.abs(a.vel[0]); }
        if (a.pos[1] > BOUNDS_Y) { a.pos[1] = BOUNDS_Y; a.vel[1] = -Math.abs(a.vel[1]); }
        if (a.pos[1] < -BOUNDS_Y) { a.pos[1] = -BOUNDS_Y; a.vel[1] = Math.abs(a.vel[1]); }
      }
      syncInstance(i);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function destroy(index) {
    const a = items[index];
    if (!a || !a.alive) return null;
    a.alive = false;
    mesh.setMatrixAt(index, zeroMat);
    mesh.instanceMatrix.needsUpdate = true;
    return {
      pos: [a.pos[0], a.pos[1], a.pos[2]],
      radius: a.radius,
    };
  }

  reset();

  return {
    mesh,
    items,
    reset,
    update,
    destroy,
  };
}
