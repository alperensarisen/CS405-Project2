import * as THREE from 'three/webgpu';
import { pass, screenUV, uniform, vec3, vec4, float, mix } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export function createPostProcessing(renderer, scene, camera) {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const colour = scenePass.getTextureNode('output');

  const speedBlur = uniform(0);
  const hitFlash = uniform(0);

  const toCentre = screenUV.sub(0.5);

  let sum = vec3(0);
  for (let i = 0; i < 8; i++) {
    sum = sum.add(colour.sample(screenUV.sub(toCentre.mul(speedBlur.mul(i / 8)))).rgb);
  }
  const blurred = sum.div(8);

  const glow = bloom(colour, 0.35, 0.30, 0.90);

  const vignette = float(1).sub(toCentre.length().mul(0.85).pow(2.4)).clamp(0.35, 1.0);

  let finalCol = blurred.add(glow.rgb).mul(vignette);

  finalCol = mix(finalCol, vec3(1.0, 0.08, 0.05), hitFlash.mul(0.55));

  pipeline.outputNode = vec4(finalCol, 1);

  return {
    pipeline,
    speedBlur,
    hitFlash,
  };
}
