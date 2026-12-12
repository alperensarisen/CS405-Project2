import * as THREE from 'three/webgpu';
import {
  cubicBezier,
  cubicBezierDerivative,
  c1NextControl,
  makeC1Segment,
  evalPiecewise,
} from '../math/bezier.js';

const INTRO_DURATION = 3.0;
const CHASE_POS_DURATION = 0.42;
const CHASE_LOOK_DURATION = 0.30;
const CHASE_REBUILD_PERIOD = 0.06;
const VIEW_SWITCH_DURATION = 0.70;
const GOD_RETURN_DURATION = 1.15;

const CHASE_LOCAL_POS = [0, 4.4, 13.5];
const CHASE_LOCAL_LOOK = [0, 0.2, -180];
const COCKPIT_LOCAL_POS = [0, 1.28, -1.65];
const COCKPIT_LOCAL_LOOK = [0, 0.2, -180];

const v3ToArr = (v) => [v.x, v.y, v.z];

export class SpaceCameraRig {
  constructor(camera, ship) {
    this.camera = camera;
    this.ship = ship;

    this.viewMode = 'chase';

    this.introU = 0;
    this.introPosSegments = [];
    this.introLookSegments = [];
    this._buildIntroCurves();

    this.chasePosSeg = null;
    this.chasePosT = 0;
    this.chaseLookSeg = null;
    this.chaseLookT = 0;
    this.chaseRebuildAcc = 0;

    this.transitioning = false;
    this.transT = 0;
    this.transTargetMode = 'cockpit';
    this.transPosSegLocal = null;
    this.transLookSegLocal = null;

    this.free = null;
    this.savedGamePos = [0, 4.8, 13.5];
    this.savedGameLook = [0, 1.0, -45];
    this.godReturnT = 0;
    this.godReturnPosSeg = null;
    this.godReturnLookSeg = null;

    this.currentLook = [0, 0, -2];
    this._tmpVec = new THREE.Vector3();
  }

  _buildIntroCurves() {
    const pSeg0 = [
      [22, 9.5, -24],
      [30, 8.5, -8],
      [21, 6.2, 8.5],
      [11, 5.4, 13.5],
    ];
    const pSeg1 = [
      pSeg0[3],
      c1NextControl(pSeg0[2], pSeg0[3]),
      [2.8, 4.85, 15.2],
      [...CHASE_LOCAL_POS],
    ];
    this.introPosSegments = [pSeg0, pSeg1];

    const lSeg0 = [
      [0, 0.2, -1.5],
      [0, 0.4, -5],
      [0, 0.6, -12],
      [0, 0.8, -20],
    ];
    const lSeg1 = [
      lSeg0[3],
      c1NextControl(lSeg0[2], lSeg0[3]),
      [0, 1.0, -37],
      [...CHASE_LOCAL_LOOK],
    ];
    this.introLookSegments = [lSeg0, lSeg1];
  }

  resetToStart() {
    this.viewMode = 'chase';
    this.introU = 0;
    this.transitioning = false;
    this.free = null;
    this._applyIntroAt(0);
  }

  updateIntro(dt) {
    this.introU = Math.min(1, this.introU + dt / INTRO_DURATION);
    this._applyIntroAt(this.introU);
    if (this.introU >= 1) {
      this._initChaseFromCurrent();
      return true;
    }
    return false;
  }

  skipIntro() {
    this.introU = 1;
    this._applyIntroAt(1);
    this._initChaseFromCurrent();
  }

  _applyIntroAt(u) {
    const pos = evalPiecewise(this.introPosSegments, u);
    const look = evalPiecewise(this.introLookSegments, u);
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.currentLook = look;
    this.camera.lookAt(look[0], look[1], look[2]);
  }

  _desiredChaseTargets(horizonSec) {
    const sp = this.ship.root.position;
    const sv = this.ship.state.velocity;
    const px = sp.x + sv.x * horizonSec;
    const py = sp.y + sv.y * horizonSec;
    const pz = sp.z + sv.z * horizonSec;

    const pos = [
      px - sv.x * 0.08 + CHASE_LOCAL_POS[0],
      py - sv.y * 0.06 + CHASE_LOCAL_POS[1],
      pz + CHASE_LOCAL_POS[2],
    ];
    const look = [
      px + sv.x * 0.14 + CHASE_LOCAL_LOOK[0],
      py + sv.y * 0.12 + CHASE_LOCAL_LOOK[1],
      pz + CHASE_LOCAL_LOOK[2],
    ];
    return { pos, look, vel: [sv.x, sv.y, sv.z] };
  }

  _initChaseFromCurrent() {
    const curPos = v3ToArr(this.camera.position);
    const curLook = [...this.currentLook];
    const sv = v3ToArr(this.ship.state.velocity);
    const targetPos = this._desiredChaseTargets(CHASE_POS_DURATION);
    const targetLook = this._desiredChaseTargets(CHASE_LOOK_DURATION);

    this.chasePosSeg = makeC1Segment(curPos, sv, targetPos.pos, targetPos.vel, CHASE_POS_DURATION);
    this.chasePosT = 0;
    this.chaseLookSeg = makeC1Segment(curLook, sv, targetLook.look, targetLook.vel, CHASE_LOOK_DURATION);
    this.chaseLookT = 0;
    this.chaseRebuildAcc = 0;
  }

  toggleView() {
    if (this.free) return;
    const targetMode = this.transitioning
      ? (this.transTargetMode === 'cockpit' ? 'chase' : 'cockpit')
      : (this.viewMode === 'chase' ? 'cockpit' : 'chase');

    this.ship.root.updateMatrixWorld(true);

    const startPosLocal = v3ToArr(this.ship.root.worldToLocal(this.camera.position.clone()));
    const startLookLocal = v3ToArr(
      this.ship.root.worldToLocal(new THREE.Vector3(...this.currentLook)),
    );

    const endPosLocal = targetMode === 'cockpit' ? [...COCKPIT_LOCAL_POS] : [...CHASE_LOCAL_POS];
    const endLookLocal = targetMode === 'cockpit' ? [...COCKPIT_LOCAL_LOOK] : [...CHASE_LOCAL_LOOK];

    const midPos1 = [
      startPosLocal[0] * 0.65 + endPosLocal[0] * 0.35 + (targetMode === 'cockpit' ? 2.2 : -2.2),
      Math.max(startPosLocal[1], endPosLocal[1]) + 2.4,
      startPosLocal[2] * 0.65 + endPosLocal[2] * 0.35,
    ];
    const midPos2 = [
      startPosLocal[0] * 0.25 + endPosLocal[0] * 0.75 + (targetMode === 'cockpit' ? 0.8 : -0.8),
      Math.max(startPosLocal[1], endPosLocal[1]) + 1.2,
      startPosLocal[2] * 0.25 + endPosLocal[2] * 0.75,
    ];

    const midLook1 = [
      startLookLocal[0] * 0.67 + endLookLocal[0] * 0.33,
      startLookLocal[1] * 0.67 + endLookLocal[1] * 0.33,
      startLookLocal[2] * 0.67 + endLookLocal[2] * 0.33,
    ];
    const midLook2 = [
      startLookLocal[0] * 0.33 + endLookLocal[0] * 0.67,
      startLookLocal[1] * 0.33 + endLookLocal[1] * 0.67,
      startLookLocal[2] * 0.33 + endLookLocal[2] * 0.67,
    ];

    this.transPosSegLocal = [startPosLocal, midPos1, midPos2, endPosLocal];
    this.transLookSegLocal = [startLookLocal, midLook1, midLook2, endLookLocal];
    this.transTargetMode = targetMode;
    this.transT = 0;
    this.transitioning = true;
  }

  updateGame(dt) {
    if (dt <= 0) return;

    if (this.transitioning) {
      this.transT = Math.min(1, this.transT + dt / VIEW_SWITCH_DURATION);
      const pLocal = cubicBezier(...this.transPosSegLocal, this.transT);
      const lLocal = cubicBezier(...this.transLookSegLocal, this.transT);

      const pWorld = this.ship.root.localToWorld(this._tmpVec.set(pLocal[0], pLocal[1], pLocal[2])).clone();
      const lWorld = this.ship.root.localToWorld(this._tmpVec.set(lLocal[0], lLocal[1], lLocal[2])).clone();

      this.camera.position.copy(pWorld);
      this.currentLook = v3ToArr(lWorld);
      this.camera.lookAt(lWorld);

      if (this.transT >= 1) {
        this.transitioning = false;
        this.viewMode = this.transTargetMode;
        if (this.viewMode === 'chase') {
          this._initChaseFromCurrent();
        }
      }
      return;
    }

    if (this.viewMode === 'cockpit') {
      const pWorld = this.ship.root.localToWorld(
        new THREE.Vector3(...COCKPIT_LOCAL_POS),
      );
      const lWorld = this.ship.root.localToWorld(
        new THREE.Vector3(...COCKPIT_LOCAL_LOOK),
      );
      this.camera.position.copy(pWorld);
      this.currentLook = v3ToArr(lWorld);
      this.camera.lookAt(lWorld);
      return;
    }

    if (!this.chasePosSeg || !this.chaseLookSeg) {
      this._initChaseFromCurrent();
    }

    this.chasePosT = Math.min(1, this.chasePosT + dt / CHASE_POS_DURATION);
    this.chaseLookT = Math.min(1, this.chaseLookT + dt / CHASE_LOOK_DURATION);
    this.chaseRebuildAcc += dt;

    const pos = cubicBezier(...this.chasePosSeg, this.chasePosT);
    const look = cubicBezier(...this.chaseLookSeg, this.chaseLookT);

    if (this.chaseRebuildAcc >= CHASE_REBUILD_PERIOD || this.chasePosT >= 0.85) {
      const posVel = cubicBezierDerivative(...this.chasePosSeg, this.chasePosT)
        .map((c) => c / CHASE_POS_DURATION);
      const lookVel = cubicBezierDerivative(...this.chaseLookSeg, this.chaseLookT)
        .map((c) => c / CHASE_LOOK_DURATION);

      const tPos = this._desiredChaseTargets(CHASE_POS_DURATION);
      const tLook = this._desiredChaseTargets(CHASE_LOOK_DURATION);

      this.chasePosSeg = makeC1Segment(pos, posVel, tPos.pos, tPos.vel, CHASE_POS_DURATION);
      this.chasePosT = 0;
      this.chaseLookSeg = makeC1Segment(look, lookVel, tLook.look, tLook.vel, CHASE_LOOK_DURATION);
      this.chaseLookT = 0;
      this.chaseRebuildAcc = 0;
    }

    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.currentLook = look;
    this.camera.lookAt(look[0], look[1], look[2]);
  }

  enterGodMode() {
    this.savedGamePos = v3ToArr(this.camera.position);
    this.savedGameLook = [...this.currentLook];

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    this.free = {
      yaw: Math.atan2(dir.x, dir.z),
      pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)),
    };
  }

  turnFree(dx, dy) {
    if (!this.free) return;
    this.free.yaw -= dx * 0.004;
    this.free.pitch = THREE.MathUtils.clamp(this.free.pitch - dy * 0.004, -1.5, 1.5);
  }

  updateFree(realDt, keys, wheelPush = 0) {
    if (!this.free) return;
    const { yaw, pitch } = this.free;
    const fwd = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );

    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const fast = keys.ShiftLeft || keys.ShiftRight;
    const speed = (fast ? 180 : 45) * realDt;

    const move = new THREE.Vector3();
    if (keys.KeyW || keys.ArrowUp) move.add(fwd);
    if (keys.KeyS || keys.ArrowDown) move.sub(fwd);
    if (keys.KeyD || keys.ArrowRight) move.add(right);
    if (keys.KeyA || keys.ArrowLeft) move.sub(right);
    if (keys.KeyE) move.y += 1;
    if (keys.KeyQ) move.y -= 1;

    if (move.lengthSq() > 0) move.normalize();
    this.camera.position.addScaledVector(move, speed);
    if (wheelPush !== 0) {
      this.camera.position.addScaledVector(fwd, wheelPush);
    }

    const lookPt = this.camera.position.clone().addScaledVector(fwd, 30);
    this.currentLook = v3ToArr(lookPt);
    this.camera.lookAt(lookPt);
  }

  startGodReturn() {
    const startPos = v3ToArr(this.camera.position);
    const startLook = [...this.currentLook];
    const endPos = [...this.savedGamePos];
    const endLook = [...this.savedGameLook];

    const dx = endPos[0] - startPos[0];
    const dy = endPos[1] - startPos[1];
    const dz = endPos[2] - startPos[2];
    const dist = Math.hypot(dx, dy, dz);
    const lift = Math.min(28, dist * 0.18);

    const p1 = [
      startPos[0] + dx * 0.33,
      startPos[1] + dy * 0.33 + lift,
      startPos[2] + dz * 0.33,
    ];
    const p2 = [
      startPos[0] + dx * 0.72,
      startPos[1] + dy * 0.72 + lift * 0.35,
      startPos[2] + dz * 0.72,
    ];

    const l1 = [
      startLook[0] + (endLook[0] - startLook[0]) * 0.35,
      startLook[1] + (endLook[1] - startLook[1]) * 0.35,
      startLook[2] + (endLook[2] - startLook[2]) * 0.35,
    ];
    const l2 = [
      startLook[0] + (endLook[0] - startLook[0]) * 0.70,
      startLook[1] + (endLook[1] - startLook[1]) * 0.70,
      startLook[2] + (endLook[2] - startLook[2]) * 0.70,
    ];

    this.godReturnPosSeg = [startPos, p1, p2, endPos];
    this.godReturnLookSeg = [startLook, l1, l2, endLook];
    this.godReturnT = 0;
    this.free = null;
  }

  updateGodReturn(realDt) {
    this.godReturnT = Math.min(1, this.godReturnT + realDt / GOD_RETURN_DURATION);
    const pos = cubicBezier(...this.godReturnPosSeg, this.godReturnT);
    const look = cubicBezier(...this.godReturnLookSeg, this.godReturnT);

    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.currentLook = look;
    this.camera.lookAt(look[0], look[1], look[2]);

    if (this.godReturnT >= 1) {
      if (this.viewMode === 'chase' && !this.transitioning) {
        this._initChaseFromCurrent();
      }
      return true;
    }
    return false;
  }

  get label() {
    if (this.free) return 'God Mode (Free)';
    if (this.transitioning) return `Switching -> ${this.transTargetMode}`;
    return this.viewMode === 'cockpit' ? 'Cockpit' : 'Chase (Bézier)';
  }
}
