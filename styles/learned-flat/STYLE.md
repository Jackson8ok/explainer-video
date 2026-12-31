# STYLE.md · 扁平矢量·学习版 Flat Vector (learned)（`learned-flat`）

> 本文件是 `learned-flat` 风格包的艺术简报（色板 / 字体 / 版式密度 / 镜头语气 / 适用题材）。
> **唯一真源是 `style.json`**——`STYLE.md` 只解释怎么用；两者不一致时以 `style.json` 为准。
> 这个包是「拉片学风格」自检闭环的产物：测量依据、置信度、精修记录见同目录 [`report.md`](report.md)。

![learned-flat 参考静帧](reference.jpg)

*参考静帧：`script/style-swatch.md`（16:9 草稿，t=9.6s，CompareCard 画面，素材未配音）。四包同脚本同帧对照。*

## 一句话气质

由 `style_learn.py` 从扁平矢量样张（`swatch_flat-vector_16x9_draft.mp4`）离线拉片自动学出，再做一轮多模态目检精修（补 2px 描边、6px 硬投影、圆角、caption 硬投影、wipe 0.35s 转场、色板顺序）—— v5.3 Step ② 自检闭环示例。和手工的 `flat-vector` 几乎同一气质，但色值是「量出来的」：略偏暖、略柔和。

## 色板（vs 手工 `flat-vector` 的差异）

| 角色 | token | 值 | 备注（对照 `flat-vector`） |
|---|---|---|---|
| 底色 | `bg0 / bg1 / bg2` | `#f4ecdd` → `#f1e9d8` → `#efe6d1` | 学出 `#f1e9d8`（真值 `#f2ead8`，ΔE 很小） |
| 主文字 | `ink` | `#191719`（近黑） | 学出 `#191719`（真值 `#1b2130`） |
| 强调 | `accent` | `#f95f69` | 真值 `#ff5a5f` |
| 强调 | `cyan` / `violet` | `#3cc8b8` / `#7361e2` | 真值 `#2ec4b6` / `#6c5ce7` |
| 语义 | `up` / `down` | `#3f9e63` / `#f95f69` | up 真值 `#1f9d55`；down 片里没出现 → 回退 = accent（低置信） |
| 卡片 | `card` / `cardLine` | `#ffffff` / `#191719` | 白卡 + 2px 描边 |
| 字幕 | `caption.bg` / 高亮 | `#1b1f30` / `#f1d135` | 深色字幕条 + 黄字高亮 |
| 图表色板 | `chart.palette` | `#f95f69` `#3cc8b8` `#fccb3c` `#7361e2` `#3b85fc` `#3f9e63` | 前四聚类来自高饱和像素 k-means |

## 字体与字号

- `fontFamily`：继承 `default`（黑体栈）——**字体不在测量范围**，是精修时按参考帧补回的黑体观感；楷体风格请直接用 `hand-drawn`。
- 字重：字幕 700；`onAccent: #ffffff`。
- 典型层级（1920×1080 基准 ×版式系数 `k`）：与 default 同一套组件字号。

## 版式与画面密度

- 圆角 `radius`：sm 6 / md 10 / lg 16；描边 **2px**（精修补：离线草案没有 `cardBorderWidth`）。
- 阴影：硬投影 `6px 6px 0 #191719` / strong `8px 8px 0 #191719` / 字幕 `4px 4px 0 rgba(25,23,25,0.9)`（精修补）。
- 发光：`effect.glow = 0`、`vignette = 0`。
- 背景：`kind: plain` + 点阵 `dots {color:#191719, alpha:0.10, size:43, dot:1.8}`（**自动学出来的三个参数**：43 / 1.8 / 0.10，对比真值 44 / 2.0 / 0.12）。
- 画面密度：**高**（同 flat-vector）。

## 镜头语气

- 默认入场转场 `wipe 0.35s`（精修补：离线未推断出转场）。
- 语气：同 flat-vector——明快、直接。

## 适用题材

- 同 `flat-vector`。**更重要的用途是示范**：想把自己频道的风格变成 token 包，就走
  `python scripts/style_learn.py <参考视频.mp4> --id my-style …` → 看 `report.md` 补未推断字段 → 重渲样张对照。

## 怎么用

1. 选题稿 front matter 写 `style: learned-flat`。
2. 想复刻这个流程：`python scripts/style_learn.py <参考视频> --id <id> --force`（离线、无需 key）。
3. 改包：改 `style.json` → `node scripts/build-catalog.mjs --write` 刷新 `styles/README.md` 的目录表。
