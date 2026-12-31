import * as THREE from "three";
import { HEIGHT, WIDTH } from "./spec";

type CamKey = { f: number; a: number; e: number; r: number; ty: number };

/**
 * 镜头关键帧（帧号 / 方位角 a° / 俯角 e° / 半径 r / 注视点高度 ty）。
 * 相机球坐标：pos = (r·sin a·cos e, ty + r·sin e, r·cos a·cos e)，注视 (0, ty, 0)。
 */
const KEYS: CamKey[] = [
  { f: 0, a: 38, e: 12, r: 11.4, ty: 1.30 },
  { f: 26, a: 35, e: 14, r: 10.8, ty: 1.12 },
  { f: 48, a: 32, e: 16, r: 10.2, ty: 0.92 },
  { f: 96, a: 29, e: 19, r: 10.8, ty: 0.98 },
  { f: 150, a: 26, e: 20, r: 11.8, ty: 1.05 },
  { f: 182, a: 24, e: 21, r: 12.3, ty: 1.08 },
  { f: 378, a: 9, e: 17.5, r: 11.6, ty: 1.04 },
  { f: 450, a: 4, e: 16.5, r: 11.8, ty: 1.04 },
];

export const FOV = 30;

function lerpKey(frame: number, k: keyof Omit<CamKey, "f">): number {
  if (frame <= KEYS[0].f) return KEYS[0][k];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const A = KEYS[i];
    const B = KEYS[i + 1];
    if (frame <= B.f) {
      const u = (frame - A.f) / (B.f - A.f);
      const s = u * u * (3 - 2 * u); // smoothstep
      return A[k] + (B[k] - A[k]) * s;
    }
  }
  return KEYS[KEYS.length - 1][k];
}

export type CamState = {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
};

export function camState(frame: number): CamState {
  const a = (lerpKey(frame, "a") * Math.PI) / 180;
  const e = (lerpKey(frame, "e") * Math.PI) / 180;
  const r = lerpKey(frame, "r");
  const ty = lerpKey(frame, "ty");
  return {
    pos: [r * Math.sin(a) * Math.cos(e), ty + r * Math.sin(e), r * Math.cos(a) * Math.cos(e)],
    target: [0, ty, 0],
    fov: FOV,
  };
}

// —— DOM 叠加层用：与 ThreeCanvas 同一套相机参数做 3D→2D 投影 ——
const _cam = new THREE.PerspectiveCamera(FOV, WIDTH / HEIGHT, 0.1, 200);

export function projectPoint(frame: number, p: [number, number, number]): [number, number] {
  const c = camState(frame);
  _cam.fov = c.fov;
  _cam.aspect = WIDTH / HEIGHT;
  _cam.position.set(c.pos[0], c.pos[1], c.pos[2]);
  _cam.up.set(0, 1, 0);
  _cam.lookAt(c.target[0], c.target[1], c.target[2]);
  _cam.updateProjectionMatrix();
  _cam.updateMatrixWorld(true);
  const v = new THREE.Vector3(p[0], p[1], p[2]).project(_cam);
  return [(v.x * 0.5 + 0.5) * WIDTH, (-v.y * 0.5 + 0.5) * HEIGHT];
}
