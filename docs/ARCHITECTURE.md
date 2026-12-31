# 架构与实现

> 从 README §2 / §4 / §9 拆出。相关：[DSL](DSL.md) · [模板](TEMPLATES.md) · [音频](AUDIO.md) · [验证](VERIFICATION.md) · 风格包 `styles/README.md`

## 数据流

```
script/sample.md  (人写 / LLM 生成的标注稿 DSL v2)
        │  scripts/compile.mjs   (读 timings.json 定时长; 读 words.json 解析 on=词)
        ▼
public/storyboard.json  (meta + scenes[]: camera / punches / transition / elements / sfx; zod 校验)
        │
        ├─ public/audio/narration.wav  整条旁白（<Audio> 全局播放）
        ├─ public/audio/words.json     词级时间戳 → 卡拉 OK 字幕 + 关键词高亮 + BGM 闪避区间
        ├─ public/audio/timings.json   每个场景实测起止 → 场景对齐
        ├─ public/audio/bgm.wav        背景音乐（首尾淡入淡出 + 说话时自动压低约 40%）
        ├─ public/audio/sfx/*.wav      场景内音效·合成兜底（whoosh / pop / hit）
        ├─ public/audio/sfx/lib/*.ogg  场景内音效·CC0 实录音库 18 件（v5.4+ 12 件 + v5.6 foley 6 件，来源见 ASSETS.md §1.1）
        ├─ public/images/*.jpg         场景图 / 配图（Image、PhotoCard、WebShot、Magnifier 用）
        ├─ public/clips/*.mp4          视频空镜（BRoll 用，静音、OffthreadVideo 逐帧取画面）
        └─ public/host/*               主持人素材（占位插画，可换成真人图片或口播视频）
        ▼
src/Root.tsx             三个 Composition：ExplainerVideo16x9(1920×1080) / ExplainerVideo9x16(1080×1920) / ExplainerVideo1x1(1080×1080)
src/StoryboardVideo.tsx  全局：背景、逐场景 <Sequence>（含转场尾巴）、SeriesOverlay 系列包装（有 meta.series 时）、字幕层、旁白/BGM（闪避）、sfx
src/scenes/SceneRenderer.tsx  场景内：图层编排（背景图/空镜 → 主持人 → 镜头层[主体+标注] → 白闪）、入场/退场转场
src/camera/Camera.tsx    镜头：关键帧缓动推拉 + punch 回弹 + 呼吸漂移 + 暗角
src/transitions.ts       转场样式表：cut / fade / slide-over / zoom-through / flash / wipe
src/components/*         18 个画面组件 + CaptionLayer + Background + SeriesOverlay（v5.2 系列包装层）
        ▼
scripts/render.mjs       bundle → 分段渲染（--draft 草稿 / --incremental 场景级缓存 HIT·MISS）→ ffmpeg 拼接 → loudnorm
                         → [--qa] scripts/frame_qa.py 成片抽帧 QA（空白帧 / 冻结帧）
        ▼
out/video_16x9.mp4 / out/video_9x16.mp4   (h264 + aac 48k, 30fps, −14 LUFS / 真峰 ≤ −1 dBTP)
```

所有动画都是**帧纯函数**（`useCurrentFrame()` → 确定性输出），因此可断点续渲、
可用 `remotion still --frame=N` 抽帧校验、9:16 / 1:1 版式无需改任何组件（组件读 `useLayout()` 的
`portrait / square / k` 自动缩放：窄屏 = 竖屏或方版，统一 `k=0.66`）。

### 场景图层顺序（理解叠加关系用）

1. `Image`（`fit=full`）/ `BRoll` → 固定在屏幕上的背景层（**不跟镜头缩放**；图片走 Ken Burns 缓慢推拉/平移，空镜视频自带缓推；`dim` 压暗）
2. `Host` → 主持人层（同样不跟镜头；`full → pip` 连续变形飞角、小窗带名牌与说话均衡器）
3. `Camera` 镜头层：中间是主体元素（flex 居中，`layout: row` 横排），上面叠 `Callout / Spotlight / KeywordStamp / NumberHit / Magnifier` 标注
4. 转场白闪（`flash` 转场时）

镜头推拉只作用于第 3 层的主体与标注；`in/out` 控制元素自身的淡入淡出，与镜头无关。
`WebShot` 走主体排版流（居中、横竖屏自适应宽度）；`KeywordStamp / NumberHit / Magnifier` 是 overlay，
用 `x,y`（0~1 屏幕比例）任意落点 —— 注意这套坐标在 9:16 竖屏下会和 16:9 观感不同，样例稿已按两种比例都能看的位置摆放。

## 渲染编排与增量缓存（`scripts/render.mjs`）

- 一次渲染 = **bundle → 按场景分段渲染 → ffmpeg 拼接 → loudnorm**（`--no-loudnorm` 可关）。
- 切段：每场一段（第 1 段从第 0 帧起，含片头 lead-in；末段到 `totalFrames−1`）；段缓存 `out/_segcache/<comp>[_draft]/<key>.mp4`。
- **key = 源文件哈希（srcHash）+ meta + 本场/上一场定义 + 下一场转场 + 旁白/BGM/words/用到的 sfx 文件哈希**（v5.3 起含整包 `style`）。
  - **改哪场 → 只有本场与下一场（转场尾巴叠在旧场景上）MISS**，其余 HIT；
  - **改任意 `src/**` 或风格包 → 全部 MISS**（等于整条重渲）；
  - 缓存 key 变了旧段不会自动删（可手动清 `out/_segcache`）；`--draft` 与正片缓存分开存（`..._draft` 子目录）。
  - `--plan` 只打印各段帧区间/命中情况，不渲染。
- `--no-bundle` 只适用于 `public/` 自上次 bundle 后未变的情况（`Root.tsx` 在 bundle 时 import `public/storyboard.json`）——
  改过 storyboard/音频后再用 `--no-bundle` 会拿旧 bundle 渲染并按新 key 写进缓存，**改过 storyboard 必须重新 bundle**。
- 拼接时无音轨的段（如系列片尾题卡没有配音也没铺 BGM 时）自动补等长静音。
- `--draft` = `--scale=0.5 --crf=30 --x264-preset=veryfast`（960×540），只用于审片，不要当正片交付。
- 段全 HIT 重拼（同一批段文件 concat + loudnorm）是确定性的、md5 不变；但**全量重渲不是逐字节确定的**（视觉一致、字节不同）——
  2026-12-24 对照实测：PSNR 均值 49.7 dB、最低 45.3 dB（1105 帧全部 > 40 dB），解码后音轨 md5 一致，仅容器字节不同。对比成片一致性要看「逐帧 PSNR + 解码音轨」。

## 主题（风格包）与三画幅

- `styles/<id>/style.json`：配色 / 圆角 / 描边 / 字体 / 阴影 / 发光系数 / 底纹 / 字幕条 / 图表 / 浏览器窗 / 拍立得 / 默认转场。
  选题稿 front matter 写 `style: <id>` → `compile.mjs` 以 `default` 为底深合并整包写进 `storyboard.json` 的 `style` →
  `src/theme.tsx` 的 `resolveTheme()` + `<ThemeProvider>` + `useTheme()` 下发。**组件只读 token，不写死 hex**。字段说明见 `styles/README.md`。
- 现有包：`default` 深空科技 / `flat-vector` 扁平矢量 / `hand-drawn` 手绘纸感 / `learned-flat`（拉片自动学出 + 精修，示例）。
- 三画幅：`ExplainerVideo16x9`(1920×1080) / `ExplainerVideo9x16`(1080×1920) / `ExplainerVideo1x1`(1080×1080)，同一份 storyboard；
  `src/layout.tsx` 的 `LayoutInfo`：`portrait` / `square` / `narrow = portrait || square`（`k=0.66`）。
- 字体不打包：只写 font-family 回退列表（见 [NOTICE.md](../NOTICE.md)）。

## 源码结构（`src/` · `scripts/` · 其余）

```
src/
├─ index.ts / Root.tsx       入口 + 三个 Composition（16:9 / 9:16 / 1:1）
├─ StoryboardVideo.tsx       全局编排：场景 Sequence（含转场尾巴）、字幕、旁白、BGM（闪避）、sfx
├─ scenes/SceneRenderer.tsx  场景内图层编排 + 入场/退场转场
├─ camera/Camera.tsx         镜头关键帧 + punch 回弹 + 呼吸漂移 + 暗角
├─ transitions.ts            转场样式表（自绘，未用 @remotion/transitions 的 TransitionSeries）
├─ components/               Background, CaptionLayer, TitleCard, StatPop, DefinitionCard,
│                            ChartLine, CompareCard, ChartECharts, ImageScene, PhotoCard,
│                            IconRow, QuoteCard, Callout, Spotlight, Host,
│                            KeywordStamp, NumberHit, Magnifier, WebShot, BRoll（后 5 个为 v3）,
│                            SeriesOverlay（v5.2 系列化包装：片头标 / 角标 / 章节条 / 进度条）
├─ schema.ts                 zod 4 分镜 schema（camera / punches / transition / keywords；v5.2：scene.label、meta.series/short/variant）
├─ captions.ts               词 → 字幕块（按标点/15 字断句）+ 卡拉 OK 定位
├─ theme.tsx                 v5.3 主题：Theme 类型 / resolveTheme() 深合并 / ThemeProvider / useTheme / accentOf / glow / joinShadow
├─ layout.tsx / anim.ts      竖屏/方版缩放（portrait / square / narrow / k）、spring/easing 工具
├─ car3d/                    3D 剖视 / 拆解独立入口（three.js + @remotion/three；CarCutaway3D = 新能源车底盘剖视拆解 15s：剖切 → 分总成拆解 → 2D 引线标注，不走 storyboard 流水线）
```

`scripts/` 一览：

| 脚本 | 作用 |
|---|---|
| `compile.mjs` | DSL v2 → `public/storyboard.json`（cam/punch/enter/on=词；`--suggest-cuts` / `--check` / `--auto-cuts`；模板层 vars/data/`%% each`/`option._source`；风格包 `style:`；一稿多版 `series:` / `short:` / `--variants`）。纯 Node、离线、不调模型 |
| `render.mjs` | 渲染编排：bundle → 草稿/正片 → 场景级增量（`out/_segcache`）→ ffmpeg 拼接 → loudnorm →（`--qa`）抽帧 QA |
| `frame_qa.py` | 成片抽帧 QA（v5.5）：渲染产物均匀抽样 8 帧（ffmpeg → 灰度 480 宽 → numpy）→ 空白帧（std < 3.0）/ 冻结帧（相邻抽样帧差 < 1.2，分段 < 0.25）；`--json` 报告、`--save-frames` 存 PGM；退出码 1 = 不合格 |
| `loudnorm.py` | 成片/旁白响度归一（EBU R128 两遍/迭代 loudnorm → −14 LUFS / 真峰 ≤ −1 dBTP，ebur128 复核） |
| `auto_compile.mjs` | 普通口播稿 → LLM（`prompts/compile.md`）→ 配音 → `--check --auto-cuts` → 失败回灌重试 ≤2（`--selftest` / `--mock`） |
| `make_audio_edge.py` | edge-tts 神经语音配音 → narration.wav + words.json + timings.json（静音场/片尾题卡自动跳过） |
| `make_sample.py` | 离线样例声轨（Windows SAPI TTS + 近似词级时间戳 + BGM + 合成 SFX；`SAPI_RATE` 调语速） |
| `tts.py` | 统一配音入口：`--engine edge\|sapi` 透传；azure/volc/cosyvoice 预留 |
| `normalize_clip.py` | 视频素材 → 渲染友好标准件（h264/yuv420p/CFR/1s GOP/无音轨/faststart）+ `--check` 体检 |
| `style_learn.py` | 拉片学风格：参考视频 → 抽帧统计 → `styles/<id>/style.json` 草案 + report.md（numpy + opencv，离线无 key） |
| `make_hara_table.py` | 生成 v3 样例用的 HARA 评分表示意图（PIL → `public/images/hara-table.jpg`） |
| `align.py` | WhisperX 词级对齐（可选，替换近似 words.json） |

## 已知事项与取舍

- **样例数据全部是示例**（脚本标题里已注明），不代表真实统计口径；`public/images/*` 与 `public/host/*` 是
  AI 生成的占位图，商用请替换为有版权的素材或自己拍的。每个素材的来源 / 授权 / 是否占位逐条登记在 **`public/ASSETS.md`**，发布前按「状态」列核对。
- 仓库自带的样例 `words.json` 已是 edge-tts 的**真实词级时间戳**（WordBoundary，97 条）；
  离线兜底 `make_sample.py` 产出的才是按字数均分的近似时间戳。TTS 的中间件（`public/audio/_edge/`、`scene_*.wav`、
  `narration_raw.wav`、`narration_prev.wav`、`_tts.ps1`）每次跑脚本时重建，不入库（见 `.gitignore`）。
- `make_sample.py` 依赖 Windows SAPI 中文语音；非 Windows 请直接用 edge-tts 或自备音频。
- 转场是自绘的（`src/transitions.ts`），没有用 `@remotion/transitions` 的 `TransitionSeries`——因为它会把相邻场景
  的 `<Sequence>` 首尾重叠、打乱"旁白绝对时间轴 = 场景 start"，而本流水线的 `in/out/on=词` 全都按旁白绝对秒数标注。
  `@remotion/transitions` 仍保留在依赖里，想换成它的官方转场可自行在 `StoryboardVideo.tsx` 里替换。
- `Callout / Spotlight` 坐标是按 1920×1080 设计稿量的屏幕比例，竖屏 9:16 下主体布局变化较大，标注位置需单独抽帧微调。
- `Image(fit=full)` 与 `Host` 故意放在 Camera 镜头层之外（固定屏幕坐标），这样推近时背景图和主持人小窗不会跟着放大；
  主体卡片与标注跟着镜头动。
- zod 4 的 `z.record` 需要两个参数（key schema, value schema）；`ChartECharts` 的 `option` 走 `props.option` 透传，
  在 DSL 里一行写完 JSON 会比较长，复杂图表建议在 TSX 里直接写组件。
- Remotion 渲染时若提示下载浏览器失败，用 `--browser-executable` 指向本机 Edge/Chrome（见 [CLI.md](CLI.md) 浏览器说明）。
- 字幕单块超过 15 个字会在标点处断开；口播稿里适当加逗号可以让断句更自然。字幕当前词有轻微放大回弹，
  `keywords` 里的词无论念没念到都常亮橙色（没念到时 72% 透明）。
- 成片编码：h264（jpg 中间帧）+ aac 48k；`render.mjs` 默认 `--concurrency=3`（12 线程 / 16GB 机器不要更高）。
  **渲染很吃内存**：本机被其它程序占满（可用提交内存只剩 ~1.5GB 以下）时 Chromium / Remotion 合成器会报
  `ERR_BLOB_OUT_OF_MEMORY`、`Compositor exited with code 3221226505: memory allocation … failed` 或 `Error: write EOF` ——
  这是**环境内存不足**，不是脚本问题：关掉占内存的程序，或把 `--concurrency` 降到 1–2 再重试（1080p 建议直接用 c=2，c=1 反而容易单帧超时）；
  增量模式下已完成的段留在 `out/_segcache`，重跑同一条命令会跳过 HIT 段继续。**v4.1 实测（1105 帧，c=2）**：整条全 MISS 1080p 16:9 357s / 9:16 433s；
  改 1 场（2 段 MISS）**237s**；无改动全 HIT 重拼 **19.4s**。
- 草稿模式（`--draft`）= `--scale=0.5 --crf=30 --x264-preset=veryfast`，输出 960×540，只用于审片，不要当正片交付。
- `scripts/__pycache__`、`out/`、`node_modules/`、`public/audio/_variants/` 不进交付；`out/bundle` 是快速抽帧用的中间产物，也不进。

各版本的实渲验证细节（v5.1 模板、v5.2 一稿多版、v5.3 风格包 / 拉片、04 期、v5.4 对比课 / 音效 / 短版）见 [VERIFICATION.md](VERIFICATION.md)。
