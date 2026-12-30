import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, glow, useTheme } from "../theme";

type Props = {
  title: string;
  sub?: string;
  tag?: string;
  accent?: string;
  /** center = 居中大标题；left = 左对齐（给主持人全屏画面留出右侧） */
  align?: "center" | "left";
  /** 字号倍率（默认 1），大标题配合 left 时常用 0.85 左右 */
  size?: number;
  /** 入场帧（场景内绝对帧号，由 SceneRenderer 传入） */
  start?: number;
};

/** 大标题卡：标签小字 + 主标题 + 生长强调线 + 副标题 */
export const TitleCard: React.FC<Props> = ({
  title,
  sub = "",
  tag = "",
  accent = "orange",
  align = "center",
  size = 1,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k } = useLayout();
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const col = accentOf(theme, accent);
  const s = pop(f, fps, 0, 16, 90);
  const line = interpolate(f, [10, 34], [0, 1], clamp);
  const left = align === "left";
  const sz = Math.max(0.4, size);
  const small = Math.max(0.8, sz);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: left ? "flex-start" : "center",
        textAlign: left ? "left" : "center",
        opacity: Math.min(1, s * 1.15),
        transform: `translateY(${(1 - s) * 46}px)`,
      }}
    >
      {tag ? (
        <div
          style={{
            fontSize: Math.round(28 * k * small),
            letterSpacing: 8,
            color: col,
            fontWeight: 700,
            marginBottom: Math.round(26 * k * sz),
          }}
        >
          {tag}
        </div>
      ) : null}
      <div
        style={{
          fontSize: Math.round(128 * k * sz),
          fontWeight: 900,
          letterSpacing: 3,
          lineHeight: 1.15,
          color: theme.color.ink,
          textShadow: theme.shadow.text,
        }}
      >
        {title}
      </div>
      <div
        style={{
          height: Math.max(4, Math.round(6 * sz)),
          width: Math.round(200 * k * small * line),
          borderRadius: 3,
          background: col,
          margin: `${Math.round(34 * k * sz)}px 0`,
          boxShadow: `0 0 26px ${glow(theme, col, 0.75)}`,
        }}
      />
      {sub ? (
        <div
          style={{
            fontSize: Math.round(40 * k * small),
            letterSpacing: 5,
            color: theme.color.sub,
            fontWeight: 500,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
};
