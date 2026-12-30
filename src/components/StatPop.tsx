import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, fmt, pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, glow, useTheme } from "../theme";

type Props = {
  value: number;
  unit?: string;
  label?: string;
  source?: string;
  decimals?: number;
  accent?: string;
  start?: number;
};

/** 大数字滚动：label 小字 -> 超大数字 count-up -> 来源角标 */
export const StatPop: React.FC<Props> = ({
  value,
  unit = "",
  label = "",
  source = "",
  decimals,
  accent = "orange",
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k } = useLayout();
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const col = accentOf(theme, accent);
  const s = pop(f, fps, 0, 15, 110);
  // 34 帧内从 0 滚到目标值（ease-out）
  const raw = interpolate(f, [0, 34], [0, 1], clamp);
  const shown = value * (1 - Math.pow(1 - raw, 3));
  const bar = interpolate(f, [16, 44], [0, 1], clamp);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        opacity: Math.min(1, s * 1.15),
        transform: `translateY(${(1 - s) * 42}px) scale(${0.94 + 0.06 * s})`,
      }}
    >
      {label ? (
        <div
          style={{
            fontSize: Math.round(38 * k),
            letterSpacing: 6,
            color: theme.color.sub,
            fontWeight: 600,
            marginBottom: Math.round(10 * k),
          }}
        >
          {label}
        </div>
      ) : null}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: Math.round(18 * k),
          lineHeight: 1,
        }}
      >
        <div
          style={{
            fontSize: Math.round(230 * k),
            fontWeight: 900,
            letterSpacing: -4,
            fontVariantNumeric: "tabular-nums",
            color: theme.color.ink,
            textShadow: `0 16px 70px ${glow(theme, col, 0.35)}`,
          }}
        >
          {fmt(shown, decimals)}
        </div>
        {unit ? (
          <div
            style={{
              fontSize: Math.round(72 * k),
              fontWeight: 800,
              color: col,
            }}
          >
            {unit}
          </div>
        ) : null}
      </div>
      <div
        style={{
          height: 5,
          width: Math.round(260 * k * bar),
          borderRadius: 3,
          background: col,
          marginTop: Math.round(26 * k),
          boxShadow: `0 0 24px ${glow(theme, col, 0.7)}`,
        }}
      />
      {source ? (
        <div
          style={{
            marginTop: Math.round(24 * k),
            fontSize: Math.round(26 * k),
            letterSpacing: 2,
            color: theme.color.mute,
          }}
        >
          {source}
        </div>
      ) : null}
    </div>
  );
};
