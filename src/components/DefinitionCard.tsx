import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  term: string;
  en?: string;
  def: string;
  tags?: string | string[];
  accent?: string;
  start?: number;
};

const toList = (v?: string | string[]): string[] => {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return String(v)
    .split(/[,，、;；]/)
    .map((s) => s.trim())
    .filter(Boolean);
};

/** 名词解释卡：术语 + 英文 + 一句话定义 + 标签胶囊 */
export const DefinitionCard: React.FC<Props> = ({
  term,
  en = "",
  def,
  tags,
  accent = "orange",
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const col = accentOf(theme, accent);
  const s = pop(f, fps, 0, 17, 95);
  const s2 = pop(f, fps, 8, 16, 100);
  const list = toList(tags);

  return (
    <div
      style={{
        width: narrow ? 940 : 1360,
        boxSizing: "border-box",
        padding: `${Math.round(52 * k)}px ${Math.round(64 * k)}px`,
        borderRadius: theme.radius.lg,
        background: theme.color.card,
        border: `${theme.cardBorderWidth}px solid ${theme.color.cardLine}`,
        boxShadow: joinShadow(theme.shadow.card, `0 0 60px ${glow(theme, col, 0.16)}`),
        opacity: Math.min(1, s * 1.2),
        transform: `translateY(${(1 - s) * 50}px) scale(${0.96 + 0.04 * s})`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: Math.round(26 * k),
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontSize: Math.round(88 * k),
            fontWeight: 900,
            letterSpacing: 2,
            color: theme.color.ink,
          }}
        >
          {term}
        </div>
        {en ? (
          <div
            style={{
              fontSize: Math.round(34 * k),
              letterSpacing: 3,
              color: col,
              fontWeight: 600,
            }}
          >
            {en}
          </div>
        ) : null}
      </div>

      <div
        style={{
          height: 1,
          background: theme.color.cardLine,
          margin: `${Math.round(30 * k)}px 0`,
        }}
      />

      <div
        style={{
          fontSize: Math.round(46 * k),
          lineHeight: 1.55,
          color: theme.color.body,
          fontWeight: 500,
          letterSpacing: 1,
          opacity: s2,
          transform: `translateY(${(1 - s2) * 16}px)`,
        }}
      >
        {def}
      </div>

      {list.length ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: Math.round(16 * k),
            marginTop: Math.round(34 * k),
            opacity: s2,
          }}
        >
          {list.map((t, i) => (
            <div
              key={i}
              style={{
                padding: `${Math.round(8 * k)}px ${Math.round(26 * k)}px`,
                borderRadius: theme.radius.pill,
                border: `1px solid ${alpha(col, 0.55)}`,
                background: alpha(col, 0.1),
                color: col,
                fontSize: Math.round(28 * k),
                fontWeight: 600,
                letterSpacing: 2,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
