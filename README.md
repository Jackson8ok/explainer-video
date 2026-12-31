# explainer-video

**文本驱动的知识解释视频流水线** — 把一段带标注的口播稿（Markdown DSL）编译成分镜 JSON，再由 Remotion 逐帧渲染成 16:9 / 9:16 / 1:1 成片。

[简体中文](README.md) · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%E2%89%A518-339933)](package.json)
[![Remotion](https://img.shields.io/badge/Remotion-4.0.550-0b84f3)](https://www.remotion.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> Compile annotated Markdown scripts (DSL v2) into 16:9 / 9:16 / 1:1 explainer videos — Remotion + ECharts + TTS + ffmpeg.

![对比课模板 · 三比例预览](docs/assets/preview-compare-lesson.png)

## 它是什么

```
script/*.md (DSL v2)  ──compile.mjs──▶  storyboard.json  ──Remotion──▶  h264+aac 成片
     │                  (模板 / 校验)        │                  │
     │                                       │                  └─ loudnorm −14 LUFS / −1 dBTP
     └─ TTS（edge-tts / SAPI / 云）→ narration.wav + words.json（词级时间戳）+ timings.json
```

- **一稿多版**：front matter 一行 `series: {...}` 出系列包装（片头标 / 角标 / 章节条 / 进度条 / 片尾题卡）；`short: N` / `--variants` 自动裁一条短版（切片旁白 + 重排词时间戳）。
- **三画幅**：`ExplainerVideo16x9` / `ExplainerVideo9x16` / `ExplainerVideo1x1` 读同一份 storyboard，组件按 `useLayout()` 自适应。
- **18 个画面组件**：标题卡 / 大数字 / 名词卡 / 折线图 / ECharts / 对比卡 / 拍立得 / 主持人 / 标注圈 / 聚光灯 / 关键词砸屏 / 数字冲击 / 放大镜 / 网页截图窗 / 视频空镜 …
- **栏目模板**：`templates/data-lesson`（数据课）、`templates/compare-lesson`（对比课）——换一张 `data.json` 出一期新片。
- **风格包三件套**：`styles/<id>/` = `style.json`（token 唯一真源）+ `STYLE.md`（艺术简报：色板表 / 字号字重 / 版式与画面密度 / 镜头语气 / 适用题材）+ `reference.jpg`（同帧参考静帧）；四包：深空科技 / 扁平矢量 / 手绘纸感 / 拉片学出的示例，front matter 一行 `style:` 整包切换；`scripts/style_learn.py` 可离线从参考视频学出一套草案；`scripts/build-catalog.mjs` 从 `style.json` 生成 `styles/README.md` 目录表（CI `--check`）。
- **编译期静态检查** `--check`（缺素材 / `on=` 未命中 / 越界 / overlay 遮挡估算 / option JSON…）+ 切点建议 `--suggest-cuts` + 自动回填 `--auto-cuts`。
- **渲染编排** `render.mjs`：草稿 / 正片、场景级增量缓存（改 1 场只重渲本场 + 下一场）、拼接、响度归一；渲完 `--qa` 自动抽帧体检。
- **一命令成片** `scripts/film.mjs`：`node scripts/film.mjs script/x.md [--draft|--final] [--aspect 16:9|9:16|1:1|all] [--poster] [--webp]` 串起 compile --check →（可选 `--tts`）→ render → frame_qa → 封面 PNG / 动图 WebP，`--aspect all` 一次出三画幅。
- **3D 剖视 / 拆解（独立入口）**：`src/car3d/` 用 three.js（`@remotion/three` ThreeCanvas）程序化建模，示例 `CarCutaway3D` = 新能源车底盘三维剖视拆解 15s（`npx remotion render src/car3d/index.ts CarCutaway3D out/car3d.mp4 --gl=angle`）；不走 storyboard 流水线。
- **声音**：edge-tts 神经语音（WordBoundary 真词级时间戳）/ 离线 SAPI 兜底 / `tts.py` 多引擎入口；BGM 自动闪避 + 4 种可换 bed（editorial / minimal / cyber / warm，`scripts/make_bgm.py`）；CC0 实录音效库 18 件（含 v5.6 foley：keyboard / data / blip / swipe / scroll / stamp）。
- **MCP 薄封装**（可选）：`mcp/server.mjs` 零依赖 stdio，给编码 Agent 暴露 `compile_check` / `render_plan` / `list_templates` / `list_styles`（见 [mcp/README.md](mcp/README.md)）。
- **LLM 闭环**（可选）：`scripts/auto_compile.mjs` 把普通口播稿 → DSL → 配音 → `--check` 失败回灌重试（`--selftest` 离线可验）。

| 对比课模板（49.4s · 16:9） | 短版（19.2s · 三比例） | 风格包三连 |
|---|---|---|
| ![](docs/assets/preview-compare-lesson.png) | ![](docs/assets/preview-compare-lesson-short.png) | ![](docs/assets/preview-style-swatch.png) |

> 更多预览：`docs/assets/preview-styles-series.png`（浅色包 × 系列包装 / 方版）、`docs/assets/preview-style-learn.png`（拉片学风格对照）；
> 静态图库页见 [docs/index.html](docs/index.html)（GitHub Pages：拼图 + 风格包参考帧 + 草稿视频入口）。
> 完整草稿视频（对比课 16:9 / 9:16 / 1:1 + 短版三支）见 GitHub Releases。

## 仓库自带样例稿

- `script/v3-showcase.md` — 《ASIL 是怎么评出来的》约 37s、4 场，v3 五个组件全出场（**当前 `public/storyboard.json` 的构建对象**，edge 神经音色）
- `script/auto-safety.md` — 《汽车功能安全基础简介》约 57s 一分钟 Demo 版，5 场
- `script/sample.md` — 《信托为什么缩水了》46s，v2 的 13 类组件几乎全用到
- `script/why-safety.md` — 04 期《为什么要做汽车功能安全》6 场 57s，`series:` 系列包装 + 片尾题卡
- `script/style-swatch.md` / `script/swatch-series.md` — 风格包三连 / 一稿多版样张

> 两套栏目模板自带示例数据（对比课 01 期 / 数据课 03 期）可直接 `--check`；实渲示例就是把 `templates/<模板>/` 原样拷到 `script/<栏目>/` 再改 `vars.json`，不再另存一份拷贝（[docs/TEMPLATES.md](docs/TEMPLATES.md)）。

`npm install` 后即可复现或改写做下一期；仓库已带 v3-showcase 的样例音频（`public/audio/*`）——
改稿时 ⚠️ 重新配音 / `compile` 到 `public/storyboard.json` 会覆盖它，先备份或另出到 `out/`。

## 快速开始

环境：Node.js ≥ 18（实测 v24）、Python ≥ 3.9、ffmpeg（可选：只做渲染不需要；音频 / 拼接 / 响度 / 素材体检要用）。

```bash
npm install

# 0) 一条命令成片：compile --check → render → 抽帧 QA → 封面 PNG + 动图 WebP
#    （--aspect all 一次三画幅；--tts edge 先配音再重算时间轴；--final 出正片）
node scripts/film.mjs script/v3-showcase.md --draft --poster --webp

# 1) 编译 DSL → 分镜（--check 做静态检查，0 错 0 警再往下）
node scripts/compile.mjs script/v3-showcase.md out/x.json --check

# 2) 渲染草稿（960×540，审片用）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft_16x9.mp4 --draft --no-loudnorm

# 2b) 成片抽帧 QA：空白帧 / 冻结帧体检（也可在 render.mjs 上挂 --qa 渲完自动跑）
python scripts/frame_qa.py out/draft_16x9.mp4

# 3) 正片（1080p + 场景级增量 + 响度归一）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/video_16x9.mp4 --incremental

# 4) 改稿后重新配音（可选：edge-tts 神经语音，需联网 pip install edge-tts）
python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/v3-showcase.md public/storyboard.json --check

# 5) 浏览器里实时预览时间轴
npm run studio
```

换一期新片（模板）：拷 `templates/compare-lesson/` 到 `script/<栏目>/` → 改 `data.json` / `vars.json` → `--check` → 配音 → 草稿 → 正片。详见 [docs/TEMPLATES.md](docs/TEMPLATES.md)。

模板自检（不写 `public/`，随便跑）：

```bash
node scripts/compile.mjs templates/data-lesson/script.template.md out/_tpl/storyboard.json --check        # 数据课模板
node scripts/compile.mjs templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --check   # 对比课模板（估算 8 场 59.56s）
```

## 目录结构

```
explainer-video/
├─ script/            样例稿与实渲稿（DSL v2 Markdown；sub 目录 = 模板实例 / 样张）
├─ src/               Remotion 工程：3 个 Composition、18 个组件、主题 / 版式 / 镜头 / 转场；car3d/ = three.js 3D 剖视独立入口
├─ scripts/           compile.mjs（编译）· render.mjs（渲染编排）· film.mjs（一命令成片）· bgm_synth.py / make_bgm.py（BGM bed）· build-catalog.mjs（风格包目录）· 音频 / 响度 / 素材 / 拉片 / 抽帧 QA 脚本
├─ public/            storyboard.json、素材（images / clips / host / audio）+ ASSETS.md 授权清单
├─ styles/            风格包（default / flat-vector / hand-drawn / learned-flat；每包 = style.json + STYLE.md + reference.jpg）+ README
├─ templates/         栏目模板：data-lesson（数据课）/ compare-lesson（对比课）
├─ mcp/               MCP 薄封装：零依赖 stdio server（compile_check / render_plan / list_templates / list_styles）
├─ prompts/           让 LLM 写 DSL 的 system prompt（compile.md）
├─ docs/              DSL / CLI / 模板 / 音频 / 架构 / 验证 / 路线 + assets 预览图 + index.html（Pages 图库）
├─ .github/           issue / PR 模板、CI（typecheck + compile --check + catalog --check）
├─ README · LICENSE（MIT）· NOTICE.md · CONTRIBUTING.md · CODE_OF_CONDUCT.md · SECURITY.md · CHANGELOG.md
└─ package.json · tsconfig.json · remotion.config.ts
```

## 文档索引

| 文档 | 内容 |
|---|---|
| [docs/DSL.md](docs/DSL.md) | DSL v2 语法：front matter、场景、cam/punch/enter、`on=词`、`%% sfx`、模板层（vars/data/each）、一稿多版（series/short）、18 组件参数表 |
| [docs/CLI.md](docs/CLI.md) | 全部命令参考：编译 / 渲染 / 一命令成片 `film.mjs` / 音频（含 BGM bed）/ 模板 / 风格包目录 / 拉片 / 素材规范化 / 成片抽帧 QA / `auto_compile` / MCP / 浏览器说明 |
| [docs/TEMPLATES.md](docs/TEMPLATES.md) | 栏目模板怎么用、怎么换一期新片、怎么做自己的模板（另见 `templates/*/README.md`） |
| [docs/AUDIO.md](docs/AUDIO.md) | 声音链路：edge-tts、`--polish` 混音链、BGM 闪避 + 4 种 bed、响度归一、SFX、SAPI 兜底、`tts.py` |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 数据流、图层顺序、增量缓存 key、主题 token / 三画幅、源码与脚本结构、已知取舍与内存问题 |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | 校验手法（`--check` / golden md5 / 差分验证 / PSNR / 拼图目检 / 抽帧 QA）+ v5.1→v5.6 实渲验证记录 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 路线图（离线可做 / 需外部依赖 / 非目标） |
| [CHANGELOG.md](CHANGELOG.md) | 版本记录（Keep a Changelog） |
| [styles/README.md](styles/README.md) | 风格包目录表（`build-catalog.mjs` 生成）、字段说明、新增方法（三件套）、组件消费 token 规则 |
| [mcp/README.md](mcp/README.md) | MCP 薄封装：4 个工具、客户端配置（Claude Code / Cursor / Codex）、手工冒烟 |
| [public/ASSETS.md](public/ASSETS.md) | 素材清单：逐个的**来源 / 授权 / 是否占位**（含 CC0 音效库 §1.1，18 件） |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md) | 贡献流程与最小验证、行为准则（Contributor Covenant 2.1）、安全问题报送 |

## 许可与合规（先看这一节）

- 自有代码 **MIT**（见 [LICENSE](LICENSE)）。
- ⚠️ **Remotion 不是 MIT**：按其许可，个人 / 员工 ≤ 3 人的公司 / 非营利 / 评估免费（可商用），其他公司需购买 **Company License**；不得改名再分发 Remotion 本身。详见 [NOTICE.md](NOTICE.md)。
- 样例素材：`public/images` 的 AI 占位图、`public/host` 占位插画、edge-tts 旁白 **仅作演示**（`public/ASSETS.md` 标 ⚠️），对外发布前请替换；`sfx/lib/*.ogg` 为 CC0 1.0；`bgm.wav` / `hara-table.jpg` / 合成 sfx 为自制；字体不打包（只写回退列表）。
- 样例脚本里的数据均为示例，不代表真实统计口径。

## 致谢

- 渲染引擎 [Remotion](https://www.remotion.dev/) · 图表 [Apache ECharts](https://echarts.apache.org/) · 语音 [edge-tts](https://github.com/rany2/edge-tts) · 音效库 [Barty-Bart/motion-graphics](https://github.com/Barty-Bart/motion-graphics)（CC0 1.0）。
- 视觉与剪辑思路借鉴了知识类 / 财经类口播视频的「口播主干 + 高频信息层 + 节奏卡点」手法；风格包 `learned-flat` 从本仓库样张自举学出。
