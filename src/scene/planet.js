import * as THREE from 'three/webgpu';
import { positionGeometry } from 'three/tsl';
import { sphUV, wrappedSample } from '../shaders/spherical.js';

export const PLANET_POS = new THREE.Vector3(0, 0, -4200);
export const PLANET_RADIUS = 260;
export const PLANET_WIN_RADIUS = PLANET_RADIUS * 1.5;

export function createPlanet(scene, maxAnisotropy = 8) {
  const tex = new THREE.TextureLoader().load('./textures/worldmap.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.03,
  });

  const dirObj = positionGeometry.normalize();
  mat.colorNode = wrappedSample(tex, sphUV(dirObj));

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS, 72, 48), mat);
  mesh.position.copy(PLANET_POS);

  mesh.rotation.z = 0.22;
  scene.add(mesh);

  return {
    mesh,
    position: PLANET_POS,
    radius: PLANET_RADIUS,
    winRadius: PLANET_WIN_RADIUS,
    update(dt) {

      mesh.rotation.y += 0.04 * dt;
    },
    reset() {
      mesh.rotation.y = 0;
    },
  };
}
