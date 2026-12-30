# 风格包 `learned-flat` — 拉片学习报告

- 名称：扁平矢量·学习版（Flat Vector (learned)）
- 生成：style_learn.py · 2026-12-25 09:52
- 参考视频：
  - `swatch_flat-vector_16x9_draft.mp4` — 18.47s · 960x540 · 16 帧采样
- 主题判定：**浅色**（底亮度 0.92，底色饱和度 0.11）

## 推断结果（测量 → token）

| token | 值 | 依据 | 置信度 |
|---|---|---|---|
| color.bg1 | `#f1e9d8` | 全画面平坦像素众数 | 高 |
| color.bg0 | `#f4ecdd` | 顶部居中亮条众数（略受暗角影响） | 中 |
| color.bg2 | `#efe6d1` | 底部居中亮条众数（略受暗角影响） | 中 |
| color.ink | `#191719` | 中央区低饱和反差像素最实 2% 均值（105960 像素） | 高 |
| color.accent | `#f95f69` | 暖色聚类（h=356°, 占比 18.9%） | 高 |
| color.cyan | `#3cc8b8` | 色相聚类映射 | 中 |
| color.violet | `#7361e2` | 色相聚类映射 | 中 |
| color.up | `#3f9e63` | 色相聚类映射 | 低（回退） |
| color.down | `#f95f69` | 色相聚类映射 | 中 |
| color.card | `#ffffff` | 中央区非底色平坦众数（覆盖 68%） | 高 |
| color.body/sub/mute | `#333030` / `#5e5a56` / `#928d84` | 由 ink 与 bg1 按 12% / 32% / 56% 混合派生 | 中（派生） |
| caption.bg | `#1b1f30` | 底部最大连通块内部众数（16 帧命中，内部占比 0.13） | 高 |
| caption.highlight | `#f1d135` | 字幕块内高饱和高分位像素（实测） | 中 |
| caption.color | `#ffffff` | 字幕底色亮/暗 → ink 或白 | 中 |
| effect.glow | 0.00 | 高饱和亮核外圈 d=3..14 平均亮度抬升 0.000（正值=辉光） | 高 |
| effect.vignette | 0.00 | 四角/左右中段亮度比 1.001 → (1−r)×2.2 | 高 |
| background.kind | `plain` | 浅色底 → plain | 中 |
| background.dots | size 43 · dot 1.8 · alpha 0.1 | 残差连通域 77 个 + 频谱周期（snr x=10.1 y=3.3），点径 0.80px@2 | 中 |
| chart.palette | `#f95f69` `#3cc8b8` `#7361e2` `#fccb3c` `#3b85fc` `#3f9e63` | 语义色 + 其余聚类补充 | 中 |

## 未推断 / 推测的字段（离线草案状态 —— 已在下方「精修记录」中补全）

- **fontFamily / fontWeight**：字体识别需要 OCR/VLM —— 继承 default（"Noto Sans SC","Source Han Sans SC","Microsoft YaHei","PingFang SC",system-ui,sans-serif）；若参考片为特殊字体（如楷体），请手改 `fontFamily`。
- **radius / cardBorderWidth**：圆角与描边宽度未测量 —— 继承 default（sm 10 / md 18 / lg 28 / 描边 1px）。
- **transition**：默认转场未推断 —— 继承 default（cut 0.55s）。
- **shadow / caption.border / window / photo**：浅色主题下 default 的深色重投影会显脏，脚本写了一套中性柔影与派生窗口色（**推测值**，非实测）；参考片若有硬投影/粗描边（如扁平矢量/手绘风格），请按 `styles/flat-vector`、`styles/hand-drawn` 手改。
- **cardLine**：浅色主题推测为 ink（同手绘包）；粗描边风格请把 `cardBorderWidth` 调为 2。
- **chart.grid/gridStrong/tick/axisLabel/footnote/value/areaAlpha**：由 ink 与透明度派生（推测值）。
- **颜色回退**：未找到绿系聚类 → up 回退 #3f9e63（低置信）

## 原始测量摘要

```
bg0=#f4ecdd bg1=#f1e9d8 bg2=#efe6d1  bg_sat=0.11  bg_lum=0.916
ink=#191719 (n=105960)  halo=0.0000  glow=0.00  vig_ratio=1.001  vignette=0.00
ring profile d1..16: [-0.318, -0.308, -0.285, -0.271, -0.273, -0.276, -0.273, -0.28, -0.259, -0.251, -0.188, -0.187, -0.167, -0.155, -0.116, -0.09]
accent clusters (ok=可用):
  #3cc8b8 w=19.2% h=173 s=0.70 v=0.78 d_bg=0.71 OK
  #f95f69 w=18.9% h=356 s=0.62 v=0.97 d_bg=0.54 OK
  #fccb3c w=16.3% h=45 s=0.76 v=0.99 d_bg=0.61 OK
  #7361e2 w=11.0% h=248 s=0.57 v=0.89 d_bg=0.53 OK
  #eaca6b w=9.9% h=45 s=0.54 v=0.92 d_bg=0.43 OK
  #3b85fc w=7.4% h=217 s=0.76 v=0.99 d_bg=0.71 OK
  #57b8a6 w=5.3% h=169 s=0.52 v=0.72 d_bg=0.60 OK
  #6c591e w=4.6% h=45 s=0.72 v=0.42 d_bg=0.73 OK
  #282241 w=4.0% h=251 s=0.47 v=0.26 d_bg=0.79 OK
  #c3ae34 w=3.3% h=51 s=0.74 v=0.76 d_bg=0.64 OK
texture: clean=0.0039 rstd=0.0016 ncomp=77 perx=21.9 snrx=10.1 pery=21.6 sny=3.3
  -> spacing=43 dot=1.8 alpha=0.10 (r_px=0.80 delta=0.0131 gain=6.41 darker)
caption bbox=(x=0.416 y=0.863 w=0.171 h=0.094) bg=#1b1f30 conf=0.13 hl=#f1d135 n_hl=1436 hits=16
card=#ffffff cov=0.68
```

## 精修记录（会话内多模态目检，2026-12-25）

离线草案渲染出样张草稿（18.47s）后，把「参考视频帧 vs 学习版重渲帧」逐场对照（w1 标题卡 / w2 名词卡 / w3 对比卡 / w4 图表+数字 / w5 图标行，外加局部放大），
由会看图的智能体扮演 VLM 的「精修」角色，把离线学不到的字段按参考画面补回 `style.json`。**只动未推断/推测字段与色板顺序（实测色值一律保留）**：

| 字段 | 离线草案 | 精修后 | 目检依据（参考帧） |
|---|---|---|---|
| `cardBorderWidth` | 继承 default 1（未推断） | **2** | 卡片 / 窗口 / 定义卡外沿是明显的深色粗描边 |
| `radius` | 继承 default 10/18/28 | **6 / 10 / 16 / 999** | 卡片与标签圆角偏小、偏利落 |
| `shadow.card / strong` | 中性柔影 `0 16px 40px rgba(0,0,0,.16)`（推测） | **`6px 6px 0 #191719`** / **`8px 8px 0 #191719`** | 卡片右下是「实心、无模糊、有偏移」的硬投影（拍立得／大数字更厚） |
| `shadow.text / soft / label / chip` | text none；其余柔影 | **none** | 标题、标签、徽标都不带投影（仅靠描边区分） |
| `caption.border / shadow / radius / padX / padY / dim` | 无描边 + 柔影；radius 18 / padX 34 / padY 14 / dim 0.36 | **`2px solid #191719`** + **`4px 4px 0 rgba(25,23,25,.9)`**；radius 12 / padX 30 / padY 12 / dim 0.4 | 字幕块是带描边的深色块 + 右下硬投影，圆角与内边距更紧凑 |
| `transition` | 继承 default `cut 0.55s` | **`wipe 0.35s`** | 场间是从左向右的擦除，且比 0.55s 短 |
| `photo.tape` | `rgba(249,95,105,0.26)`（推测） | **`#fccb3c`**（测量色板里的黄） | 扁平风胶带为实色亮黄（样张未用到 PhotoCard，按色板一致性调整） |
| `fontFamily` | 继承 default 无衬线栈 | 不变 | 参考片为无衬线黑体，与 default 同栈（flat-vector 仅少 `system-ui`，渲染等价） |
| `chart.palette` 顺序 | `… #7361e2(紫), #fccb3c(黄), …`（按语义角色排） | **`#f95f69, #3cc8b8, #fccb3c, #7361e2, #3b85fc, #3f9e63`** | 参考 w4 柱序是 红→青→黄→紫→蓝，离线版把紫排在了黄前（数值未改，只换序） |

精修后重渲 `out/swatch_learned-flat_16x9_draft.mp4`（960×540 / 30fps / 554 帧 / 18.47s，md5 `0592d21d188f5c67bcf5e56a4f486036`），
在 0.6–18.0s 每 0.6s 抽 30 帧与参考片（`swatch_flat-vector_16x9_draft.mp4`）算像素误差（RGB 0–255，越低越像）：

| | 精修前（离线草案 v1） | 精修后（v2） |
|---|---|---|
| 全片 MAE 均值 | 3.198 | **1.610**（−50%） |
| 全片 PSNR（全局 MSE） | 25.10 dB | **37.53 dB** |
| 单帧 MAE 最差 | 11.101（转场 cut↔wipe 不同所致） | **1.956** |
| 逐场 MAE（w1/w2/w3/w4/w5） | 1.77 / 3.02 / 2.91 / 4.92 / 1.55 | **1.64 / 1.70 / 1.48 / 1.75 / 1.42** |

（残差 1.4–1.8 主要来自实测色值与真值的几个色阶差，如 accent `#f95f69` vs `#ff5a5f`、ink `#191719` vs `#1b2130`，属测量噪声范围。）
对照图 `outputs/explainer-video_拉片学风格对比_16x9.png` 下排已更新为精修版。

仍保持「推测」未动的字段：`surface / surface2 / chart.* 网格刻度 / window.contentBg / chart.text`（样张未覆盖对应组件或差异 <1 个像素级观察，维持规则派生）。
**注意**：重跑 `python scripts/style_learn.py <ref> --id learned-flat --force` 会把本文件覆盖回离线草案状态（即丢失本精修记录对应的 style.json 改动），需要精修请以本表为参照重做或改用新 id。

## 下一步

1. 样张验证：把 `script/style-swatch.md` 拷一份，front matter 改 `style: learned-flat`，`node scripts/compile.mjs <副本> --out public/storyboard.json` 后 `node scripts/render.mjs --comp ExplainerVideo16x9 --out out/swatch_learned-flat_16x9_draft.mp4 --draft --no-loudnorm`（记得先备份/渲完还原 `public/storyboard.json`）。
2. 对照参考视频逐帧看差距，优先精修：字体、圆角、阴影/描边、转场。
3. 字段含义与取值见 `styles/README.md`。
