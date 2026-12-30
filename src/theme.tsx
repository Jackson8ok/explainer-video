/**
 * 风格系统（v5.3 Step ①）—— 主题 token + ThemeProvider / useTheme。
 *
 * 风格 = 数据：styles/<id>/style.json（见 styles/README.md）。
 * compile.mjs 把「默认包 ← 选题风格包」深合并后的结果写进 storyboard.style，
 * StoryboardVideo 调 resolveTheme(board.style) 后用 ThemeProvider 下发；
 * 所有组件只通过 useTheme() 取 token，不再写死颜色 / 阴影 / 字体。
 */
import React, { createContext, useContext } from "react";
import defaultPack from "../styles/default/style.json";

export type BgPattern = { color: string; alpha: number; size: number; dot?: number };

export type Theme = {
  id: string;
  name: string;
  nameEn?: string;
  description?: string;
  source?: string;
  color: {
    bg0: string;
    bg1: string;
    bg2: string;
    ink: string;
    body: string;
    sub: string;
    mute: string;
    accent: string;
    cyan: string;
    violet: string;
    up: string;
    down: string;
    card: string;
    cardLine: string;
    onAccent: string;
    onMedia: string;
    scrim: string;
    dim: string;
    surface: string;
    surface2: string;
    vignette: string;
    flash: string;
    shadow: string;
  };
  radius: { sm: number; md: number; lg: number; pill: number };
  cardBorderWidth: number;
  fontFamily: string;
  mono: string;
  shadow: { card: string; text: string; soft: string; caption: string; label: string; chip: string; strong: string };
  effect: { glow: number; vignette: number };
  background: {
    kind: "aurora" | "plain";
    grid: BgPattern | null;
    dots: BgPattern | null;
  };
  caption: {
    bg: string;
    border: string;
    shadow: string;
    radius: number;
    color: string;
    highlight: string;
    dim: number;
    padX: number;
    padY: number;
    fontFamily: string;
    fontWeight: number;
  };
  chart: {
    palette: string[];
    text: string;
    grid: string;
    gridStrong: string;
    tick: string;
    axisLabel: string;
    value: string;
    footnote: string;
    pointFill: string;
    areaAlpha: number;
  };
  window: {
    bg: string;
    barBg: string;
    barLine: string;
    urlBg: string;
    urlLine: string;
    contentBg: string;
    footBg: string;
    footLine: string;
    dots: string[];
  };
  photo: { frameA: string; frameB: string; tape: string; ink: string; mute: string; bg: string };
  transition: { default: string; dur: number };
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** 深合并：对象逐键合并，数组 / 标量整体覆盖；over 里 undefined 不覆盖 */
function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined ? base : (over as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  }
  return out as T;
}

/** 默认风格包（styles/default/style.json） */
export const defaultTheme: Theme = defaultPack as unknown as Theme;

/** 把 storyboard.style（可能是部分覆盖）解析为完整主题 */
export function resolveTheme(over?: unknown): Theme {
  if (!isObj(over)) return defaultTheme;
  return deepMerge(defaultTheme, over);
}

const ThemeContext = createContext<Theme>(defaultTheme);

export const ThemeProvider: React.FC<{ theme: Theme; children: React.ReactNode }> = ({
  theme,
  children,
}) => <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;

export const useTheme = (): Theme => useContext(ThemeContext);

export const accentOf = (theme: Theme, name?: string): string => {
  switch (name) {
    case "cyan":
      return theme.color.cyan;
    case "violet":
      return theme.color.violet;
    case "green":
      return theme.color.up;
    case "red":
      return theme.color.down;
    default:
      return theme.color.accent;
  }
};

/** "#rrggbb" + alpha -> rgba() 字符串；非纯 hex（已是 rgba 等）原样返回 */
export function alpha(hex: string, a: number): string {
  const h = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(h)) return hex;
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

/** 纯 hex -> "r,g,b"（给 rgba(${rgb},a) 模板用）；非 hex 返回 "0,0,0" */
export function rgbOf(hex: string): string {
  const h = String(hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return "0,0,0";
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** 辉光透明度：effect.glow=0 的扁平风格直接得到 0（不发光） */
export const glow = (theme: Theme, color: string, a: number): string =>
  alpha(color, a * theme.effect.glow);

/** 组合多重 box-shadow / text-shadow：自动丢弃 none 与空串，全空返回 "none" */
export const joinShadow = (...parts: Array<string | false | null | undefined>): string => {
  const ps = parts.filter(
    (p): p is string => !!p && p.trim() !== "" && p.trim().toLowerCase() !== "none"
  );
  return ps.length ? ps.join(", ") : "none";
};
