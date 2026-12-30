import React from "react";
import { Composition } from "remotion";
import rawBoard from "../public/storyboard.json";
import { storyboardSchema } from "./schema";
import { StoryboardVideo } from "./StoryboardVideo";

const board = storyboardSchema.parse(rawBoard);
const fps = board.meta.fps;
const durationInFrames = Math.max(
  1,
  Math.ceil(Math.max(...board.scenes.map((s) => s.start + s.dur)) * fps)
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="ExplainerVideo16x9"
      component={StoryboardVideo}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1920}
      height={1080}
      defaultProps={{ board }}
    />
    <Composition
      id="ExplainerVideo9x16"
      component={StoryboardVideo}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1080}
      height={1920}
      defaultProps={{ board }}
    />
    <Composition
      id="ExplainerVideo1x1"
      component={StoryboardVideo}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1080}
      height={1080}
      defaultProps={{ board }}
    />
  </>
);
