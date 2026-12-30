import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, glow, useTheme } from "../theme";

type Props = {
  title?: string;
  sub?: string;
  unit?: string;
  labels: string[];
  values: number[];
  /** 需要强调的 x 轴标签，如 "2018" */
  highlight?: string;
  accent?: string;
  start?: number;
  /** 折线开始描画的帧(相对组件 start) */
  drawFrom?: number;
  /** 描画持续帧数 */
  drawFrames?: number;
  /** highlight 旗标出现的帧(相对组件 start) */
  hlAt?: number;
};

const VW = 1200;
const VH = 560;
const PAD = { l: 92, r: 48, t: 64, b: 78 };

/**
 * 纯 SVG 折线图（帧驱动，确定性）：
 * - 折线用 pathLength 归一化做"描画"动画
 * - 面积渐变随进度淡入
 * - 数据点逐个出现
 * - highlight 指定的年份出现竖线 + 旗标
 */
export const ChartLine: React.FC<Props> = ({
  title = "",
  sub = "",
  unit = "",
  labels,
  values,
  highlight = "",
  accent = "orange",
  start = 0,
  drawFrom = 6,
  drawFrames = 40,
  hlAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const f = frame - start;
  if (f < 0) return null;
  if (!values || values.length === 0) return null;

  const col = accentOf(theme, accent);
  const n = values.length;
  const yMin = Math.floor(Math.min(...values) * 0.82);
  const yMax = Math.ceil(Math.max(...values) * 1.06);
  const innerW = VW - PAD.l - PAD.r;
  const innerH = VH - PAD.t - PAD.b;

  const X = (i: number) => PAD.l + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const Y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin || 1)) * innerH;

  const pts = values.map((v, i) => ({ x: X(i), y: Y(v), v, label: labels[i] ?? "" }));
  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${pts[n - 1].x.toFixed(1)},${PAD.t + innerH} L${pts[0].x.toFixed(1)},${PAD.t + innerH} Z`;

  const s = pop(f, fps, 0, 18, 90);
  const draw = interpolate(f, [drawFrom, drawFrom + drawFrames], [0, 1], clamp);

  // 面积与折线同步：按累计弧长求出当前描画头所在的 x 坐标，用它做 clipPath
  const segLen = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const totalLen = segLen.reduce((a, b) => a + b, 0) || 1;
  let remain = draw * totalLen;
  let xNow = pts[0].x;
  for (let i = 0; i < segLen.length; i++) {
    if (remain <= segLen[i]) {
      xNow = pts[i].x + (pts[i + 1].x - pts[i].x) * (segLen[i] ? remain / segLen[i] : 0);
      break;
    }
    remain -= segLen[i];
    xNow = pts[i + 1].x;
  }
  if (draw >= 1) xNow = VW;
  const hlIdx = labels.findIndex((l) => String(l) === String(highlight));
  const hlFrame = hlAt ?? drawFrom + drawFrames + 2;
  const hlIn = interpolate(f, [hlFrame, hlFrame + 14], [0, 1], clamp);

  const ticks = [yMax, Math.round((yMax + yMin) / 2), yMin];
  const gridRows = 4;

  return (
    <div
      style={{
        width: narrow ? 960 : 1480,
        opacity: Math.min(1, s * 1.2),
        transform: `translateY(${(1 - s) * 36}px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          padding: "0 22px",
          marginBottom: 6,
        }}
      >
        <div
          style={{
            fontSize: Math.round(44 * k),
            fontWeight: 800,
            color: theme.color.ink,
            letterSpacing: 1,
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: Math.round(26 * k),
            color: theme.color.mute,
            letterSpacing: 2,
          }}
        >
          {sub || (unit ? `单位:${unit}` : "")}
        </div>
      </div>

      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" style={{ display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={col} stopOpacity={theme.chart.areaAlpha} />
            <stop offset="100%" stopColor={col} stopOpacity={0} />
          </linearGradient>
          <clipPath id={`clip-${uid}`}>
            <rect x={0} y={0} width={xNow + 10} height={VH} />
          </clipPath>
        </defs>

        {/* 水平网格 + y 轴刻度 */}
        {Array.from({ length: gridRows + 1 }).map((_, i) => {
          const y = PAD.t + (i / gridRows) * innerH;
          return (
            <g key={i}>
              <line
                x1={PAD.l}
                y1={y}
                x2={VW - PAD.r}
                y2={y}
                stroke={i === gridRows ? theme.chart.gridStrong : theme.chart.grid}
                strokeWidth={1.5}
              />
              {i % 2 === 0 ? (
                <text
                  x={PAD.l - 16}
                  y={y + 8}
                  textAnchor="end"
                  fontSize={24}
                  fill={theme.chart.tick}
                  fontFamily={theme.fontFamily}
                >
                  {Math.round(yMax - (i / gridRows) * (yMax - yMin))}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* 面积（随描画进度裁切显露） */}
        <path d={areaPath} fill={`url(#area-${uid})`} clipPath={`url(#clip-${uid})`} />

        {/* 折线描画 */}
        <path
          d={linePath}
          fill="none"
          stroke={col}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - draw}
          style={{ filter: `drop-shadow(0 0 14px ${glow(theme, col, 0.45)})` }}
        />

        {/* 数据点（随描画进度逐个出现） */}
        {pts.map((p, i) => {
          const appearAt = drawFrom + (i / Math.max(1, n - 1)) * drawFrames;
          const o = interpolate(f, [appearAt, appearAt + 8], [0, 1], clamp);
          return (
            <g key={i} opacity={o}>
              <circle cx={p.x} cy={p.y} r={13} fill={theme.chart.pointFill} stroke={col} strokeWidth={5} />
              <text
                x={p.x}
                y={p.y - 26}
                textAnchor="middle"
                fontSize={26}
                fontWeight={700}
                fill={theme.chart.value}
                fontFamily={theme.fontFamily}
              >
                {p.v}
              </text>
            </g>
          );
        })}

        {/* x 轴标签 */}
        {pts.map((p, i) => (
          <text
            key={i}
            x={p.x}
            y={VH - 26}
            textAnchor="middle"
            fontSize={26}
            fontWeight={i === hlIdx ? 800 : 500}
            fill={i === hlIdx ? col : theme.chart.axisLabel}
            fontFamily={theme.fontFamily}
          >
            {p.label}
          </text>
        ))}

        {/* highlight：竖线 + 顶部旗标 */}
        {hlIdx >= 0 ? (
          <g opacity={hlIn}>
            <line
              x1={pts[hlIdx].x}
              y1={pts[hlIdx].y + 16}
              x2={pts[hlIdx].x}
              y2={PAD.t + innerH}
              stroke={col}
              strokeWidth={3}
              strokeDasharray="8 10"
              opacity={0.85}
            />
            <circle cx={pts[hlIdx].x} cy={pts[hlIdx].y} r={19} fill="none" stroke={col} strokeWidth={3} opacity={0.6} />
            <g transform={`translate(${Math.min(Math.max(pts[hlIdx].x - 90, PAD.l), VW - PAD.r - 180)}, ${Math.max(pts[hlIdx].y - 118, 6)})`}>
              <rect width={180} height={54} rx={27} fill={col} />
              <text x={90} y={37} textAnchor="middle" fontSize={28} fontWeight={800} fill={theme.color.onAccent} fontFamily={theme.fontFamily}>
                {labels[hlIdx]}
              </text>
            </g>
          </g>
        ) : null}
      </svg>
    </div>
  );
};
