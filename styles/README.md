# 风格包（styles/）

v5.3 Step ①：把「栏目视觉」从组件代码里抽出来，变成一份可切换的 JSON。

```
script/xxx.md            front matter:  style: flat-vector
scripts/compile.mjs      styles/default/style.json  ←  styles/flat-vector/style.json（深合并）
                         → public/storyboard.json 的 style 字段（整包）
src/theme.tsx            resolveTheme(board.style) → <ThemeProvider> → useTheme()
src/components/*.tsx     只读 token（颜色 / 圆角 / 阴影 / 字体 / 发光系数 / 背景），不写死 hex
```

- 选题稿不写 `style:` 时默认 `default`（深空科技，即 v1–v5 既有视觉，逐像素保持原样）。
- 换风格 = 改选题稿 front matter 的一行 `style: <id>` 后重新 compile + render。
  compile 会把合并后的完整包写进 `storyboard.json`，render 的段缓存 key 含 `style`，所以换风格必然重渲。
- 未显式写 `%% enter` 的场景，入场转场取风格包的 `transition.default / transition.dur`
  （default = cut 0.55s；flat-vector = wipe 0.35s；hand-drawn = fade 0.4s）。写了 `%% enter` 的仍以稿子为准。

## 现有风格包

<!-- catalog:begin （由 scripts/build-catalog.mjs --write 生成，勿手改） -->
| id | 名称 | 气质 | 默认转场 | 参考 |
| --- | --- | --- | --- | --- |
| `default` | 深空科技 · Midnight Tech | 深蓝渐变底 + 暖橙强调色 + 玻璃卡片与柔光 | cut 0.55s | [STYLE.md](default/STYLE.md) · [参考帧](default/reference.jpg) |
| `flat-vector` | 扁平矢量 · Flat Vector | 米白底 + 高饱和色块 + 深色描边与硬投影，无发光无渐变 | wipe 0.35s | [STYLE.md](flat-vector/STYLE.md) · [参考帧](flat-vector/reference.jpg) |
| `hand-drawn` | 手绘纸感 · Hand-drawn Paper | 米黄纸底 + 钢笔墨线描边 + 楷体 + 点阵手账底纹，彩铅色强调 | fade 0.4s | [STYLE.md](hand-drawn/STYLE.md) · [参考帧](hand-drawn/reference.jpg) |
| `learned-flat` | 扁平矢量·学习版 · Flat Vector (learned) | 由 style_learn.py 从扁平矢量样张（swatch_flat-vector_16x9_draft.mp4）离线拉片自动学出，再做一轮多模态目检精修（补 2px 描边、6px 硬投影、圆角、caption 硬投影、wipe 0.35s 转场、色板顺序） | wipe 0.35s | [STYLE.md](learned-flat/STYLE.md) · [参考帧](learned-flat/reference.jpg) |

| id | 底 `bg1` | 主字 `ink` | 强调 `accent` | 次强调 `cyan` | 图表色板 `chart.palette` |
| --- | --- | --- | --- | --- | --- |
| `default` | `#0e1a2b` | `#f2f7fa` | `#ff9f45` | `#5bc8d6` | `#ff9f45` `#5bc8d6` `#8f83ff` `#4ade80` `#f87171` |
| `flat-vector` | `#f2ead8` | `#1b2130` | `#ff5a5f` | `#2ec4b6` | `#ff5a5f` `#2ec4b6` `#ffc93c` `#6c5ce7` `#3a86ff` `#1b2130` |
| `hand-drawn` | `#f3ecdb` | `#2b2a28` | `#d1495b` | `#2a6f97` | `#d1495b` `#2a6f97` `#3a7d44` `#e09f3e` `#7b5ea7` |
| `learned-flat` | `#f1e9d8` | `#191719` | `#f95f69` | `#3cc8b8` | `#f95f69` `#3cc8b8` `#fccb3c` `#7361e2` `#3b85fc` `#3f9e63` |
<!-- catalog:end -->

每个包是三件套：`style.json`（token 唯一真源）+ `STYLE.md`（艺术简报：色板表 / 字号字重 / 版式与画面密度 / 镜头语气 / 适用题材）+ `reference.jpg`（`script/style-swatch.md` 同一帧的参考静帧，t=9.6s CompareCard，四包同脚本同帧对照）。上表由 `node scripts/build-catalog.mjs --write` 从各包 `style.json` 生成（新增 / 改名 / 改描述后跑一次），CI 的 `--check` 会在不同步时失败。

样张：`script/style-swatch.md`（同一份脚本、同一套组件，只改 `style:` 一行出三种视觉）。
`learned-flat` 用同一份样张重渲的对比图见 `outputs/explainer-video_拉片学风格对比_16x9.png`（下排 = 精修版）。

v5.2 的**系列包装层** `src/components/SeriesOverlay.tsx`（片头标 / 右上角标 / 左上章节条 / 顶部进度条，由 front matter `series:` 驱动，见 `script/swatch-series.md`）同样只读 token：底板 `scrim` + `onMedia` 字、描边 `cardLine`、圆角 `radius.pill / md`、投影 `shadow.chip / card`、进度条 `accent→cyan` 渐变、刻度 `bg1`。底板刻意用 `scrim`（而非 `card`）是为了在深浅两色包下都保证文字对比度；**四包均已实渲目检**：默认包（`outputs/explainer-video_v5.2_一稿多版_对照.png`），浅色三包 `flat-vector` / `hand-drawn` / `learned-flat` × 系列包装 16:9 + 1:1 方版（2026-12-28，`outputs/explainer-video_v5.3_浅色包系列包装方版_对照.png`）——米白 / 米黄 / 暖米底上 `scrim` 底板白字、accent 章节序号、角标都清晰，进度条 `accent→cyan` 填充与 `bg1` 刻度可辨，无需按包特判。

## style.json 字段说明

除 `id` / `name` / `nameEn` / `description` / `source` 外，其余字段都可省略 —— 省略的会从 `default` 继承。
`color` 里的值可以是 hex（`#rrggbb`）或任意合法 CSS 颜色（`rgba(...)` 等）；需要再叠透明度的字段（发光、暗角等）
会走 `alpha()`，只有 hex 才会被加透明度，非 hex 原样使用。

| 分组 | 字段 | 用途 |
| --- | --- | --- |
| `color` | `bg0 / bg1 / bg2` | 全片渐变底（160deg：bg0 0% → bg1 45% → bg2 100%） |
| | `ink / body / sub / mute` | 主文字 / 正文 / 次级 / 弱化 |
| | `accent / cyan / violet / up / down` | 五种强调色（组件 `accent=orange|cyan|violet|green|red`，orange→accent） |
| | `card / cardLine` | 卡片底与描边（也是 Tag / 胶囊描边） |
| | `onAccent` | 落在强调色块上的文字色（KeywordStamp / Callout 标签 / ChartLine 旗标） |
| | `onMedia` | 落在图片 / 视频上的文字与描边（图注、放大镜框等） |
| | `scrim` | 浮层底（关键词副标胶囊、放大镜标签、主持人占位提示） |
| | `dim` | Spotlight 压暗色 |
| | `surface / surface2` | 媒体容器底（半幅图卡 / 网页窗内容 / 主持人占位底） |
| | `vignette` | 镜头暗角色 / 图片底部渐隐 / 主持人小窗底部渐隐 |
| | `flash` | flash 转场白闪色 |
| | `shadow` | 阴影基色（数字立体投影、放大镜大投影、slide-over 阴影；扁平风格可设为底色即"隐身"） |
| `radius` | `sm / md / lg / pill` | 圆角（`lg` 用在卡片 / 窗框 / 半幅图卡；`pill` = 999） |
| `cardBorderWidth` | 数字 | 卡片 / 窗框 / 定义卡描边粗细（默认 1，扁平与手绘 = 2） |
| `fontFamily` | 字符串 | 全片字体栈（手绘风用楷体） |
| `mono` | 字符串 | 等宽字体（WebShot 地址栏） |
| `shadow` | `card / text / soft / caption / label / chip / strong` | 卡片投影 / 大标题文字投影 / 柔投影 / 字幕投影 / 小标签投影 / 小徽标投影 / 拍立得强投影；`"none"` = 无 |
| `effect` | `glow` | 发光系数 0–1：所有彩色辉光（box-shadow / drop-shadow / text-shadow）的透明度乘它；0 = 扁平无发光 |
| | `vignette` | 镜头暗角强度（0–1） |
| `background` | `kind` | `"aurora"`（渐变底 + 三团漂移光晕）或 `"plain"`（纯渐变底 + 可选底纹） |
| | `grid` | `{color, alpha, size}` 细网格底纹，或 `null` |
| | `dots` | `{color, alpha, size, dot}` 点阵底纹（点间距 px / 点半径 px），或 `null` |
| `caption` | `bg / border / shadow / radius / color / highlight / dim / padX / padY / fontFamily / fontWeight` | 字幕条：底 / 描边 / 投影 / 圆角 / 文字色 / 高亮强调色 / 未读词透明度 / 内边距 / 字体 / 字重 |
| `chart` | `palette[]` | ECharts 默认色板（option 未显式写 color 时生效） |
| | `text / grid / gridStrong / tick / axisLabel / value / footnote / pointFill / areaAlpha` | 图表文字 / 网格 / 轴线 / 刻度 / 轴标签 / 数值 / 脚注 / 数据点填充 / 面积透明度（ChartLine + ECharts 默认） |
| `window` | `bg / barBg / barLine / urlBg / urlLine / contentBg / footBg / footLine / dots[]` | WebShot 浏览器窗框各部位颜色 |
| `photo` | `frameA / frameB / tape / ink / mute / bg` | PhotoCard 拍立得相框渐变、胶带、说明文字、内图底 |
| `transition` | `default / dur` | 未写 `%% enter` 的场景使用的入场转场类型（cut/fade/slide-over/zoom-through/flash/wipe）与时长 |

## 新增一个风格包

1. `mkdir styles/<id>`，写 `styles/<id>/style.json`（只写与 default 不同的字段即可，`id` 必填，`name` 建议写）。
2. 补齐三件套的另外两件：`styles/<id>/STYLE.md`（艺术简报，章节照 `styles/default/STYLE.md`：一句话气质 / 色板表 / 字体与字号 / 版式与画面密度 / 镜头语气 / 适用题材）+ `styles/<id>/reference.jpg`（复制 `script/style-swatch.md` 改一行 `style: <id>` 渲草稿，取 t=9.6s 的 CompareCard 帧）。
3. `node scripts/build-catalog.mjs --write` 刷新 `styles/README.md` 的目录表（`--check` 校验是否同步，CI 会跑）。
4. 选题稿 front matter 写 `style: <id>`，`node scripts/compile.mjs script/xxx.md --check` 看摘要里的「风格 xx (id)」。
5. 想快速预览，可复制 `script/style-swatch.md` 改一行 `style:` 渲一支 ≤20s 草稿。
6. 校验规则：`transition.default` 必须在转场枚举里；JSON 必须合法；否则 compile 直接报错并列出可选风格。

## 拉片学风格（`scripts/style_learn.py`，v5.3 Step ② 离线版）

给一条参考视频（或一个视频目录），离线统计画面特征 → 推断风格包 token → 写出 `styles/<id>/style.json`（草案）+ `styles/<id>/report.md`（测量依据、置信度、待补字段）。**不需要任何 API key**（纯 numpy + opencv）。

```bash
# 1) 学：参考视频 → styles/<id>/style.json + report.md
python scripts/style_learn.py <参考视频.mp4 | 目录> --id <id> \
    [--name 中文名] [--name-en 英文名] [--desc 描述] [--frames 16] [--out 目录] [--force] [--no-write]
# 2) 预览：拷一份样张脚本，改一行 style: <id>
#    node scripts/compile.mjs out/_stylecheck/swatch_<id>.md --out out/_stylecheck/swatch_<id>.json --check
#    （备份 public/storyboard.json → 拷入 → 渲染草稿 → 还原）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/swatch_<id>_16x9_draft.mp4 --draft --no-loudnorm
# 3) 对照：python make_preview_style_learn.py（工作区根目录，参考片 vs 学习版重渲 拼图）
```

**怎么量的（measure → token）**

| 测量 | 方法 | 映射到 |
| --- | --- | --- |
| 底色 | 全画面梯度平坦像素量化众数；顶部 / 底部居中细条众数 | `color.bg1` / `bg0` / `bg2`；亮度 <0.5 → 深色主题 |
| 墨色 | 中央区低饱和、与底反差 >0.18 的像素，按反差排序取最实 2% 均值 | `color.ink`；`body/sub/mute` 由 ink 与 bg1 按 12% / 32% / 56% 混合派生 |
| 强调色 | 高饱和像素（S>.35, V>.25）k-means（K=10）→ 排除底色自身 → 按色相映射：暖色→`accent`（红/橙优先），红系→`down`，绿系→`up`，青蓝→`cyan`，紫→`violet`；其余聚类按占比补进 `chart.palette`（同色相近似去重） | `color.accent/cyan/violet/up/down`、`chart.palette` |
| 卡片 | 中央区非底色的平坦像素众数（覆盖 ≥18%） | `color.card` |
| 辉光 | 高饱和亮核（S>.45, L>.30）外沿距离环剖面，相对 dist 35–70 基线；d=3..14 正抬升均值 halo → `glow = clamp(halo/0.035, 0, 1)`（负值=投影，不计） | `effect.glow` |
| 暗角 | 四角小块 / 左右中段竖条 亮度比 r → `vignette = clamp((1−r)×2.2, 0, 0.5)` | `effect.vignette` |
| 底纹 | 背景四块干净补丁：去低频残差 → 连通域数点（≥20 个）+ 频谱找周期峰（snr≥2.2）；点径由连通域面积、透明度由点反差（低分辨率小点按点径补偿） | `background.dots {color, alpha, size, dot}` |
| 字幕条 | 底部最大连通块（宽 6%–60%）内部众数=底色；高饱和像素按 s×v 取前 15% = 高亮色；底色亮/暗 → 字色 ink / 白 | `caption.bg / highlight / color` |
| 背景类型 | 深色 + 底色饱和度 >0.35 → `aurora`；否则 `plain` | `background.kind` |

**推断不了 / 推测的字段**（report.md 会逐条写明，留给人工或 VLM 精修）：`fontFamily / fontWeight`、`radius`、`cardBorderWidth`、`shadow`、`transition`、动效节奏。`learned-flat` 已按 report.md「精修记录」做过一轮会话内目检精修，可作范例。
浅色主题还会写一套中性柔影（`shadow.*` / `caption.border: none`）与派生的 `window / photo / cardLine`，深色主题这些继承 default；`chart` 的网格/刻度等由 ink 透明度派生。这些在报告里标为「推测」。

**自检闭环（把三支样张草稿当参考片喂回去，对比真值）**

| 项目 | flat-vector 真值 → 学出 | hand-drawn 真值 → 学出 | default 真值 → 学出 |
| --- | --- | --- | --- |
| bg1 | `#f2ead8` → `#f1e9d8` | `#f3ecdb` → `#f2ead9` | `#0e1a2b` → `#0d1627` |
| ink | `#1b2130` → `#191719` | `#2b2a28` → `#312b28` | `#f2f7fa` → `#f5feff` |
| accent | `#ff5a5f` → `#f95f69` | `#d1495b` → `#d1485d` | `#ff9f45` → `#f49945` |
| cyan / violet | `#2ec4b6`/`#6c5ce7` → `#3cc8b8`/`#7361e2` | `#2a6f97`/`#7b5ea7` → `#296e99`/`#7b5da6` | `#5bc8d6`/`#8f83ff` → `#5dbbc8`/`#8d82fa` |
| up / down | up 未出现→回退 `#3f9e63`；down→=accent | `#3a7d44` → `#3a7844`；down→=accent | `#4ade80`/`#f87171` → `#4bda81`/`#f57172` |
| card | `#ffffff` → `#ffffff` | `#fffdf6` → `#fffcf5` | rgba 玻璃 → 合成观感色 `#1d2638` |
| caption | `#1b2130` / `#ffd23f` → `#1b1f30` / `#f1d135` | `#fffdf6` / `#d1495b` → `#fdfaf0` / `#db5772` | 半透 scrim / `#ff9f45` → `#10111a` / `#f2993f` |
| glow / vignette | 0 / 0 → 0 / 0 | 0 / 0.12 → 0 / 0.14 | 1 / 0.34 → 1.00 / 0.36 |
| dots | 44 / 2.0 / 0.12 → **43 / 1.8 / 0.10** | 34 / 1.6 / 0.10 → 未检出（960 草稿下点太淡，report 有提示） | 细网格 76 → 未检出（alpha 0.028 低于阈值） |
| background.kind | plain → plain | plain → plain | aurora → aurora |

结论：颜色/发光/暗角/字幕/色板基本命中；底纹在 1080p 参考片下更稳（草稿 960 下极淡点阵会漏检）；字体/圆角/阴影/转场需人工或 VLM 补。

**目检精修（`learned-flat`，12-25）**：离线草案的残差集中在未推断字段（柔影 vs 硬投影、1px vs 2px 描边、cut vs wipe、色板顺序）。由会话内会看图的智能体按参考帧把它们补回 `style.json`（逐项见 `styles/learned-flat/report.md`「精修记录」：2px 描边、6px/8px 硬投影、radius 6/10/16、caption 硬投影 + radius 12/pad 30/12、wipe 0.35s、palette 黄在紫前），重渲后 30 帧抽帧 vs 参考片 **MAE 3.198→1.610、PSNR 25.10→37.53 dB**（单帧最差 MAE 11.10→1.96；逐场 w1–w5 全降）。脚本化 `--refine`（自动调 VLM）尚未实现。

**已知局限**

- 依赖画面里实际出现的颜色：参考片没用到的语义色（如没用绿色）只能回退（report 标「低置信」）。
- 只测 16:9 / 9:16 都通用的颜色特征，不做版面布局识别；字体、圆角、投影形状、转场类型、动效节奏一概不推断。
- 浅色主题的派生字段（`surface / window / photo / shadow / chart` 网格刻度）是规则推测值，不是测量。
- 参考片为 960 以下低清 / 强压缩时，底纹与小字会失真。
- 「VLM 精修」：把参考帧 + report.md 交给多模态模型补字体/圆角/阴影/转场。脚本化 `--refine` 待配 VLM key 后接入（当前未实现）；`styles/learned-flat/` 已做了一轮会话内多模态目检精修作范例（重渲后 vs 参考片 MAE 3.20→1.61 / PSNR 25.1→37.5 dB）。

## 组件如何消费 token（给写新组件的人）

```tsx
import { accentOf, alpha, glow, joinShadow, useTheme } from "../theme";

const theme = useTheme();               // 必须在任何 early return 之前调用
const col = accentOf(theme, accent);    // "cyan"|"violet"|"green"|"red"|其它→accent
background: theme.color.card;
boxShadow: joinShadow(theme.shadow.card, `0 0 60px ${glow(theme, col, 0.16)}`); // glow 乘 effect.glow，0 即不发光
color: alpha(theme.color.onMedia, 0.72);
```

- 不要在组件里写死 hex / rgba / 字体 / 阴影：放进 `styles/default/style.json` 加 token，再在组件里读。
- 只有三类字面量允许留在组件里：`rgba(0,0,0,0)` / `rgba(255,255,255,0)` 这类"全透明"渐变端点、
  SVG `<mask>` 里的纯白/纯黑（掩膜是技术值不是颜色）、组件固有的几何常数。
- `theme.tsx` 的 `resolveTheme()` 会把传入对象深合并到 default 之上，所以 storyboard 里只写差异也能跑。
- **ECharts 的「自带默认色」也要兜底**：ECharts 6 对 `title` / `legend` 的文字色有一个**不跟主题走的默认值**（深灰 `#3c3c41` / `#54555a`，在深色包上几乎看不见），`option` 没显式写色时它也不会去读 `textStyle.color`。v5.4 起 `ChartECharts.tsx` 的 `themeOption()` 增 `mergeTitle` / `mergeLegend`：`title.textStyle.color ← chart.text`、`subtextStyle.color ← chart.footnote`、`legend.textStyle.color ← chart.text`、`inactiveColor ← chart.tick`、`pageTextStyle.color ← chart.footnote` 并统一 `fontFamily`；option 里显式写的颜色仍然优先（浅色包 + 不写死颜色的 `data.json` 图表因此能直接看）。

## 来源与致谢

- 三套风格包的 token 均为本项目原创重写；视觉语言的灵感来自公开仓库
  [Vincentwei1021/mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15)（MIT）的 `01-flat-vector` / `02-line-art` 提示词描述，未复制其任何素材或文件。
- 风格包"用文字规则描述视觉、规则与内容分离"的组织方式参考了
  [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) 的 STYLE.md 11 节结构（其文档为 CC BY-NC 4.0，本项目未引用其文本）。
- 后续 Step ②（VLM 拉片 → 自动产出 style.json 草案）的计划参考
  [yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos)（MIT）的 prompt 索引形态。
  Step ② 的**离线版**已落地：`scripts/style_learn.py`（纯本地统计，不依赖 VLM）；精修的会话内目检版已在 `learned-flat` 上落地，脚本化 `--refine`（自动调 VLM）待配 key 后接入。
