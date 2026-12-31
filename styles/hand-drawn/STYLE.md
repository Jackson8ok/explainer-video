# STYLE.md · 手绘纸感 Hand-drawn Paper（`hand-drawn`）

> 本文件是 `hand-drawn` 风格包的艺术简报（色板 / 字体 / 版式密度 / 镜头语气 / 适用题材）。
> **唯一真源是 `style.json`**——`STYLE.md` 只解释怎么用；两者不一致时以 `style.json` 为准。

![hand-drawn 参考静帧](reference.jpg)

*参考静帧：`script/style-swatch.md`（16:9 草稿，t=9.6s，CompareCard 画面，素材未配音）。四包同脚本同帧对照。*

## 一句话气质

米黄纸底 + 钢笔墨线描边 + 楷体 + 点阵手账底纹，彩铅色强调 —— 线稿 / 纸感科普气质（参考 mg-styles-15 的 02-line-art 视觉语言，token 为本项目重写）。

## 色板

| 角色 | token | 值 | 用在哪 |
|---|---|---|---|
| 底色 | `bg0 / bg1 / bg2` | `#f7f1e3` → `#f3ecdb` → `#efe6d2` | 米黄纸底（plain，无光晕） |
| 主文字 | `ink` | `#2b2a28`（炭墨） | 标题 / 描边（body `#3a3835` / sub `#5b564e` / mute `#8a8175`） |
| 强调 | `accent` | `#d1495b`（胭脂红 / 彩铅） | 关键词、数字、字幕高亮 |
| 强调 | `cyan` / `violet` | `#2a6f97` / `#7b5ea7` | 对比卡左/右、图表、标注 |
| 语义 | `up` / `down` | `#3a7d44` / `#c0392b` | 涨 / 跌、正 / 负 |
| 卡片 | `card` / `cardLine` | `#fffdf6` / `#2b2a28` | 暖白卡 + **2px 墨线描边** |
| 压暗 / 浮层 | `scrim` / `dim` | `#1f1d1a` | 关键词副标胶囊、聚光灯压暗 |
| 字幕 | `caption.bg` / 高亮 | `#fffdf6` / `#d1495b` | 暖白字幕条 + 红字高亮（与另两包相反） |
| 图表色板 | `chart.palette` | `#d1495b` `#2a6f97` `#3a7d44` `#e09f3e` `#7b5ea7` | ECharts 默认序列色（彩铅五色） |

## 字体与字号

- `fontFamily`：`"KaiTi","STKaiti","Kaiti SC","Noto Sans SC","Microsoft YaHei",cursive` —— **楷体优先**（系统无楷体时回退黑体，观感会打折，成片机请装楷体）。
- 字重：字幕 / 标题 700；`onAccent: #fffdf6`（暖白）。
- 典型层级（1920×1080 基准 ×版式系数 `k`）：与 default 同一套组件字号（TitleCard 128 / DefinitionCard 88 / CompareCard 52 / 字幕 44）。

## 版式与画面密度

- 圆角 `radius`：sm 8 / md 14 / lg 20（比 flat-vector 略圆，像手账贴纸）。描边 **2px**。
- 阴影：**柔而短**——card `0 10px 24px rgba(43,42,40,0.18)`、strong `0 18px 40px rgba(43,42,40,0.28)`；字幕用硬投影 `3px 3px 0 rgba(43,42,40,0.85)` 像贴纸。
- 发光：`effect.glow = 0`、`vignette = 0.12`（轻微纸面暗角）。
- 背景：`kind: plain` + 点阵 `dots {color:#2b2a28, alpha:0.10, size:34, dot:1.6}`（更密更细，像点阵手账纸）。
- 画面密度：**中**——两三个手写感卡片最舒服，别塞满。

## 镜头语气

- 默认入场转场 `fade 0.4s`（柔和淡入，像翻页）；可写 `%% enter wipe` 模拟划纸。
- 语气：耐心、讲解感、手绘科普；避免出现「赛博 / 股票盘口」类视觉。

## 适用题材

- 原理科普、公式与流程讲解、历史故事、安全教育等「老师板书」式内容。
- 不适合：需要高饱和夜场光效的科技发布类选题（换 `default`）。

## 怎么用

1. 选题稿 front matter 写 `style: hand-drawn`。
2. 新组件只读 token；字幕是「浅底深字」，不要写死白字。
3. 改包：改 `style.json` → `node scripts/build-catalog.mjs --write` 刷新 `styles/README.md` 的目录表。
