import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, useTheme } from "../theme";

type Props = {
  items: string | string[];
  icons?: string | string[];
  accent?: string;
  start?: number;
};

const ICON_PATHS: Record<string, string[]> = {
  bank: ["M3 10 L12 4 L21 10", "M5 10 V19", "M9.5 10 V19", "M14.5 10 V19", "M19 10 V19", "M3 19 H21"],
  trend: ["M3 17 L9 11 L13 14 L21 6", "M15 6 H21 V12"],
  shield: ["M12 3 L20 6 V12 C20 17 16.5 20 12 21 C7.5 20 4 17 4 12 V6 Z", "M9 12 L11 14 L15 10"],
  lock: ["M6 11 H18 V20 H6 Z", "M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11"],
  bolt: ["M13 2 L4 14 H11 L10 22 L20 10 H13 Z"],
  doc: ["M6 3 H14 L19 8 V21 H6 Z", "M14 3 V8 H19", "M9 12 H16", "M9 16 H16"],
  coins: [
    "M4 7 C4 5.3 7.6 4 12 4 C16.4 4 20 5.3 20 7 C20 8.7 16.4 10 12 10 C7.6 10 4 8.7 4 7 Z",
    "M4 7 V12 C4 13.7 7.6 15 12 15 C16.4 15 20 13.7 20 12 V7",
    "M4 12 V17 C4 18.7 7.6 20 12 20 C16.4 20 20 18.7 20 17 V12",
  ],
  alert: ["M12 3 L22 20 H2 Z", "M12 9 V14", "M12 17 V17.5"],
  globe: ["M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 Z", "M3 12 H21", "M12 3 C15 6.5 15 17.5 12 21 C9 17.5 9 6.5 12 3 Z"],
  check: ["M4 12 L10 18 L20 6"],
  // v3: 汽车 / 电控单元(芯片)
  car: [
    "M3 16 L5.2 10.2 C5.6 9.2 6.4 8.7 7.4 8.7 H16.6 C17.6 8.7 18.4 9.2 18.8 10.2 L21 16 V18.6 H17.9",
    "M3 18.6 V16 H6.1",
    "M7.8 18.6 A1.8 1.8 0 1 0 11.4 18.6 A1.8 1.8 0 1 0 7.8 18.6 Z",
    "M12.6 18.6 A1.8 1.8 0 1 0 16.2 18.6 A1.8 1.8 0 1 0 12.6 18.6 Z",
    "M5.6 12.6 H8.4",
    "M15.6 12.6 H18.4",
  ],
  chip: [
    "M7 7 H17 V17 H7 Z",
    "M10.2 10.2 H13.8 V13.8 H10.2 Z",
    "M10 3 V7",
    "M14 3 V7",
    "M10 17 V21",
    "M14 17 V21",
    "M3 10 H7",
    "M3 14 H7",
    "M17 10 H21",
    "M17 14 H21",
  ],
};

const toList = (v?: string | string[]): string[] => {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return String(v)
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
};

const DEFAULT_ICONS = ["bank", "trend", "shield", "bolt"];

/** 图标要点行：2–4 个圆形徽标 + 图标 + 一句要点，逐个弹出 */
export const IconRow: React.FC<Props> = ({ items, icons, accent = "orange", start = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  if (frame < start) return null;

  const list = toList(items);
  const iconList = toList(icons);
  const col = accentOf(theme, accent);
  const f = frame - start;
  const badge = Math.round(104 * k);
  const fs = Math.round(40 * k);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-start",
        justifyContent: "center",
        gap: narrow ? 28 : 56,
        maxWidth: narrow ? 960 : 1500,
      }}
    >
      {list.map((it, i) => {
        const s = pop(f, fps, i * 9, 15, 110);
        if (s <= 0) return null;
        const name = iconList[i] ?? DEFAULT_ICONS[i % DEFAULT_ICONS.length];
        const paths = ICON_PATHS[name] ?? ICON_PATHS.check;
        const iconPx = Math.round(badge * 0.5);
        return (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: Math.round(20 * k),
              width: narrow ? 250 : 360,
              opacity: Math.min(1, s * 1.2),
              transform: `translateY(${(1 - s) * 34}px) scale(${0.9 + 0.1 * s})`,
            }}
          >
            <div
              style={{
                width: badge,
                height: badge,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: alpha(col, 0.13),
                border: `2px solid ${alpha(col, 0.62)}`,
                boxShadow: `0 0 34px ${glow(theme, col, 0.28)}`,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                width={iconPx}
                height={iconPx}
                fill="none"
                stroke={col}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {paths.map((d, j) => (
                  <path key={j} d={d} />
                ))}
              </svg>
            </div>
            <div
              style={{
                fontSize: fs,
                fontWeight: 700,
                color: theme.color.ink,
                letterSpacing: 2,
                textAlign: "center",
                lineHeight: 1.3,
              }}
            >
              {it}
            </div>
          </div>
        );
      })}
    </div>
  );
};
