import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, glow, joinShadow, useTheme } from "../theme";

type Side = {
  title: string;
  points: string | string[];
  color?: string;
};

type Props = {
  leftTitle: string;
  leftPoints: string | string[];
  leftColor?: string;
  rightTitle: string;
  rightPoints: string | string[];
  rightColor?: string;
  /** 右卡比左卡晚多少帧入场 */
  rightDelay?: number;
  start?: number;
};

const toList = (v?: string | string[]): string[] => {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return String(v)
    .split(/[,，、;；]/)
    .map((s) => s.trim())
    .filter(Boolean);
};

const SideCard: React.FC<{
  side: Side;
  frame: number;
  fps: number;
  delay: number;
  k: number;
  portrait: boolean;
}> = ({ side, frame, fps, delay, k, portrait }) => {
  const theme = useTheme();
  const f = frame - delay;
  // 右卡还没到点时也占住位置（透明度 0），避免左卡先撑满整行、右卡入场时布局"跳一下"
  const s = f < 0 ? 0 : pop(f, fps, 0, 16, 100);
  const col = accentOf(theme, side.color);
  const points = toList(side.points);

  return (
    <div
      style={{
        flex: portrait ? undefined : 1,
        width: portrait ? 940 : undefined,
        boxSizing: "border-box",
        padding: `${Math.round(46 * k)}px ${Math.round(54 * k)}px`,
        borderRadius: theme.radius.lg,
        background: theme.color.card,
        border: `${theme.cardBorderWidth}px solid ${theme.color.cardLine}`,
        borderTop: `6px solid ${col}`,
        boxShadow: joinShadow(theme.shadow.card, `0 0 50px ${glow(theme, col, 0.12)}`),
        opacity: Math.min(1, s * 1.2),
        transform: `translateY(${(1 - s) * 44}px)`,
      }}
    >
      <div
        style={{
          fontSize: Math.round(52 * k),
          fontWeight: 900,
          color: col,
          letterSpacing: 2,
          marginBottom: Math.round(24 * k),
        }}
      >
        {side.title}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: Math.round(18 * k) }}>
        {points.map((p, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: Math.round(18 * k),
              fontSize: Math.round(40 * k),
              lineHeight: 1.45,
              color: theme.color.body,
              fontWeight: 500,
            }}
          >
            <span
              style={{
                flex: "0 0 auto",
                width: 14,
                height: 14,
                borderRadius: 7,
                background: col,
                marginTop: Math.round(18 * k),
                boxShadow: `0 0 14px ${glow(theme, col, 0.8)}`,
              }}
            />
            <span>{p}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** 左右对比卡：A vs B */
export const CompareCard: React.FC<Props> = ({
  leftTitle,
  leftPoints,
  leftColor = "cyan",
  rightTitle,
  rightPoints,
  rightColor = "orange",
  rightDelay = 12,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  if (frame < start) return null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: narrow ? "column" : "row",
        alignItems: "stretch",
        gap: Math.round(44 * k),
        width: narrow ? 940 : 1560,
      }}
    >
      <SideCard
        side={{ title: leftTitle, points: leftPoints, color: leftColor }}
        frame={frame}
        fps={fps}
        delay={start}
        k={k}
        portrait={narrow}
      />
      <SideCard
        side={{ title: rightTitle, points: rightPoints, color: rightColor }}
        frame={frame}
        fps={fps}
        delay={start + rightDelay}
        k={k}
        portrait={narrow}
      />
    </div>
  );
};
