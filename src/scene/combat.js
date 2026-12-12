import * as THREE from 'three/webgpu';
import { segmentSphereHit } from '../math/collision.js';
import { makeRadialGlowTexture } from '../textures/procedural.js';

const FIRE_COOLDOWN = 0.20;
const BOLT_SPEED = 460;
const BOLT_LIFETIME = 2.0;
const BOLT_RADIUS = 0.75;

export function createCombatSystem(scene) {
  const glowAlphaTex = makeRadialGlowTexture();

  const boltGeo = new THREE.CylinderGeometry(0.11, 0.11, 7.5, 8);
  boltGeo.rotateX(Math.PI / 2);

  const boltCoreMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(0.8, 3.2, 1.8),
  });

  const boltHaloGeo = new THREE.PlaneGeometry(1.3, 10.5);
  boltHaloGeo.rotateX(Math.PI / 2);
  const boltHaloMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(0.3, 2.4, 1.3),
    alphaMap: glowAlphaTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const fragGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const fragMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(2.4, 1.15, 0.35),
  });

  const bolts = [];
  const explosions = [];
  let cooldown = 0;

  function makeBoltMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(boltGeo, boltCoreMat);
    g.add(core);

    const h1 = new THREE.Mesh(boltHaloGeo, boltHaloMat);
    g.add(h1);
    const h2 = new THREE.Mesh(boltHaloGeo, boltHaloMat);
    h2.rotation.z = Math.PI / 2;
    g.add(h2);
    return g;
  }

  function tryFire(ship) {
    if (cooldown > 0) return false;
    cooldown = FIRE_COOLDOWN;
    ship.triggerRecoil();

    const muzzles = ship.getMuzzlePositions();
    const fwd = ship.getForwardWorld();

    const aimPoint = ship.root.position.clone().addScaledVector(fwd, 180);

    for (const muzzle of muzzles) {
      const dir = aimPoint.clone().sub(muzzle).normalize();
      const mesh = makeBoltMesh();
      mesh.position.copy(muzzle);
      mesh.lookAt(muzzle.clone().add(dir));
      scene.add(mesh);

      bolts.push({
        mesh,
        pos: [muzzle.x, muzzle.y, muzzle.z],
        vel: [dir.x * BOLT_SPEED, dir.y * BOLT_SPEED, dir.z * BOLT_SPEED],
        age: 0,
      });
    }
    return true;
  }

  function spawnExplosion(pos, radius = 4) {
    const group = new THREE.Group();
    group.position.set(pos[0], pos[1], pos[2]);
    scene.add(group);

    const flashMat = new THREE.SpriteNodeMaterial({
      color: new THREE.Color(3.4, 2.0, 0.7),
      alphaMap: glowAlphaTex,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flash = new THREE.Sprite(flashMat);
    flash.scale.setScalar(radius * 2.2);
    group.add(flash);

    const fragments = [];
    const count = 12;
    for (let i = 0; i < count; i++) {

      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.sin(phi) * Math.sin(theta);
      const dz = Math.cos(phi);
      const speed = (14 + (i % 4) * 7) * (0.7 + radius * 0.1);

      const m = new THREE.Mesh(fragGeo, fragMat);
      m.scale.setScalar(0.35 + (i % 3) * 0.25);
      group.add(m);
      fragments.push({
        mesh: m,
        vel: [dx * speed, dy * speed, dz * speed],
        rotVel: [3.2 + i * 0.4, 2.4 - i * 0.3, 1.9],
      });
    }

    explosions.push({
      group,
      flash,
      flashMat,
      fragments,
      baseRadius: radius,
      age: 0,
      duration: 0.75,
    });
  }

  function update(dt, asteroids) {
    if (dt <= 0) return 0;
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);

    let hitsThisFrame = 0;

    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.age += dt;
      const prev = [b.pos[0], b.pos[1], b.pos[2]];
      const next = [
        b.pos[0] + b.vel[0] * dt,
        b.pos[1] + b.vel[1] * dt,
        b.pos[2] + b.vel[2] * dt,
      ];

      let bestIdx = -1;
      let bestT = Infinity;
      let bestPoint = null;
      const list = asteroids.items;
      for (let j = 0; j < list.length; j++) {
        const a = list[j];
        if (!a.alive) continue;
        const hit = segmentSphereHit(prev, next, a.pos, a.radius + BOLT_RADIUS);
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          bestIdx = j;
          bestPoint = hit.point;
        }
      }

      if (bestIdx >= 0) {
        const destroyed = asteroids.destroy(bestIdx);
        if (destroyed) {
          spawnExplosion(bestPoint || destroyed.pos, destroyed.radius);
          hitsThisFrame++;
        }
        scene.remove(b.mesh);
        bolts.splice(i, 1);
        continue;
      }

      if (b.age >= BOLT_LIFETIME) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
        continue;
      }

      b.pos[0] = next[0];
      b.pos[1] = next[1];
      b.pos[2] = next[2];
      b.mesh.position.set(next[0], next[1], next[2]);
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i];
      ex.age += dt;
      const u = ex.age / ex.duration;
      if (u >= 1) {
        ex.flashMat.dispose();
        scene.remove(ex.group);
        explosions.splice(i, 1);
        continue;
      }

      const fu = Math.min(1, u / 0.45);
      ex.flash.scale.setScalar(ex.baseRadius * (2.0 + fu * 3.8));
      ex.flashMat.opacity = Math.max(0, 1 - fu);

      const fragScale = Math.max(0.01, 1 - u);
      for (const f of ex.fragments) {
        f.mesh.position.x += f.vel[0] * dt;
        f.mesh.position.y += f.vel[1] * dt;
        f.mesh.position.z += f.vel[2] * dt;
        f.mesh.rotation.x += f.rotVel[0] * dt;
        f.mesh.rotation.y += f.rotVel[1] * dt;
        f.mesh.rotation.z += f.rotVel[2] * dt;
        f.mesh.scale.setScalar(0.55 * fragScale);
      }
    }

    return hitsThisFrame;
  }

  function reset() {
    cooldown = 0;
    for (const b of bolts) scene.remove(b.mesh);
    bolts.length = 0;
    for (const ex of explosions) {
      ex.flashMat.dispose();
      scene.remove(ex.group);
    }
    explosions.length = 0;
  }

  return {
    tryFire,
    spawnExplosion,
    update,
    reset,
  };
}
