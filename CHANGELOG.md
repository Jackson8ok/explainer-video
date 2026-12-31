# Changelog

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号沿用项目内的 v 代际（SemVer：`MAJOR.MINOR.PATCH`）。

## [5.7.0] - 2026-12-31

### Added
- **3D 剖视拆解组件 `src/car3d/`（独立入口 `CarCutaway3D`）**：`three` + `@remotion/three`（`ThreeCanvas`）+ `@react-three/fiber` 程序化建模，450 帧 / 30fps / 1920×1080 —— ExtrudeGeometry 车身半壳沿中线剖切（红色剖面）→ 车身抬起 / 电池包下沉 / 前后电驱拆出 / 车轮外扩 / 悬架裸露 → 6 枚 3D→2D 引线标注 + 总览脉冲点名 + 片尾题卡；BGM 为 `scripts/make_bgm.py` editorial 15s（`public/car3d/bgm.wav`）+ CC0 实录音效 22 音位；不走 storyboard 流水线（`npx remotion render src/car3d/index.ts CarCutaway3D out/car3d.mp4 --gl=angle`）。`package.json` 新增 `three` / `@remotion/three` / `@react-three/fiber` / `@types/three`。
- `.github/CODEOWNERS`（`* @Jackson8ok`）；`docs/index.html` 与 `docs/sitemap.xml` 的 `OWNER` 占位已填为仓库 owner。

### Removed
- 精简仓库（删 21 个冗余文件，约 5.3MB）：
  - 与模板重复的样例拷贝：`script/cmp-demo/`（= `templates/compare-lesson/` 原样拷贝）、`script/tpl-demo/`（= `templates/data-lesson/`）；
  - TTS 中间件：`public/audio/_edge/scene_s1..s4.mp3`、`public/audio/scene_s1..s4.wav`、`narration_raw.wav`、`narration_prev.wav`、`_tts.ps1`（脚本运行时重建，已加入 `.gitignore`）；
  - 遗留：`script/sample_v1.md`（v1 极简样例）、`scripts/_check_timing.py`、`scripts/_contact_sheet.py`。

### Changed
- 模板实渲示例的说明改为「拷 `templates/<模板>/` 到 `script/<栏目>/` 再改 `vars.json`」；`docs/DSL.md` 的词级时间轴对点改看 `public/audio/words.json`。
- `.gitignore` 补 `public/audio/_edge/`、`public/audio/_variants/`、`_tts.ps1`、`scene_*.wav`、`narration_raw.wav`、`narration_prev.wav`。

## [5.6.0] - 2026-12-31

### Added
- **一命令成片 `scripts/film.mjs`**：`node scripts/film.mjs script/x.md [--draft|--final] [--aspect 16:9|9:16|1:1|all] [--poster] [--webp] [--tts edge] [--copy-to dir] [--dry-run]` 串 compile --check →（可选 tts + 再 compile）→ render（逐画幅串联，第 2 画幅起 `--no-bundle`）→ frame_qa → 封面 PNG / 动图 WebP；跑完自动还原 `public/storyboard.json`；`--aspect all` 一次三画幅。
- **风格包三件套**：`styles/<id>/` 补齐 `STYLE.md`（艺术简报：色板表 / 字号字重 / 版式密度 / 镜头语气 / 适用题材）+ `reference.jpg`（同帧参考静帧）× 4 包（default / flat-vector / hand-drawn / learned-flat）；`scripts/build-catalog.mjs` 从 `style.json` 生成 `styles/README.md` 的目录 / 色板两表（`--write` / `--check` / stdout），CI 加 `catalog --check` 一步。
- **BGM bed 多样性**：新 `scripts/bgm_synth.py`（`BEDS` 4 种：editorial / minimal / cyber / warm；editorial 与旧版逐字节一致）+ `scripts/make_bgm.py`（`--list` / `<bed> <seconds> <out.wav>`）；`make_sample.py` 保留 `synth_bgm(total, path, bed=…)` 兼容并支持 `BGM_BED` 环境变量。
- **Foley 补齐**：CC0 实录音效库 +6 件（keyboard / data / blip / swipe / scroll / stamp，Barty-Bart/motion-graphics，CC0 1.0；`public/ASSETS.md` §1.1 登记，`sfx/lib/` 共 18 件）。
- **GitHub Pages 图库**：`docs/index.html`（6 张拼图 + 4 风格包参考帧 + 草稿视频入口；`OWNER` 占位待替换）+ `docs/robots.txt` + `docs/sitemap.xml`；`docs/assets/style-<id>.jpg` ×4（= `styles/<id>/reference.jpg` 拷贝）。
- **英文 README** `README.en.md`（与 `README.md` 同步：语言切换、一命令成片、mcp/、文档索引）。
- **MCP 薄封装** `mcp/server.mjs`（零依赖 stdio JSON-RPC 2.0；`compile_check` / `render_plan` / `list_templates` / `list_styles` 4 个只读工具；不暴露渲染）+ `mcp/README.md`。
- 文档：`docs/CLI.md` 补「一命令成片 film.mjs」「风格包目录表 build-catalog」「BGM 素材 make_bgm」「MCP 薄封装」四节；`docs/AUDIO.md` 补 4 种 BGM bed；`docs/VERIFICATION.md` §4 记 v5.6 验证。

### Changed
- `README.md`：语言切换行、`film.mjs` / 风格包三件套 / 4 bed / 18 件音效 / MCP 条目、`mcp/` 目录、文档索引（`mcp/README.md`）。
- `public/ASSETS.md` / `NOTICE.md` / `docs/ARCHITECTURE.md` / `docs/AUDIO.md` / 模板文档：音效库 12 → 18 件、BGM 改为 `bgm_synth.py` 多 bed。

## [5.5.0] - 2026-12-30

### Added
- **成片抽帧 QA `scripts/frame_qa.py`**：对渲染产物 mp4 均匀抽样 8 帧（ffmpeg → 灰度 480 宽 → numpy）自动查**空白帧**（灰度 std < 3.0）与**冻结帧**（相邻抽样帧最大平均绝对差 < 1.2，分段 < 0.25）；`--json` 落盘报告、`--save-frames` 存 PGM、退出码 1 = 不合格。阈值按 29 支真实草稿 / 成片标定（未沿用上游 readcheck 的 4.5 空白阈值，它会误杀深色暗场）。
- `render.mjs --qa`：渲完自动跑抽帧 QA（不合格 → 退出码 1）；`npm run qa -- <mp4>`；`package.json` 加 `qa` 脚本。
- 文档：`docs/CLI.md` 新增「成片抽帧 QA」一节；`docs/VERIFICATION.md` §3 记录标定集极值 / 合成反例（纯黑 / 纯白 / 静图循环 / 尾段冻结 / 中段黑场）/ 端到端实渲；CONTRIBUTING 的 PR 最小验证补抽帧 QA。

## [5.4.0] - 2026-12-30

### Added
- **第二栏目模板 `templates/compare-lesson/`（对比课：A vs B 怎么选）**：7 场固定结构（open → `%% each side in data.sides` → vs → chart → key → verdict → `series.endCard` 片尾）+ `data.json` / `data.schema.json` / `vars.json`（`column / episode / tag / style / short`）/ `assets-checklist.md` / `README.md`。
- **动效音效**：模板 12 条 `%% sfx` + `series.endSfx`（片尾题卡入场音）；`compile.mjs` 的 `parseSeries` / `makeEndCard` 支持 `series.endSfx`。
- **CC0 实录音效库** `public/audio/sfx/lib/*.ogg` 12 件（Barty-Bart/motion-graphics，CC0 1.0；逐件登记 `public/ASSETS.md` §1.1）；`cmp-demo` / 模板 14 个音位改用 `lib/`。
- **短版实渲验证**：`cmp_demo.short.json`（`--variants --short 20`，19.192s / 576 帧）三比例草稿 + 去 sfx 基线差分验证（5/5 sfx 命中、三画幅音轨逐样本一致、旁白包络相关 0.9970）。
- **开源仓库整理**：LICENSE（MIT）、NOTICE.md、CONTRIBUTING.md、CODE_OF_CONDUCT.md（Contributor Covenant 2.1）、SECURITY.md、CHANGELOG.md、`docs/`（DSL / CLI / TEMPLATES / AUDIO / ARCHITECTURE / VERIFICATION / ROADMAP + `docs/assets/` 预览图）、`.github/`（issue 模板、PR 模板、CI）、`.gitattributes` / `.editorconfig`。

### Changed
- `ChartECharts.tsx` 的 `themeOption()` 补 `title` / `legend` 文字色 token 兜底（`mergeTitle` / `mergeLegend`），浅色风格包上不写颜色的 `data.json` 图表也能跟主题走。
- 示例 `script/cmp-demo/` 与 `templates/compare-lesson/` 同步换 `lib/` 音效；`data.json` 的 `grid.bottom` 46 → 96（图例独占底行，不压 x 轴标签）。
- 样张脚本（style-swatch / swatch-series / tpl-demo / templates/data-lesson）补 `%% sfx`（脚本层；对应旧成片未重渲）。

## [5.3.0] - 2026-12-25

### Added
- **风格包** `styles/<id>/style.json`：front matter `style: <id>` 整包切换（`default` 深空科技 / `flat-vector` 扁平矢量 / `hand-drawn` 手绘纸感 / 示例 `learned-flat`）；`src/theme.tsx` 的 `ThemeProvider` / `useTheme()`，45 处组件硬编码 hex 收口为 token；`ChartECharts.themeOption()` 注入色板。
- **离线拉片学风格** `scripts/style_learn.py`：参考视频 → 抽帧统计 → `styles/<id>/style.json` 草案 + `report.md`（numpy + opencv，无 key）。
- `script/style-swatch.md` 样张三包对比。

### Changed
- v3-showcase 回归 `scenes` 逐字节不变，`meta` 只多 `style: "default"`，storyboard md5 → `94c92ca6…`；`src/**` 哈希变 → 旧段缓存失效（预期）。

## [5.2.0] - 2026-12-25

### Added
- **一稿多版**：front matter `series: {...}`（片头标 / 角标 / 章节条 / 进度条 / 片尾题卡，`SeriesOverlay` 全走 token）+ `short: N` / `--short N` / `--variants`（贪心选场、切片旁白、词时间戳重排）。
- 第三个 Composition **`ExplainerVideo1x1`（1080×1080）**；`layout.tsx` 加 `square`，`narrow = portrait || square`（k=0.66）。
- 样张 `script/swatch-series.md`；04 期 `script/why-safety.md`（6 场 + `series:` + 片尾题卡，edge 版成片 56.81s / 1705 帧，SAPI 兜底版 54.11s 留档）。

### Fixed
- 短版 `series.intro=0` 时 `SeriesOverlay` 片头标退场区间非递增导致 Remotion 抛错（`intro ≤ 0.45` 不显示）。
- 短版非连续切片的词时间戳 `endMs` 兜底未平移。

## [5.1.0] - 2026-12-24

### Added
- **模板层**：front matter `vars:` / `data:`、`{{占位符}}`（`{{data.xxx}}` 点路径）、`%% each item in data.xxx … %% end` 循环、`option._source` → 图表右下角 `source` 脚注。
- **`templates/data-lesson/` 数据课模板**三件套 + `vars.json` + README；示例实渲 03 期《ASIL 的四个等级》（`script/tpl-demo/`，42.86s / 1284 帧）。

## [4.3.0] - 2026-12-23

### Added
- `scripts/normalize_clip.py`：视频素材 → 渲染友好标准件（h264 / yuv420p / 30fps CFR / 1s GOP / 无音轨 / faststart）+ `--check` 体检。
- `public/ASSETS.md` 素材授权清单（来源 / 授权 / 是否占位）。
- `scripts/tts.py` 统一配音入口（`--engine edge|sapi` 透传；azure / volc / cosyvoice 预留）。
- `Host` 支持视频源（`OffthreadVideo`）。

## [4.1.0] - 2026-12-23

### Added
- `scripts/make_audio_edge.py`（edge-tts 神经语音 + WordBoundary 词级时间戳 + `--polish` 人声美化链）；02 期样例换神经音色重配重渲（43.17s → 36.83s / 1105 帧）。
- 首次 1080p 正片增量渲染实测 + 「改 1 场 → 只重渲 2 段」验证。

## [4.0.0] - 2026-12-23

### Added
- 工程化：编译期静态检查 `--check`、切点建议 `--suggest-cuts`、自动回填 `--auto-cuts`。
- `scripts/auto_compile.mjs`（LLM 写 DSL 闭环；`--selftest` / `--mock` 离线验证）。
- `scripts/loudnorm.py`（EBU R128 两遍 → −14 LUFS / −1 dBTP）。
- `scripts/render.mjs`（bundle → 草稿 / 正片 → 场景级增量缓存 → 拼接 → loudnorm）。
- `prompts/compile.md` system prompt。

## [3.0.0] - 2026-12-23

### Added
- 5 个「强调 / 现场感」组件：`KeywordStamp`、`NumberHit`、`Magnifier`、`WebShot`、`BRoll`。
- BGM 自动闪避（ducking，按 `words.json` 人声区间）；样例 `script/v3-showcase.md`。

## [2.0.0] - 2026-12-22

### Added
- DSL v2：`on=词` 自动卡点、`%% cam` 镜头关键帧、`%% punch`、`%% enter` 转场、`%% sfx`、卡拉 OK 字幕 + 关键词高亮、`Host` 主持人全屏 → 小窗、`Callout` / `Spotlight` 标注；13 类组件；`compile.mjs`。
- 样例 `script/sample.md`、`script/auto-safety.md`。

## [1.0.0] - 2026-12-22

### Added
- 初版：文字卡 + 图表 + 字幕 的 Remotion 渲染（`script/sample_v1.md` 留作对比）。
