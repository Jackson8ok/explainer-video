# CLI 命令参考

> 从 README §1 / §5.2 / §7 / §8 拆出。所有命令默认在仓库根目录（`explainer-video/`）下执行。
> 相关：[DSL 语法](DSL.md) · [模板](TEMPLATES.md) · [音频链路](AUDIO.md) · [架构](ARCHITECTURE.md)

## 环境要求

Node.js ≥ 18（实测 v24）、Python 3.9+（音频脚本用）、ffmpeg（解码 mp3 / 美化链 / 检查成片；
只做 Remotion 渲染不需要它；`make_sample.py` 的离线 SAPI 音色需要 Windows 自带中文语音 Huihui）。

## 命令大全

```bash
npm install                 # 安装 Remotion 4 / React 19 / ECharts 6 / zod 4

# —— 一命令成片（v5.6）：compile --check →（可选 --tts）→ render → 抽帧 QA → 封面 PNG / 动图 WebP ——
node scripts/film.mjs script/v3-showcase.md --draft --poster --webp          # 草稿（960×540）+ 封面 + 动图
node scripts/film.mjs script/v3-showcase.md --final --aspect all             # 三画幅正片（1080p + 增量 + 响度归一）
node scripts/film.mjs script/x.md --draft --aspect all --dry-run            # 只打印将执行的命令与产物路径
#    产物默认落 out/film/<slug>/；--copy-to <dir> 把成片 / QA 报告 / 封面 / 动图拷过去（详见下文「一命令成片」一节）
#    跑完自动把 public/storyboard.json 还原为运行前那份（compile / tts 会覆盖它）

# —— BGM bed（v5.6）：4 种可换 bed（editorial / minimal / cyber / warm），单独合成一条 bgm.wav ——
python scripts/make_bgm.py --list
python scripts/make_bgm.py minimal 43.14 out/minimal_bgm.wav      # 不跑 TTS、不碰 public/audio
#    make_sample.py 走 BGM_BED=minimal python scripts/make_sample.py script/x.md ；默认 editorial 与旧版逐字节一致

# —— 风格包目录表（v5.6）：从 styles/*/style.json 生成 styles/README.md 里的目录 / 色板两表 ——
node scripts/build-catalog.mjs --write     # 重写 markers 之间内容；--check 只校验（CI 用，退出码 1 = 不一致）

# —— 音频（可选：仓库已带生成好的样例音频，改了口播稿才需要重跑）——
pip install edge-tts
python scripts/make_audio_edge.py --voice zh-CN-XiaoxiaoNeural --rate +4% --polish   # 推荐：神经语音，活人感强
python scripts/make_sample.py     # 离线兜底：Windows SAPI Huihui → narration.wav + timings.json + words.json
python scripts/make_sample.py script/sample.md   # 可指定脚本；默认读 script/sample.md
SAPI_RATE=3 python scripts/make_sample.py script/why-safety.md   # SAPI_RATE: 语速 -10..10（默认 1；3≈4.6 字/s，贴近 edge +4%）
python scripts/tts.py --list      # 统一入口（v4.3）：--engine edge|sapi 透传；azure/volc/cosyvoice 预留（见 AUDIO.md）

# —— 编译 DSL → 分镜（有 timings.json 时会按实测时长重排场景，并换算 on=词）——
node scripts/compile.mjs          # 等价 npm run compile
node scripts/compile.mjs script/v3-showcase.md --suggest-cuts
                                  # 末尾追加"切点建议"：按 words.json 的句末 / ≥0.28s 停顿，
                                  # 打印每个场景内可用的 punch / sfx / 转场 / 元素 in 时间点（场景内相对秒）
node scripts/compile.mjs script/v3-showcase.md --check
                                  # 编译期静态检查（缺素材 / on= 未命中或多义 / in·out·punch·sfx·cam 越界 /
                                  # overlay 越界·压字幕带·压主持人小窗·互相重叠（估算）/ hl / ECharts option）；
                                  # 有 error 退出码 1，warn 只提示
node scripts/compile.mjs script/v3-showcase.md --check --auto-cuts
                                  # 额外把切点（句末标点 / ≥0.36s 停顿）自动回填成 punch + sfx（同位已有则跳过）

# —— 模板（v5.1）：vars / data 占位符 + each 循环 + 数据驱动图表；用示例数据自检模板 ——
node scripts/compile.mjs templates/data-lesson/script.template.md out/_tpl/storyboard.json --check
                                  # 换一期新片：拷 templates/data-lesson/ 到 script/<栏目>/，改 data.json / vars.json
# —— 模板示例实渲（03 期《ASIL 的四个等级》42.86s；script/tpl-demo/ = 模板示例拷出、vars 改 03）——
#    注意：compile 到 public/storyboard.json 与 tts 会覆盖当前 public/audio → 先备份，跑完还原 v3-showcase 再 compile
node scripts/compile.mjs script/tpl-demo/tpl-demo.md public/storyboard.json --check
HTTPS_PROXY=http://<proxy-host>:8080 python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/tpl-demo/tpl-demo.md public/storyboard.json --check
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/tpl_demo_16x9.mp4 --incremental --concurrency 2

# —— 对比课模板（v5.4，第二栏目模板）：纯卡片 + 图表（A vs B 怎么选），不依赖配图；示例数据开箱自检 ——
node scripts/compile.mjs templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --check
                                  # 示例数据无音频 → 估算 8 场 59.56s，0 错 0 警
                                  # 换一期：拷 templates/compare-lesson/ 到 script/<栏目>/，改 data.json / vars.json（column/episode/tag/style/short）
#    实渲示例 = script/cmp-demo/（新能源车基础课 01 期《磷酸铁锂 vs 三元锂》49.41s / 1483 帧；扁平矢量 + 系列包装 + 片尾题卡）
#    node scripts/compile.mjs script/cmp-demo/cmp-demo.md public/storyboard.json --check → tts.py --engine edge … → compile → --draft 三比例各一条
#    （compile/tts 会覆盖 public/audio 与 storyboard → 先备份，跑完把 v3-showcase 规范态还原：重新拷回音频 + compile）

# —— 风格包（v5.3）：styles/<id>/style.json；选题稿 front matter 写 style: <id> 即整包切换 ——
node scripts/compile.mjs script/style-swatch.md --check   # 样张（18.44s 无配音）：default / flat-vector / hand-drawn 三包对比
#    改 script/style-swatch.md 的 style: 后 compile（写到 public/storyboard.json）再 render 一支 ≤20s 草稿：
#    node scripts/render.mjs --comp ExplainerVideo16x9 --out out/swatch_<id>_16x9_draft.mp4 --draft --no-loudnorm
#    渲染前先备份 public/storyboard.json，渲完还原并重新 compile script/v3-showcase.md。
#    未写 %% enter 的场次，入场转场取风格包的 transition.default / dur（default=cut 0.55 / flat-vector=wipe 0.35 / hand-drawn=fade 0.4）。

# —— 拉片学风格（v5.3 Step ②，离线、不需 key）：参考视频 → styles/<id>/style.json 草案 + report.md ——
#    示例（已入库的 styles/learned-flat/ 就是这样学出来的；想重学换 --id 或加 --force）：
python scripts/style_learn.py out/swatch_flat-vector_16x9_draft.mp4 --id my-style \
    --name "我的风格" --name-en "My Style" [--frames 16] [--force] [--no-write]
#    → styles/my-style/{style.json, report.md}；再拷一份样张脚本改 style: my-style 重渲草稿
#    （备份 public/storyboard.json → 渲完还原），把两版抽帧拼在一起即可做"像不像"对照图

# —— 一稿多版（v5.2）：series 系列包装 + short 短版裁剪 + 1:1 方版 ——
node scripts/compile.mjs script/swatch-series.md out/_v52/swatch_series.json --variants --check
                                  # 一次编译出两份：主版 swatch_series.json（20.84s = w1–w5 18.44s + 片尾题卡 2.4s）
                                  #                短版 swatch_series.short.json（目标 9s → 自动选 w1 + w4 = 9.68s）
                                  # series: {...} 写在前言 → 片头标 / 角标 / 章节条 / 进度条 / 片尾题卡（SeriesOverlay，全走风格包 token）
                                  # short: 9（前言）或 --short 20（命令行）→ 首场必留，其余按「口播字数 + 30×元素数」贪心塞进目标时长
                                  # 带旁白时：ffmpeg 切片 → public/audio/_variants/<slug>_short.* + 词级时间戳重排（_variants 为生成缓存，不入库）
                                  # --short 20 单独用 = 只出短版（写到 out）；--variants 没给时长会报错；没有系列的稿也能 --short
#    渲染某一份：先把目标 JSON 拷成 public/storyboard.json（规范态先备份），换 --comp 各渲一条，渲完还原：
#      node scripts/render.mjs --comp ExplainerVideo16x9 --out out/_v52/series_16x9_draft.mp4 --draft --no-loudnorm
#      node scripts/render.mjs --comp ExplainerVideo1x1  --out out/_v52/series_1x1_draft.mp4  --draft --no-loudnorm --no-bundle
#    短版 JSON 自带切片音频/词时间戳，与主版 meta 哈希不同 → 段缓存 key 自然区分

# —— 04 期《为什么要做汽车功能安全》（6 场 + series 系列包装 + 片尾题卡；edge 版成片 56.81s / 1705 帧）——
#    compile 到 public/storyboard.json 与 tts/make_sample 会覆盖 public/audio → 先备份，跑完还原 v3-showcase 再 compile
node scripts/compile.mjs script/why-safety.md public/storyboard.json --check        # 估时长（无音频时按字数估）
HTTPS_PROXY=http://<proxy-host>:8080 python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
#    正常情况下经 HTTPS_PROXY 直连即可；若网络对 speech.platform.bing.com 有拦截/断流（connect 被重置），
#    可换网络或自备本地转发/代理后重试（--proxy http://127.0.0.1:7890 之类）。
#    断网时的离线兜底：SAPI_RATE=3 python scripts/make_sample.py script/why-safety.md（SAPI 版 54.11s，留档 _54s.mp4）
#    edge 配音脚本不产 BGM：按旁白总长 + 片尾 2.4s 重铺 public/audio/bgm.wav（make_sample.synth_bgm）
node scripts/compile.mjs script/why-safety.md public/storyboard.json --check        # 按实测时间回填 on= 并校时（0 错 0 警）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/why04_16x9.mp4 --incremental --concurrency 2
node scripts/render.mjs --comp ExplainerVideo9x16 --out out/why04_9x16.mp4 --incremental --concurrency 2
#    片尾题卡（无口播静音场）：edge 配音自动跳过；若 BGM 也没铺到片尾，render.mjs 拼接时自动补等长静音

# —— 普通口播稿 → LLM 自动写 DSL → 配音 → 编译校验 → 失败回灌重试（闭环）——
LLM_API_KEY=sk-... LLM_MODEL=gpt-4o-mini node scripts/auto_compile.mjs script/new.md --out script/new.auto.md
node scripts/auto_compile.mjs --selftest   # 离线自测（内置短稿 + 2 条 canned 回复，不调 API，自动还原状态；需 Windows SAPI）
# 其它参数：--base-url（OpenAI 兼容端点，默认 https://api.openai.com/v1）、--max-retry 2、--apply（直接写入
# public/storyboard.json）、--no-audio（复用现有 public/audio）、--mock <file>（离线 canned 回复，=== 分隔）

# —— 预览（浏览器里实时拖动时间轴）——
npm run studio

# —— 渲染成片：render.mjs 统一编排（bundle → 渲染 → 拼接 → loudnorm）——
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft_16x9.mp4 --draft --incremental
                                  # 审片草稿：960×540 / crf 30 / veryfast，场景级增量（未改动场景命中缓存）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/v4_16x9.mp4 --incremental
                                  # 正片：1080p，改 1 场后重跑同一条命令 → 只重渲改动段（含相邻段的转场尾巴）
node scripts/render.mjs --comp ExplainerVideo9x16 --out out/v4_9x16.mp4 --incremental
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/x.mp4 --plan      # 只看渲染计划（各段帧区间/缓存命中），不渲染
# 选项：--no-bundle（跳过重新 bundle）、--no-loudnorm、--qa（渲完自动抽帧 QA，见下）、--target -14 / --tp -1、--concurrency 3（默认，别更高）、
#       --browser <path>（默认取 env REMOTION_BROWSER 或本机 Edge）、--bundle-dir out/bundle、--cache-dir out/_segcache

# —— 成片抽帧 QA（v5.5）：渲染产物自动查「空白帧 / 冻结帧」——
python scripts/frame_qa.py out/draft_16x9.mp4                      # 单支体检；退出码 0 过 / 1 有 issue / 2 读不了视频
python scripts/frame_qa.py a_16x9.mp4 a_9x16.mp4 a_1x1.mp4         # 一次查多支（任一不合格即退出码 1）
python scripts/frame_qa.py out/x.mp4 --json out/x.qa.json --save-frames out/qa_frames   # JSON 报告 + 空白/冻结帧存 PGM
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/x.mp4 --qa                  # 渲完自动跑（不合格 → 退出码 1）
npm run qa -- out/draft_16x9.mp4

# —— 响度归一（单独用；render.mjs 默认已包含）——
python scripts/loudnorm.py in.mp4 out.mp4          # 两遍 loudnorm + ebur128 复核，默认 −14 LUFS / 真峰 ≤ −1 dBTP

# —— 素材规范化（新空镜 / 主持人口播视频入库前；v4.3）——
python scripts/normalize_clip.py raw.mp4 public/clips/xxx.mp4 --size 1920x1080   # h264/yuv420p/30fps/1s GOP/无音轨/faststart
python scripts/normalize_clip.py --check public/clips/xxx.mp4                     # 体检：逐项 PASS/FAIL（退出码 1 = 不合格）
```

> **浏览器说明**：Remotion 默认会自动下载 Chrome Headless Shell。如果网络下载被拦，
> 指定本机已有的 Chromium 内核浏览器即可：
>
> ```bash
> npx remotion render src/index.ts ExplainerVideo16x9 out/video_16x9.mp4 \
>   --browser-executable="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
> ```
>
> 在 `remotion.config.ts` 里 `Config.setBrowserExecutable(...)` 或环境变量
> `REMOTION_BROWSER_EXECUTABLE` 也可以，三种方式等价。`scripts/render.mjs` 会自动探测本机 Edge / Chrome 路径（或 `--browser` / `REMOTION_BROWSER`）。

改文案的标准流程（v4）：**改稿（人或 `auto_compile.mjs`）→ 重跑音频（`make_audio_edge.py`；离线兜底 `make_sample.py`，`auto_compile` 会自动做）→
`compile … --check --auto-cuts` → `render.mjs --draft --incremental` 出草稿审片 → 满意后去掉 `--draft` 出正片**。
改 1 场后重跑同一条渲染命令即可，未改动场景命中缓存。不重跑音频也可以，编译脚本会按字数估算场景时长（0.24s/字 + 1s），只是画面动作会和口播对不准。

**改动后先 `npm run compile` 再渲染**：`compile` 产出 `public/storyboard.json`，Remotion 渲染读的就是它；
用 `remotion still` / `render` 直接指向 `src/index.ts` 时每次都会重新打包 `public/`，无需手动清缓存。

## 素材规范化：`scripts/normalize_clip.py`（v4.3）

下载 / AI 生成 / 自己拍的**视频素材**（空镜、主持人口播）入库前先转成「渲染友好标准件」：

```bash
python scripts/normalize_clip.py raw.mp4 public/clips/xxx.mp4 --size 1920x1080 --fps 30   # 横屏空镜
python scripts/normalize_clip.py raw.mp4 public/host/talk.mp4      --size 1080x1920      # 竖构图主持人
python scripts/normalize_clip.py --check public/clips/xxx.mp4                              # 只体检：逐项 PASS / FAIL（退出码 1 = 不合格）
```

标准（`--check` 逐项判定）：mp4 容器 + **仅视频流（无音轨）** + H.264 High / yuv420p / tv range + **恒定帧率 30fps** +
分辨率严格等于 `--size`（**cover 裁切**：等比放大铺满后居中裁掉多余，不拉伸不黑边）+ **GOP ≤ 1 秒**（`--gop` 默认 = fps）
+ **faststart**。可选 `--crf 20`、`--preset medium`。

为什么：Chromium 对 yuv444p / 10bit / 变帧率 / 超长 GOP 的解码不稳（轻则色偏，重则 1080p 单帧超时），
原始素材带音轨还白占解码内存。样例 `public/clips/broll-road.mp4` 已是标准件（12s / `--check` PASS）；
实测：25fps / yuv444p / 720p / 带音轨 / moov 后置的 3s 素材 → 4.6s 转成 1080p 标准件并体检 PASS。

## 成片抽帧 QA：`scripts/frame_qa.py`（v5.5）

渲染产物 mp4 的自动体检：**空白帧**（黑屏 / 白屏 / 漏渲）与**冻结帧**（静态图 / 时间轴卡死）。只看成片像素，不依赖源码或浏览器。

```bash
python scripts/frame_qa.py out/draft_16x9.mp4                               # 退出码 0 全过 / 1 有 issue / 2 读不了视频
python scripts/frame_qa.py a_16x9.mp4 a_9x16.mp4 a_1x1.mp4                  # 一次查多支，任一不合格 → 1
python scripts/frame_qa.py out/x.mp4 --samples 8 --min-std 3.0 --min-diff 1.2 --pair-diff 0.25 \
                                    --json out/x.qa.json --save-frames out/qa_frames
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/x.mp4 --qa      # 渲完自动跑（失败 → 退出码 1）
npm run qa -- out/draft_16x9.mp4
```

做法：ffprobe 取时长 / 分辨率 → 均匀取 N 个时刻 `t_i = ((i + 0.45) / N) × 时长` → ffmpeg 逐点抽 1 帧 → 灰度、等比缩到宽 `--width`（默认 480，
三画幅草稿 / 正片同尺度）→ numpy 算每帧 std 与相邻抽样帧平均绝对差。

| 判据 | 默认阈值 | 含义 |
|---|---|---|
| 空白帧 | 任一抽样帧灰度 std < `--min-std` **3.0** | 整帧近乎纯色（黑屏 / 白屏 / 漏渲） |
| 冻结（全程） | 相邻抽样帧最大平均绝对差 < `--min-diff` **1.2** | 全程没动（静态图 / 时间轴卡死） |
| 冻结（分段） | 任一相邻对平均绝对差 < `--pair-diff` **0.25** | 该段没变化（两端都非空白才报；`0` 关闭） |

阈值按本仓库 29 支真实草稿 + 成片标定（极值与合成反例见 [VERIFICATION](VERIFICATION.md) §3）：深色片暗场最低 std 4.36、maxDiff 最低 5.66、
相邻对差最低 0.69 → 默认阈值留 1.4–4.7 倍余量。**没沿用上游 readcheck 的 4.5 空白阈值**——它会把我们深色风格包的正常暗场
（片头只有一条字幕）误判成空白。`--json` 报告含每帧 mean/std、每对 diff 与 issues 列表，便于 PR 里贴结果。

## 一命令成片：`scripts/film.mjs`（v5.6）

把「稿子 → 成片 + 封面」串成一条命令：

```bash
node scripts/film.mjs script/v3-showcase.md --draft --poster --webp
node scripts/film.mjs script/v3-showcase.md --final --aspect all --incremental
node scripts/film.mjs script/sample.md --draft --tts edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/film.mjs script/x.md --draft --aspect all --out-dir out/film/x --copy-to out/_v56/film_copy
node scripts/film.mjs script/x.md --draft --dry-run        # 只打印每步要执行的命令，不跑
```

```
compile --check ─▶（可选 tts + 再 compile）─▶ render（逐画幅，串联）─▶ frame_qa ─▶ poster PNG / 动图 WebP ─▶ copy-to
     └────────────── 结束时把 public/storyboard.json 还原为运行前的那份（md5 不变）──────────────┘
```

| 参数 | 说明 |
|---|---|
| `<script.md>` | 要成片的稿子（位置参数，必填）；`--slug` 可覆盖产物前缀（默认 = 稿子文件名去扩展名） |
| `--draft` / `--final` | 草稿（默认，960×540 / crf 30 / veryfast / 不加响度归一）或正片（1080p + 增量 + 响度归一） |
| `--aspect 16:9｜9:16｜1:1｜all` | 默认 `16:9`；`all` 一次三画幅（`16x9` 这类写法也认）。第 2 个画幅起自动带 `--no-bundle`（同一份 `public/`） |
| `--out-dir <dir>` | 产物目录，默认 `out/film/<slug>/`；成片名 `<slug>_<16x9|9x16|1x1>[_draft].mp4` |
| `--tts [edge|sapi]` | 先配音再重算时间轴（`--voice` / `--rate` / `--pitch` / `--proxy` / `--polish` 透传 `tts.py`）；**会覆盖 `public/audio`**，只对当前稿用 |
| `--incremental` | 正片默认带，草稿可选透传 `render.mjs` |
| `--poster [--poster-at 秒]` | 从第一个非片尾场抽 1 帧 PNG（默认 t = 该场起点 + min(1.6, 时长/2)） |
| `--webp` | 前 5 秒动图 WebP（480 宽 / 12fps / `libwebp_anim -loop 0`） |
| `--copy-to <dir>` | 跑完把成片 / QA 报告 / 封面 / 动图拷到这里 |
| `--no-qa` / `--concurrency N` / `--dry-run` / `--help` | 跳过抽帧 QA / 透传 `render.mjs --concurrency` / 只打印 / 用法 |

流程细节：① `compile.mjs <script> public/storyboard.json --check`（先快照原 storyboard 字节，`finally` 里还原）；
② 可选 `python scripts/tts.py --engine …` + 再 compile 一次；③ 每个画幅串行 `render.mjs --comp ExplainerVideo… --out …`（`--draft` 时带 `--draft --no-loudnorm`），
第 2 个画幅起 `--no-bundle`；④ `frame_qa.py <outs…> --json <out-dir>/<slug>.qa.json`；⑤ ffmpeg 抽封面 / 动图；
⑥ 打印产物大小表（`--copy-to` 时顺带拷贝）。任一步失败即以对应退出码中断（用法错误 2）。

> 注意：`film.mjs` 直接写 `public/storyboard.json`（渲染读它）——渲染期间别同时改 `src/` 或 `public/`；跑完 storyboard 自动还原，但 `--tts` 改过的 `public/audio` 不会还原。

## 风格包目录表：`scripts/build-catalog.mjs`（v5.6）

`styles/README.md` 里的「目录」和「色板」两张表由 `styles/*/style.json` 生成，块标记：

```
<!-- catalog:begin （由 scripts/build-catalog.mjs --write 生成，勿手改） -->
…生成的表格…
<!-- catalog:end -->
```

```bash
node scripts/build-catalog.mjs            # 打印生成的表格（stdout）
node scripts/build-catalog.mjs --write    # 重写 styles/README.md 标记之间的内容
node scripts/build-catalog.mjs --check    # 只校验（CI 用；不一致 → 退出码 1）
```

- 目录表列：`id | 名称 | 气质 | 默认转场 | 参考`（`STYLE.md` 是否存在 + `reference.jpg` 链接）；色板表列：`bg1 | ink | accent | cyan | chart.palette`。
- 「气质」取 `style.json` 的 `desc` 里 `——` 之前那段；`default` 排第一，其余按 `localeCompare`。
- 新增 / 修改风格包（`style.json` / `STYLE.md` / `reference.jpg` 三件套）后跑 `--write` 再提交；CI 会跑 `--check`。

## BGM 素材：`scripts/make_bgm.py` + `scripts/bgm_synth.py`（v5.6）

BGM 合成为 4 种可换 bed（`bgm_synth.py` 的 `BEDS`，全部纯 Python 合成、无外部素材）：

| bed | 气质 | 做法（43s 实测：主频 / 能量重心） |
|---|---|---|
| `editorial`（默认） | Am–F–G–C 长音 pad，4s/段 | 与 v1–v5 的 `bgm.wav` **逐字节一致**（同一段代码原样搬入 `_bed_editorial`） |
| `minimal` | 根音 drone 6s/段 + 五声音阶稀疏拨弦 | 更空、更缓（envCV 0.51） |
| `cyber` | 100 BPM 八分音符琶音 + sub bass，4.8s/段 | 更「电子」，中频琶音占比拉到 20% |
| `warm` | 大调七和弦 pad 5s/段 + 轻颤音 + 气声 | 更暗更暖（主频 142Hz，<200Hz 占 89%） |

```bash
python scripts/make_bgm.py --list
python scripts/make_bgm.py <bed> <seconds> <out.wav>      # 如 python scripts/make_bgm.py cyber 49.41 out/cyber_bgm.wav
BGM_BED=minimal python scripts/make_sample.py script/x.md # 整条链路（make_sample）换 bed；默认 editorial
```

`make_sample.py` 仍导出 `synth_bgm(total_sec, out_path, bed="editorial")`（旧调用方式兼容）。详见 [AUDIO.md](AUDIO.md)。

## MCP 薄封装：`mcp/server.mjs`（v5.6，可选）

零依赖 stdio JSON-RPC 2.0 服务（换行分隔），给编码 Agent（Claude Code / Cursor / Codex）暴露 4 个只读工具：
`compile_check`（DSL 文本或路径 → 跑 `compile --check` 返回结论）、`render_plan`（`--plan` 各段帧区间 / 缓存命中）、
`list_templates`、`list_styles`。协议 `initialize` / `ping` / `tools/list` / `tools/call`（2024-11-05 → 2025-06-18）。
**不暴露渲染**（太慢）：成片走 `film.mjs`。配置与冒烟命令见 [mcp/README.md](../mcp/README.md)。

```bash
node mcp/server.mjs          # 自己就是 server；客户端配置里写 command=node, args=[<绝对路径>/mcp/server.mjs]
```

## 换成自己的音频

1. 录一条整段旁白（或任意 TTS），替换 `public/audio/narration.wav`（单声道 / 任意采样率，Remotion 会重采样）。
2. 生成场景时间轴 `timings.json`：`{"s1":{"start":0.15,"dur":11.41,"speech":10.96}, ...}`，
   `start` 是该场景口播起点（秒），`dur` 到下一场景起点（含停顿）。`speech` 仅用于打印。
3. 生成词级时间戳 `words.json`：`[{"text":"信托","startMs":150,"endMs":420}, ...]`
   （毫秒，整条音频的**绝对时间**；`text` 可以是单字也可以是多字词）。
   - 理想方案：`pip install whisperx && python scripts/align.py`；
   - 或直接看 `make_audio_edge.py` 的产物格式照着写。
4. 没有 `words.json` 也能播：`StoryboardVideo` 会退化为按场景口播**均分**的字幕块，只是没有逐字高亮，
   `on=词` 也无法解析（编译会给出警告并把 `in` 记为 0）。

## 用 LLM 自动写稿：`scripts/auto_compile.mjs`（v4 闭环）

`prompts/compile.md` 是 DSL v2 的完整 system prompt（18 类组件含 v3 五个新组件、`on=词`、镜头/转场/音效约定，带示例输入/输出）。
规则解析器 `compile.mjs` 本身**不调用任何模型**，离线可跑；`auto_compile.mjs` 把「普通口播稿 → 成片前的一切」串成闭环：

```
普通口播稿 ──LLM(OpenAI 兼容 /chat/completions)──▶ 候选 DSL ──▶ 落盘 out/_auto/<name>.r<k>.md
     ▲                                                              │
     │                                             口播文本有变化才重跑 make_sample.py（配音 + 计时）
     │                                                              ▼
     └── ✗ 错误清单回灌（≤ --max-retry 次，默认 2）◀── compile.mjs … --check --auto-cuts（退出码 1?）
                                                                    │ 0
                                                                    ▼
                                                  复制到 --out（默认 script/auto.md）；--apply 则同时写 public/storyboard.json
```

- **给模型的素材清单是真实的**：脚本扫描 `public/images|clips|host|audio/sfx`，把现有路径列给模型，缺图会被告知"只能引用这些或写 TODO_待补图"。
- **回灌的是编译器的真实错误**（`✗ [s1] Image「images/x.jpg」缺少素材文件…` 这种），并再次强调"口播行保持原文"。
- **重试省时**：重试时若口播正文没变（LLM 只改了画面标注），复用上一轮配音，不重复跑 TTS。
- **配置**：`LLM_API_KEY`（或 `OPENAI_API_KEY`）+ `LLM_BASE_URL`（默认 `https://api.openai.com/v1`，任何 OpenAI 兼容端点都行）+ `LLM_MODEL`（默认 `gpt-4o-mini`），
  或命令行 `--api-key/--base-url/--model`。没有 key 会直接退出（码 2）并打印用法。
- **离线验证**：`node scripts/auto_compile.mjs --selftest` 用内置短稿 + 2 条 canned 回复（第 1 条故意引用不存在的图 → 被 `--check` 拦下 → 回灌 → 第 2 条通过），
  全程跑真实的 `make_sample.py` + `compile.mjs`，结束时自动还原 `public/audio` 与 `public/storyboard.json`。
  `--mock <file>` 可喂自己的 canned 回复（回复之间用一行 `===` 分隔）。
- 说明：**真实 LLM API 调用未在本机沙箱里实测**（没有配置 key）；协议是标准 OpenAI `chat/completions`，返回内容从 ``` 代码块里提取 DSL。
