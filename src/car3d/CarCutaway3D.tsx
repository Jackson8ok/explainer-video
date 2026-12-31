import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { C, HEIGHT, WIDTH } from "./spec";
import { camState } from "./camera";
import { explode } from "./timeline";
import { CarModel } from "./CarModel";
import { DOTS, Overlay } from "./Overlay";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 把 ThreeCanvas 相机锁到 camState(frame)（与 Overlay 的 2D 投影同一套参数） */
const CameraRig: React.FC<{ frame: number }> = ({ frame }) => {
  const { camera } = useThree();
  const c = camState(frame);
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(c.pos[0], c.pos[1], c.pos[2]);
  cam.fov = c.fov;
  cam.near = 0.1;
  cam.far = 200;
  cam.lookAt(c.target[0], c.target[1], c.target[2]);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return null;
};

/** 动效音效（lib 音色，音量 0.16–0.3 压在 BGM 之上） */
const SFX: { f: number; file: string; vol: number }[] = [
  { f: 6, file: "pop", vol: 0.3 }, // 片头标题
  { f: 26, file: "whoosh", vol: 0.3 }, // 剖切
  { f: 46, file: "pop", vol: 0.24 }, // 剖面露出
  { f: 66, file: "whoosh-alt", vol: 0.3 }, // 车身抬起
  { f: 80, file: "pop", vol: 0.26 }, // 车身壳体标注
  { f: 96, file: "whoosh-alt", vol: 0.28 }, // 电池下沉
  { f: 110, file: "pop", vol: 0.26 }, // 电池标注
  { f: 122, file: "whoosh", vol: 0.3 }, // 电驱拆出
  { f: 136, file: "pop", vol: 0.24 }, // 前电驱标注
  { f: 142, file: "pop", vol: 0.22 }, // 后电驱标注
  { f: 150, file: "whoosh-alt", vol: 0.3 }, // 车轮外扩
  { f: 168, file: "pop", vol: 0.26 }, // 车轮标注
  { f: 180, file: "pop", vol: 0.22 }, // 悬架标注
  { f: 196, file: "blip", vol: 0.18 }, // 章节 03
  { f: 206, file: "tick", vol: 0.16 }, // 总览点名 ×6
  { f: 232, file: "tick", vol: 0.16 },
  { f: 258, file: "tick", vol: 0.16 },
  { f: 284, file: "tick", vol: 0.16 },
  { f: 302, file: "pop-soft", vol: 0.22 }, // 收束字幕
  { f: 310, file: "tick", vol: 0.16 },
  { f: 336, file: "tick", vol: 0.16 },
  { f: 381, file: "confirm", vol: 0.3 }, // 片尾题卡
];

export const CarCutaway3D: React.FC = () => {
  const frame = useCurrentFrame();
  const ex = explode(frame);

  return (
    <AbsoluteFill style={{ background: C.bg0, backgroundImage: DOTS, backgroundSize: "44px 44px" }}>
      <ThreeCanvas
        width={WIDTH}
        height={HEIGHT}
        camera={{ fov: 30, near: 0.1, far: 200, position: [6, 4, 9] }}
        gl={{ antialias: true, alpha: true }}
        flat
      >
        <CameraRig frame={frame} />
        <ambientLight intensity={0.62} />
        <directionalLight position={[6, 10, 7]} intensity={1.05} />
        <directionalLight position={[-7, 5, -4]} intensity={0.32} />
        <directionalLight position={[2, 5, -8]} intensity={0.2} />
        <CarModel ex={ex} />
      </ThreeCanvas>

      <Overlay />

      {/* BGM：15s editorial bed（scripts/bgm_synth.py 合成），头尾淡入淡出 */}
      <Audio
        src={staticFile("car3d/bgm.wav")}
        volume={(f) => interpolate(f, [0, 10, 430, 450], [0, 1, 1, 0], clamp) * 0.2}
      />
      {SFX.map((s, i) => (
        <Sequence key={i} from={s.f}>
          <Audio src={staticFile(`audio/sfx/lib/${s.file}.ogg`)} volume={s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
