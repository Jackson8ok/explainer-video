import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useLayout } from "../layout";
import type { CamKey, Punch } from "../schema";
import { alpha, useTheme } from "../theme";

const easeInOut = (u: number): number =>
  u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

/**
 * 虚拟摄像机：把场景内容放进一层可推拉摇移的舞台。
 * - keys:   关键帧 [{t 秒, s 缩放, x/y 偏移}]，帧间三次缓动
 * - punches: 关键词"怼一下" [{at 秒, s}]，0.07s 内冲到 s 再指数回弹
 * - 叠一层极轻的"呼吸"漂移，避免画面死板
 * 竖屏时 x/y 按 k 系数缩放，取景与横屏保持近似构图。
 */
export const Camera: React.FC<{
  keys?: CamKey[];
  punches?: Punch[];
  children: React.ReactNode;
}> = ({ keys = [], punches = [], children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k } = useLayout();
  const theme = useTheme();
  const t = frame / fps;

  let s = 1;
  let x = 0;
  let y = 0;

  if (keys.length) {
    const ks = [...keys].sort((a, b) => a.t - b.t);
    if (t <= ks[0].t) {
      s = ks[0].s;
      x = ks[0].x;
      y = ks[0].y;
    } else if (t >= ks[ks.length - 1].t) {
      const q = ks[ks.length - 1];
      s = q.s;
      x = q.x;
      y = q.y;
    } else {
      for (let i = 0; i < ks.length - 1; i++) {
        const a = ks[i];
        const b = ks[i + 1];
        if (t >= a.t && t < b.t) {
          const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t));
          s = a.s + (b.s - a.s) * u;
          x = a.x + (b.x - a.x) * u;
          y = a.y + (b.y - a.y) * u;
          break;
        }
      }
    }
  }

  for (const p of punches) {
    const dt = t - p.at;
    if (dt >= 0 && dt < 1.4) {
      const imp = dt < 0.07 ? dt / 0.07 : Math.exp(-(dt - 0.07) * 8);
      s *= 1 + (p.s - 1) * imp;
    }
  }

  // 呼吸感微动
  x += Math.sin(t * 1.31) * 2.2;
  y += Math.cos(t * 1.07) * 1.6;
  const rot = Math.sin(t * 0.83) * 0.1;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          transform: `translate3d(${(x * k).toFixed(2)}px, ${(y * k).toFixed(2)}px, 0) scale(${s.toFixed(4)}) rotate(${rot.toFixed(3)}deg)`,
          transformOrigin: "50% 50%",
        }}
      >
        {children}
      </AbsoluteFill>
      {/* 镜头四角轻微暗角，推近时更聚焦 */}
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: `radial-gradient(ellipse at 50% 50%, transparent 58%, ${alpha(theme.color.vignette, theme.effect.vignette)} 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
