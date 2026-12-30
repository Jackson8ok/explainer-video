import { z } from "zod";

export const wordSchema = z.object({
  text: z.string(),
  startMs: z.number(),
  endMs: z.number(),
});
export type Word = z.infer<typeof wordSchema>;

export const sfxSchema = z.object({
  at: z.number().default(0),
  file: z.string(),
  volume: z.number().min(0).max(1).default(0.5),
});

export const elementSchema = z.object({
  type: z.enum([
    "TitleCard",
    "StatPop",
    "DefinitionCard",
    "ChartLine",
    "ChartECharts",
    "CompareCard",
    // —— v2 新增：图文 / 强调 / 主持人 ——
    "Image",
    "PhotoCard",
    "IconRow",
    "QuoteCard",
    "Callout",
    "Spotlight",
    "Host",
    // —— v3 新增：强调 / 放大镜 / 网页截图 / 视频空镜 ——
    "KeywordStamp",
    "NumberHit",
    "Magnifier",
    "WebShot",
    "BRoll",
  ]),
  /** 相对场景起点的入场秒数 */
  in: z.number().default(0),
  /** 可选：相对场景起点的退场秒数 */
  out: z.number().optional(),
  props: z.record(z.string(), z.any()).default({}),
});

/** 镜头关键帧：t 秒时 缩放 s、偏移 x/y（1920×1080 设计像素） */
export const camKeySchema = z.object({
  t: z.number(),
  s: z.number(),
  x: z.number(),
  y: z.number(),
});
export type CamKey = z.infer<typeof camKeySchema>;

/** 关键词"怼一下"：at 秒处放大到 s 再回弹 */
export const punchSchema = z.object({
  at: z.number(),
  s: z.number(),
});
export type Punch = z.infer<typeof punchSchema>;

export const transitionSchema = z.object({
  type: z
    .enum(["cut", "fade", "slide-over", "zoom-through", "flash", "wipe"])
    .default("cut"),
  dur: z.number().positive().max(3).default(0.55),
});
export type TransitionSpec = z.infer<typeof transitionSchema>;

export const sceneSchema = z.object({
  id: z.string(),
  /** 场次中文名（compile 从 `# id | 标题` 写入；章节条 v5.2 用） */
  label: z.string().optional(),
  start: z.number().min(0),
  dur: z.number().positive(),
  layout: z.enum(["center", "row"]).default("center"),
  narration: z.string().default(""),
  elements: z.array(elementSchema).default([]),
  sfx: z.array(sfxSchema).default([]),
  camera: z.array(camKeySchema).default([]),
  punches: z.array(punchSchema).default([]),
  transition: transitionSchema.default({ type: "cut", dur: 0.55 }),
});

export const metaSchema = z.object({
  title: z.string(),
  fps: z.number().int().positive().default(30),
  width: z.number().int().positive().default(1920),
  height: z.number().int().positive().default(1080),
  /** 相对 public/ 的路径，如 "audio/narration.wav" */
  narration: z.string().optional(),
  bgm: z.string().optional(),
  bgmVolume: z.number().default(0.16),
  /** 词级时间戳，如 "audio/words.json" */
  words: z.string().optional(),
  /** 字幕里需要长期高亮的关键词（on=词 也靠它/words.json 解析） */
  keywords: z.array(z.string()).default([]),
  /** 当前风格包 id（compile 写入，如 "default" / "flat-vector" / "hand-drawn"） */
  style: z.string().optional(),
  /** 系列化包装（v5.2）：front matter 的 series: 归一化后写入（片头标/片尾题卡/角标/章节条/进度条） */
  series: z.record(z.string(), z.any()).optional(),
  /** 短版目标时长（秒，v5.2）：front matter short: 或 --short */
  short: z.number().optional(),
  /** 变体标记（v5.2）：主版不写；短版 = "short" */
  variant: z.string().optional(),
});

export const storyboardSchema = z.object({
  meta: metaSchema,
  /** 风格包 token（compile 把「默认包 ← 选题风格包」深合并后整包写入） */
  style: z.record(z.string(), z.any()).optional(),
  scenes: z.array(sceneSchema).min(1),
});

export type Sfx = z.infer<typeof sfxSchema>;
export type ElementSpec = z.infer<typeof elementSchema>;
export type SceneSpec = z.infer<typeof sceneSchema>;
export type Storyboard = z.infer<typeof storyboardSchema>;
