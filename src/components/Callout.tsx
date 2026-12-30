import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, useTheme } from "../theme";

type Props = {
  /** ring | box | underline | tag */
  style?: "ring" | "box" | "underline" | "tag";
  /** 目标区域（帧宽/高的 0~1 比例）：ring/box 的外接框；underline 的左端点+宽度；tag 的胶囊左上角 */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  /** tag 的箭头指向点（0~1 比例） */
  tx?: number;
  ty?: number;
  accent?: string;
  lw?: number;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * 重点标注层（整帧 SVG 覆盖层）：
 * - ring / box：手绘感描边（pathLength 描出）
 * - underline：波浪下划线扫出
 * - tag：强调胶囊 + 曲线箭头指向目标点
 * 坐标用 0~1 比例，横竖屏共用同一份标注。
 */
export const Callout: React.FC<Props> = ({
  style = "ring",
  x = 0.4,
  y = 0.4,
  w = 0.2,
  h = 0.1,
  text = "",
  tx,
  ty,
  accent = "orange",
  lw,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, k, portrait, square } = useLayout();
  const theme = useTheme();
  const narrow = portrait || square;
  const f = frame - start;
  if (f < 0) return null;

  const col = accentOf(theme, accent);
  const sw = lw ?? (narrow ? 5 : 7);
  const bx = num(x, 0.4) * W;
  const by = num(y, 0.4) * H;
  const bw = num(w, 0.2) * W;
  const bh = num(h, 0.1) * H;

  // 主描边进度（0.42s 画完）
  const p = interpolate(f, [0, Math.round(0.42 * fps)], [0, 1], clamp);
  const e = 1 - Math.pow(1 - p, 3);

  const svgStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
    overflow: "visible",
  };

  if (style === "tag") {
    const fs = Math.round(36 * k);
    const ph = Math.round(fs * 1.9);
    const pw = Math.round(Math.max(ph, [...text].length * fs * 1.04 + fs * 1.5));
    const s = pop(f, fps, 0, 13, 150);
    const cx = bx + pw / 2;
    const cy = by + ph / 2;

    const Tx = num(tx, -1) >= 0 ? num(tx, 0) * W : cx;
    const Ty = num(ty, -1) >= 0 ? num(ty, 0) * H : by + ph + 60;
    const Sx = Math.min(Math.max(Tx, bx + 4), bx + pw - 4);
    const Sy = Math.min(Math.max(Ty, by + 4), by + ph - 4);
    const dx = Tx - Sx;
    const dy = Ty - Sy;
    const dist = Math.hypot(dx, dy) || 1;
    // 二次曲线：中点沿法线弯一点，像手绘箭头
    const bend = dist * 0.16;
    const Cx = (Sx + Tx) / 2 + (-dy / dist) * bend;
    const Cy = (Sy + Ty) / 2 + (dx / dist) * bend;
    const lineP = interpolate(
      f,
      [Math.round(0.14 * fps), Math.round(0.14 * fps) + Math.round(0.36 * fps)],
      [0, 1],
      clamp
    );
    const le = 1 - Math.pow(1 - lineP, 3);
    const ux = (Tx - Cx) / (Math.hypot(Tx - Cx, Ty - Cy) || 1);
    const uy = (Ty - Cy) / (Math.hypot(Tx - Cx, Ty - Cy) || 1);
    const hs = 16 * k + 5;
    const a1 = `${Tx - ux * hs - uy * hs * 0.55},${Ty - uy * hs + ux * hs * 0.55}`;
    const a2 = `${Tx - ux * hs + uy * hs * 0.55},${Ty - uy * hs - ux * hs * 0.55}`;
    const headOpacity = lineP > 0.7 ? Math.min(1, (lineP - 0.7) / 0.3) : 0;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} style={svgStyle}>
        {dist > 24 ? (
          <>
            <path
              d={`M ${Sx} ${Sy} Q ${Cx} ${Cy} ${Tx} ${Ty}`}
              fill="none"
              stroke={col}
              strokeWidth={sw}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - le}
              style={{ filter: `drop-shadow(0 0 10px ${glow(theme, col, 0.55)})` }}
            />
            <polygon
              points={`${Tx},${Ty} ${a1} ${a2}`}
              fill={col}
              opacity={headOpacity}
              style={{ filter: `drop-shadow(0 0 8px ${glow(theme, col, 0.6)})` }}
            />
          </>
        ) : null}
        <g
          opacity={Math.min(1, s * 1.4)}
          transform={`translate(${cx} ${cy}) scale(${(0.75 + 0.25 * s).toFixed(4)}) translate(${-cx} ${-cy})`}
        >
          <rect
            x={bx}
            y={by}
            width={pw}
            height={ph}
            rx={ph / 2}
            fill={col}
            style={{ filter: `drop-shadow(0 10px 26px ${glow(theme, col, 0.4)})` }}
          />
          <text
            x={cx}
            y={cy + fs * 0.35}
            textAnchor="middle"
            fontSize={fs}
            fontWeight={800}
            fill={theme.color.onAccent}
            fontFamily={theme.fontFamily}
            letterSpacing={1}
          >
            {text}
          </text>
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={svgStyle}>
      {style === "ring" ? (
        <ellipse
          cx={bx + bw / 2}
          cy={by + bh / 2}
          rx={Math.max(8, bw / 2)}
          ry={Math.max(8, bh / 2)}
          fill="none"
          stroke={col}
          strokeWidth={sw}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - e}
          transform={`rotate(-4 ${bx + bw / 2} ${by + bh / 2})`}
          style={{ filter: `drop-shadow(0 0 12px ${glow(theme, col, 0.55)})` }}
        />
      ) : null}
      {style === "box" ? (
        <rect
          x={bx}
          y={by}
          width={bw}
          height={bh}
          rx={Math.min(24, bh * 0.28)}
          fill="none"
          stroke={col}
          strokeWidth={sw}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - e}
          style={{ filter: `drop-shadow(0 0 12px ${glow(theme, col, 0.55)})` }}
        />
      ) : null}
      {style === "underline" ? (
        <path
          d={`M ${bx} ${by + bh / 2} C ${bx + bw * 0.3} ${by + bh * 0.5 + bh * 0.55}, ${bx + bw * 0.62} ${by + bh * 0.5 - bh * 0.55}, ${bx + bw} ${by + bh * 0.42}`}
          fill="none"
          stroke={col}
          strokeWidth={sw + 1}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - e}
          style={{ filter: `drop-shadow(0 0 12px ${glow(theme, col, 0.55)})` }}
        />
      ) : null}
    </svg>
  );
};
