import React, { useMemo } from "react";
import * as THREE from "three";
import { C } from "./spec";
import type { Ex } from "./timeline";

/* ────────────────────────── 材质 ────────────────────────── */

const lam = (color: string, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
  new THREE.MeshLambertMaterial({ color, ...extra });

const M = {
  shellCap: lam(C.shellCap),
  shellSide: lam(C.shellSide),
  section: lam(C.section),
  glass: lam(C.glass, { side: THREE.DoubleSide }),
  frame: lam(C.frame),
  plate: lam(C.plate),
  batTray: lam(C.batTray),
  batCell: lam(C.batCell),
  accent: lam(C.accent),
  violet: lam(C.violet),
  violetLight: lam(C.violetLight),
  tire: lam(C.tire),
  rim: lam(C.rim),
  metal: lam(C.metal),
  ink: lam(C.ink),
  spring: lam(C.spring),
};

// 近侧半壳（被“剖”掉的那一半）用可淡出的独立材质
const nearMat = {
  cap: lam(C.shellCap, { transparent: true }),
  side: lam(C.shellSide, { transparent: true }),
  glass: lam(C.glass, { transparent: true, side: THREE.DoubleSide }),
  pillar: lam(C.shellCap, { transparent: true }),
};
const nearEdge = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.5 });

const edgeMat = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.5 });
const edgeSoft = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.34 });

/* ────────────────────────── 几何 ────────────────────────── */

/** 车身侧视轮廓（x 向前 +，y 向上，单位米；总长 4.6） */
function buildCarShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-2.28, 0.42);
  s.lineTo(2.26, 0.42);
  s.lineTo(2.32, 0.62); // 前保险杠
  s.quadraticCurveTo(2.34, 0.8, 2.2, 0.87); // 车头 → 机盖
  s.lineTo(1.14, 0.99); // 机盖
  s.quadraticCurveTo(0.88, 1.02, 0.62, 1.22); // 风挡下沿
  s.lineTo(0.36, 1.5); // 风挡上沿
  s.quadraticCurveTo(0.2, 1.575, -0.1, 1.575); // 车顶前段
  s.lineTo(-0.88, 1.565); // 车顶后段
  s.quadraticCurveTo(-1.05, 1.55, -1.2, 1.42);
  s.lineTo(-1.72, 1.14); // 后风挡下沿
  s.quadraticCurveTo(-2.1, 1.09, -2.26, 1.05); // 尾厢
  s.lineTo(-2.32, 0.64); // 尾门
  s.quadraticCurveTo(-2.33, 0.46, -2.28, 0.42);
  return s;
}

/** 侧窗（贴在近侧半壳外侧面 z=W/2+ 处） */
function buildGlassShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.56, 1.1);
  s.lineTo(0.36, 1.43);
  s.lineTo(-0.86, 1.47);
  s.lineTo(-1.5, 1.14);
  s.lineTo(-1.48, 1.07);
  s.closePath();
  return s;
}

/** B 柱（盖在侧窗上的车身色竖条） */
function buildPillarShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.34, 1.05);
  s.lineTo(-0.44, 1.05);
  s.lineTo(-0.5, 1.49);
  s.lineTo(-0.4, 1.49);
  s.closePath();
  return s;
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

/** 平面轮廓 → 沿 +y 挤出（thickness 占据 y∈[0, t]，形状的 y 坐标映射到 z=-y） */
function flatExtrude(shape: THREE.Shape, thick: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
}

const SHELL_HALF_W = 0.93; // 半宽（整车宽 1.86）

function initGeoms() {
  const carNear = new THREE.ExtrudeGeometry(buildCarShape(), {
    depth: SHELL_HALF_W,
    bevelEnabled: false,
    curveSegments: 14,
  });
  const carFar = new THREE.ExtrudeGeometry(buildCarShape(), {
    depth: SHELL_HALF_W,
    bevelEnabled: false,
    curveSegments: 14,
  });
  carFar.translate(0, 0, -SHELL_HALF_W);

  const glass = new THREE.ShapeGeometry(buildGlassShape(), 8);
  const pillar = new THREE.ShapeGeometry(buildPillarShape(), 4);

  const plate = flatExtrude(roundedRect(-1.78, -0.75, 1.78, 0.75, 0.1), 0.05);
  const tray = flatExtrude(roundedRect(-1.25, -0.6, 0.75, 0.6, 0.1), 0.07);

  const rail = new THREE.BoxGeometry(3.52, 0.1, 0.1);
  const cross = new THREE.BoxGeometry(0.1, 0.07, 1.34);
  const module = new THREE.BoxGeometry(0.33, 0.17, 0.5);
  const hv = new THREE.BoxGeometry(0.1, 0.08, 0.18);
  const house = new THREE.BoxGeometry(0.44, 0.34, 0.42);
  const inv = new THREE.BoxGeometry(0.3, 0.07, 0.3);
  const motor = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 28);
  motor.rotateX(Math.PI / 2);

  const tire = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 44);
  tire.rotateX(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.215, 0.215, 0.264, 32);
  rim.rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.07, 0.07, 0.284, 20);
  hub.rotateX(Math.PI / 2);
  const spoke = new THREE.BoxGeometry(0.06, 0.22, 0.02);

  // 螺旋弹簧（TubeGeometry 沿螺旋线）
  const pts: THREE.Vector3[] = [];
  const turns = 5.5;
  const N = 110;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const ang = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * 0.085, t * 0.38, Math.sin(ang) * 0.085));
  }
  const spring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5), 140, 0.017, 8, false);
  const damper = new THREE.CylinderGeometry(0.032, 0.032, 0.32, 18);
  const rod = new THREE.CylinderGeometry(0.013, 0.013, 0.1, 12);
  const mount = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 20);

  return {
    carNear,
    carFar,
    carEdgesNear: new THREE.EdgesGeometry(carNear, 18),
    carEdgesFar: new THREE.EdgesGeometry(carFar, 18),
    glass,
    pillar,
    plate,
    plateEdges: new THREE.EdgesGeometry(plate, 25),
    tray,
    trayEdges: new THREE.EdgesGeometry(tray, 25),
    rail,
    cross,
    module,
    moduleEdges: new THREE.EdgesGeometry(module, 30),
    hv,
    house,
    houseEdges: new THREE.EdgesGeometry(house, 30),
    inv,
    motor,
    tire,
    rim,
    hub,
    spoke,
    spring,
    damper,
    rod,
    mount,
  };
}

const G = initGeoms();

// 电池模组阵列：5 列（x）× 2 排（z）
const MODULES: [number, number][] = [];
for (const mx of [-1.0, -0.625, -0.25, 0.125, 0.5]) {
  for (const mz of [0.29, -0.29]) MODULES.push([mx, mz]);
}

const WHEELS: [number, number][] = [
  [1.48, 1],
  [1.48, -1],
  [-1.48, 1],
  [-1.48, -1],
];

const STRUTS: [number, number][] = [
  [1.48, 0.6],
  [1.48, -0.6],
  [-1.48, 0.6],
  [-1.48, -0.6],
];

const SPOKE_ANGLES = [0, 1, 2, 3, 4].map((k) => (k * Math.PI * 2) / 5);

function makeShadowTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, "rgba(27,33,48,0.30)");
  g.addColorStop(0.55, "rgba(27,33,48,0.15)");
  g.addColorStop(1, "rgba(27,33,48,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
}

/* ────────────────────────── 组件 ────────────────────────── */

const DriveUnit: React.FC<{ x: number; y: number; dx: number }> = ({ x, y, dx }) => (
  <group position={[x + dx, y, 0]}>
    <mesh geometry={G.house} material={M.violet} />
    <lineSegments geometry={G.houseEdges} material={edgeMat} />
    <mesh geometry={G.inv} material={M.violetLight} position={[0, 0.205, 0]} />
    <mesh geometry={G.motor} material={M.violetLight} position={[0.04, 0, 0.31]} />
  </group>
);

export const CarModel: React.FC<{ ex: Ex }> = ({ ex }) => {
  const shadowTex = useMemo(makeShadowTexture, []);

  // 近侧半壳：剖切时沿 +z 滑出并淡出
  const nearVisible = ex.cut < 0.96;
  const nearDz = ex.cut * 2.6;
  const nearOp = Math.max(0, 1 - ex.cut * 1.08);
  nearMat.cap.opacity = nearOp;
  nearMat.side.opacity = nearOp;
  nearMat.glass.opacity = nearOp * 0.96;
  nearMat.pillar.opacity = nearOp;
  nearEdge.opacity = 0.5 * nearOp;

  const farMats = useMemo(() => [M.section, M.shellSide], []);
  const nearMats = useMemo(() => [nearMat.cap, nearMat.side], []);

  return (
    <group>
      {/* 地面软阴影 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <planeGeometry args={[7.8, 5.2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* 车身壳体（抬起） */}
      <group position={[0, ex.bodyDy, 0]}>
        <mesh geometry={G.carFar} material={farMats} />
        <lineSegments geometry={G.carEdgesFar} material={edgeMat} />
        {nearVisible ? (
          <group position={[0, 0, nearDz]}>
            <mesh geometry={G.carNear} material={nearMats} />
            <mesh geometry={G.glass} material={nearMat.glass} position={[0, 0, SHELL_HALF_W + 0.006]} />
            <mesh geometry={G.pillar} material={nearMat.pillar} position={[0, 0, SHELL_HALF_W + 0.012]} />
            <lineSegments geometry={G.carEdgesNear} material={nearEdge} />
          </group>
        ) : null}
      </group>

      {/* 底盘：滑板平台 + 纵梁 + 横梁 */}
      <mesh geometry={G.plate} material={M.plate} position={[0, 0.43, 0]} />
      <lineSegments geometry={G.plateEdges} material={edgeSoft} position={[0, 0.43, 0]} />
      {[0.62, -0.62].map((z) => (
        <mesh key={z} geometry={G.rail} material={M.frame} position={[0, 0.53, z]} />
      ))}
      {[-1.66, -0.56, 0.56, 1.66].map((x) => (
        <mesh key={x} geometry={G.cross} material={M.frame} position={[x, 0.53, 0]} />
      ))}

      {/* 动力电池包（下沉） */}
      <group position={[0, ex.battDy, 0]}>
        <mesh geometry={G.tray} material={M.batTray} position={[0, 0.14, 0]} />
        <lineSegments geometry={G.trayEdges} material={edgeMat} position={[0, 0.14, 0]} />
        {MODULES.map(([mx, mz], i) => (
          <group key={i} position={[mx, 0.295, mz]}>
            <mesh geometry={G.module} material={M.batCell} />
            <lineSegments geometry={G.moduleEdges} material={edgeMat} />
          </group>
        ))}
        <mesh geometry={G.hv} material={M.accent} position={[0.8, 0.26, 0]} />
      </group>

      {/* 前 / 后电驱总成 */}
      <DriveUnit x={1.45} y={0.62} dx={ex.driveFdx} />
      <DriveUnit x={-1.45} y={0.62} dx={ex.driveRdx} />

      {/* 悬架：螺旋弹簧 + 减振器（随底盘） */}
      {STRUTS.map(([sx, sz], i) => (
        <group key={i} position={[sx, 0.46, sz]}>
          <mesh geometry={G.spring} material={M.spring} />
          <mesh geometry={G.damper} material={M.frame} position={[0, 0.16, 0]} />
          <mesh geometry={G.rod} material={M.metal} position={[0, 0.37, 0]} />
          <mesh geometry={G.mount} material={M.frame} position={[0, 0.42, 0]} />
        </group>
      ))}

      {/* 车轮 ×4（外扩 ±z） */}
      {WHEELS.map(([wx, s], i) => (
        <group key={i} position={[wx, 0.34, s * (0.86 + ex.wheelDz)]}>
          <mesh geometry={G.tire} material={M.tire} />
          <mesh geometry={G.rim} material={M.rim} />
          <mesh geometry={G.hub} material={M.ink} />
          {[1, -1].map((face) =>
            SPOKE_ANGLES.map((ang, k) => (
              <group key={`${face}-${k}`} rotation={[0, 0, ang]}>
                <mesh geometry={G.spoke} material={M.ink} position={[0, 0.107, face * 0.134]} />
              </group>
            ))
          )}
        </group>
      ))}
    </group>
  );
};
