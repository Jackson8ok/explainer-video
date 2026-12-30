import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, useTheme } from "../theme";

const MASK = "radial-gradient(ellipse at 50% 45%, black 0%, transparent 78%)";

/**
 * 全片统一背景（由风格包 theme.background 驱动）：
 * - kind "aurora"：渐变底 + 缓慢漂移的三团光晕（默认深空科技风）
 * - kind "plain" ：纯渐变底 + 可选点阵 / 网格底纹（扁平矢量 / 手绘纸感）
 * 光晕用极低透明度画大圆，保证"有质感但不抢内容"。
 */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const theme = useTheme();
  const bg = theme.background;
  const t = frame / fps;
  const drift = Math.sin(t * 0.35) * 40;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(160deg, ${theme.color.bg0} 0%, ${theme.color.bg1} 45%, ${theme.color.bg2} 100%)`,
      }}
    >
      {bg.kind === "aurora" ? (
        <>
          <div
            style={{
              position: "absolute",
              width: 1200,
              height: 1200,
              borderRadius: "50%",
              left: -300 + drift,
              top: -420,
              background: `radial-gradient(circle, ${alpha(theme.color.violet, 0.12)} 0%, transparent 62%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 1300,
              height: 1300,
              borderRadius: "50%",
              right: -360 - drift,
              bottom: -560,
              background: `radial-gradient(circle, ${alpha(theme.color.accent, 0.1)} 0%, transparent 62%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 900,
              height: 900,
              borderRadius: "50%",
              left: "36%",
              top: "24%",
              background: `radial-gradient(circle, ${alpha(theme.color.cyan, 0.07)} 0%, transparent 60%)`,
            }}
          />
        </>
      ) : null}
      {bg.grid ? (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${alpha(bg.grid.color, bg.grid.alpha)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(bg.grid.color, bg.grid.alpha)} 1px, transparent 1px)`,
            backgroundSize: `${bg.grid.size}px ${bg.grid.size}px`,
            maskImage: MASK,
            WebkitMaskImage: MASK,
          }}
        />
      ) : null}
      {bg.dots ? (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(circle, ${alpha(bg.dots.color, bg.dots.alpha)} ${bg.dots.dot ?? 2}px, transparent ${bg.dots.dot ?? 2}px)`,
            backgroundSize: `${bg.dots.size}px ${bg.dots.size}px`,
            maskImage: MASK,
            WebkitMaskImage: MASK,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
