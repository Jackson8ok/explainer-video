import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  text: string;
  sub?: string;
  /** 落点（0~1 屏幕比例） */
  x?: number;
  y?: number;
  /** 字号倍率（基准 150px @ 1080p 横屏） */
  size?: number;
  accent?: string;
  /** 倾斜角度（度） */
  rotate?: number;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * v3 · 关键词"砸屏"：2.2 倍瞬间砸到 1 倍 + 落地衰减抖动 + 倾斜强调色块 + 可选副标。
 * 属于标注/强调层（不吃排版流），用 x/y 定位在画面任意位置。
 */
export const KeywordStamp: React.FC<Props> = ({
  text,
  sub = "",
  x = 0.5,
  y = 0.44,
  size = 1,
  accent = "orange",
  rotate = -3,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0 || !text) return null;

  const col = accentOf(theme, accent);
  const hitF = Math.max(1, Math.round(0.22 * fps)); // 砸到位所用帧数
  const p = interpolate(f, [0, hitF], [0, 1], clamp);
  const e = 1 - Math.pow(1 - p, 4);
  const scale = 2.2 - 1.2 * e;
  // 落地后的短促冲击抖动（衰减）
  const sinceHit = Math.max(0, f - hitF);
  const amp = 6 * Math.exp(-sinceHit * 0.55);
  const dx = Math.sin(sinceHit * 2.6) * amp;
  const dy = Math.cos(sinceHit * 3.4) * amp * 0.55;
  // 色块比文字晚半拍、从中间向两侧扫开
  const slabP = interpolate(
    f,
    [Math.round(hitF * 0.55), hitF + Math.round(0.12 * fps)],
    [0, 1],
    clamp
  );
  const slabE = 1 - Math.pow(1 - slabP, 3);

  const base = narrow ? 176 : 150;
  const fs = Math.round(base * k * Math.max(0.3, size));
  const padX = Math.round(fs * 0.34);
  const padY = Math.round(fs * 0.14);

  return (
    <div
      style={{
        position: "absolute",
        left: num(x, 0.5) * W,
        top: num(y, 0.44) * H,
        transform: `translate(-50%, -50%) translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rotate}deg) scale(${scale.toFixed(4)})`,
        opacity: Math.min(1, f / 2 + 0.2),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: Math.round(14 * k),
      }}
    >
      <div
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* 倾斜色块（scaleX 扫开） */}
        <div
          style={{
            position: "absolute",
            left: -padX,
            right: -padX,
            top: -padY,
            bottom: -padY,
            borderRadius: Math.round(fs * 0.16),
            background: `linear-gradient(100deg, ${col} 0%, ${alpha(col, 0.86)} 100%)`,
            transform: `scaleX(${slabE.toFixed(4)}) skewX(-6deg)`,
            boxShadow: joinShadow(
              `0 18px 60px ${glow(theme, col, 0.45)}`,
              `0 0 0 4px ${theme.color.cardLine}`
            ),
          }}
        />
        <div
          style={{
            position: "relative",
            fontSize: fs,
            fontWeight: 900,
            letterSpacing: Math.round(fs * 0.04),
            lineHeight: 1.1,
            color: theme.color.onAccent,
            whiteSpace: "nowrap",
            fontFamily: theme.fontFamily,
          }}
        >
          {text}
        </div>
      </div>
      {sub ? (
        <div
          style={{
            padding: `${Math.round(8 * k)}px ${Math.round(22 * k)}px`,
            borderRadius: 999,
            background: alpha(theme.color.scrim, 0.7),
            border: `1px solid ${alpha(col, 0.45)}`,
            color: theme.color.ink,
            fontSize: Math.round(32 * k),
            fontWeight: 600,
            letterSpacing: Math.round(3 * k),
            whiteSpace: "nowrap",
            opacity: slabE,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
};
