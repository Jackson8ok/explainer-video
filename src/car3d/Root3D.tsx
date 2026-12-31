import React from "react";
import { Composition } from "remotion";
import { CarCutaway3D } from "./CarCutaway3D";
import { FPS, HEIGHT, DURATION, WIDTH } from "./spec";

export const Root3D: React.FC = () => (
  <Composition
    id="CarCutaway3D"
    component={CarCutaway3D}
    durationInFrames={DURATION}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);
