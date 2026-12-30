import React, { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useVideoConfig,
} from "remotion";
import { buildChunks, fallbackChunks, type CaptionChunk } from "./captions";
import { Background } from "./components/Background";
import { CaptionLayer } from "./components/CaptionLayer";
import { LayoutContext } from "./layout";
import { SceneRenderer } from "./scenes/SceneRenderer";
import { SeriesOverlay } from "./components/SeriesOverlay";
import type { Storyboard, Word } from "./schema";
import { ThemeProvider, resolveTheme } from "./theme";
import { isTrans } from "./transitions";

export type StoryboardVideoProps = {
  board: Storyboard;
};

export const StoryboardVideo: React.FC<StoryboardVideoProps> = ({ board }) => {
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const portrait = height > width;
  const square = !portrait && Math.abs(width - height) <= 2;
  const narrow = portrait || square;
  // 风格包：compile 已把「默认包 ← 选题风格包」合并进 board.style；这里再兜底解析一次
  const theme = useMemo(() => resolveTheme(board.style), [board.style]);

  // 词级时间戳通过 fetch 加载（缺失时自动降级为按场景均分）
  const [words, setWords] = useState<Word[] | null>(null);
  const [handle] = useState(() => delayRender("load words.json"));

  useEffect(() => {
    const rel = board.meta.words;
    if (!rel) {
      setWords([]);
      continueRender(handle);
      return;
    }
    fetch(staticFile(rel))
      .then((r) => (r.ok ? r.json() : []))
      .then((w: Word[]) => {
        setWords(Array.isArray(w) ? w : []);
        continueRender(handle);
      })
      .catch(() => {
        setWords([]);
        continueRender(handle);
      });
  }, [board.meta.words, handle]);

  const chunks: CaptionChunk[] = useMemo(() => {
    if (words === null) return [];
    if (words.length > 0) return buildChunks(words);
    return fallbackChunks(
      board.scenes.map((s) => ({ start: s.start, dur: s.dur, narration: s.narration }))
    );
  }, [words, board]);

  // 人声区间（相邻词合并成句）：BGM 自动闪避（说话压低、句间空档回抬）
  const speech = useMemo(() => {
    const out: Array<[number, number]> = [];
    if (!words || words.length === 0) return out;
    for (const w of words) {
      const a = w.startMs - 70;
      const b = w.endMs + 110;
      const last = out[out.length - 1];
      if (last && a - last[1] <= 360) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  }, [words]);

  if (words === null) return null;

  const bgmBase = board.meta.bgmVolume;
  const duckAt = (ms: number): number => {
    // 0 = 句间空档，1 = 正在说话（160ms 平滑过渡，像手推推子）
    const ramp = 160;
    let d = 0;
    for (const [a, b] of speech) {
      if (ms < a - ramp || ms > b + ramp) continue;
      const up = Math.min(1, (ms - (a - ramp)) / ramp);
      const down = Math.min(1, (b + ramp - ms) / ramp);
      d = Math.max(d, Math.min(up, down));
    }
    return d;
  };
  const bgmVolume = (f: number) => {
    const ms = (f / fps) * 1000;
    const d = duckAt(ms);
    const ducked = bgmBase * (1 - 0.4 * d) * (1 + 0.08 * (1 - d));
    const fadeIn = interpolate(f, [0, 30], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const fadeOut = interpolate(f, [durationInFrames - 50, durationInFrames], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return ducked * Math.min(fadeIn, fadeOut);
  };

  return (
    <ThemeProvider theme={theme}>
      <LayoutContext.Provider value={{ portrait, square, k: narrow ? 0.66 : 1, W: width, H: height }}>
        <AbsoluteFill style={{ fontFamily: theme.fontFamily, color: theme.color.ink }}>
        <Background />

        {board.scenes.map((s, i) => {
          const durFrames = Math.max(1, Math.round(s.dur * fps));
          const next = board.scenes[i + 1];
          // 下一个场景带转场进场时，本场景的 Sequence 多延 tailFrames 帧做退场配合
          const tailFrames =
            next && isTrans(next.transition)
              ? Math.max(1, Math.round(next.transition.dur * fps))
              : 0;
          return (
            <Sequence
              key={s.id}
              from={Math.round(s.start * fps)}
              durationInFrames={durFrames + tailFrames}
            >
              <SceneRenderer
                scene={s}
                enter={s.transition}
                exit={next?.transition}
                durFrames={durFrames}
                tailFrames={tailFrames}
              />
              {s.sfx.map((x, j) => (
                <Sequence key={j} from={Math.round(x.at * fps)}>
                  <Audio src={staticFile(x.file)} volume={x.volume} />
                </Sequence>
              ))}
            </Sequence>
          );
        })}

        {board.meta.series ? (
          <SeriesOverlay series={board.meta.series} scenes={board.scenes} />
        ) : null}

        {chunks.length > 0 ? (
          <CaptionLayer chunks={chunks} keywords={board.meta.keywords} />
        ) : null}

        {board.meta.narration ? <Audio src={staticFile(board.meta.narration)} /> : null}
        {board.meta.bgm ? (
          <Audio src={staticFile(board.meta.bgm)} volume={bgmVolume} />
        ) : null}
        </AbsoluteFill>
      </LayoutContext.Provider>
    </ThemeProvider>
  );
};
