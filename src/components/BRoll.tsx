import React from "react";
import { OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import { useLayout } from "../layout";
import { alpha, glow, useTheme } from "../theme";

type KB = "in" | "out" | "left" | "right" | "none";

type Props = {
  src: string;
  kenburns?: KB;
  /** 压暗强度 0~1（默认 0.6） */
  dim?: number;
  caption?: string;
  source?: string;
  playbackRate?: number;
  /** Ken Burns 持续帧数（默认铺满本场景剩余时长） */
  kbDur?: number;
  start?: number;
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
    default:
      return {};
  }
}

/**
 * v3 · 视频空镜：整屏静音 b-roll（OffthreadVideo，cover 裁切）+ Ken Burns 缓推 + 压暗/暗角 + 左上角图注。
 * 不参与排版流，垫在舞台最底层（和 Image fit=full 同一层）。
 * 片段比场景短时停在最后一帧；比场景长则自然播到场景结束。
 */
export const BRoll: React.FC<Props> = ({
  src,
  kenburns = "in",
  dim = 0.6,
  caption = "",
  source = "",
  playbackRate = 1,
  kbDur,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0 || !src) return null;

  const dur = kbDur ?? Math.max(fps * 6, durationInFrames - start);
  const p = interpolate(f, [0, dur], [0, 1], clamp);
  const fadeIn = interpolate(f, [0, Math.round(0.45 * fps)], [0, 1], clamp);
  const d = Math.max(0, Math.min(0.9, dim));

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: fadeIn }}>
      <div style={{ position: "absolute", inset: 0, ...kbTransform(kenburns, p) }}>
        <OffthreadVideo
          muted
          playbackRate={playbackRate}
          src={staticFile(src)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>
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
