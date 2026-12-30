import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, fmt } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  value: number | string;
  unit?: string;
  label?: string;
  decimals?: number;
  /** 趋势箭头：up 绿色 ▲ / down 红色 ▼ */
  direction?: "up" | "down" | "";
  accent?: string;
  /** 落点（0~1 屏幕比例） */
  x?: number;
  y?: number;
  /** 字号倍率（基准 210px @ 1080p 横屏） */
  size?: number;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * v3 · 关键数字"冲击"：2.4 倍瞬间砸到 1 倍 + 落地扩散光环 + 衰减抖动 + 可选涨跌箭头。
 * 与 StatPop（居中滚动）互补：NumberHit 是 overlay 层的"砸屏数字"，可叠在任意画面上。
 */
export const NumberHit: React.FC<Props> = ({
  value,
  unit = "",
  label = "",
  decimals,
  direction = "",
  accent = "orange",
  x = 0.5,
  y = 0.42,
  size = 1,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const col = accentOf(theme, accent);
  const hitF = Math.max(1, Math.round(0.24 * fps));
  const p = interpolate(f, [0, hitF], [0, 1], clamp);
  const e = 1 - Math.pow(1 - p, 4);
  const scale = 2.4 - 1.4 * e;
  const sinceHit = Math.max(0, f - hitF);
  const amp = 7 * Math.exp(-sinceHit * 0.5);
  const dx = Math.sin(sinceHit * 2.8) * amp;
  const dy = Math.cos(sinceHit * 3.5) * amp * 0.5;
  // 落地后扩散的光环
  const ringT = interpolate(sinceHit, [0, Math.round(0.55 * fps)], [0, 1], clamp);
  const ringD = Math.round(scale > 0 ? (narrow ? 520 : 560) * (0.55 + ringT * 0.95) : 0);
  const ringO = (1 - ringT) * 0.55;

  const text = typeof value === "number" ? fmt(value, decimals) : String(value);
  const base = narrow ? 250 : 210;
  const fs = Math.round(base * k * Math.max(0.3, size));
  const dirCol = direction === "up" ? theme.color.up : direction === "down" ? theme.color.down : col;

  return (
    <div
      style={{
        position: "absolute",
        left: num(x, 0.5) * W,
        top: num(y, 0.42) * H,
        transform: `translate(-50%, -50%) translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`,
        opacity: Math.min(1, f / 2 + 0.2),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          gap: Math.round(14 * k),
          transform: `scale(${scale.toFixed(4)})`,
        }}
      >
        {/* 扩散光环 */}
        {ringT < 1 ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: ringD,
              height: ringD,
              marginLeft: -ringD / 2,
              marginTop: -ringD / 2,
              borderRadius: "50%",
              border: `${Math.max(4, Math.round(6 * k))}px solid ${alpha(col, ringO)}`,
              boxShadow: `0 0 40px ${glow(theme, col, ringO * 0.7)}`,
              pointerEvents: "none",
            }}
          />
        ) : null}
        <div
          style={{
            position: "relative",
            fontSize: fs,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: -2,
            fontVariantNumeric: "tabular-nums",
            color: theme.color.ink,
            textShadow: joinShadow(
              `0 14px 60px ${glow(theme, col, 0.5)}`,
              `0 4px 0 ${alpha(theme.color.shadow, 0.35)}`
            ),
            whiteSpace: "nowrap",
          }}
        >
          {text}
        </div>
        {unit ? (
          <div
            style={{
              position: "relative",
              fontSize: Math.round(fs * 0.4),
              fontWeight: 800,
              color: col,
              textShadow: `0 8px 34px ${glow(theme, col, 0.55)}`,
              whiteSpace: "nowrap",
            }}
          >
            {unit}
          </div>
        ) : null}
        {direction ? (
          <svg
            width={Math.round(fs * 0.44)}
            height={Math.round(fs * 0.44)}
            viewBox="0 0 100 100"
            style={{ position: "relative", filter: `drop-shadow(0 6px 18px ${glow(theme, dirCol, 0.6)})` }}
          >
            {direction === "up" ? (
              <path d="M50 8 L94 66 H64 V94 H36 V66 H6 Z" fill={dirCol} />
            ) : (
              <path d="M50 92 L6 34 H36 V6 H64 V34 H94 Z" fill={dirCol} />
            )}
          </svg>
        ) : null}
      </div>
      {label ? (
        <div
          style={{
            marginTop: Math.round(10 * k),
            fontSize: Math.round(46 * k),
            fontWeight: 600,
            letterSpacing: Math.round(4 * k),
            color: theme.color.sub,
            textShadow: theme.shadow.label,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};
