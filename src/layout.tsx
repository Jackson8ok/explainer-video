import { createContext, useContext } from "react";

export type LayoutInfo = {
  /** 9:16 竖版时为 true */
  portrait: boolean;
  /** 1:1 方版时为 true（v5.2） */
  square: boolean;
  /** 字号系数：横版 1，竖版/方版缩小以免标题溢出 */
  k: number;
  W: number;
  H: number;
};

export const LayoutContext = createContext<LayoutInfo>({
  portrait: false,
  square: false,
  k: 1,
  W: 1920,
  H: 1080,
});

export const useLayout = () => useContext(LayoutContext);
