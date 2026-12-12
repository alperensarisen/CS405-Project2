import * as THREE from 'three/webgpu';
import { makeShipTextures } from '../textures/procedural.js';

export const SHIP_MIN_SPEED = 24;
export const SHIP_DEFAULT_SPEED = 40;
export const SHIP_MAX_SPEED = 60;
const CORRIDOR_X = 46;
const CORRIDOR_Y = 30;
const LATERAL_SPEED = 32;
const VERTICAL_SPEED = 26;

export function createShip(scene, maxAnisotropy = 8) {
  const tex = makeShipTextures(maxAnisotropy);

  const hullMat = new THREE.MeshPhysicalNodeMaterial({
    map: tex.colorMap,
    normalMap: tex.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex.roughnessMap,
    roughness: 0.85,
    metalness: 0.2,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex.emissiveMap,
    emissiveIntensity: 1.25,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.0,
  });

  const darkMetalMat = new THREE.MeshStandardNodeMaterial({
    color: 0x262d38,
    roughness: 0.35,
    metalness: 0.85,
    envMapIntensity: 1.2,
  });

  const canopyMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0x0b1f36,
    metalness: 0.92,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.4,
  });

  const flameOuterMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(0.5, 1.8, 3.2),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flameInnerMat = new THREE.MeshBasicNodeMaterial({
    color: new THREE.Color(2.2, 2.8, 3.6),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const root = new THREE.Group();
  root.name = 'shipRoot';
  scene.add(root);

  const hullGroup = new THREE.Group();
  hullGroup.name = 'hullGroup';
  root.add(hullGroup);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.92, 4.4), hullMat);
  fuselage.position.set(0, 0, 0);
  hullGroup.add(fuselage);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.78, 2.5, 12), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.scale.set(1.12, 1.0, 0.62);
  nose.position.set(0, -0.04, -3.35);
  hullGroup.add(nose);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.66, 28, 18), canopyMat);
  canopy.scale.set(0.95, 0.58, 2.0);
  canopy.position.set(0, 0.48, -0.75);
  hullGroup.add(canopy);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 1.75), hullMat);
  tailFin.position.set(0, 0.88, 1.45);
  hullGroup.add(tailFin);

  const turbines = [];
  const flames = [];
  const cannons = [];

  for (const side of [-1, 1]) {

    const wingGroup = new THREE.Group();
    wingGroup.name = side < 0 ? 'leftWingGroup' : 'rightWingGroup';
    wingGroup.position.set(side * 0.88, -0.05, 0.35);
    hullGroup.add(wingGroup);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 2.1), hullMat);
    wing.position.set(side * 1.12, 0, 0.25);
    wing.rotation.y = side * -0.22;
    wingGroup.add(wing);

    const tipFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 1.2), hullMat);
    tipFin.position.set(side * 2.28, 0.22, 0.55);
    tipFin.rotation.z = side * -0.22;
    wingGroup.add(tipFin);

    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.0, 10), darkMetalMat);
    cannon.rotation.x = -Math.PI / 2;
    cannon.position.set(side * 1.65, -0.18, -0.85);
    wingGroup.add(cannon);
    cannons.push({ mesh: cannon, baseZ: -0.85 });

    const enginePod = new THREE.Group();
    enginePod.name = side < 0 ? 'leftEnginePod' : 'rightEnginePod';
    enginePod.position.set(side * 0.82, -0.02, 1.45);
    wingGroup.add(enginePod);

    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 1.85, 18), hullMat);
    nacelle.rotation.x = Math.PI / 2;
    enginePod.add(nacelle);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.4, 18), darkMetalMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 1.05;
    enginePod.add(nozzle);

    const turbine = new THREE.Group();
    turbine.position.z = 1.02;
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.08), darkMetalMat);
      blade.rotation.z = (b * Math.PI) / 3;
      turbine.add(blade);
    }
    enginePod.add(turbine);
    turbines.push(turbine);

    const flameGroup = new THREE.Group();
    flameGroup.name = side < 0 ? 'leftFlame' : 'rightFlame';
    flameGroup.position.set(0, 0, 1.22);
    enginePod.add(flameGroup);

    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 14, 1, true), flameOuterMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.2;
    flameGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.5, 12), flameInnerMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.75;
    flameGroup.add(innerCone);

    flames.push(flameGroup);
  }

  const mastGroup = new THREE.Group();
  mastGroup.name = 'sensorMastGroup';
  mastGroup.position.set(0, 0.48, 0.65);
  hullGroup.add(mastGroup);

  const mastPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 10), darkMetalMat);
  mastPost.position.y = 0.18;
  mastGroup.add(mastPost);

  const radarDishGroup = new THREE.Group();
  radarDishGroup.name = 'radarDishGroup';
  radarDishGroup.position.y = 0.40;
  mastGroup.add(radarDishGroup);

  const dishBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 0.12), hullMat);
  radarDishGroup.add(dishBar);
  const dishTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), flameInnerMat);
  dishTip.position.set(0.32, 0, 0);
  radarDishGroup.add(dishTip);

  const state = {
    speed: SHIP_DEFAULT_SPEED,
    velocity: new THREE.Vector3(0, 0, -SHIP_DEFAULT_SPEED),
    roll: 0,
    pitch: 0,
    recoil: 0,
    animTime: 0,
    boundingRadius: 2.5,
  };

  function reset() {
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.visible = true;
    state.speed = SHIP_DEFAULT_SPEED;
    state.velocity.set(0, 0, -SHIP_DEFAULT_SPEED);
    state.roll = 0;
    state.pitch = 0;
    state.recoil = 0;
    state.animTime = 0;
    for (const c of cannons) c.mesh.position.z = c.baseZ;
    root.updateMatrixWorld(true);
  }

  function update(dt, keys, allowControl = true) {
    if (dt <= 0) return;
    state.animTime += dt;

    let steerX = 0;
    let steerY = 0;
    let throttle = 0;

    if (allowControl) {
      if (keys.KeyA || keys.ArrowLeft) steerX -= 1;
      if (keys.KeyD || keys.ArrowRight) steerX += 1;
      if (keys.KeyW || keys.ArrowUp) steerY += 1;
      if (keys.KeyS || keys.ArrowDown) steerY -= 1;
      if (keys.KeyE || keys.ShiftLeft || keys.ShiftRight) throttle += 1;
      if (keys.KeyQ || keys.ControlLeft || keys.ControlRight) throttle -= 1;
    }

    state.speed = THREE.MathUtils.clamp(
      state.speed + throttle * 26 * dt,
      SHIP_MIN_SPEED,
      SHIP_MAX_SPEED,
    );

    const targetVx = steerX * LATERAL_SPEED;
    const targetVy = steerY * VERTICAL_SPEED;
    const smooth = 1 - Math.exp(-8 * dt);
    state.velocity.x += (targetVx - state.velocity.x) * smooth;
    state.velocity.y += (targetVy - state.velocity.y) * smooth;
    state.velocity.z = -state.speed;

    root.position.x = THREE.MathUtils.clamp(
      root.position.x + state.velocity.x * dt,
      -CORRIDOR_X,
      CORRIDOR_X,
    );
    root.position.y = THREE.MathUtils.clamp(
      root.position.y + state.velocity.y * dt,
      -CORRIDOR_Y,
      CORRIDOR_Y,
    );
    root.position.z += state.velocity.z * dt;

    const targetRoll = -steerX * 0.42;
    const targetPitch = steerY * 0.24;
    state.roll += (targetRoll - state.roll) * smooth;
    state.pitch += (targetPitch - state.pitch) * smooth;
    root.rotation.set(state.pitch, 0, state.roll);

    const speedNorm = (state.speed - SHIP_MIN_SPEED) / (SHIP_MAX_SPEED - SHIP_MIN_SPEED);
    const pulse = 0.88 + 0.16 * Math.sin(state.animTime * 42);
    const flameLen = (0.65 + speedNorm * 0.95) * pulse;
    for (const f of flames) {
      f.scale.set(0.9 + speedNorm * 0.2, 0.9 + speedNorm * 0.2, flameLen);
    }
    for (const t of turbines) {
      t.rotation.z += (4 + speedNorm * 10) * dt;
    }
    radarDishGroup.rotation.y += 2.6 * dt;

    if (state.recoil > 0) {
      state.recoil = Math.max(0, state.recoil - dt * 5.5);
      for (const c of cannons) {
        c.mesh.position.z = c.baseZ + state.recoil * 0.45;
      }
    }

    root.updateMatrixWorld(true);
  }

  function triggerRecoil() {
    state.recoil = 1.0;
  }

  function getMuzzlePositions() {
    root.updateMatrixWorld(true);
    return cannons.map((c) => {
      const tip = new THREE.Vector3(0, 1.05, 0);
      return c.mesh.localToWorld(tip);
    });
  }

  function getForwardWorld() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(root.quaternion).normalize();
  }

  function getSpeedFraction() {
    return (state.speed - SHIP_MIN_SPEED) / (SHIP_MAX_SPEED - SHIP_MIN_SPEED);
  }

  reset();

  return {
    root,
    hullGroup,
    state,
    reset,
    update,
    triggerRecoil,
    getMuzzlePositions,
    getForwardWorld,
    getSpeedFraction,
  };
}
