import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { useLayout } from "../layout";
import type { SceneSpec } from "../schema";
import { alpha, glow, joinShadow, useTheme } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 期号显示：纯数字/字母 → "第 01 期"；已写成「第…期」的原样返回（与 compile.mjs 同规则） */
export const issueLabel = (issue?: unknown): string => {
  const s = String(issue ?? "").trim();
  if (!s) return "";
  return /^第.*期$/.test(s) ? s : `第 ${s} 期`;
};

/**
 * 系列化包装层（v5.2）：由 front matter 的 series: 驱动，画在所有场次之上、字幕之下。
 *   - 顶部进度条：按全片时间推进，场次边界打刻度
 *   - 右上角标：brand · 第 N 期
 *   - 左上章节条：01 · <场次 label>，随场次切换滑入滑出（片尾题卡场不显示）
 *   - 片头标：前 intro 秒在左上角展示 栏目名 + 期号 / 本期标题
 * 颜色 / 圆角 / 描边 / 投影 / 发光全部走风格包 token（theme），换风格自动跟随。
 */
export const SeriesOverlay: React.FC<{ series: Record<string, any>; scenes: SceneSpec[] }> = ({
  series,
  scenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { portrait, square, W } = useLayout();
  const theme = useTheme();
  const narrow = portrait || square;
  const t = frame / fps;
  const total = Math.max(0.1, durationInFrames / fps);
  const body = scenes.filter((s) => s.id !== "endcard");
  const padX = portrait ? 40 : 44;
  const top = portrait ? 76 : 30;
  const fs = narrow ? 20 : 22;
  const tr = theme.color.onMedia;
  const accent = theme.color.accent;

  const intro = Math.max(0, Number(series.intro ?? 0));
  const issue = issueLabel(series.issue);
  const brand = String(series.brand || series.name || "");
  const cornerText = [brand, issue].filter(Boolean).join(" · ");

  const plate: React.CSSProperties = {
    background: alpha(theme.color.scrim, 0.72),
    border: `${theme.cardBorderWidth}px solid ${theme.color.cardLine}`,
    borderRadius: theme.radius.pill,
    boxShadow: theme.shadow.chip,
    color: tr,
    fontFamily: theme.fontFamily,
    whiteSpace: "nowrap",
  };

  // —— 顶部进度条 ——
  const pIn = interpolate(t, [0, 0.3], [0, 1], clamp);
  const pct = Math.max(0, Math.min(1, t / total));
  const barH = narrow ? 5 : 6;

  // —— 右上角标 ——
  const cIn = interpolate(t, [0.15, 0.55], [0, 1], clamp);
  const cOut = interpolate(t, [total - 0.5, total - 0.15], [1, 0], clamp);
  const cornerOp = series.corner === false ? 0 : Math.min(cIn, cOut);

  // —— 左上章节条 ——
  const activeIdx = body.findIndex((s) => t >= s.start && t < s.start + s.dur);
  const active = activeIdx >= 0 ? body[activeIdx] : null;
  let chOp = 0;
  let chEase = 0;
  if (active && series.chapters !== false) {
    const appearAt = Math.max(active.start, intro);
    const chIn = interpolate(t, [appearAt, appearAt + 0.35], [0, 1], clamp);
    // 极短场次（dur ≤ 0.22s）时把淡出起点夹到场景起点，避免 inputRange 非递增
    const chOut = interpolate(
      t,
      [Math.max(active.start, active.start + active.dur - 0.22), active.start + active.dur],
      [1, 0],
      clamp
    );
    chOp = Math.min(chIn, chOut);
    chEase = 1 - Math.pow(1 - chIn, 3);
  }
  const chapterMaxW = Math.round(W * (narrow ? 0.5 : 0.46));

  // —— 片头标 ——（intro ≤ 0.45s 时淡入尚未完成就到退场点，直接不显示；短版把 intro 置 0 走这里）
  const inIn = interpolate(t, [0.08, 0.45], [0, 1], clamp);
  const inOut =
    intro > 0.45 ? interpolate(t, [Math.max(0.45, intro - 0.32), intro], [1, 0], clamp) : 0;
  const introOp = Math.min(inIn, inOut);
  const inEase = 1 - Math.pow(1 - inIn, 3);
  const titleFs = narrow ? 36 : 42;
  const subFs = narrow ? 20 : 23;
  const introSub = [issue, series.ep].filter(Boolean).join(" · ");

  return (
    <>
      {series.progress !== false ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: barH,
            background: alpha(theme.color.ink, 0.16),
            opacity: pIn,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: `${(pct * 100).toFixed(3)}%`,
              background: `linear-gradient(90deg, ${accent}, ${theme.color.cyan})`,
            }}
          />
          {scenes.slice(1).map((s, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${((s.start / total) * 100).toFixed(3)}%`,
                width: 2,
                marginLeft: -1,
                background: theme.color.bg1,
              }}
            />
          ))}
        </div>
      ) : null}

      {cornerOp > 0.01 && cornerText ? (
        <div
          style={{
            position: "absolute",
            right: padX,
            top,
            display: "flex",
            alignItems: "center",
            gap: 9,
            padding: narrow ? "7px 16px" : "8px 18px",
            fontSize: fs,
            fontWeight: 700,
            letterSpacing: 0.5,
            opacity: cornerOp,
            ...plate,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              background: accent,
              boxShadow: `0 0 10px ${glow(theme, accent, 0.9)}`,
              flex: "none",
            }}
          />
          <span>{cornerText}</span>
        </div>
      ) : null}

      {active && chOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            left: padX,
            top,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: narrow ? "7px 16px" : "8px 18px",
            fontSize: fs,
            fontWeight: 700,
            letterSpacing: 0.5,
            maxWidth: chapterMaxW,
            opacity: chOp,
            transform: `translateX(${((1 - chEase) * -14).toFixed(2)}px)`,
            ...plate,
          }}
        >
          <span style={{ color: accent, fontWeight: 900, letterSpacing: 0, flex: "none" }}>
            {String(activeIdx + 1).padStart(2, "0")}
          </span>
          <span style={{ opacity: 0.4, flex: "none" }}>|</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
            {active.label || active.id}
          </span>
        </div>
      ) : null}

      {introOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            left: padX,
            top: top - 2,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: narrow ? "12px 22px 13px 16px" : "14px 26px 15px 18px",
            maxWidth: W - padX * 2,
            boxSizing: "border-box",
            borderRadius: theme.radius.md,
            background: alpha(theme.color.scrim, 0.74),
            border: `${theme.cardBorderWidth}px solid ${theme.color.cardLine}`,
            boxShadow: joinShadow(theme.shadow.card, theme.shadow.chip),
            opacity: introOp,
            transform: `translateY(${((1 - inEase) * -16).toFixed(2)}px)`,
            fontFamily: theme.fontFamily,
            color: tr,
          }}
        >
          <span
            style={{
              width: narrow ? 6 : 7,
              height: titleFs * 1.1 + (introSub ? subFs + 14 : 0),
              borderRadius: 4,
              background: accent,
              boxShadow: `0 0 14px ${glow(theme, accent, 0.5)}`,
              flex: "none",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
            <span
              style={{
                fontSize: titleFs,
                fontWeight: 900,
                letterSpacing: 1.5,
                lineHeight: 1.05,
                whiteSpace: "nowrap",
              }}
            >
              {series.name}
            </span>
            {introSub ? (
              <span
                style={{
                  fontSize: subFs,
                  fontWeight: 600,
                  letterSpacing: 0.6,
                  lineHeight: 1.2,
                  color: alpha(tr, 0.78),
                  whiteSpace: "nowrap",
                }}
              >
                {introSub}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
};
