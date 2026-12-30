import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

type Props = {
  quote: string;
  who?: string;
  role?: string;
  accent?: string;
  start?: number;
};

/** 金句 / 引语卡：大引号 + 一句话 + 出处 */
export const QuoteCard: React.FC<Props> = ({
  quote,
  who = "",
  role = "",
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
  const s = pop(f, fps, 0, 16, 95);
  const s2 = pop(f, fps, 8, 16, 100);

  return (
    <div
      style={{
        position: "relative",
        width: narrow ? 940 : 860,
        boxSizing: "border-box",
        padding: `${Math.round(56 * k)}px ${Math.round(60 * k)}px ${Math.round(46 * k)}px`,
        borderRadius: theme.radius.lg,
        background: theme.color.card,
        border: `${theme.cardBorderWidth}px solid ${theme.color.cardLine}`,
        boxShadow: joinShadow(theme.shadow.card, `0 0 60px ${glow(theme, col, 0.14)}`),
        opacity: Math.min(1, s * 1.2),
        transform: `translateY(${(1 - s) * 48}px) scale(${0.96 + 0.04 * s})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: Math.round(-18 * k),
          left: Math.round(28 * k),
          fontSize: Math.round(170 * k),
          lineHeight: 1,
          fontFamily: "Georgia, 'Times New Roman', serif",
          color: alpha(col, 0.5),
          fontWeight: 900,
          userSelect: "none",
        }}
      >
        &ldquo;
      </div>
      <div
        style={{
          fontSize: Math.round(50 * k),
          fontWeight: 800,
          lineHeight: 1.5,
          letterSpacing: 1,
          color: theme.color.ink,
          opacity: s2,
          transform: `translateY(${(1 - s2) * 16}px)`,
        }}
      >
        {quote}
      </div>
      <div
        style={{
          height: 5,
          width: Math.round(96 * k * s2),
          borderRadius: 3,
          background: col,
          margin: `${Math.round(28 * k)}px 0 ${Math.round(22 * k)}px`,
          boxShadow: `0 0 18px ${glow(theme, col, 0.7)}`,
        }}
      />
      {who ? (
        <div style={{ display: "flex", alignItems: "baseline", gap: Math.round(16 * k) }}>
          <span
            style={{
              fontSize: Math.round(34 * k),
              fontWeight: 800,
              color: col,
              letterSpacing: 2,
            }}
          >
            — {who}
          </span>
          {role ? (
            <span
              style={{
                fontSize: Math.round(26 * k),
                color: theme.color.sub,
                letterSpacing: 1,
              }}
            >
              {role}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
