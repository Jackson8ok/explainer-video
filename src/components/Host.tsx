import React from "react";
import { Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { useLayout } from "../layout";
import { alpha, glow, joinShadow, useTheme } from "../theme";

type Rect = { x: number; y: number; w: number; h: number };

type Props = {
  /** full = 全屏出镜；pip = 角落小窗；side = 侧栏 */
  mode?: "full" | "pip" | "side";
  /** 与 mode=full 搭配：播到 at 秒时连续缩小飞到角落（full → pip） */
  to?: string;
  at?: number;
  pos?: "br" | "bl" | "tr" | "tl";
  /** 主持人画面：图片或视频（mp4/webm/mov 走 OffthreadVideo，静音播放） */
  src?: string;
  /** full→pip 变形后改用的小窗素材（可选） */
  pipSrc?: string;
  /** pip 宽度（横屏设计像素，默认 330） */
  w?: number;
  label?: string;
  start?: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (u: number) =>
  u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});
const isVideo = (s: string) => /\.(mp4|webm|mov|m4v)$/i.test(s);
const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * 主持人画面（v2 骨架）：支持占位插画 / 图片 / 口播视频；
 * - 出镜节奏：full 全屏 → to=pip 连续变形收进角落（不是硬切）
 * - pip 小窗带描边、投影、"说话中"呼吸与均衡器动效
 */
export const Host: React.FC<Props> = ({
  mode = "pip",
  to,
  at,
  pos = "br",
  src = "",
  pipSrc = "",
  w = 240,
  label = "主持人 · 占位",
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, portrait, square } = useLayout();
  const theme = useTheme();
  const narrow = portrait || square;
  const f = frame - start;
  if (f < 0) return null;

  // 小窗贴角：尺寸克制，避免挡住版式里的大卡片（CompareCard 1560 / DefinitionCard 1360）
  const sideMargin = narrow ? 30 : 40;
  const topMargin = portrait ? 150 : square ? 96 : 36;
  const bottomMargin = portrait ? 310 : square ? 120 : 36;
  const pw = narrow ? Math.round(w * 0.72) : w;
  const ph = Math.round(pw * 1.22);
  const pipR: Rect = {
    x: pos === "br" || pos === "tr" ? W - pw - sideMargin : sideMargin,
    y: pos === "br" || pos === "bl" ? H - ph - bottomMargin : topMargin,
    w: pw,
    h: ph,
  };
  const fullR: Rect = { x: 0, y: 0, w: W, h: H };
  const sideR: Rect = (() => {
    const sw = narrow ? Math.round(W * 0.66) : Math.round(W * 0.3);
    const sh = Math.round(sw * 1.25);
    return { x: Math.round((W - sw) / 2), y: Math.round((H - sh) / 2), w: sw, h: sh };
  })();

  let rect: Rect;
  let pipness: number;
  if (mode === "full") {
    if ((to === "pip" || to === "side") && Number.isFinite(Number(at))) {
      const t0 = num(at, 2) * fps;
      const q = Math.max(0, Math.min(1, (f - t0) / (0.62 * fps)));
      pipness = easeInOut(q);
      rect = lerpRect(fullR, to === "side" ? sideR : pipR, pipness);
    } else {
      rect = fullR;
      pipness = 0;
    }
  } else if (mode === "side") {
    rect = sideR;
    pipness = 1;
  } else {
    rect = pipR;
    pipness = 1;
  }

  const radius = 30 * pipness;
  const usePip = mode === "pip" || (mode === "full" && to && pipness > 0.5);
  const activeSrc = usePip && pipSrc ? pipSrc : src;

  const bobY = Math.sin(f * 0.21) * 2.4 * (0.4 + 0.6 * pipness);
  const bobS = 1 + 0.007 * Math.sin(f * 0.47);
  const bobR = Math.sin(f * 0.13) * 0.35;
  const mediaStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: usePip ? "50% 14%" : narrow ? "68% 20%" : "50% 18%",
    transform: `translateY(${bobY.toFixed(2)}px) scale(${bobS.toFixed(4)}) rotate(${bobR.toFixed(3)}deg)`,
  };

  const chipFs = Math.round((narrow ? 18 : 21) * Math.max(0.72, pipness));

  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        borderRadius: radius,
        overflow: "hidden",
        background: `linear-gradient(160deg, ${theme.color.surface2} 0%, ${theme.color.surface} 100%)`,
        opacity: Math.min(1, f / 8),
        boxShadow:
          pipness > 0.02
            ? joinShadow(
                theme.shadow.card,
                `0 0 0 ${(3 * pipness).toFixed(1)}px ${alpha(theme.color.onMedia, 0.1 * pipness)}`,
                `0 0 ${Math.round(60 * pipness)}px ${glow(theme, theme.color.accent, 0.22 * pipness)}`
              )
            : "none",
      }}
    >
      {activeSrc ? (
        isVideo(activeSrc) ? (
          <OffthreadVideo src={staticFile(activeSrc)} muted style={mediaStyle} />
        ) : (
          <Img src={staticFile(activeSrc)} style={mediaStyle} />
        )
      ) : null}

      {/* 小窗底部渐隐 + 名牌 + 说话均衡器 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: pipness,
          background: `linear-gradient(180deg, rgba(0,0,0,0) 56%, ${alpha(theme.color.vignette, 0.8)} 100%)`,
          pointerEvents: "none",
        }}
      />
      {pipness > 0.05 ? (
        <div
          style={{
            position: "absolute",
            left: 16 * Math.max(0.6, pipness),
            bottom: 14 * Math.max(0.6, pipness),
            display: "flex",
            alignItems: "center",
            gap: 9,
            opacity: pipness,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 5,
              background: theme.color.accent,
              boxShadow: `0 0 12px ${glow(theme, theme.color.accent, 1)}`,
            }}
          />
          <span
            style={{
              fontSize: chipFs,
              fontWeight: 700,
              color: theme.color.ink,
              letterSpacing: 1,
              whiteSpace: "nowrap",
              textShadow: theme.shadow.chip,
            }}
          >
            {label}
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "flex-end",
              gap: 3,
              height: 18,
              marginLeft: 4,
            }}
          >
            {[0, 1, 2].map((i) => {
              const hgt = 5 + 12 * Math.abs(Math.sin(f * 0.55 + i * 1.7));
              return (
                <span
                  key={i}
                  style={{
                    width: 3.5,
                    height: hgt,
                    borderRadius: 2,
                    background: theme.color.accent,
                  }}
                />
              );
            })}
          </span>
        </div>
      ) : null}

      {/* 全屏占位说明：只在仍用占位素材(label 含"占位")时显示；换成真人口播视频后自动消失 */}
      {mode === "full" && !(to && pipness > 0.5) && label.includes("占位") ? (
        <div
          style={{
            position: "absolute",
            right: 40,
            bottom: portrait ? 40 : 118,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 20px",
            borderRadius: 999,
            background: alpha(theme.color.scrim, 0.55),
            border: `1px solid ${theme.color.cardLine}`,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              background: theme.color.accent,
            }}
          />
          <span style={{ fontSize: 22, color: alpha(theme.color.onMedia, 0.72), letterSpacing: 1 }}>
            主持人画面 · 占位示意图（可替换为口播视频）
          </span>
        </div>
      ) : null}
    </div>
  );
};
