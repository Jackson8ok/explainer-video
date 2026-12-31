import { Easing, interpolate } from "remotion";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 缓入缓出（cubic in-out） */
export const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

/** 0→1 缓出（cubic out，用于标签 / 字幕入场） */
export const easeOut = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

/** 关键帧（30fps 帧号） */
export const TL = {
  cut: [26, 48], // 近侧半壳滑出 + 剖面露出
  body: [66, 90], // 车身抬起
  battery: [96, 118], // 电池包下沉
  driveF: [122, 142], // 前电驱前移
  driveR: [126, 146], // 后电驱后移
  wheel: [150, 178], // 四轮外扩
  end: [378, 392], // 片尾题卡淡入（12.6s→）
} as const;

/** 拆解位移量（米） */
export const MOVES = { bodyY: 1.5, batteryY: -1.05, driveX: 1.18, wheelZ: 1.14 };

export type Ex = {
  cut: number;
  body: number;
  battery: number;
  driveF: number;
  driveR: number;
  wheel: number;
  bodyDy: number;
  battDy: number;
  driveFdx: number;
  driveRdx: number;
  wheelDz: number;
};

export function explode(frame: number): Ex {
  const cut = ease(frame, TL.cut[0], TL.cut[1]);
  const body = ease(frame, TL.body[0], TL.body[1]);
  const battery = ease(frame, TL.battery[0], TL.battery[1]);
  const driveF = ease(frame, TL.driveF[0], TL.driveF[1]);
  const driveR = ease(frame, TL.driveR[0], TL.driveR[1]);
  const wheel = ease(frame, TL.wheel[0], TL.wheel[1]);
  return {
    cut,
    body,
    battery,
    driveF,
    driveR,
    wheel,
    bodyDy: body * MOVES.bodyY,
    battDy: battery * MOVES.batteryY,
    driveFdx: driveF * MOVES.driveX,
    driveRdx: -driveR * MOVES.driveX,
    wheelDz: wheel * MOVES.wheelZ,
  };
}

/** 标签入场帧（各总成就位前后弹出） */
export const LABEL_T = {
  body: 80,
  battery: 110,
  driveF: 136,
  driveR: 142,
  wheel: 168,
  susp: 180,
} as const;

/** 总览段「点名」轮巡：每个标签的高亮脉冲起点（帧）与脉冲长度 */
export const PULSE_T = { body: 206, battery: 232, driveF: 258, driveR: 284, wheel: 310, susp: 336 } as const;
export const PULSE_LEN = 24;
