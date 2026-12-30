import type React from "react";
import type { TransitionSpec } from "./schema";

export type TransKind = NonNullable<TransitionSpec["type"]>;

export const isTrans = (t?: TransitionSpec | null): boolean =>
  !!t && t.type !== "cut" && t.dur > 0;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (u: number) => 1 - Math.pow(1 - u, 3);
const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * 入场转场：新场景叠在旧场景上方，p∈[0,1] 从 0 走到 1。
 * 返回 wrapper 样式 + 可选的白闪强度（flash）。
 */
export function enterStyle(
  kind: TransKind | undefined,
  p: number,
  W: number,
  /** 遮罩阴影色 "r,g,b"（取风格包 color.shadow，扁平风格=底色即隐身） */
  shadowRgb = "0,0,0"
): { wrap: React.CSSProperties; flash?: number } {
  const q = clamp01(p);
  switch (kind) {
    case "fade":
      return { wrap: { opacity: smooth(q) } };
    case "slide-over": {
      const e = easeOutCubic(q);
      return {
        wrap: {
          transform: `translateX(${(1 - e) * W}px)`,
          boxShadow: `-40px 0 90px rgba(${shadowRgb},${(0.5 * e).toFixed(3)})`,
        },
      };
    }
    case "zoom-through": {
      const e = easeOutCubic(q);
      return {
        wrap: {
          opacity: Math.min(1, q * 1.5),
          transform: `scale(${(0.82 + 0.18 * e).toFixed(4)})`,
        },
      };
    }
    case "wipe": {
      const e = smooth(q);
      return { wrap: { clipPath: `inset(0 ${((1 - e) * 100).toFixed(2)}% 0 0)` } };
    }
    case "flash": {
      const e = easeOutCubic(q);
      return {
        wrap: {
          opacity: Math.min(1, q * 1.8),
          transform: `scale(${(0.94 + 0.06 * e).toFixed(4)})`,
        },
        flash: Math.sin(Math.PI * Math.min(1, q * 1.15)) * 0.85,
      };
    }
    default:
      return { wrap: {} };
  }
}

/**
 * 退场转场：旧场景在尾部多停留 dur 帧，p∈[0,1]。
 * 新场景在上层，所以这里只做"被盖住时"的配合动作。
 */
export function exitStyle(
  kind: TransKind | undefined,
  p: number,
  W: number
): React.CSSProperties {
  const q = clamp01(p);
  switch (kind) {
    case "slide-over": {
      const e = smooth(q);
      return {
        transform: `translateX(${(-0.14 * W * e).toFixed(2)}px)`,
        filter: `brightness(${(1 - 0.45 * e).toFixed(3)})`,
      };
    }
    case "zoom-through": {
      return {
        transform: `scale(${(1 + 0.55 * q * q).toFixed(4)})`,
        opacity: Math.max(0, 1 - q * 1.6),
      };
    }
    case "flash": {
      const e = smooth(q);
      return { transform: `scale(${(1 + 0.04 * e).toFixed(4)})` };
    }
    default:
      return {};
  }
}
