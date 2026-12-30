import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  src: string;
  /** 放大焦点：源图坐标比例（0~1，按原图宽/高） */
  fx?: number;
  fy?: number;
  /** 源图宽高比 w/h（与原图一致时焦点才对得准；不传按满屏 1:1 处理） */
  ar?: number;
  /** 镜片圆心（屏幕 0~1） */
  x?: number;
  y?: number;
  /** 镜片半径（占屏高 H 的比例） */
  r?: number;
  zoom?: number;
  label?: string;
  accent?: string;
  /** 在满屏图层上画出焦点小圈 + 虚线连线（默认 false，底图就是该图时才打开） */
  marker?: boolean;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * v3 · 局部放大镜：把任意一张图（按"满屏 cover 适配"的坐标）在 (fx, fy) 处放大 zoom 倍，
 * 装进一个带描边、玻璃反光和手柄的圆形镜片里，镜片圆心在屏幕 (x, y)。
 * overlay 层组件，可叠在画面任意位置；可选 label 胶囊说明"放大的是什么"。
 */
export const Magnifier: React.FC<Props> = ({
  src,
  fx = 0.5,
  fy = 0.5,
  ar,
  x = 0.78,
  y = 0.3,
  r = 0.15,
  zoom = 2.4,
  label = "",
  accent = "orange",
  marker = false,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, k } = useLayout();
  const theme = useTheme();
  const f = frame - start;
  if (f < 0 || !src) return null;

  const col = accentOf(theme, accent);
  const R = Math.max(70, r * H);
  const cx = num(x, 0.78) * W;
  const cy = num(y, 0.3) * H;
  const z = Math.max(1.2, num(zoom, 2.4));

  // 源图按 cover 适配进 W×H 画框后的几何：原图坐标 (fx,fy) → 画框坐标 P
  const imgAr = num(ar, W / H) || W / H;
  let coverW: number;
  let coverH: number;
  if (imgAr >= W / H) {
    coverH = H;
    coverW = H * imgAr;
  } else {
    coverW = W;
    coverH = W / imgAr;
  }
  const offX = (coverW - W) / 2;
  const offY = (coverH - H) / 2;
  const px = num(fx, 0.5) * coverW - offX;
  const py = num(fy, 0.5) * coverH - offY;

  const s = pop(f, fps, 0, 13, 150);
  const fadeIn = interpolate(f, [0, Math.round(0.2 * fps)], [0, 1], clamp);
  // 焦点标记 + 连线描出（稍晚半拍开始）
  const mp = interpolate(f, [Math.round(0.12 * fps), Math.round(0.5 * fps)], [0, 1], clamp);
  const me = 1 - Math.pow(1 - mp, 3);
  const dist = Math.hypot(cx - px, cy - py) || 1;
  const ex = cx + ((px - cx) / dist) * R;
  const ey = cy + ((py - cy) / dist) * R;
  const sw = 5;
  const markR = Math.max(24, Math.round(30 * k));
  const showMark = marker && dist > markR + 12;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {showMark ? (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <circle
            cx={px}
            cy={py}
            r={markR}
            fill="none"
            stroke={alpha(theme.color.onMedia, 0.92)}
            strokeWidth={sw}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - me}
            style={{ filter: `drop-shadow(0 0 8px ${glow(theme, col, 0.6)})` }}
          />
          <line
            x1={px}
            y1={py}
            x2={px + (ex - px) * me}
            y2={py + (ey - py) * me}
            stroke={alpha(theme.color.onMedia, 0.6)}
            strokeWidth={sw}
            strokeDasharray="10 12"
            strokeLinecap="round"
          />
        </svg>
      ) : null}

      {/* 镜片（整体以镜心为原点缩放进入） */}
      <div
        style={{
          position: "absolute",
          left: cx - R,
          top: cy - R,
          width: R * 2,
          height: R * 2,
          opacity: fadeIn,
          transform: `scale(${(0.5 + 0.5 * s).toFixed(4)})`,
          transformOrigin: "50% 50%",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            overflow: "hidden",
            background: theme.color.surface,
            boxShadow: joinShadow(
              `0 0 0 6px ${alpha(theme.color.onMedia, 0.92)}`,
              `0 0 0 10px ${glow(theme, col, 0.6)}`,
              `0 30px 90px ${alpha(theme.color.shadow, 0.6)}`,
              `0 0 70px ${glow(theme, col, 0.3)}`
            ),
          }}
        >
          {/* 放大内容：以焦点 P 对齐镜心 */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: W,
              height: H,
              transformOrigin: "0 0",
              transform: `translate(${(R - px * z).toFixed(2)}px, ${(R - py * z).toFixed(2)}px) scale(${z})`,
            }}
          >
            <div style={{ position: "absolute", left: -offX, top: -offY, width: coverW, height: coverH }}>
              <Img
                src={staticFile(src)}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill" }}
              />
            </div>
          </div>
          {/* 玻璃反光 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              background: `radial-gradient(circle at 30% 26%, ${alpha(theme.color.onMedia, 0.26)} 0%, ${alpha(theme.color.onMedia, 0.06)} 30%, ${alpha(theme.color.onMedia, 0)} 56%)`,
            }}
          />
        </div>
        {/* 手柄（右下 45°） */}
        <div
          style={{
            position: "absolute",
            left: R * 1.68,
            top: R * 1.68,
            width: R * 0.86,
            height: R * 0.21,
            marginTop: -R * 0.105,
            borderRadius: 999,
            transformOrigin: "0 50%",
            transform: "rotate(45deg)",
            background: `linear-gradient(90deg, ${col} 0%, ${theme.color.surface2} 100%)`,
            boxShadow: theme.shadow.soft,
          }}
        />
      </div>

      {label ? (
        <div
          style={{
            position: "absolute",
            left: cx,
            top: cy + R + Math.round(16 * k),
            transform: "translateX(-50%)",
            padding: `${Math.round(8 * k)}px ${Math.round(20 * k)}px`,
            borderRadius: 999,
            background: alpha(theme.color.scrim, 0.72),
            border: `1px solid ${alpha(col, 0.5)}`,
            color: theme.color.ink,
            fontSize: Math.round(30 * k),
            fontWeight: 700,
            letterSpacing: 2,
            whiteSpace: "nowrap",
            opacity: me,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 5,
              background: col,
              boxShadow: `0 0 12px ${glow(theme, col, 1)}`,
            }}
          />
          {label}
        </div>
      ) : null}
    </div>
  );
};
