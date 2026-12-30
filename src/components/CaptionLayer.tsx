import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { type CaptionChunk, chunkAt } from "../captions";
import { useLayout } from "../layout";
import { alpha, glow, useTheme } from "../theme";

/**
 * 全局字幕层（不是某个场景的子弹幕）：
 * 词级时间戳做"卡拉OK"高亮 —— 已读=亮白，当前词=强调色+放大，未读=半透明；
 * 关键词（meta.keywords）在整句里始终以强调色加重，相当于"自动划重点"。
 */
export const CaptionLayer: React.FC<{ chunks: CaptionChunk[]; keywords?: string[] }> = ({
  chunks,
  keywords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { portrait, square, k } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const cap = theme.caption;
  const ms = (frame / fps) * 1000;
  const c = chunkAt(chunks, ms);
  if (!c) return null;

  const curIdx = c.words.findIndex((w) => ms >= w.startMs && ms < w.endMs);
  const fadeIn = Math.min(1, Math.max(0, (ms - c.fromMs + 80) / 140));

  // 每个词在整句里的字符区间（用于判断是否落在关键词上）
  let acc = 0;
  const ranges = c.words.map((w) => {
    const r = { a: acc, b: acc + w.text.length };
    acc = r.b;
    return r;
  });
  const kwIdx = new Set<number>();
  for (const raw of keywords) {
    const kw = String(raw).trim();
    if (!kw) continue;
    let idx = c.text.indexOf(kw);
    while (idx >= 0) {
      const end = idx + kw.length;
      ranges.forEach((r, i) => {
        if (r.a < end && r.b > idx) kwIdx.add(i);
      });
      idx = c.text.indexOf(kw, idx + kw.length);
    }
  }

  const accent = cap.highlight;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: portrait ? 210 : square ? 48 : 54,
        display: "flex",
        justifyContent: "center",
        opacity: fadeIn,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: narrow ? 960 : 1560,
          padding: `${Math.round(cap.padY * k)}px ${Math.round(cap.padX * k)}px`,
          borderRadius: cap.radius,
          background: cap.bg,
          border: cap.border,
          fontFamily: cap.fontFamily,
          fontSize: Math.round(44 * k),
          fontWeight: cap.fontWeight,
          letterSpacing: 1.5,
          lineHeight: 1.3,
          textAlign: "center",
          color: cap.color,
          boxShadow: cap.shadow,
        }}
      >
        {c.words.map((w, i) => {
          const isCur = i === curIdx;
          const spoken = curIdx === -1 || i < curIdx;
          const isKw = kwIdx.has(i);
          const color = isCur
            ? accent
            : isKw
              ? spoken
                ? accent
                : alpha(accent, 0.72)
              : spoken
                ? cap.color
                : alpha(theme.color.onMedia, cap.dim);
          // 当前词落地时小弹一下（130ms 内 1 → 1.09）
          let scale = 1;
          if (isCur) {
            const p = Math.max(0, Math.min(1, (ms - w.startMs + 30) / 130));
            scale = 1 + 0.09 * (1 - Math.pow(1 - p, 2));
          }
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                whiteSpace: "pre",
                color,
                fontWeight: isKw || isCur ? 900 : 700,
                transform: `translateY(${isCur ? -1 : 0}px) scale(${scale.toFixed(3)})`,
                transformOrigin: "50% 80%",
                textShadow: isCur
                  ? `0 0 18px ${glow(theme, accent, 0.55)}`
                  : isKw
                    ? `0 0 12px ${glow(theme, accent, 0.3)}`
                    : undefined,
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
