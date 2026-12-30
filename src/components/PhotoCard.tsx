import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { pop } from "../anim";
import { useLayout } from "../layout";
import { alpha, joinShadow, useTheme } from "../theme";

type Props = {
  src: string;
  caption?: string;
  source?: string;
  /** 倾斜角度（度），默认 -2.5 */
  rotate?: number;
  width?: number;
  start?: number;
};

/**
 * 拍立得 / 剪报风格相片卡：米白相框 + 轻旋转 + 胶带 + 阴影，
 * 入场时从"更斜、更小"拍正（scale 0.92→1）。
 */
export const PhotoCard: React.FC<Props> = ({
  src,
  caption = "",
  source = "",
  rotate = -2.5,
  width,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, portrait, square } = useLayout();
  const narrow = portrait || square;
  const theme = useTheme();
  const ph = theme.photo;
  const f = frame - start;
  if (f < 0) return null;

  const s = pop(f, fps, 0, 15, 110);
  const w = width ?? (narrow ? 560 : 600);
  const pad = 16;
  const innerW = w - pad * 2;
  const imgH = Math.round(innerW * 0.6);
  const rot = rotate + (1 - s) * 4.5;

  return (
    <div
      style={{
        position: "relative",
        width: w,
        padding: pad,
        paddingBottom: caption ? 10 : pad,
        background: `linear-gradient(170deg, ${ph.frameA} 0%, ${ph.frameB} 100%)`,
        borderRadius: 8,
        boxShadow: joinShadow(theme.shadow.strong, `0 0 0 1px ${alpha(theme.color.onMedia, 0.1)}`),
        opacity: Math.min(1, s * 1.25),
        transform: `rotate(${rot.toFixed(2)}deg) scale(${(0.92 + 0.08 * s).toFixed(4)}) translateY(${((1 - s) * 30).toFixed(1)}px)`,
      }}
    >
      {/* 胶带 */}
      <div
        style={{
          position: "absolute",
          top: -14,
          left: "50%",
          width: 116,
          height: 30,
          marginLeft: -58,
          background: ph.tape,
          transform: "rotate(-3deg)",
          boxShadow: theme.shadow.chip,
        }}
      />
      <div
        style={{
          position: "relative",
          width: innerW,
          height: imgH,
          overflow: "hidden",
          borderRadius: 3,
          background: ph.bg,
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${(1.05 + 0.05 * s).toFixed(4)})`,
          }}
        />
      </div>
      {caption ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 16,
            padding: "14px 6px 6px",
            color: ph.ink,
          }}
        >
          <span
            style={{
              fontSize: Math.round(28 * k),
              fontWeight: 700,
              letterSpacing: 1,
              fontFamily: theme.fontFamily,
            }}
          >
            {caption}
          </span>
          <span
            style={{
              fontSize: Math.round(19 * k),
              color: ph.mute,
              fontWeight: 500,
              whiteSpace: "nowrap",
            }}
          >
            {source}
          </span>
        </div>
      ) : null}
    </div>
  );
};
