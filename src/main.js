import './ui/style.css';
import * as THREE from 'three/webgpu';
import { sphereSphereOverlap } from './math/collision.js';
import { createSkyAndStar } from './scene/sky.js';
import { createPlanet, PLANET_POS, PLANET_WIN_RADIUS } from './scene/planet.js';
import { createShip } from './scene/ship.js';
import { createAsteroidField } from './scene/asteroids.js';
import { createCombatSystem } from './scene/combat.js';
import { SpaceCameraRig } from './camera/cameraRig.js';
import { createPostProcessing } from './shaders/postprocess.js';
import { createHUD } from './ui/hud.js';

const MAX_LIVES = 3;
const INVULN_DURATION = 2.0;
const TOTAL_RUN_DISTANCE = PLANET_POS.length() - PLANET_WIN_RADIUS;

function showError(err) {
  const box = document.getElementById('error-box');
  if (!box) return;
  box.classList.remove('hidden');
  box.textContent += `${err && (err.stack || err.message || err)}\n`;
}

window.addEventListener('error', (e) => showError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason));

async function start() {
  const container = document.getElementById('app');

  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);
  await renderer.init();

  const backend = renderer.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  const maxAniso = renderer.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.5,
    8000,
  );

  const sky = createSkyAndStar(scene);
  const planet = createPlanet(scene, maxAniso);
  const ship = createShip(scene, maxAniso);
  const asteroids = createAsteroidField(scene, maxAniso);
  const combat = createCombatSystem(scene);
  const rig = new SpaceCameraRig(camera, ship);
  const post = createPostProcessing(renderer, scene, camera);

  let passCount = 0;
  let shownPasses = 0;
  const origRender = renderer.render.bind(renderer);
  renderer.render = (...args) => {
    passCount++;
    return origRender(...args);
  };

  let gameState = 'start';
  let lives = MAX_LIVES;
  let score = 0;
  let invulnTimer = 0;
  let hitFlashTimer = 0;
  let runTime = 0;

  const keys = Object.create(null);
  let wheelPush = 0;

  function distanceToWinEdge() {
    return Math.max(0, ship.root.position.distanceTo(planet.position) - planet.winRadius);
  }

  function setState(next) {
    gameState = next;
    hud.setState(gameState, {
      score,
      lives,
      distance: distanceToWinEdge(),
      runTime,
    });
  }

  function resetGame(nextState = 'intro') {
    lives = MAX_LIVES;
    score = 0;
    invulnTimer = 0;
    hitFlashTimer = 0;
    runTime = 0;
    post.hitFlash.value = 0;
    post.speedBlur.value = 0;
    ship.reset();
    planet.reset();
    asteroids.reset();
    combat.reset();
    rig.resetToStart();
    setState(nextState);
  }

  function launchFromStart() {
    if (gameState !== 'start') return;
    resetGame('intro');
  }

  function togglePause() {
    if (gameState === 'playing') setState('paused');
    else if (gameState === 'paused') setState('playing');
  }

  function toggleGodMode() {
    if (gameState === 'playing' || gameState === 'paused') {
      rig.enterGodMode();
      setState('god');
    } else if (gameState === 'god') {
      rig.startGodReturn();
      setState('god_return');
    }
  }

  const hud = createHUD({
    onStart: launchFromStart,
    onTogglePause: togglePause,
    onToggleGod: toggleGodMode,
    onRestart: () => resetGame('intro'),
  });

  resetGame('start');

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (gameState === 'start') {
      if (e.code === 'Enter' || e.code === 'Space') launchFromStart();
      return;
    }

    if (gameState === 'intro') {
      if (e.code === 'Space' || e.code === 'Enter') {
        rig.skipIntro();
        setState('playing');
      } else if (e.code === 'KeyR') {
        resetGame('intro');
      }
      return;
    }

    if (e.code === 'KeyR') {
      resetGame('intro');
      return;
    }

    if (e.code === 'KeyP') {
      togglePause();
      return;
    }

    if (e.code === 'KeyG') {
      toggleGodMode();
      return;
    }

    if (gameState === 'playing') {
      if (e.code === 'KeyC') {
        rig.toggleView();
      } else if (e.code === 'Space') {
        combat.tryFire(ship);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });

  const canvas = renderer.domElement;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState === 'god') {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    } else if (gameState === 'playing' && e.button === 0) {
      combat.tryFire(ship);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || gameState !== 'god') return;
    rig.turnFree(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });

  canvas.addEventListener('pointerup', () => {
    dragging = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (gameState !== 'god') return;
      e.preventDefault();
      wheelPush -= e.deltaY * 0.08;
    },
    { passive: false },
  );

  window.addEventListener('resize', () => {
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  let lastNow = performance.now();
  let fpsAcc = 0;
  let fpsFrames = 0;
  let fps = 60;

  renderer.setAnimationLoop(() => {
    const now = performance.now();

    const realDt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    const gameDt = gameState === 'playing' ? realDt : 0;

    if (gameState === 'start') {

      planet.update(realDt * 0.6);
      ship.update(0, keys, false);
    } else if (gameState === 'intro') {
      planet.update(realDt);
      const done = rig.updateIntro(realDt);
      if (done) setState('playing');
    } else if (gameState === 'playing') {
      runTime += gameDt;

      ship.update(gameDt, keys, true);
      planet.update(gameDt);
      asteroids.update(gameDt);

      if (keys.Space) combat.tryFire(ship);

      const destroyedByLaser = combat.update(gameDt, asteroids);
      if (destroyedByLaser > 0) score += destroyedByLaser;

      if (invulnTimer > 0) {
        invulnTimer = Math.max(0, invulnTimer - gameDt);

        ship.root.visible = invulnTimer === 0 || Math.floor(invulnTimer * 12) % 2 === 0;
      } else {
        ship.root.visible = true;
        const sp = ship.root.position;
        const shipCenter = [sp.x, sp.y, sp.z];
        const shipR = ship.state.boundingRadius;

        for (let i = 0; i < asteroids.items.length; i++) {
          const a = asteroids.items[i];
          if (!a.alive) continue;
          if (sphereSphereOverlap(shipCenter, shipR, a.pos, a.radius)) {
            const destroyed = asteroids.destroy(i);
            if (destroyed) combat.spawnExplosion(destroyed.pos, destroyed.radius);
            lives -= 1;
            hitFlashTimer = 0.45;
            if (lives <= 0) {
              lives = 0;
              ship.root.visible = true;
              setState('gameover');
            } else {
              invulnTimer = INVULN_DURATION;
            }
            break;
          }
        }
      }

      if (gameState === 'playing') {
        const distToCenter = ship.root.position.distanceTo(planet.position);
        if (distToCenter <= planet.winRadius) {
          ship.root.visible = true;
          setState('win');
        }
      }

      rig.updateGame(gameDt);
    } else if (gameState === 'god') {

      rig.updateFree(realDt, keys, wheelPush);
      wheelPush = 0;
    } else if (gameState === 'god_return') {

      const arrived = rig.updateGodReturn(realDt);
      if (arrived) setState('playing');
    }

    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - realDt);
    }
    post.hitFlash.value = hitFlashTimer / 0.45;

    const speedFrac = gameState === 'playing' ? ship.getSpeedFraction() : 0;

    post.speedBlur.value = Math.max(0, (speedFrac - 0.35) / 0.65) * 0.045;

    sky.update(camera);

    passCount = 0;
    post.pipeline.render();
    shownPasses = passCount;

    fpsFrames++;
    fpsAcc += realDt;
    if (fpsAcc >= 0.5) {
      fps = fpsFrames / fpsAcc;
      fpsFrames = 0;
      fpsAcc = 0;
    }

    hud.update({
      lives,
      maxLives: MAX_LIVES,
      invuln: invulnTimer,
      score,
      distance: distanceToWinEdge(),
      totalDistance: TOTAL_RUN_DISTANCE,
      speed: ship.state.speed,
      cameraLabel: rig.label,
      passes: shownPasses,
      fps,
      backend,
    });
  });

  window.__spaceRacer = {
    renderer,
    scene,
    camera,
    ship,
    planet,
    asteroids,
    rig,
    getState: () => ({ gameState, lives, score, distance: distanceToWinEdge(), passes: shownPasses }),
    setState,
    launchFromStart,
    toggleGodMode,
    togglePause,
    resetGame,
  };
}

start().catch(showError);
