# 质量校验与实渲验证记录

> 从 README 底部「已知事项」中的验证记录拆出。相关：[CONTRIBUTING](../CONTRIBUTING.md) · [架构](ARCHITECTURE.md) · [DSL](DSL.md)
>
> 记录里的 `outputs/...` 是交付物文件名（图片随仓库放在 `docs/assets/`，草稿视频见 GitHub Releases）；
> `out/...` 是本地验证工作目录（不入库）。

## 1. 校验手法（每期都在用）

| 层 | 手段 | 判据 |
|---|---|---|
| 编译 | `node scripts/compile.mjs <稿> out/x.json --check` | 0 错 0 警（缺素材 / `on=` 未命中 / 越界 / overlay 几何估算 / option JSON） |
| 类型 | `npm run typecheck`（`tsc --noEmit`） | 通过 |
| 金标准回归 | 重编译 `script/v3-showcase.md` | `scenes` 逐字节不变、`meta` 只多 `style: "default"`，规范态 `public/storyboard.json` md5 = **`94c92ca6245f13440c406634908be222`** |
| 成片参数 | `ffprobe`（帧数 / 时长 / 分辨率 / 编码）+ `ebur128` | 帧数 = 时长×fps；I ≈ −14 LUFS、Peak ≤ −1 dBFS |
| 增量缓存 | `render.mjs … --plan` | 该 HIT 的 HIT（改 1 场 → 本场 + 下一场 MISS；改 `src/**` → 全 MISS 属预期） |
| 音频差分 | 新旧草稿解码对齐后做逐样本差（`new − old` / `new − 无 sfx 基线`），20ms 能量检事件 | 事件时刻 = 预期 sfx（±0.06s）且无多余；窗外底噪/尾巴达标；三画幅解码音轨逐样本一致；旁白包络相关 → 1 |
| 画面 | 全量重渲 vs 旧成片逐帧 PSNR；草稿抽帧拼图目检（每画幅逐场） | 最低 PSNR > 40 dB 视为视觉一致；拼图目检无裁切 / 无遮挡 / 字幕对位 |
| 成片像素 | `python scripts/frame_qa.py <mp4>`（或 `render.mjs --qa`） | 抽样 8 帧：空白帧（std < 3.0）/ 冻结（相邻帧差 < 1.2，分段 < 0.25）全过 → 退出码 0 |
| 规范态还原 | 每次试验前备份 `public/audio` + `public/storyboard.json`，跑完还原并核对 | audio 文件清单 md5 逐条一致、storyboard md5 `94c92ca6…` |

## 2. 实渲验证记录（v5.1 → v5.4，2026-12-23 ~ 12-30）

> 注：记录里的 `script/cmp-demo/`、`script/tpl-demo/` 是当时从 `templates/` 拷出的实渲拷贝（内容与模板相同，只改了 `vars.json`）；v5.7.0 精简仓库时已删除，模板本体在 `templates/compare-lesson/`、`templates/data-lesson/`。

- v5.1 模板层与图表脚注：`templates/data-lesson/` 示例数据 `--check` 0 错 0 警（6 场，估算 57.8s）；`items` 改 2 条
  自动变 4 场（估算 39.0s）；未定义变量 / 缺 `%% end` / 空数组均报错并带行号（退出码 1）。
  **模板已配 TTS 实渲（2026-12-24）**：模板示例拷成 `script/tpl-demo/`（vars 改 03 期）跑通全链路——edge 配音 42.79s /
  6 场 → compile 回填 → 1080p 16:9 243.7s（md5 `09d98399be782b93dd916c44dbb310ca`）/ 9:16 246.3s（md5 `4e2cba8f892d488074cf6585e33904a0`），
  各 1284 帧 / 42.86s → 成片 `汽车功能安全03_ASIL的四个等级_{16x9,9x16}_43s.mp4`。`option._source` → 右下角 `source` 脚注
  已实渲目检（两画幅脚注特写）。实渲时修正：示例 ASIL D 场原与开场共用 `auto-road.jpg` → 改 `auto-crash-test.jpg`
  （caption「碰撞试验 · 场景示意」）。注意 `--no-bundle` 只适用于 public/ 自上次 bundle 后未变的情况——改过 storyboard/音频后
  再用 `--no-bundle` 增量会拿旧 bundle 渲染并按新 key 写进缓存（需删掉这批段缓存带 bundle 重跑）。实渲后已还原 v3-showcase
  音频 / storyboard，`--plan` 16:9 与 9:16 均 4/4 HIT。
- v5.3 风格包（Step ①，2026-12-24）：`styles/default|flat-vector|hand-drawn/style.json` + `src/theme.tsx`（ThemeProvider/useTheme，
  45 处组件硬编码 hex 全部收口为 token；图表经 `themeOption()` 注入色板/轴样式，显式写色的老脚本仍以显式值为准）。
  v3-showcase 回归：`scenes` 与旧版逐字节一致，`meta` 只多 `style: "default"`，storyboard md5 由 `3cf076a7…` → **`94c92ca6…`**；
  4 个关键帧（240/420/870/1010）新旧静帧 PSNR 79.8 / 85.1 / 53.5 / 70.4 dB——前两者与 1010 基本一致，870 的差别来自
  WebShot 圆角 20→28（统一 `radius.lg`）、外框描边 alpha 0.10→0.08、Magnifier 手柄渐变色并入 `surface2`。
  **注意：`src/**` 哈希变 → 旧 v3 段缓存（`out/_segcache/ExplainerVideo16x9|9x16`，各 4 段）已失效，下次渲染 v3 会 4/4 MISS 重渲。**
  样张三包草稿（`out/swatch_*_16x9_draft.mp4`，各 18.44s / 554 帧）已渲并目检：浅色两包文字/描边/字幕/图表色板/楷体均正常，
  wipe / fade 默认转场已抽帧确认；对比拼图 `docs/assets/preview-style-swatch.png`。
  `templates/data-lesson` 等旧稿不写 `style:` 即默认 `default`，无需改动。
- v5.3 Step ② 拉片学风格（2026-12-25，离线版）：`scripts/style_learn.py <视频|目录> --id <id>` → `styles/<id>/style.json` 草案 + `report.md`
  （numpy + opencv，无 key）。回环验证（三支样张草稿当参考片）：`flat-vector` → `styles/learned-flat/`（accent `#ff5a5f`→`#f95f69`、cyan `#2ec4b6`→`#3cc8b8`、
  violet `#6c5ce7`→`#7361e2`、card `#ffffff`、caption.bg `#1b2130`、highlight `#ffd23f`→`#f1d135`、dots 44/2.0/0.12→43/1.8/0.10，glow/vignette 0/0）；
  `hand-drawn` → accent `#d1495b`→`#d1485d`、cyan/violet/up 全中、vignette 0.12→0.14（dots 在 960 草稿下太淡漏检，report 有提示）；
  `default` → accent `#ff9f45`→`#f49945`、cyan/violet/up/down 全中、glow 1→1.00、vignette 0.34→0.36、aurora ✓（细网格 alpha 0.028 低于阈值未检出）。
  未推断字段：fontFamily / radius / cardBorderWidth / shadow / transition（浅色主题写中性柔影与派生 window/photo 为「推测」）。
  **精修（12-25，会话内多模态目检）**：`learned-flat` 离线草案渲 18.47s 后逐场对照参考帧，把未推断字段补回
  `style.json`（2px 描边、6px/8px 硬投影 + caption 4px 硬投影、radius 6/10/16、caption radius 12/pad 30/12、wipe 0.35s、色板顺序按 w4 柱序
  黄在紫前、photo.tape 实色黄 `#fccb3c`；实测色值不动；详见 `styles/learned-flat/report.md`「精修记录」）。重渲草稿
  `out/swatch_learned-flat_16x9_draft.mp4`（554 帧 / 18.47s，`--draft --no-loudnorm`，150.6s，md5 `0592d21d…`；渲染期间临时把 swatch json 写进
  `public/storyboard.json`，渲完已还原规范态 `94c92ca6…`）→ `explainer-video_风格样张_learned-flat_拉片学习_16x9_草稿.mp4`；
  30 帧抽帧 vs 参考片：MAE 3.198→1.610（−50%）、PSNR 25.10→37.53 dB、最差单帧 MAE 11.10→1.96，逐场 w1–w5 全降（w4 4.92→1.75）。
  对照拼图 `docs/assets/preview-style-learn.png`（下排 = 精修版）。
  局限：参考片没出现的语义色只能回退（up 回退 `#3f9e63`，低置信）；`--refine` 脚本化（自动调 VLM）待配 key 后接入，本次精修是会话内人工目检一次性完成。
- v5.2 一稿多版（2026-12-25）：`src/Root.tsx` 新增 `ExplainerVideo1x1`（1080×1080）；`layout.tsx` 的 `LayoutInfo` 增 `square`，
  `narrow = portrait || square`（k=0.66）驱动 12 个组件的窄屏版式（16:9 / 9:16 逻辑保持不变：v3-showcase 重新编译 md5 仍 `94c92ca6…`，
  learned-flat 样张 md5 不变）；新增 `src/components/SeriesOverlay.tsx`（片头标 / 右上角标 / 左上章节条 / 顶部进度条，全走 theme token）；
  `compile.mjs` 新增 `parseSeries / makeEndCard / buildShortBoard` 与 `--short N` / `--variants`。
  样张 `script/swatch-series.md` `--variants --check` 0 错 0 警：主版 20.84s（w1–w5 18.44s + 片尾 2.4s，626 帧）→ 草稿
  `out/_v52/series_16x9_draft.mp4`（md5 `5129f79a…`，193.3s）/ `series_1x1_draft.mp4`（`d14ba847…`，146.3s，`--no-bundle` 复用同一 bundle）；
  短版 9.68s（w1 + w4 + 片尾，291 帧）→ `series_short_16x9_draft.mp4`（`7ffd8a10…`）。三支草稿拼图
  `explainer-video_v5.2_一稿多版_对照.png` 已目检：片头标、章节条 01→04、角标、进度条刻度、片尾题卡、
  1:1 窄版式（名词卡 / 图表 + 数字环 / 片尾）均正常。
  浅色三包 × 系列 / 方版（2026-12-28）：`script/swatch-series.md` 只改 `style:` 一行（flat-vector / hand-drawn / learned-flat），`--check` 均 0 错 0 警
  （同 20.84s / 626 帧），每包串行渲 16:9（960×540，146–154s）与 1:1（540×540，`--no-bundle` 112–145s）共 6 条 `out/_v53/series_{flat-vector,hand-drawn,learned-flat}_{16x9,1x1}_draft.mp4`。
  抽帧目检（`docs/assets/preview-styles-series.png`，2,612×2,052）：三包浅色底上 SeriesOverlay 的 `scrim` 底板白字、
  accent 章节序号、角标均清晰，进度条 `accent→cyan` 填充与 `bg1` 刻度可辨；方版窄版式（片头标 + 角标并排留隙、CompareCard 竖排、图表 + NumberHit、IconRow 三项横排、
  片尾题卡）完整无裁切 → 无需改 `src/`。渲完规范态 storyboard 已还原 `94c92ca6…`；草稿非增量，`out/_segcache` 未新增（仍 16:9 / 9:16 各 18 段）。
  渲染中修掉两处 bug：① 短版 `series.intro=0` 时 `SeriesOverlay` 片头标退场区间
  `[0.45, 0]` 非递增 → Remotion 抛错（改为 `intro ≤ 0.45` 不显示片头标；章节条淡出起点也夹到 ≥ 场次起点）；② 短版词时间戳重排
  `endMs` 兜底用了未平移的 `st + 10`（只在非连续切片暴露：`v3-showcase --short 19` 选 s1+s3 时末词 endMs 超出片长 → 改为先平移再兜底，
  复测 49 词全部在片内、单调、与期望逐项一致；`--short 20` 选 s1+s2 = 19.48s，切片音频 19.475s / 51 词）。带旁白测试产物
  `public/audio/_variants/v3_short*` 已删除，规范态 storyboard 已还原 `94c92ca6…`。注意：`src/**` 哈希又变了 → v3 旧段缓存
  （`out/_segcache`，4/4）仍未重渲；`public/audio/_variants/` 是生成缓存，打包时剔除。
- 04 期《为什么要做汽车功能安全》（2026-12-25，`script/why-safety.md`）：6 场 + `series:` 04 期包装 + 片尾题卡；
  **交付为 edge 神经音色版**：成片 56.81s / 1705 帧（why1 0.15–9.17 / why2 9.17–19.42 / why3 19.42–28.16 / why4 28.16–36.99 /
  why5 36.99–46.51 / why6 46.51–54.41 / endcard 54.41–56.81；旁白 54.41s，`zh-CN-XiaoxiaoNeural +4% --polish`，words 129 条 WordBoundary 真词级）。
  过程：当晚网络先整段断网（edge-tts 不可达）→ 先出过一版离线 SAPI 兜底**留档**（`SAPI_RATE=3`，旁白 51.62s、成片 54.11s / 1621 帧，
  `…_54s.mp4`，16:9 md5 `f1c813f2bf451cf49e0fb55a50d9e8ff` / 9:16 `c0b8ed88107459a0ed7739de142499f2`）；
  网络恢复后代理仍按主机名对 `speech.platform.bing.com` 发 RST → 改走不受限网络 / 本地转发后打通 edge TTS。
  edge 实测 +4% 并不比 SAPI rate3 快（54.41s vs 51.62s，仍在 60s 内，保持统一参数）；写死秒数（punch / sfx at / out / cam 关键帧）按 edge 词级时间重调，
  `--check` 0 错 0 警。`make_audio_edge.py` 改为跳过无口播的静音场（`endcard` 不合成、不占时间轴）；BGM 由 `make_sample.synth_bgm` 重铺 56.81s
  覆盖片尾（edge 版不再触发 `render.mjs` 的无音轨静音补齐；该兜底逻辑保留）。`src/**` 未改（srcHash 与 v5.2 时一致），但 `meta` 不同 → 04 期段缓存与 v3 互不干扰
  （`out/_segcache/ExplainerVideo16x9|9x16` 各 18 段 = edge 7 + SAPI 7 + 旧 v3 4；v3 仍 4/4 MISS）。
  16:9 md5 `036fa06c69c96adec6b30edaf98c5ce4`（38,332,565 B，c=2，第 1 次在 why1 段尾 OOM → 45s 后 `--incremental --no-bundle` 重试通过，总 449.0s：
  why1 105.4 / why2 64.2 / why3 55.0 / why4 66.8 / why5 61.1 / why6 50.6 / endcard 22.2s，concat 11.5s）；
  9:16 md5 `f718d00956ec353bbe2baccd89d393d2`（31,149,320 B，c=2，一次通过 529.8s：101.9 / 77.9 / 64.5 / 67.3 / 76.1 / 77.2 / 35.8s，concat 15.1s）；
  两画幅 loudnorm −16.2 → −14.0 LUFS（1 遍 linear），ebur128 复核 I −14.0 LUFS / LRA 1.8 / Peak −1.4 dBFS；两画幅 9 格预览拼图已重出并目检。
  渲后已还原 v3-showcase 规范态（storyboard `94c92ca6…`、audio 18/18）。04 期本地归档在 `out/_why04/`（SAPI 版 `why_safety.json` / `audio/`；edge 版 `edge/`：`why_safety_edge.json`、`audio/`、`words_timeline.txt`、渲染日志；`restore_canonical.py`、`find_words.mjs`；`out/` 不入库）。
- v5.4 对比课模板（第二栏目模板，2026-12-28）：`templates/compare-lesson/` = `script.template.md`（7 场固定结构 + `%% each side in data.sides` 展开 side1…sideN）+ `data.json`（示例：磷酸铁锂 vs 三元锂，五维示意评分 `_source` 脚注）+ `data.schema.json`（draft-07）+ `vars.json`（column/episode/tag/style/short）+ `assets-checklist.md` + `README.md`。
  front matter 用占位符拼出 `title` / `keywords` / `style` / `series`（`{{column}} / {{episode}} / {{data.title}}`）/ `short`。模板自检：`compile templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --check` 0 错 0 警（无音频估算 8 场 59.56s；`--variants` 可另出一份短版 JSON）。
  实渲：四个文件原样拷成 `script/cmp-demo/`（新能源车基础课 01 期）→ edge 配音（经本地转发）旁白 47.01s / words 114 条 → BGM 重铺 49.41s → `compile --check` 0 错 0 警，8 场 49.41s / 1483 帧（open 0.15–7.21 / side1 7.21–13.84 / side2 13.84–19.66 / vs 19.66–27.08 / chart 27.08–32.80 / key 32.80–37.43 / verdict 37.43–47.01 / endcard 47.01–49.41）；`--variants` 短版 19.19s（open + verdict + 片尾，切片旁白 16.79s / 36 词）；编译产物归档 `out/_cmp01/cmp_demo.json`（md5 `de4ea513419fc5ecb45434688ba5f60f`）/ `cmp_demo.short.json`（`088d945010ac9e07375159082bd6f233`），音频归档 `out/_cmp01/audio/`。
  三比例草稿实渲（`out/_cmp01/run_renders.sh` 串行，`--draft --no-loudnorm`；16:9 重新 bundle，9:16 与 1:1 `--no-bundle` 复用）：16:9 149s md5 `38fa49364937ce2e85e28628b36ea1ed`（2,773,055 B）/ 9:16 137s `f0afde4e65e2ebde6593aed56a02957a`（2,507,189 B）/ 1:1 137s `4cff9daa1fde972d4839661b18b69c52`（2,510,576 B），均 1483 帧 / 49.41s。
  目检修 1 处并重渲：`chart` 底部图例压住 x 轴标签（三画幅都有）→ `data.json` 的 `grid.bottom` 46 → 96（`legend.bottom: 2` 独占底行），重渲后图例 / x 轴 / 脚注各就各位（模板注释也加了提醒）；其余 7 场一次通过。
  src 改动：`ChartECharts.tsx` `themeOption()` 增 `mergeTitle` / `mergeLegend`——`title.textStyle.color ← chart.text`、`title.subtextStyle.color ← chart.footnote`、`legend.textStyle.color ← chart.text`、`legend.inactiveColor ← chart.tick`、`legend.pageTextStyle.color ← chart.footnote` + `fontFamily`，显式 option 颜色仍优先（ECharts 6 标题 / 图例默认色是深灰，不随主题走）；`npx tsc --noEmit` 通过。⚠️ `src/**` 哈希变了 → `out/_segcache` 现有 16:9 18 段 / 9:16 18 段全部作废，下次 v3 / 04 期渲染全 MISS（草稿不写缓存，`out/_segcache` 仍各 18 文件）。
  收尾：`out/_cmp01/restore_canonical.py` 还原（删 15 个 demo 生成物 → audio 备份全量拷回 → canonical storyboard）：audio manifest 18/18 ALL OK、文件列表无多无缺、storyboard md5 `94c92ca6…`。对照拼图 `docs/assets/preview-compare-lesson.png`（2,202×1,759，md5 `4040b03e0e6bc053c50530ed580b8490`，后随补音效重出）；草稿拷 `explainer-video_v5.4_对比课模板_磷酸铁锂vs三元锂_{16x9,9x16,1x1}_草稿.mp4`。
- v5.4 补**动效音效**（2026-12-30）：每个组件动效配一声 `%% sfx`（全部是 `at=` 常量 = 对应 `in=` / `drawFrames` 按帧算出来的落地时刻）——
  TitleCard / DefinitionCard（主卡 + 0.27s 后正文各一声，第二声略轻）/ CompareCard（左卡 + 0.4s 后右卡）/ IconRow（三项间隔 0.3s）用 `pop`；
  ChartECharts 开画 `whoosh`（in+0.02）、画完 `pop`（(in×30+drawFrames)/30，示例 chart 场 4.17s）；NumberHit 落地 `hit`（in+0.24s，帧 5+7=12 → 0.53s）；片尾题卡由 `series.endSfx` 配 `pop`（new，`compile.mjs` 的 `parseSeries` + `makeEndCard`：`endSfx` → 片尾场 `sfx:[{at:0.1,file,volume:0.3}]`，短版片尾同样生效）。音量 0.26–0.42 低于旁白。
  `templates/compare-lesson/script.template.md` 加了 12 条 `%% sfx` + `"endSfx":"audio/sfx/pop.wav"` + 头部约定注释（`at=` 换算规则、改了 `in=`/`drawFrames` 要同步改 `at=`），`script/cmp-demo/cmp-demo.md` 原样同稿；模板 `--check` 0/0（59.56s 不变）。
  `cmp-demo` 重编译：`out/_cmp01/cmp_demo.json` md5 `511a32aa24988897b2df2e004c3123ed`、`cmp_demo.short.json` `cb315e676fd45d8eafdb721f9e9d2ec5`（时间轴不变 49.41s / 1483 帧，8 场 sfx 数组齐）；三比例草稿重渲（`out/_cmp01/run_renders.sh`，16:9 306.8s / 9:16 215.8s / 1:1 195.7s，一次过）：
  16:9 md5 `b6f7016c8ede0b6af177f6bb274d63eb`（2,773,258 B）/ 9:16 `69ccbaa11249256ff4e87f242170b8ee`（2,507,498 B）/ 1:1 `0b692c9139c3c822f04a6bd25c92ed9f`（2,510,476 B），各 1483 帧 / 49.451s。
  **音效验证**（`out/_cmp01/verify_sfx.py` + `verify_sfx_diff.py`，旧草稿快照在 `out/_cmp01/_presfx/`）：新旧解码对齐，无 sfx 窗（open/vs/verdict 尾部）Δ = 0.00 dB；差分 `new − old` 底噪 −180 dB（逐样本静音）→ 纯 sfx 轨，20ms 能量检出 **14 个事件 = 14 条预期 sfx，时间全部命中（±0.06s）且无多余**（open 0.45 / side1 7.35+7.62 / side2 13.98+14.25 / vs 19.82+20.21 / chart whoosh 27.27（宽 0.42s）+ pop 31.21 / key hit 33.31（宽 0.25s）/ verdict 37.59+37.88+38.19 / endcard 47.09）；三画幅均 14/14。拼图重出 `docs/assets/preview-compare-lesson.png`（2,202×1,759，md5 `302c3dda3bac97b0dd916df05c6884ca`）已目检；草稿拷 outputs（覆盖旧版）；`restore_canonical.py` 还原规范态（audio 18/18、storyboard `94c92ca6…`）。
  其他样张脚本**脚本层已补 sfx**（同款 at= 规则：style-swatch / swatch-series / tpl-demo / templates/data-lesson 模板，`--check` 均 0/0；swatch-series 的 `series:` 加 `endSfx`；w4 图表画完 1.77s 与 NumberHit 1.73s 几乎同时 → 只留 hit），**旧成片未重渲**（v5.2/v5.3/03 期 outputs 仍是无声效版）。
- v5.4 换 **CC0 实录音效库**（2026-12-30，本轮 outputs 版）：GitHub `Barty-Bart/motion-graphics` → `skills/sound-effects/sfx/`（上游 manifest 标 103 条 bundled 全 CC0 1.0，原素材 Freesound / Kenney）取 12 件 OGG 原样入 `public/audio/sfx/lib/`（字节与上游一致；md5 入 `out/_bak_v3_edge/audio_full.md5` 共 30 行 = 18 原有 + 12 lib；来源 URL / 授权 / 时长 / RMS 逐件登记 `public/ASSETS.md` §1.1）：pop / pop-soft / pop-in / whoosh / whoosh-alt / hit / hit-light / confirm / bell / tick / click / riser。`script/cmp-demo/cmp-demo.md` = `templates/compare-lesson/script.template.md` 14 个音位换 `lib/`：`pop.ogg` ×9、`whoosh.ogg`、`hit.ogg`（volume 0.42→0.24）、`series.endSfx` `confirm.ogg`，`at=` 不变（同稿 md5 `03fef4d649c4a51c68289bc97050d306`）；重编译 `cmp_demo.json` md5 `fbb7740240060e7a2655e66cadd61c0b` / 短版 `8f37504a71c4278b50a3749d7a3713d9`（切片 `_variants/cmp_demo_short.wav` 16.792s 与旧一致）。三比例草稿重渲一次过（16:9 195s / 9:16 143s / 1:1 145s）：16:9 md5 `e84c7c268ff32ac00c250cad37f7d303`（2,772,961 B）/ 9:16 `5e5369a1c29bc00c3917bb34787afb0b`（2,507,162 B）/ 1:1 `b5255f0003dd8b28c89be6fc8335b1ab`（2,510,624 B），各 1483 帧 / 49.451s。
  三方验证（`out/_cmp01/verify_sfx_lib.py`，留档 `verify_sfx_lib_results.txt`；`lib 轨 = new − presfx`、`synth 轨 = synth 快照 − presfx`）：三画幅均 PASS——阈上 18 事件 → 合并 <0.15s 尾巴（4 个，−44.6…−47.5 dB 真实录音衰减）后 **14 主事件 = 14 条 sfx 全命中**（Δ −0.01…−0.04s）；窗外 |lib| 最大 −43.1 dB（尾巴，非旧合成版的逐样本 0）；三画幅解码音轨逐样本一致（lib 轨样本和 −342.2947）。响度 vs 旧合成版（起音对齐 0.15s 窗 / 20ms 包络峰）：pop −0.8 dB 峰 / −2.6 dB RMS ≈ 同档；whoosh 总能量 −0.4 dB（0.6s 窗）但包络前重后轻（起音 +7.0 dB、峰 +3.2 dB）；hit +2.6 dB 峰 / +4.0 dB RMS（volume 0.42→0.24 仅降 4.9 dB，源 RMS 差 9.6 dB → 仍比旧版响 4 dB，低于旁白 ~7 dB；严格同档 ≈0.14）；片尾 confirm +2.7 dB 峰 / +3.9 dB（0.53s 持续音，片尾无旁白）。⚠️ 标称 `at=` 对窗会误报（帧取整起音早 15–30ms，短促 pop 漏掉主能量 → 误报 −17 dB），脚本已改起音对齐。
  拼图重出 `docs/assets/preview-compare-lesson.png`（2,202×1,759，md5 `8463d80f8ca9faa44c7b7289b8a1f6be`）目检同前；草稿拷 outputs（覆盖合成音版）；`restore_canonical.py` 还原规范态（audio manifest 30/30、文件列表无多无缺、storyboard `94c92ca6…`，lib 12 件留在 public）。合成音版 md5 留档 `b6f7016c…` / `69ccbaa1…` / `0b692c91…`（快照 `out/_cmp01/_prelib/`）；无 sfx 版 `38fa4936…` / `f0afde4e…` / `4cff9daa…`（`_presfx/`）。其他样张脚本未换 lib（仍指向合成三件；data-lesson README 已注明换 hit.ogg 的 volume 校正）。
- v5.4 **短版实渲验证**（2026-12-30 晚；把 `--variants --short 20` 的 `cmp_demo.short.json` 从「只编译」推进到「三比例出片 + 差分验证」）：
  `cmp_demo.short.json`（md5 `8f37504a71c4278b50a3749d7a3713d9`）= open 0.15–7.21 + verdict 7.21–16.792 + endcard 16.792–19.192 = **19.192s / 576 帧**，切片旁白 `audio/_variants/cmp_demo_short.wav`（md5 `4297629b…`）16.792s / 36 词（重排词时间戳 `cmp_demo_short_words.json`：首词 0.30s、末词 15.68s）；`series.intro=0` 无片头标，章节条 01 开场 / 02 怎么选，片尾 2.4s 无旁白仅 bgm + confirm。
  `out/_cmp01/run_short_render.sh`：先 `cp -r out/_cmp01/audio/. public/audio/`（切片音频 + 本期 bgm.wav 铺回 public）→ `cmp_demo.short.json` 拷成 `public/storyboard.json` → 串行 `--draft --no-loudnorm` 16:9（重新 bundle，190s）/ 9:16 / 1:1（`--no-bundle` 复用，94s / 107s）→ 再换成去 sfx board（`cmp_demo.short.nosfx.json`，`make_short_nosfx.py`，md5 `1b8c70b3…`，清 5 条 sfx）**重新 bundle** 渲 16:9 基线 152s → trap 还原规范态（改过 storyboard 必须重新 bundle）。
  结果：16:9 md5 `fbdafce388032245e9dd5889838ae82a`（992,601 B）/ 9:16 `280853fea635897c50a66689896c6d37`（912,928 B）/ 1:1 `7e64a4794ff2fe85090ed40085704937`（912,118 B），各 576 帧 / 19.200s（960×540 / 540×960 / 540×540）；基线 `cmp_demo_short_16x9_nosfx_draft.mp4` md5 `c89145b5424969d06692d7c2eca7d245`。
  **验证**（`out/_cmp01/verify_short.py`，留档 `verify_short_results.txt`）**PASS**：三画幅解码音轨逐样本一致（48k mono 921,600 样本，样本和 −144.8375）；`lib 轨 = 16:9 − 基线` 阈上 6 事件 → 合并 1 个尾巴（8.00s −47.5 dB）→ **5 主事件全命中**（open pop 0.46 / verdict pop 7.38·7.68·7.98 / endcard confirm 16.89，Δ −0.01…−0.03s，包络峰 −19.9 / −19.2 / −20.7 / −22.4 / −17.7 dB），窗外 |lib| 最大 −46.6 dB（尾巴）；基线各窗 RMS：open 旁白 −19.8 dB、verdict 旁白 −19.2 dB、片尾仅 bgm −34.1 dB、片头留白 −68.5 dB；基线包络 vs 切片旁白包络相关 0.9970 @ lag 0（旁白逐字对齐切片）。
  拼图 `docs/assets/preview-compare-lesson-short.png`（2,202×1,759，890,820 B，md5 `086ee88b029eb3007579d3063593a4d0`）目检 OK（16:9 片头题卡 / IconRow 三项 / 字幕高亮 / 章节条 / 进度条，9:16 与 1:1 窄版式无裁切）；草稿拷 `explainer-video_v5.4_对比课模板_短版20s_磷酸铁锂vs三元锂_{16x9,9x16,1x1}_草稿.mp4`；`restore_canonical.py` → audio manifest 30/30 ALL OK、文件列表无多无缺、storyboard `94c92ca6…`。

## 3. 成片抽帧 QA `scripts/frame_qa.py`（v5.5，2026-12-30）

借鉴 doorlessai/explainer-video 的 readcheck 思路做「渲后体检」：不依赖浏览器 / DOM，直接对成片 mp4 抽帧（ffprobe 取时长 →
均匀取 N 个时刻 `t_i = ((i + 0.45) / N) × 时长` → ffmpeg 抽 1 帧 → 灰度缩到 480 宽 → numpy 算每帧 std 与相邻抽样帧平均绝对差）。
查三类问题：空白帧（std < `--min-std`）、全程冻结（最大相邻差 < `--min-diff`）、分段冻结（任一相邻对 < `--pair-diff`，两端都非空白才报）。
阈值**按本仓库真实产物标定**，没有照搬上游默认值。

- **标定集（29 支，全部 PASS，退出码 0）**：v5.4 对比课模板三画幅 + 短版三画幅 6 支草稿（960×540 / 540×960 / 540×540）；
  v5.2 / v5.3 系列包装 / 方版 / 样张草稿 13 支（深色 default + 浅色 flat-vector / hand-drawn / learned-flat）；
  v1–v5.4 成片 10 支（1080p 16:9 与 9:16：46s / v2 46s / 02 期 43s / 03 期 43s / 04 期 57s）。
  实测极值：**minStd 最低 4.36**（v1 深色 9:16 `explainer-video_9x16_46s.mp4` t=2.59s 片头暗场，仅一条字幕「先看一个数字。」，
  抽帧目检确认真实画面；次低 5.23 = 同批 16:9），其余 27 支 ≥ 11.19（草稿最低 = v5.2 主版 16:9 的 11.19）；
  **maxDiff 最低 5.66**（同批 9:16 成片；草稿最低 5.67 = 短版 9:16，19.2s，8 帧 7 对）；
  **相邻对平均绝对差最低 0.69**（短版 9:16 verdict 静止卡 13.08→15.48s；次低 1.23 = 同批 9:16 成片）。
  → 默认阈值 `--min-std 3.0 / --min-diff 1.2 / --pair-diff 0.25`，对实测极值留 1.4–4.7 倍余量。
  **上游 readcheck 的 4.5 空白阈值未沿用**：会把上述 v1 深色暗场（std 4.36）误判成空白帧。
- **合成反例（5 支，全部按预期 FAIL，退出码 1；`out/_qa_syn/`，不入库）**：
  纯黑 5s / 纯白 5s → 8 帧空白（std 0.00，mean 16.0 / 235.0）+ 全程冻结（maxDiff 0.000）；
  单帧静图循环 5s（testsrc2 静帧）→ std 64.75 但 maxDiff 0.000 → 全程冻结 + 按对冻结 7 条；
  动 4s（testsrc2）+ 静 4s → 全程 maxDiff 9.590 不报，按对判命中尾段 3 对（4.45→5.45→6.45→7.45s，diff 0.000）；
  中段 3s 黑场（5s 动 + 3s 黑 + 5s 动 = 13s）→ t=5.61s / 7.23s 空白帧命中（两帧都空白 → 不重复报按对冻结），其余帧 std 64.8–65.1 不误报。
- **错误处理**：文件不存在（ffprobe 失败）/ 无视频流（纯音频 mp4）→ 「✗ 无法体检」+ 退出码 2；`--json` 落盘完整报告
  `{passed, params, videos:[{video, passed, duration, width, height, frames:[{t, mean, std}], diffs:[{t0, t1, meanAbsDiff}],
  minStd, maxDiff, minPairDiff, issues}]}`；`--save-frames` 把空白 / 冻结帧存 PGM 已实测写出 9 个文件。
- **接线与端到端**：`render.mjs --qa`（渲完自动跑，退出码 1 会抛出中断）；`npm run qa -- <mp4>`（已实测转发参数 + 退出码透传）。
  端到端实渲：`node scripts/render.mjs --comp ExplainerVideo16x9 --out out/_qa_syn/v3_showcase_16x9_qa_draft.mp4 --draft --no-loudnorm --qa`
  （规范态 v3-showcase，`--draft --no-loudnorm` 直渲）→ 1105 帧 / 36.84s / 960×540，bundle 60.1s + 渲染 195.4s → `[qa]` 段 3.2s 输出
  `frame_qa.py` 报告 `✓ PASS 36.84s 960×540 samples=8 minStd=18.84 maxDiff=86.233 minPairDiff=11.391`
  （std 46.7 / 20.7 / 24.5 / 32.7 / 19.5 / 100.9 / 18.8 / 41.5；diff 29.52 / 14.24 / 13.17 / 15.52 / 86.23 / 81.58 / 11.39）→ `[qa] ✓ 抽帧 QA 通过` →
  `✓ 输出 … (总耗时 258.7s)` → **退出码 0**。渲后规范态未动（storyboard md5 `94c92ca6…`、audio 30/30）。

## 4. v5.6 新增件验证（2026-12-31）：风格包三件套 / BGM bed / foley / film.mjs / MCP / 图库

- **风格包三件套 + 目录表**：`styles/{default,flat-vector,hand-drawn,learned-flat}/` 各补 `STYLE.md`（艺术简报）+ `reference.jpg`
  （同帧参考静帧，20–22 KB；`docs/assets/style-<id>.jpg` 为其拷贝）。`node scripts/build-catalog.mjs --write` 重写 `styles/README.md`
  标记之间的目录表（4 行，参考列 = `STYLE.md` + `reference.jpg` 链接）与色板表（4 行），随后 `--check` → 退出码 0；改一个 token 后再 `--check` → 退出码 1（不一致即报）。
  CI 增一步 `node scripts/build-catalog.mjs --check`。
- **BGM 4 种 bed**（`scripts/bgm_synth.py`，`out/_v56/verify_bgm.py` 留档）：
  - **身份校验 PASS**：`synth_bgm(43.142993, out, bed="editorial")` 与规范态 `public/audio/bgm.wav`（1,902,606 帧 / 43.143s / md5 `5971eb3436c5839e39b783d373ca5b0e`）**逐字节一致**——旧代码原样搬进 `_bed_editorial`，默认 bed 不变。
  - 四种 bed 同长 43.14s 的实测画像（主频 / 能量分布 / 包络变异系数）：editorial 202 Hz · <200Hz 38% · 200–800Hz 62% · CV 0.31；
    minimal 195 Hz · 86% / 11% · CV 0.51；cyber 186 Hz · 78% / 20%（中频琶音）/ 2% · CV 0.28；warm 142 Hz · 89% / 11% · CV 0.37。
    （cyber 初版 >95% 能量在 <200Hz、琶音听不出来 → 琶音 ×0.55 / sub bass 0.20 后复查 78% / 20% / 2%。）
  - `make_bgm.py --list` 4 行；`make_bgm.py <bed> <seconds> <out.wav>` 参数校验（未知 bed / 时长越界 → 退出码 2）；`make_sample.py` 导入自 `bgm_synth`（`python -m py_compile` 通过）。
- **foley 6 件**（CC0，Barty-Bart/motion-graphics，`public/audio/sfx/lib/` 12 → 18 件）：keyboard / data / blip / swipe / scroll / stamp，
  字节 49484 / 44671 / 6187 / 18250 / 14046 / 6506；ffprobe 时长 3.80 / 2.03 / 0.32 / 0.84 / 0.96 / 0.51s；48k 单声道 RMS −28.7 / −21.4 / −9.5 / −18.7 / −22.0 / −16.4 dB
  （blip 很响 → ASSETS 表注明建议 volume ≤ 0.15）。`out/_bak_v3_edge/audio_full.md5` 追加 6 行 → 36 行，`md5sum -c` **36/36 OK**。`public/ASSETS.md` §1.1 逐件登记。
- **一命令成片 `scripts/film.mjs`**：`--help` / 坏稿（退出码 2）/ 坏画幅（退出码 2）/ `--dry-run`（`--aspect all`、`--tts edge --final --incremental`）逐条验过。
  **端到端实跑**：`node scripts/film.mjs script/v3-showcase.md --draft --poster --webp --copy-to out/_v56/film_copy`
  （日志留档 `out/_v56/film_e2e.log`，**退出码 0**）：
  ① compile --check 0 错 0 警 → `[film] ✓ storyboard md5 94c92ca6245f13440c406634908be222 · 4 场 / 36.83s`；
  ③ `render.mjs --comp ExplainerVideo16x9 --out out/film/v3-showcase/v3-showcase_16x9_draft.mp4 --draft --no-loudnorm`
  → bundle 31.7s + 渲染 452.7s（1105 帧 / 960×540 / 2.4 MB 草稿，总耗时 484.4s）；
  ④ frame_qa `✓ PASS 36.84s 960×540 samples=8 minStd=18.83 maxDiff=86.227 minPairDiff=11.400` → 报告 `v3-showcase.qa.json`（`passed: true`，issues 空）；
  ⑤ 封面 `-ss 1.75`（首场起点 0.15 + min(1.6, 9.06/2)）→ `v3-showcase_poster.png` 960×540（266,975 B，抽帧目检 = 片头题卡画面）；
  动图 `v3-showcase_preview.webp` 480×270 / 12fps / 5s（`webp_anim`，239,414 B）；
  ⑥ `--copy-to` 复制 4 个文件（mp4 2,362,820 B / qa.json / poster / webp）。渲后规范态未动：storyboard `94c92ca6…`、audio 36/36 OK。
- **MCP 薄封装 `mcp/server.mjs`**（`out/_v56/mcp_test.mjs` 以真实 stdio 客户端逐项打过）：`initialize`（协议协商 2025-06-18 → 回同版；给未知版本回最新）、`ping` → `{}`、
  `tools/list` → 4 个工具；`compile_check`（路径 / 内联 Markdown 两种入参：v3-showcase 通过；内联短稿通过带 1 warn；缺图稿 → `isError:true` 带 `✗ [s1] Image「images/__nope__.jpg」 缺少素材文件 …`）；
  `render_plan`（aspect=16:9 → `frames=1105 segments=4 hit=0 miss=4` + 4 个段 key；所选画幅与 draft/final 透传 `--plan`）；
  `list_templates` → 2 个模板（data-lesson / compare-lesson，含 title / vars / files）；`list_styles` → 4 包（STYLE.md ✓ / 参考帧 ✓，default 排第一）；
  未知工具 → `-32602`，未知方法 → `-32601`，坏 JSON → `-32700`。日志只走 stderr。
- **图库 / 文档**：`docs/index.html` 引用 6 张拼图 + 4 张 `docs/assets/style-*.jpg`（全部本地相对路径，存在）；`docs/robots.txt`、`docs/sitemap.xml`；
  `README.en.md` 与 `README.md` 同步；`out/_repo_prep/check_links.py` 相对链接检查 61 条 / 0 断链（v5.5 为 54 / 0）。
