import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, pop } from "../anim";
import { useLayout } from "../layout";
import { alpha, glow, useTheme } from "../theme";

type KB = "in" | "out" | "left" | "right" | "up" | "down" | "none";

type Props = {
  src: string;
  /** full = 整屏背景（在舞台最底层）；half = 半幅配图卡（参与排版流） */
  fit?: "full" | "half";
  kenburns?: KB;
  /** 仅 full：压暗强度 0~1（默认 0.6） */
  dim?: number;
  caption?: string;
  source?: string;
  start?: number;
  /** Ken Burns 持续帧数（默认 10s） */
  kbDur?: number;
};

function kbTransform(kb: KB, p: number): React.CSSProperties {
  switch (kb) {
    case "in":
      return { transform: `scale(${(1.07 + 0.13 * p).toFixed(4)})` };
    case "out":
      return { transform: `scale(${(1.2 - 0.13 * p).toFixed(4)})` };
    case "left":
      return { transform: `scale(1.16) translateX(${(3.2 - 6.4 * p).toFixed(3)}%)` };
    case "right":
      return { transform: `scale(1.16) translateX(${(-3.2 + 6.4 * p).toFixed(3)}%)` };
    case "up":
      return { transform: `scale(1.16) translateY(${(2.6 - 5.2 * p).toFixed(3)}%)` };
    case "down":
      return { transform: `scale(1.16) translateY(${(-2.6 + 5.2 * p).toFixed(3)}%)` };
    default:
      return {};
  }
}

/**
 * v2 配图组件：
 * - fit=full：整屏背景图 + Ken Burns 缓推/横移 + 压暗 + 暗角 + 左上角图注（不参与排版流，垫在舞台最底层）
 * - fit=half：半幅相片卡（圆角/描边/投影/图注），参与排版流
 */
export const ImageScene: React.FC<Props> = ({
  src,
  fit = "full",
  kenburns = "in",
  dim = 0.6,
  caption = "",
  source = "",
  start = 0,
  kbDur,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const dur = kbDur ?? fps * 10;
  const p = interpolate(f, [0, dur], [0, 1], clamp);
  const fadeIn = interpolate(f, [0, Math.round(0.45 * fps)], [0, 1], clamp);

  if (fit === "half") {
    const s = pop(f, fps, 0, 16, 100);
    return (
      <div
        style={{
          width: narrow ? 920 : 880,
          opacity: Math.min(1, s * 1.2),
          transform: `translateY(${(1 - s) * 40}px) scale(${0.96 + 0.04 * s})`,
        }}
      >
        <div
          style={{
            position: "relative",
            borderRadius: theme.radius.lg,
            overflow: "hidden",
            aspectRatio: "16 / 10",
            boxShadow: `${theme.shadow.card}, 0 0 0 1px ${theme.color.cardLine}`,
            background: theme.color.surface,
          }}
        >
          <Img
            src={staticFile(src)}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              ...kbTransform(kenburns, p),
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(180deg, rgba(0,0,0,0) 55%, ${alpha(theme.color.vignette, 0.5)} 100%)`,
            }}
          />
        </div>
        {caption || source ? (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 24,
              marginTop: Math.round(16 * k),
              padding: "0 6px",
            }}
          >
            <div
              style={{
                fontSize: Math.round(30 * k),
                color: theme.color.sub,
                fontWeight: 600,
                letterSpacing: 1,
              }}
            >
              {caption}
            </div>
            <div
              style={{
                fontSize: Math.round(22 * k),
                color: theme.color.mute,
                letterSpacing: 1,
                whiteSpace: "nowrap",
              }}
            >
              {source}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const d = Math.max(0, Math.min(0.9, dim));
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: fadeIn }}>
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          ...kbTransform(kenburns, p),
        }}
      />
      {/* 压暗 + 中心径向暗角，保证前景文字可读 */}
      <div style={{ position: "absolute", inset: 0, background: alpha(theme.color.bg0, d) }} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 0%, ${alpha(theme.color.bg0, 0.5)} 100%)`,
        }}
      />
      {caption ? (
        <div
          style={{
            position: "absolute",
            left: narrow ? 40 : 64,
            top: narrow ? 44 : 36,
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              background: theme.color.accent,
              boxShadow: `0 0 12px ${glow(theme, theme.color.accent, 0.8)}`,
            }}
          />
          <span
            style={{
              fontSize: Math.round(24 * k),
              color: alpha(theme.color.onMedia, 0.72),
              letterSpacing: 2,
            }}
          >
            {caption}
            {source ? ` · ${source}` : ""}
          </span>
        </div>
      ) : null}
    </div>
  );
};
