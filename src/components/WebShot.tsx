import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  src: string;
  url?: string;
  caption?: string;
  source?: string;
  /** 卡片宽（横屏设计像素，默认 1280；竖屏自动 86% 屏宽） */
  width?: number;
  /** 高亮区域：相对图片 0~1 的 x,y,w,h；支持 "0.1,0.2,0.3,0.4" 字符串 */
  hl?: string | Array<number | string>;
  accent?: string;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

const parseHl = (hl: Props["hl"]): number[] | null => {
  if (!hl) return null;
  const arr = Array.isArray(hl) ? hl : String(hl).split(/[,，]/);
  const v = arr.map((x) => num(x, NaN));
  return v.length >= 4 && v.slice(0, 4).every((n) => Number.isFinite(n)) ? v.slice(0, 4) : null;
};

/**
 * v3 · 网页 / 截图窗框：浏览器顶栏（三点 + 地址栏 + 锁）包住一张页面截图，
 * 可叠一个高亮框（hl= x,y,w,h 相对图片比例），底部带 caption/source。
 * 参与排版流（main 层），横竖屏自适应宽度。
 */
export const WebShot: React.FC<Props> = ({
  src,
  url = "",
  caption = "",
  source = "",
  width,
  hl,
  accent = "orange",
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0 || !src) return null;

  const col = accentOf(theme, accent);
  const win = theme.window;
  const s = pop(f, fps, 0, 15, 110);
  const cardW = narrow ? Math.round(W * 0.86) : num(width, 1280);
  const barH = narrow ? 50 : 56;
  const urlFs = narrow ? 24 : 22;
  const capFs = Math.max(24, Math.round(30 * k));
  const srcFs = Math.max(18, Math.round(21 * k));
  const rect = parseHl(hl);

  return (
    <div
      style={{
        width: cardW,
        opacity: Math.min(1, s * 1.25),
        transform: `translateY(${((1 - s) * 44).toFixed(1)}px) scale(${(0.95 + 0.05 * s).toFixed(4)})`,
      }}
    >
      <div
        style={{
          borderRadius: theme.radius.lg,
          overflow: "hidden",
          background: win.bg,
          boxShadow: joinShadow(theme.shadow.card, `0 0 0 1px ${theme.color.cardLine}`),
          border: `${theme.cardBorderWidth}px solid ${win.barLine}`,
        }}
      >
        {/* 浏览器顶栏 */}
        <div
          style={{
            height: barH,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "0 20px",
            background: win.barBg,
            borderBottom: `1px solid ${win.barLine}`,
          }}
        >
          <div style={{ display: "flex", gap: 9, flexShrink: 0 }}>
            {win.dots.map((c) => (
              <span
                key={c}
                style={{ width: 13, height: 13, borderRadius: 7, background: c, opacity: 0.92 }}
              />
            ))}
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              justifyContent: "center",
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: narrow ? "5px 16px" : "6px 18px",
                borderRadius: 999,
                background: win.urlBg,
                border: `1px solid ${win.urlLine}`,
                maxWidth: "88%",
                minWidth: 0,
              }}
            >
              <svg width={16} height={16} viewBox="0 0 24 24" style={{ flexShrink: 0, opacity: 0.8 }}>
                <rect
                  x="5"
                  y="11"
                  width="14"
                  height="10"
                  rx="2.5"
                  fill="none"
                  stroke={theme.color.sub}
                  strokeWidth="2"
                />
                <path
                  d="M8 11 V8 a4 4 0 0 1 8 0 V11"
                  fill="none"
                  stroke={theme.color.sub}
                  strokeWidth="2"
                />
              </svg>
              <span
                style={{
                  color: theme.color.sub,
                  fontSize: urlFs,
                  letterSpacing: 0.5,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  fontFamily: theme.mono,
                }}
              >
                {url}
              </span>
            </div>
          </div>
          <div style={{ width: 57, flexShrink: 0 }} />
        </div>

        {/* 页面内容 */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 10",
            overflow: "hidden",
            background: win.contentBg,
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
            }}
          />
          {rect ? (
            <div
              style={{
                position: "absolute",
                left: `${rect[0] * 100}%`,
                top: `${rect[1] * 100}%`,
                width: `${rect[2] * 100}%`,
                height: `${rect[3] * 100}%`,
                border: `4px solid ${col}`,
                borderRadius: 10,
                background: alpha(col, 0.14),
                boxShadow: `0 0 0 3px ${alpha(col, 0.28)}, 0 0 30px ${glow(theme, col, 0.5)}`,
              }}
            />
          ) : null}
        </div>

        {caption || source ? (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 18,
              padding: narrow ? "12px 20px" : "13px 22px",
              borderTop: `1px solid ${win.footLine}`,
              background: win.footBg,
            }}
          >
            <span
              style={{
                color: theme.color.sub,
                fontSize: capFs,
                fontWeight: 600,
                letterSpacing: 1,
              }}
            >
              {caption}
            </span>
            <span
              style={{
                color: theme.color.mute,
                fontSize: srcFs,
                letterSpacing: 1,
                whiteSpace: "nowrap",
              }}
            >
              {source}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
};
