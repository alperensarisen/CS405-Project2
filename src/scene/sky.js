import * as THREE from 'three/webgpu';
import { positionGeometry } from 'three/tsl';
import { makeSpaceSkyTexture } from '../textures/procedural.js';
import { sphUV, wrappedSample } from '../shaders/spherical.js';

export const STAR_DIR = new THREE.Vector3(0.95, 0.16, 0.26).normalize();

export function createSkyAndStar(scene) {
  const skyTex = makeSpaceSkyTexture(STAR_DIR, 1024, 512);

  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = skyTex;

  const domeMat = new THREE.MeshBasicNodeMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  domeMat.colorNode = wrappedSample(skyTex, sphUV(positionGeometry.normalize()));

  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32), domeMat);
  dome.renderOrder = -1000;
  dome.frustumCulled = false;
  scene.add(dome);

  const starOrb = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 16),
    new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color(2.6, 2.3, 1.85),
      depthWrite: false,
      depthTest: false,
    }),
  );
  starOrb.renderOrder = -999;
  starOrb.frustumCulled = false;
  scene.add(starOrb);

  const starLight = new THREE.DirectionalLight(0xfff4e0, 3.4);
  starLight.position.copy(STAR_DIR).multiplyScalar(1000);
  scene.add(starLight);

  const fillLight = new THREE.HemisphereLight(0x2e456e, 0x090c14, 0.14);
  scene.add(fillLight);

  return {
    skyTex,
    dome,
    starLight,
    update(camera) {
      dome.position.copy(camera.position);
      starOrb.position.copy(camera.position).addScaledVector(STAR_DIR, 440);
    },
  };
}
