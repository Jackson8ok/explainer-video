import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { C, DURATION, FPS, HEIGHT, WIDTH } from "./spec";
import { ease, easeOut, explode, LABEL_T, PULSE_LEN, PULSE_T, TL } from "./timeline";
import type { Ex } from "./timeline";
import { projectPoint } from "./camera";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 纸面点阵（对齐 flat-vector 背景 dots：ink 12% / 44px 网格 / 2px 点） */
export const DOTS = "radial-gradient(circle, rgba(27,33,48,0.12) 2px, transparent 2.3px)";

/* ────────────────────────── 标注（3D→2D 引线） ────────────────────────── */

type LKey = keyof typeof LABEL_T;

type LabelDef = {
  key: LKey;
  n: string;
  name: string;
  sub: string;
  dx: number;
  dy: number;
  side: "left" | "right";
  anchor: (ex: Ex) => [number, number, number];
};

const LABEL_DEFS: LabelDef[] = [
  {
    key: "body",
    n: "1",
    name: "车身壳体",
    sub: "承载式车身 · 剖切面",
    dx: -230,
    dy: -110,
    side: "left",
    anchor: (ex) => [0.02, 1.3 + ex.bodyDy, 0.03],
  },
  {
    key: "battery",
    n: "2",
    name: "动力电池包",
    sub: "磷酸铁锂 · 10 个模组",
    dx: -150,
    dy: 40,
    side: "left",
    anchor: (ex) => [-0.8, 0.3 + ex.battDy, 0.58],
  },
  {
    key: "driveR",
    n: "4",
    name: "后电驱总成",
    sub: "双电机四驱",
    dx: -130,
    dy: -40,
    side: "left",
    anchor: (ex) => [-1.45 + ex.driveRdx, 0.8, 0.2],
  },
  {
    key: "driveF",
    n: "3",
    name: "前电驱总成",
    sub: "电机 + 减速器 + 电控",
    dx: 120,
    dy: -90,
    side: "right",
    anchor: (ex) => [1.45 + ex.driveFdx, 0.8, 0.2],
  },
  {
    key: "susp",
    n: "6",
    name: "悬架",
    sub: "弹簧 + 减振器",
    dx: -140,
    dy: 40,
    side: "left",
    anchor: () => [-1.48, 0.8, 0.6],
  },
  {
    key: "wheel",
    n: "5",
    name: "车轮 ×4",
    sub: "低滚阻轮胎",
    dx: 120,
    dy: 70,
    side: "right",
    anchor: (ex) => [1.48, 0.36, 0.86 + ex.wheelDz + 0.13],
  },
];

/* ────────────────────────── 字幕 ────────────────────────── */

type Chunk = { t: number; s: string; hl?: boolean };
type Cap = { a: number; b: number; chunks: Chunk[] };

const CAPS: Cap[] = [
  {
    a: 10,
    b: 66,
    chunks: [
      { t: 10, s: "沿车身中线" },
      { t: 28, s: "剖开", hl: true },
      { t: 28, s: "，底盘里藏着什么？" },
    ],
  },
  {
    a: 68,
    b: 124,
    chunks: [
      { t: 68, s: "车身抬起，" },
      { t: 84, s: "底层是一整块" },
      { t: 84, s: "滑板底盘", hl: true },
    ],
  },
  {
    a: 126,
    b: 180,
    chunks: [
      { t: 126, s: "电池包", hl: true },
      { t: 126, s: "下沉，" },
      { t: 140, s: "前后" },
      { t: 140, s: "电驱", hl: true },
      { t: 140, s: "各自拆出" },
    ],
  },
  {
    a: 182,
    b: 300,
    chunks: [
      { t: 182, s: "车轮", hl: true },
      { t: 182, s: "外扩，" },
      { t: 194, s: "悬架", hl: true },
      { t: 194, s: "弹簧与减振器一目了然" },
    ],
  },
  {
    a: 302,
    b: 376,
    chunks: [
      { t: 302, s: "四大总成，拼出一块" },
      { t: 302, s: "滑板底盘", hl: true },
    ],
  },
];

/* ────────────────────────── 章节条 ────────────────────────── */

const CHAPTERS = [
  { a: 0, b: 66, n: "01", label: "剖切：沿中线剖开车身" },
  { a: 66, b: 196, n: "02", label: "拆解：四大总成分层拆出" },
  { a: 196, b: 378, n: "03", label: "总览：滑板底盘全貌" },
];

const TICKS = [26, 66, 96, 122, 150, 182, 302, 378];

/* ────────────────────────── 组件 ────────────────────────── */

export const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const ex = explode(frame);
  const t = frame / FPS;
  const total = DURATION / FPS;

  /* —— 标注 —— */
  const fadeOutLabels = 1 - ease(frame, 370, 382);
  const pulseOf = (key: LKey) => {
    const u = (frame - PULSE_T[key]) / PULSE_LEN;
    return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
  };
  const labels = LABEL_DEFS.map((d) => {
    const [ax, ay] = projectPoint(frame, d.anchor(ex));
    const t0 = LABEL_T[d.key];
    const p = easeOut(frame, t0, t0 + 10) * fadeOutLabels;
    const pulse = pulseOf(d.key);
    return { ...d, ax, ay, px: ax + d.dx, py: ay + d.dy, p, pulse, show: frame >= t0 && p > 0.01 };
  });

  /* —— 标题 —— */
  const titleIn = easeOut(frame, 4, 18);
  const titleOp = titleIn * (1 - ease(frame, 50, 62));

  /* —— 角标 / 进度条 —— */
  const cornerOp = Math.min(ease(frame, 4, 16), 1 - ease(frame, 432, 444));
  const barIn = interpolate(frame, [0, 9], [0, 1], clamp);
  const pct = Math.max(0, Math.min(1, frame / DURATION));

  /* —— 片尾题卡 —— */
  const endBg = ease(frame, TL.end[0], TL.end[1]);
  const endIn = easeOut(frame, 384, 404);

  const plate: React.CSSProperties = {
    background: "rgba(27,33,48,0.72)",
    border: `2px solid ${C.ink}`,
    borderRadius: 999,
    color: "#ffffff",
    fontFamily: C.FONT,
    whiteSpace: "nowrap",
  };

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", fontFamily: C.FONT }}>
      {/* 引线 + 锚点 */}
      <svg width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }}>
        {labels.map((l) => {
          if (!l.show) return null;
          const kinkX = l.px + (l.side === "left" ? 26 : -26);
          const pts = `${l.ax.toFixed(1)},${l.ay.toFixed(1)} ${kinkX.toFixed(1)},${l.py.toFixed(1)} ${l.px.toFixed(1)},${l.py.toFixed(1)}`;
          return (
            <g key={l.key} opacity={Math.min(1, l.p * 1.25)}>
              <polyline points={pts} fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {l.pulse > 0.02 ? (
                <circle cx={l.ax} cy={l.ay} r={12 + 14 * l.pulse} fill="none" stroke={C.accent} strokeWidth={3.5} opacity={l.pulse} />
              ) : null}
              <circle cx={l.ax} cy={l.ay} r={10} fill="#ffffff" stroke={C.ink} strokeWidth={2.5} />
              <circle cx={l.ax} cy={l.ay} r={5} fill={C.accent} />
            </g>
          );
        })}
      </svg>

      {/* 标注卡片 */}
      {labels.map((l) => {
        if (!l.show) return null;
        return (
          <div
            key={l.key}
            style={{
              position: "absolute",
              left: l.px,
              top: l.py,
              transform: `translate(${l.side === "left" ? "-100%" : "0"}, -50%) scale(${((0.88 + 0.12 * Math.min(1, l.p)) * (1 + 0.06 * l.pulse)).toFixed(3)})`,
              transformOrigin: l.side === "left" ? "100% 50%" : "0% 50%",
              opacity: l.p,
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: C.card,
              border: `2px solid ${l.pulse > 0.05 ? C.accent : C.ink}`,
              borderRadius: 12,
              boxShadow:
                l.pulse > 0.05
                  ? `0 0 0 ${(5 * l.pulse).toFixed(1)}px rgba(255,90,95,0.32), 5px 5px 0 rgba(27,33,48,0.9)`
                  : "5px 5px 0 rgba(27,33,48,0.9)",
              padding: "9px 16px 9px 10px",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: C.accent,
                color: "#ffffff",
                fontWeight: 900,
                fontSize: 19,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flex: "none",
              }}
            >
              {l.n}
            </span>
            <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.18 }}>
              <span style={{ fontSize: 27, fontWeight: 800, color: C.ink, letterSpacing: 0.3 }}>{l.name}</span>
              <span style={{ fontSize: 17, fontWeight: 600, color: C.sub }}>{l.sub}</span>
            </span>
          </div>
        );
      })}

      {/* 片头标题 */}
      {titleOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            top: 100,
            left: 0,
            width: "100%",
            textAlign: "center",
            opacity: titleOp,
            transform: `translateY(${((1 - titleIn) * 14).toFixed(2)}px)`,
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 800, color: C.accent, letterSpacing: 5 }}>新能源车基础课 · 第 01 期</div>
          <div style={{ fontSize: 68, fontWeight: 900, color: C.ink, letterSpacing: 2, marginTop: 8, lineHeight: 1.1 }}>
            新能源车底盘 · 三维剖视拆解
          </div>
          <div style={{ width: 150, height: 7, borderRadius: 4, background: C.accent, margin: "14px auto 12px" }} />
          <div style={{ fontSize: 28, fontWeight: 600, color: C.sub, letterSpacing: 1 }}>
            车身 / 电池 / 电驱 / 悬架 —— 一层层拆开看
          </div>
        </div>
      ) : null}

      {/* 字幕 */}
      {CAPS.map((c, i) => {
        if (frame < c.a - 1 || frame > c.b + 1) return null;
        const opIn = easeOut(frame, c.a, c.a + 6);
        const opOut = 1 - ease(frame, c.b - 6, c.b);
        const op = Math.min(opIn, opOut);
        if (op <= 0.001) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 44,
              display: "flex",
              justifyContent: "center",
              opacity: op,
              transform: `translateY(${((1 - opIn) * 12).toFixed(2)}px)`,
            }}
          >
            <div
              style={{
                background: C.ink,
                border: `2px solid ${C.ink}`,
                borderRadius: 12,
                boxShadow: "4px 4px 0 rgba(27,33,48,0.9)",
                padding: "9px 30px 11px",
                fontSize: 40,
                fontWeight: 700,
                color: "#ffffff",
                whiteSpace: "nowrap",
                letterSpacing: 0.5,
              }}
            >
              {c.chunks.map((ch, k) => {
                const lit = interpolate(frame, [ch.t, ch.t + 5], [0.42, 1], clamp);
                return (
                  <span key={k} style={{ color: ch.hl ? C.yellow : "#ffffff", opacity: lit }}>
                    {ch.s}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* 左上章节条 */}
      {CHAPTERS.map((ch) => {
        if (frame < ch.a - 1 || frame >= ch.b) return null;
        const opIn = easeOut(frame, ch.a, ch.a + 9);
        const opOut = 1 - ease(frame, ch.b - 7, ch.b);
        const op = Math.min(opIn, opOut);
        if (op <= 0.001) return null;
        return (
          <div
            key={ch.n}
            style={{
              position: "absolute",
              left: 44,
              top: 30,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 18px",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 0.5,
              opacity: op,
              transform: `translateX(${((1 - opIn) * -14).toFixed(2)}px)`,
              ...plate,
            }}
          >
            <span style={{ color: C.accent, fontWeight: 900, letterSpacing: 0 }}>{ch.n}</span>
            <span style={{ opacity: 0.4 }}>|</span>
            <span>{ch.label}</span>
          </div>
        );
      })}

      {/* 片尾题卡 */}
      {endBg > 0.001 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: C.bg0,
            backgroundImage: DOTS,
            backgroundSize: "44px 44px",
            opacity: endBg,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              opacity: endIn,
              transform: `scale(${(0.94 + 0.06 * endIn).toFixed(3)})`,
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 800, color: C.accent, letterSpacing: 8, paddingLeft: 8 }}>新能源车基础课</div>
            <div style={{ fontSize: 110, fontWeight: 900, color: C.ink, letterSpacing: 2, marginTop: 18 }}>
              新能源车底盘 · 三维拆解
            </div>
            <div style={{ width: 150, height: 8, borderRadius: 4, background: C.accent, margin: "26px 0 22px" }} />
            <div style={{ fontSize: 34, fontWeight: 600, color: C.sub, letterSpacing: 2 }}>新能源车基础课 · 第 01 期 · 下期见</div>
          </div>
        </div>
      ) : null}

      {/* 右上角标 */}
      {cornerOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            right: 44,
            top: 30,
            display: "flex",
            alignItems: "center",
            gap: 9,
            padding: "8px 18px",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 0.5,
            opacity: cornerOp,
            ...plate,
          }}
        >
          <span style={{ width: 9, height: 9, borderRadius: 999, background: C.accent, flex: "none" }} />
          <span>新能源车基础课 · 第 01 期</span>
        </div>
      ) : null}

      {/* 顶部进度条 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 6, background: "rgba(27,33,48,0.16)", opacity: barIn }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: `${(pct * 100).toFixed(3)}%`,
            background: `linear-gradient(90deg, ${C.accent}, ${C.cyan})`,
          }}
        />
        {TICKS.map((f) => (
          <div
            key={f}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${((f / DURATION) * 100).toFixed(3)}%`,
              width: 2,
              marginLeft: -1,
              background: C.bg0,
            }}
          />
        ))}
      </div>
    </div>
  );
};
