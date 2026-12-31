# STYLE.md · 扁平矢量 Flat Vector（`flat-vector`）

> 本文件是 `flat-vector` 风格包的艺术简报（色板 / 字体 / 版式密度 / 镜头语气 / 适用题材）。
> **唯一真源是 `style.json`**——`STYLE.md` 只解释怎么用；两者不一致时以 `style.json` 为准。

![flat-vector 参考静帧](reference.jpg)

*参考静帧：`script/style-swatch.md`（16:9 草稿，t=9.6s，CompareCard 画面，素材未配音）。四包同脚本同帧对照。*

## 一句话气质

米白底 + 高饱和色块 + 深色描边与硬投影，无发光无渐变 —— 扁平 MG / 波普气质（参考 mg-styles-15 的 01-flat-vector 视觉语言，token 为本项目重写）。

## 色板

| 角色 | token | 值 | 用在哪 |
|---|---|---|---|
| 底色 | `bg0 / bg1 / bg2` | `#f6f0e2` → `#f2ead8` → `#efe5cf` | 米白纸底（plain，无光晕） |
| 主文字 | `ink` | `#1b2130`（深墨蓝） | 标题 / 描边 / 硬投影色（body `#2a3140` / sub `#4a5568` / mute `#8a93a3`） |
| 强调 | `accent` | `#ff5a5f`（珊瑚红） | 关键词、数字、字幕高亮 |
| 强调 | `cyan` / `violet` | `#2ec4b6` / `#6c5ce7` | 对比卡右/左、图表、标注 |
| 语义 | `up` / `down` | `#1f9d55` / `#e03131` | 涨 / 跌、正 / 负 |
| 卡片 | `card` / `cardLine` | `#ffffff` / `#1b2130` | 白卡 + **2px 深色描边** |
| 压暗 / 浮层 | `scrim` / `dim` | `#1b2130` | 关键词副标胶囊、聚光灯压暗（浅色包里它们是深色） |
| 字幕 | `caption.bg` / 高亮 | `#1b2130` / `#ffd23f`（明黄） | 深色字幕条 + 黄字高亮 |
| 图表色板 | `chart.palette` | `#ff5a5f` `#2ec4b6` `#ffc93c` `#6c5ce7` `#3a86ff` `#1b2130` | ECharts 默认序列色 |

## 字体与字号

- `fontFamily`：`"Noto Sans SC","Source Han Sans SC","Microsoft YaHei","PingFang SC",sans-serif`（粗黑体为主，不换楷体）。
- 字重：字幕 / 标题 700；色块上的文字用 `onAccent: #ffffff`。
- 典型层级（1920×1080 基准 ×版式系数 `k`）：与 default 同一套组件字号（TitleCard 128 / DefinitionCard 88 / CompareCard 52 / 字幕 44）——**换的是色与形，不是版式**。

## 版式与画面密度

- 圆角 `radius`：sm 6 / md 10 / lg 16（更硬朗）/ pill 999。描边 **2px**（`cardBorderWidth: 2`）。
- 阴影：**硬投影**——card `6px 6px 0 #1b2130`、strong `8px 8px 0 #1b2130`、字幕 `4px 4px 0 rgba(27,33,48,0.9)`；文字无投影（`text: none`）。
- 发光：`effect.glow = 0`、`vignette = 0` —— 完全没有辉光与暗角。
- 背景：`kind: plain` + 点阵 `dots {color:#1b2130, alpha:0.12, size:44, dot:2}`。
- 画面密度：**高**——色块对比强、边界硬，允许更多元素同屏（IconRow / CompareCard 最出彩）。

## 镜头语气

- 默认入场转场 `wipe 0.35s`（横扫擦除，干脆）；可写 `%% enter slide-over|zoom-through` 加强节奏。
- 语气：明快、直接、有「印刷物 / 贴纸」感；强调色大胆（一屏最多两种主强调色）。

## 适用题材

- 对比课（A vs B 怎么选）、清单 / 要点、入门科普、产品功能拆解等需要「一眼看清」的内容。
- 不适合：需要氛围光 / 高级暗调的财经夜盘类选题（换 `default`）。

## 怎么用

1. 选题稿 front matter 写 `style: flat-vector`（模板 `templates/compare-lesson/` 的 `vars.json` 默认 `style: flat-vector`）。
2. 新组件只读 token；浅色包注意 `onMedia`（白）与 `cardLine`（深）的对比。
3. 改包：改 `style.json` → `node scripts/build-catalog.mjs --write` 刷新 `styles/README.md` 的目录表。
