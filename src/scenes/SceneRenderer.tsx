import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera } from "../camera/Camera";
import { Background } from "../components/Background";
import { Callout } from "../components/Callout";
import { ChartECharts } from "../components/ChartECharts";
import { ChartLine } from "../components/ChartLine";
import { CompareCard } from "../components/CompareCard";
import { DefinitionCard } from "../components/DefinitionCard";
import { Host } from "../components/Host";
import { IconRow } from "../components/IconRow";
import { ImageScene } from "../components/ImageScene";
import { PhotoCard } from "../components/PhotoCard";
import { QuoteCard } from "../components/QuoteCard";
import { Spotlight } from "../components/Spotlight";
import { StatPop } from "../components/StatPop";
import { TitleCard } from "../components/TitleCard";
// —— v3 ——
import { BRoll } from "../components/BRoll";
import { KeywordStamp } from "../components/KeywordStamp";
import { Magnifier } from "../components/Magnifier";
import { NumberHit } from "../components/NumberHit";
import { WebShot } from "../components/WebShot";
import { useLayout } from "../layout";
import type { ElementSpec, SceneSpec, TransitionSpec } from "../schema";
import { rgbOf, useTheme } from "../theme";
import { enterStyle, exitStyle, isTrans } from "../transitions";

const renderEl = (el: ElementSpec, startF: number) => {
  const p = el.props as any;
  switch (el.type) {
    case "TitleCard":
      return <TitleCard {...p} start={startF} />;
    case "StatPop":
      return <StatPop {...p} start={startF} />;
    case "DefinitionCard":
      return <DefinitionCard {...p} start={startF} />;
    case "ChartLine":
      return <ChartLine {...p} start={startF} />;
    case "ChartECharts": {
      // DSL 里 option 是一段 JSON 字符串（含逗号/冒号，不含 |），这里解析成对象
      let opt = p.option;
      if (typeof opt === "string") {
        try {
          opt = JSON.parse(opt);
        } catch {
          opt = {};
        }
      }
      return <ChartECharts {...p} option={opt} start={startF} />;
    }
    case "CompareCard":
      return <CompareCard {...p} start={startF} />;
    // —— v2 ——
    case "Image":
      return <ImageScene {...p} start={startF} />;
    case "PhotoCard":
      return <PhotoCard {...p} start={startF} />;
    case "IconRow":
      return <IconRow {...p} start={startF} />;
    case "QuoteCard":
      return <QuoteCard {...p} start={startF} />;
    case "Callout":
      return <Callout {...p} start={startF} />;
    case "Spotlight":
      return <Spotlight {...p} start={startF} />;
    case "Host":
      return <Host {...p} start={startF} />;
    // —— v3 ——
    case "KeywordStamp":
      return <KeywordStamp {...p} start={startF} />;
    case "NumberHit":
      return <NumberHit {...p} start={startF} />;
    case "Magnifier":
      return <Magnifier {...p} start={startF} />;
    case "WebShot":
      return <WebShot {...p} start={startF} />;
    case "BRoll":
      return <BRoll {...p} start={startF} />;
    default:
      return null;
  }
};

type Props = {
  scene: SceneSpec;
  /** 入场转场（属于本场景） */
  enter?: TransitionSpec;
  /** 出场转场（= 下一个场景的入场转场），本场景会多演 tailFrames 帧配合 */
  exit?: TransitionSpec;
  /** 本场景的有效时长（帧） */
  durFrames: number;
  /** 转场尾巴帧数；cut 时为 0 */
  tailFrames: number;
};

type Slot = { el: ElementSpec; idx: number };

/**
 * 一个场景 = 摄影机里的舞台 + 两块"固定机位"层：
 *
 *   场景图(整屏, 自带 Ken Burns)  →  主持人(全屏/小窗, 屏幕固定)  →  Camera[ 主体内容(idle 浮动) → 标注(Spotlight/Callout) ]
 *
 * 场景图与主持人不吃 Camera 的推拉摇移：小窗永远贴角、不被放大裁边；
 * 镜头运动作用在"主角"（数字/图表/卡片/标注）上，背景图自带缓推，形成前后景错位的景深感。
 * 外层 AbsoluteFill 负责入场/出场转场（新场景盖在旧场景上方，旧场景多停留 tailFrames 帧配合）。
 * 本组件被 <Sequence> 包着，useCurrentFrame() 是场景内相对帧。
 */
export const SceneRenderer: React.FC<Props> = ({
  scene,
  enter,
  exit,
  durFrames,
  tailFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps, width: W } = useVideoConfig();
  const { portrait, square } = useLayout();
  const theme = useTheme();
  const narrow = portrait || square;
  const row = scene.layout === "row" && !narrow;

  // —— 入场 / 出场 ——
  const enKind = isTrans(enter) ? enter!.type : undefined;
  const enterFrames = isTrans(enter) ? Math.max(1, Math.round(enter!.dur * fps)) : 0;
  const enterP = enterFrames > 0 ? Math.min(1, (frame + 1) / enterFrames) : 1;
  const en = enterStyle(enKind, enterP, W, rgbOf(theme.color.shadow));

  const exKind = isTrans(exit) ? exit!.type : undefined;
  const exitP =
    tailFrames > 0 && frame >= durFrames
      ? Math.min(1, (frame - durFrames + 1) / tailFrames)
      : 0;
  const ex = tailFrames > 0 ? exitStyle(exKind, exitP, W) : {};

  // —— 元素分层 ——
  const back: Slot[] = [];
  const hosts: Slot[] = [];
  const main: Slot[] = [];
  const overlay: Slot[] = [];
  scene.elements.forEach((el, idx) => {
    const p = el.props as any;
    if ((el.type === "Image" && (p.fit ?? "full") === "full") || el.type === "BRoll") back.push({ el, idx });
    else if (el.type === "Host") hosts.push({ el, idx });
    else if (
      el.type === "Callout" ||
      el.type === "Spotlight" ||
      el.type === "KeywordStamp" ||
      el.type === "NumberHit" ||
      el.type === "Magnifier"
    )
      overlay.push({ el, idx });
    else main.push({ el, idx });
  });

  const timing = (el: ElementSpec) => {
    const startF = Math.round((el.in ?? 0) * fps);
    const endF = el.out != null ? Math.round(el.out * fps) : null;
    const visible = frame >= startF && (endF == null || frame < endF);
    const fade =
      endF != null
        ? Math.max(0, Math.min(1, (endF - frame) / Math.max(1, Math.round(0.25 * fps))))
        : 1;
    return { startF, endF, visible, fade };
  };

  return (
    <AbsoluteFill style={{ overflow: "hidden", ...ex }}>
      <AbsoluteFill style={{ overflow: "hidden", ...en.wrap }}>
        {/* 0. 每个场景自带不透明底：转场时上层场景滑入/擦除才不会透出下层内容 */}
        <Background />

        {/* 1. 整屏场景图（固定机位，自带 Ken Burns / 压暗 / 图注） */}
        {back.map(({ el, idx }) => {
          const t = timing(el);
          if (!t.visible) return null;
          return (
            <div key={idx} style={{ position: "absolute", inset: 0, opacity: t.fade }}>
              {renderEl(el, t.startF)}
            </div>
          );
        })}

        {/* 2. 主持人（固定机位：全屏时垫在主体下面，缩成小窗时永远贴角清晰） */}
        {hosts.map(({ el, idx }) => {
          const t = timing(el);
          if (!t.visible) return null;
          return (
            <div key={idx} style={{ position: "absolute", inset: 0, opacity: t.fade }}>
              {renderEl(el, t.startF)}
            </div>
          );
        })}

        {/* 3. 摄影机：主体内容 + 标注层一起推拉摇移、关键词怼近、呼吸漂移 */}
        <Camera keys={scene.camera} punches={scene.punches}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: row ? "row" : "column",
              alignItems: "center",
              justifyContent: "center",
              gap: row ? 64 : 44,
              padding: portrait
                ? "150px 60px 300px"
                : square
                  ? "110px 60px 200px"
                  : "100px 140px 160px",
              boxSizing: "border-box",
            }}
          >
            {main.map(({ el, idx }) => {
              const t = timing(el);
              if (!t.visible) return null;
              const p = el.props as any;
              const leftTitle = el.type === "TitleCard" && p.align === "left";
              const idleOn = p.idle !== false;
              const floatY = idleOn
                ? Math.sin(((frame + idx * 37) / fps) * 1.6) * 2.5
                : 0;
              return (
                <div
                  key={idx}
                  style={{
                    opacity: t.fade,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: leftTitle ? "flex-start" : "center",
                    alignSelf: leftTitle ? "stretch" : undefined,
                    flex: row ? 1 : undefined,
                    minWidth: 0,
                    transform: `translateY(${floatY.toFixed(2)}px)`,
                  }}
                >
                  {renderEl(el, t.startF)}
                </div>
              );
            })}
          </div>

          {/* 标注层：聚光灯 / 圈画箭头（跟着主体一起动） */}
          {overlay.map(({ el, idx }) => {
            const t = timing(el);
            if (!t.visible) return null;
            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: t.fade,
                  pointerEvents: "none",
                }}
              >
                {renderEl(el, t.startF)}
              </div>
            );
          })}
        </Camera>

        {/* flash 转场的白闪 */}
        {en.flash && en.flash > 0.01 ? (
          <AbsoluteFill
            style={{
              background: theme.color.flash,
              opacity: Math.min(1, en.flash),
              pointerEvents: "none",
            }}
          />
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
