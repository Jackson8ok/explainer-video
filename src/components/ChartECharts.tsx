import React, { useLayoutEffect, useMemo, useRef } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import * as echarts from "echarts";
import { clamp } from "../anim";
import { useLayout } from "../layout";
import { type Theme, useTheme } from "../theme";

type Props = {
  /** 标准 ECharts option（JSON 可序列化）。line/bar 会自动按进度切片。 */
  option: Record<string, any>;
  height?: number;
  /** 横屏宽度（设计像素）。省略时默认 1480；竖屏自动用屏宽的 86% */
  width?: number;
  /** 画完整个图表需要的帧数 */
  drawFrames?: number;
  start?: number;
  /** 图表脚注：数据来源 / 口径 / 日期（数据表 option._source 会自动提升到这里） */
  source?: string;
};

/**
 * ECharts 的动画按真实时钟走，和渲染帧不同步 ——
 * 所以这里每帧把 progress 注入 option（notMerge + animation:false），
 * 让图表成为"帧的纯函数"：line 逐点画出，bar 逐根长出。
 */
function progressOption(option: Record<string, any>, p: number): Record<string, any> {
  const series = Array.isArray(option.series) ? option.series : [];
  return {
    ...option,
    animation: false,
    series: series.map((s: any) => {
      const data: any[] = Array.isArray(s.data) ? s.data : [];
      const n = Math.max(1, Math.min(data.length, Math.ceil(p * data.length)));
      if (s.type === "line") {
        return { ...s, animation: false, data: data.slice(0, n) };
      }
      if (s.type === "bar") {
        const sliced = data.slice(0, n).map((v: any) =>
          typeof v === "number"
            ? +(v * p).toFixed(3)
            : typeof v?.value === "number"
              ? { ...v, value: +(v.value * p).toFixed(3) }
              : v
        );
        return { ...s, animation: false, data: sliced };
      }
      return { ...s, animation: false };
    }),
  };
}

/** 把风格包里的坐标轴默认样式合并进 option 的 xAxis / yAxis（显式写了的字段优先） */
function mergeAxis(theme: Theme, ax: any): any {
  if (Array.isArray(ax)) return ax.map((a) => mergeAxis(theme, a));
  if (!ax || typeof ax !== "object") return ax;
  const c = theme.chart;
  const base: Record<string, any> = {
    axisLine: { lineStyle: { color: c.gridStrong } },
    axisTick: { lineStyle: { color: c.grid } },
    axisLabel: { color: c.tick, fontFamily: theme.fontFamily },
    splitLine: { lineStyle: { color: c.grid } },
  };
  const out: Record<string, any> = { ...ax };
  for (const k of ["axisLine", "axisTick", "axisLabel", "splitLine"]) {
    out[k] = { ...base[k], ...(ax[k] ?? {}) };
    if (ax[k]?.lineStyle) out[k].lineStyle = { ...base[k].lineStyle, ...ax[k].lineStyle };
  }
  return out;
}

/** 标题 / 副标题：option 没显式写颜色时用风格包 token 兜底（ECharts 6 自带默认色是深灰，深色包上看不见） */
function mergeTitle(theme: Theme, t: any): any {
  if (Array.isArray(t)) return t.map((x) => mergeTitle(theme, x));
  if (!t || typeof t !== "object") return t;
  const c = theme.chart;
  return {
    ...t,
    textStyle: { color: c.text, fontFamily: theme.fontFamily, ...(t.textStyle ?? {}) },
    subtextStyle: { color: c.footnote, fontFamily: theme.fontFamily, ...(t.subtextStyle ?? {}) },
  };
}

/** 图例：同上一套兜底（文字色 / 失活色 / 翻页字色 + 风格字体） */
function mergeLegend(theme: Theme, l: any): any {
  if (Array.isArray(l)) return l.map((x) => mergeLegend(theme, x));
  if (!l || typeof l !== "object") return l;
  const c = theme.chart;
  return {
    ...l,
    textStyle: { color: c.text, fontFamily: theme.fontFamily, ...(l.textStyle ?? {}) },
    inactiveColor: l.inactiveColor ?? c.tick,
    pageTextStyle: { color: c.footnote, fontFamily: theme.fontFamily, ...(l.pageTextStyle ?? {}) },
  };
}

/**
 * 给没有写颜色的 option 兜底一套风格包 token：
 * color = chart.palette，textStyle = chart.text + 风格字体，坐标轴线/刻度/分隔线 = chart.grid*，
 * 标题/副标题/图例文字色同套兜底。option 里显式写的颜色（如老脚本 / 数据表 data.json）一律优先。
 */
function themeOption(theme: Theme, option: Record<string, any>): Record<string, any> {
  const c = theme.chart;
  const out: Record<string, any> = {
    color: c.palette,
    ...option,
  };
  out.textStyle = {
    color: c.text,
    fontFamily: theme.fontFamily,
    ...(option.textStyle ?? {}),
  };
  if (option.title !== undefined) out.title = mergeTitle(theme, option.title);
  if (option.legend !== undefined) out.legend = mergeLegend(theme, option.legend);
  if (option.xAxis !== undefined) out.xAxis = mergeAxis(theme, option.xAxis);
  if (option.yAxis !== undefined) out.yAxis = mergeAxis(theme, option.yAxis);
  if (out.backgroundColor === undefined) out.backgroundColor = "transparent";
  return out;
}

export const ChartECharts: React.FC<Props> = ({
  option,
  height = 560,
  width = 1480,
  drawFrames = 42,
  start = 0,
  source,
}) => {
  const frame = useCurrentFrame();
  const { portrait, square, W } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  const f = Math.max(0, frame - start);
  const p = interpolate(f, [0, drawFrames], [0, 1], clamp);
  const themed = useMemo(() => themeOption(theme, option), [theme, option]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    if (!inst.current) inst.current = echarts.init(ref.current);
    return () => {
      inst.current?.dispose();
      inst.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!inst.current) return;
    inst.current.setOption(progressOption(themed, p), {
      notMerge: true,
      silent: true,
    });
  }, [p, themed]);

  if (frame < start) return null;
  // 给一个确定宽度：居中版式和 row 版式都按它布局；窄版（9:16 / 1:1）统一用屏宽的 86%
  const boxW = narrow ? Math.round(W * 0.86) : width;
  return (
    <div style={{ width: boxW }}>
      <div ref={ref} style={{ width: boxW, height }} />
      {source ? (
        <div
          style={{
            marginTop: 8,
            textAlign: "right",
            color: theme.chart.footnote,
            fontSize: narrow ? 20 : 19,
            lineHeight: 1.35,
            letterSpacing: 0.2,
          }}
        >
          {source}
        </div>
      ) : null}
    </div>
  );
};
