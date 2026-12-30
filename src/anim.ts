import { interpolate, spring } from "remotion";

export const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** 从 start 帧开始、持续 dur 帧的 0→1 线性爬升 */
export function ramp(frame: number, start: number, dur: number): number {
  return interpolate(frame - start, [0, dur], [0, 1], clamp);
}

/** 带一点回弹的入场弹簧，返回 0→1 */
export function pop(
  frame: number,
  fps: number,
  start: number,
  damping = 14,
  stiffness = 120
): number {
  if (frame < start) return 0;
  return spring({
    frame: frame - start,
    fps,
    config: { damping, stiffness },
  });
}

/** 数字格式化：整数不带小数点，小数保留 d 位 */
export function fmt(n: number, d?: number): string {
  const dec = d ?? (Number.isInteger(n) ? 0 : 1);
  return n.toFixed(dec);
}
