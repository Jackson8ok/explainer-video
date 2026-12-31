# STYLE.md · 深空科技 Midnight Tech（`default`）

> 本文件是 `default` 风格包的艺术简报（色板 / 字体 / 版式密度 / 镜头语气 / 适用题材）。
> **唯一真源是 `style.json`**——`STYLE.md` 只解释怎么用；两者不一致时以 `style.json` 为准。

![default 参考静帧](reference.jpg)

*参考静帧：`script/style-swatch.md`（16:9 草稿，t=9.6s，CompareCard 画面，素材未配音）。四包同脚本同帧对照。*

## 一句话气质

深蓝渐变底 + 暖橙强调色 + 玻璃卡片与柔光 —— 栏目当前默认风格，财经 / 科技解说气质（v1–v5 既有视觉，逐像素保持原样）。

## 色板

| 角色 | token | 值 | 用在哪 |
|---|---|---|---|
| 底色 | `bg0 / bg1 / bg2` | `#0a1220` → `#0e1a2b` → `#141024` | 全片 160° 渐变底 + 三团漂移光晕（aurora） |
| 主文字 | `ink` | `#f2f7fa` | 标题 / 重点数字（body 0.9 白 / sub `#9fb3c8` / mute `#64778c`） |
| 强调 | `accent` | `#ff9f45`（暖橙） | 关键词、数字、字幕高亮（`accent=orange`） |
| 强调 | `cyan` / `violet` | `#5bc8d6` / `#8f83ff` | 第二、第三强调色（对比卡 / 图表 / 标注） |
| 语义 | `up` / `down` | `#4ade80` / `#f87171` | 涨 / 跌、正 / 负 |
| 卡片 | `card` / `cardLine` | `rgba(255,255,255,0.055)` / `0.14` | 玻璃卡片底与 1px 描边 |
| 压暗 / 浮层 | `scrim` / `dim` | `#05080e` / `#02050b` | 关键词副标胶囊、聚光灯压暗 |
| 字幕 | `caption.bg` / 高亮 | `rgba(5,8,14,0.64)` / `#ff9f45` | 字幕条底 + 高亮词 |
| 图表色板 | `chart.palette` | `#ff9f45` `#5bc8d6` `#8f83ff` `#4ade80` `#f87171` | ECharts 默认序列色 |
| 失误色 | `flash` | `#ffffff` | flash 转场白闪 |

## 字体与字号

- `fontFamily`：`"Noto Sans SC","Source Han Sans SC","Microsoft YaHei","PingFang SC",system-ui,sans-serif`；等宽 `mono` 给 WebShot 地址栏。
- 字重：字幕 / 标题 700；其余由组件定。
- 典型层级（1920×1080 基准，各组件乘版式系数 `k`——竖版 / 方版自动缩小）：
  TitleCard 主标题 128 · kicker 28 · 副标 40 ｜ DefinitionCard 术语 88 · 正文 46 · tag 28 ｜ CompareCard 标题 52 · 要点 40 ｜ 字幕 44。

## 版式与画面密度

- 圆角 `radius`：sm 10 / md 18 / lg 28（卡片、窗框用 lg）/ pill 999。描边 1px。
- 阴影：大而柔（card `0 30px 80px rgba(0,0,0,0.45)`，strong `0 36px 80px …`）——没有硬边投影。
- 发光：`effect.glow = 1`（全部彩色辉光满档）、`effect.vignette = 0.34`（镜头暗角）。
- 背景：`kind: aurora`（渐变 + 光晕）+ 细网格 `grid {color:#ffffff, alpha:0.028, size:76}`，无点阵。
- 画面密度：**中**——一屏一个主张：一张卡 / 一张图 / 一个数字 + 字幕；靠柔光与阴影分层，不用描边。

## 镜头语气

- 默认入场转场 `cut 0.55s`（硬切为主，快节奏）；需要更强段落感时写 `%% enter flash|zoom-through|slide-over`。
- 语气：冷静、克制、信息密度优先；动效短促（pop / hit 用默认音量 0.26–0.42）。

## 适用题材

- 财报 / 数据解读、科技与产品解说、机制拆解、行业趋势等「严肃信息 + 高级感」内容。
- 不适合：低龄科普、纸质手账感选题（换 `hand-drawn`）、轻快 MG（换 `flat-vector`）。

## 怎么用

1. 选题稿 front matter 写 `style: default`（或不写，默认就是它）。
2. 新组件只读 token（`useTheme()`），不要写死 hex——新增语义色先进 `style.json`。
3. 改包：改 `style.json` → `node scripts/build-catalog.mjs --write` 刷新 `styles/README.md` 的目录表。
