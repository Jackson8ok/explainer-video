import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import { useLayout } from "../layout";
import { accentOf, useTheme } from "../theme";

type Props = {
  /** 聚光区域（帧宽/高的 0~1 比例） */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** 区域外的压暗强度 0~1 */
  dim?: number;
  /** 柔边模糊半径（px，横屏基准） */
  soft?: number;
  accent?: string;
  /** 是否在聚光区外沿画一圈细描边 */
  stroke?: boolean;
  start?: number;
};

const num = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * 聚光灯：整帧压暗，只在目标区域留一个柔边"洞"，洞口从略大收到目标尺寸。
 * 渲染在舞台内容之上、在 Host 之下（Host 不受压暗影响）。
 */
export const Spotlight: React.FC<Props> = ({
  x = 0.3,
  y = 0.25,
  w = 0.4,
  h = 0.5,
  dim = 0.55,
  soft = 36,
  accent = "orange",
  stroke = false,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { W, H, k } = useLayout();
  const theme = useTheme();
  const f = frame - start;
  if (f < 0) return null;

  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const p = interpolate(f, [0, Math.round(0.35 * fps)], [0, 1], clamp);
  const e = 1 - Math.pow(1 - p, 3);
  const extra = (1 - e) * 18 * k;
  const hx = num(x, 0.3) * W - extra;
  const hy = num(y, 0.25) * H - extra;
  const hw = num(w, 0.4) * W + extra * 2;
  const hh = num(h, 0.5) * H + extra * 2;
  const rx = Math.round(26 * k);
  const bl = Math.round(num(soft, 36) * k);
  const d = Math.max(0, Math.min(0.95, num(dim, 0.55)));
  const col = accentOf(theme, accent);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}
    >
      <defs>
        <filter id={`blur-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation={bl} />
        </filter>
        <mask id={`mask-${uid}`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <rect x={0} y={0} width={W} height={H} fill="#ffffff" />
          <rect
            x={hx}
            y={hy}
            width={hw}
            height={hh}
            rx={rx}
            fill="#000000"
            filter={`url(#blur-${uid})`}
          />
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={W}
        height={H}
        fill={theme.color.dim}
        opacity={d * e}
        mask={`url(#mask-${uid})`}
      />
      {stroke ? (
        <rect
          x={hx}
          y={hy}
          width={hw}
          height={hh}
          rx={rx}
          fill="none"
          stroke={col}
          strokeOpacity={0.4 * e}
          strokeWidth={2.5}
        />
      ) : null}
    </svg>
  );
};
