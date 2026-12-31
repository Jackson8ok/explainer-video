# 声音链路：配音 · 混音 · 闪避 · 响度归一

> 从 README §6 / §7 拆出。相关：[CLI 命令](CLI.md) · 素材授权 `public/ASSETS.md` · 架构 [ARCHITECTURE.md](ARCHITECTURE.md)

## 推荐：`scripts/make_audio_edge.py`（需联网）

```bash
pip install edge-tts                # 需能访问 speech.platform.bing.com；默认读 HTTPS_PROXY，必要时 --proxy http://127.0.0.1:7890
python scripts/make_audio_edge.py                                   # 晓晓 原速
python scripts/make_audio_edge.py --voice zh-CN-YunxiNeural --rate +6% --polish   # 男声解说 + 美化
python scripts/make_audio_edge.py --voice zh-CN-XiaoyiNeural --rate +3% --pitch +2Hz --polish
```

它做的事：读 `public/storyboard.json` 每个场景的 `narration`（**没有口播文本的静音场——如 `series` 片尾题卡 `endcard`——自动跳过：不合成、不占时间轴**，由 `compile` 接在正文最后一场之后；2026-12-25 起）→ 逐场景调 edge-tts 合成 mp3（缓存在
`public/audio/_edge/`）并收集 **WordBoundary 词级时间戳**（不再是按字数均分的近似值）→ ffmpeg 解码成
22050Hz 单声道 16bit wav、裁掉头尾静音 → 按 `LEAD 0.15s / 场景间隔 0.45s / 片尾 1.0s` 拼成
`public/audio/narration.wav` → 写 `words.json`（真实词级时间戳）与 `timings.json` → 备份上一版为
`narration_prev.wav`（`_edge/`、`scene_*.wav`、`narration_raw.wav`、`narration_prev.wav` 是运行期中间件/备份，不入库）。**跑完必须重新 `npm run compile`**（时间轴与 `on=词` 卡点都会按新配音重算）再渲染。

常用音色：`zh-CN-XiaoxiaoNeural`（女，自然亲和，默认）、`zh-CN-XiaoyiNeural`（女，年轻活泼）、
`zh-CN-YunxiNeural`（男，解说感强，知识/解说区常用）、`zh-CN-YunjianNeural`（男，沉稳有力）、
`zh-CN-YunyangNeural`（男，新闻播音）。`--rate` 建议 `+3% ~ +8%` 更紧凑，`--pitch` 微调 `±2Hz` 即可。
其它参数：`--proxy`、`--no-trim`（不裁静音）、`--polish`（见下）。

> 实测（2026-12-23）：经 `HTTPS_PROXY` 跑通（偶发 `ConnectionClosedBeforeAudio 1006`，
> 每场默认重试 5 次即可兜住）；仓库样例音频（晓晓 +4% `--polish`）就是它生成的。
> 若报连接失败，优先加 `--proxy` 或换网络重试。
> ⚠️ edge-tts 走的是微软在线朗读通道，只适合**演示/个人**用途；正式商用请换 Azure 官方语音服务或云 TTS（`tts.py` 已预留引擎位）。

## `--polish` 混音链（只作用于旁白）

```
highpass=75 → eq(240Hz, -2dB) 减闷 → eq(3.2kHz, +2.5dB) 提清晰度 → eq(10.5kHz, +1.5dB) 空气感
→ acompressor(threshold=-18dB, ratio=3, attack=8ms, release=150ms, makeup=2dB)
→ alimiter=limit=0.95 → loudnorm(I=-16, TP=-1, LRA=9)      # 短视频平台通用响度
```

## BGM 闪避、成片响度归一

BGM 不在这条链里：它由 Remotion 按 front-matter 的 `bgmVolume`（默认 0.16）与旁白混音，首尾自动淡入淡出，
并且自带 **闪避（ducking）**：`StoryboardVideo` 用 `words.json` 的 `startMs/endMs` 把相邻词合并成"人声区间"
（词间空档 ≤ 0.36s 合并为同一句），说话时 BGM 压到约 60%、句间空档回抬到约 108%，前后各 160ms 平滑过渡
（`duckAt()`）。没有 `words.json` 时退化为不闪避。实测成片旁白段 BGM 约压低 4dB、句间回抬约 1dB，基本听感是
"人一开口音乐就让位"；若想更狠/更轻，改 `StoryboardVideo.tsx` 里 `1 - 0.4 * d` 的 0.4 即可。

成片由 Remotion 输出 h264 + aac（aac 320k）。**`render.mjs` 默认会在最后一步调 `scripts/loudnorm.py` 做成片级响度归一**
（视频流 `-c:v copy` 不重编码，只把混好的旁白+BGM+SFX 过 EBU R128 loudnorm 重编 AAC 256k）：
先测 → 带 `measured_*` 参数线性校正（峰值会超就转动态限幅）→ `ebur128` 复核，未达 ±0.25 LU 或真峰超限最多迭代 3 遍，
滤波器 TP 目标比 `--tp` 再低 0.4dB 给 AAC 过冲留余量。默认目标 **−14 LUFS / 真峰 ≤ −1 dBTP**（`--target` / `--tp` 可改）。
`--polish` 里的 `loudnorm(I=-16)` 只是旁白单轨的前置处理，最终以成片实测为准。平台要求更低码率可
`ffmpeg -i in.mp4 -c:v copy -c:a aac -b:a 192k out.mp4`。

## BGM 素材：`scripts/bgm_synth.py` 的 4 种 bed（v5.6）

`public/audio/bgm.wav` 是程序合成（numpy）的和弦氛围 bed。v5.6 把合成器抽到 `scripts/bgm_synth.py` 并参数化出 4 种 bed，用 `scripts/make_bgm.py` 单独生成，或用环境变量 `BGM_BED` 让 `make_sample.py` 选：

| bed | 气质 | 结构 |
|---|---|---|
| `editorial`（默认） | 沉稳 · 财经 / 科技解说 | Am–F–G–C 长音 pad，4s 一段；**与 v1–v5 的 `bgm.wav` 逐字节一致** |
| `minimal` | 极简 · 观点 / 清单 | A2–F2–C3–G2 根音 drone（6s 一段）+ 每 1.5s 一颗五声音阶拨弦 |
| `cyber` | 赛博 · 产品 / 硬核科技 | 100 BPM 八分音符琶音 + 根音 sub bass，4.8s 一段 |
| `warm` | 暖色 · 科普 / 故事 | Cmaj–Am7–Fmaj7–G 七和弦 pad（5s 一段）+ 0.25Hz 轻颤音 + 气声底噪 |

```bash
python scripts/make_bgm.py --list                              # 列 bed
python scripts/make_bgm.py minimal 27.5 out/minimal_bgm.wav   # 生成任意长度的独立 BGM（不碰 public/audio）
cp out/minimal_bgm.wav public/audio/bgm.wav                   # 换 bed 的最简单办法（先备份原文件）
BGM_BED=cyber python scripts/make_sample.py script/v3-showcase.md   # 或：离线兜底重跑时用环境变量选 bed
```

bed 只换音色 / 律动，不动混音：`bgmVolume`（默认 0.16）与上面的闪避链照旧。`make_sample.synth_bgm` 现在是 `bgm_synth.synth_bgm` 的再导出（`synth_bgm(total_sec, out_path, bed="editorial")`，旧调用不变）。

## 音效（SFX）

- `%% sfx | at=<秒> | file=<public 下相对路径> | volume=<0~1>`（DSL 语法见 [DSL.md](DSL.md)）；`series.endSfx` 给片尾题卡配入场音。
- 两套文件：`public/audio/sfx/{whoosh,pop,hit}.wav` 合成兜底 3 件 + `public/audio/sfx/lib/*.ogg` **CC0 实录音库 18 件**（pop / pop-soft / pop-in / whoosh / whoosh-alt / hit / hit-light / confirm / bell / tick / click / riser 12 件 + v5.6 foley 6 件：keyboard / data / blip / swipe / scroll / stamp，来源与授权见 `public/ASSETS.md` §1.1）。
- `lib/` 里真实录音的响度差别很大（`hit.ogg` 比旧合成 `hit.wav` 响约 10 dB、`confirm.ogg` 是 0.5s 持续音）——换 `lib/` 时要按 `public/ASSETS.md` §1.1 的对照表调 `volume`；`at=` 按帧取整，起音会比标称早 15–40ms。

## 离线兜底：`scripts/make_sample.py`

不想联网就用它：Windows 自带 SAPI 中文语音（Microsoft Huihui Desktop）逐场景出 wav，近似词级时间戳
（按字符权重均分），外加 numpy 合成的 BGM 与 pop / whoosh / hit 三个提示音。v4.1 起仓库自带的样例音频改由 `make_audio_edge.py` 生成，此脚本仅作离线兜底。
语速可用环境变量 `SAPI_RATE`（−10..10，默认 1；实测 rate 1 ≈ 3.7 字/s，rate 3 ≈ 4.6 字/s ≈ edge Xiaoxiao +4%；04 期断网时的 SAPI 兜底版即用 `SAPI_RATE=3` 压在 60s 内，已留档 `_54s.mp4`）。
它**不会覆盖** `public/audio/sfx/` 和 `public/host|images/`。

## 统一入口：`scripts/tts.py`（多引擎适配层，v4.3）

```bash
python scripts/tts.py --list                                         # 引擎清单与状态
python scripts/tts.py --voice zh-CN-YunxiNeural --rate +6% --polish  # 默认 edge → 透传给 make_audio_edge.py
python scripts/tts.py --engine sapi script/v3-showcase.md            # 离线兜底 → 透传给 make_sample.py
TTS_ENGINE=sapi python scripts/tts.py                                # 环境变量指定默认引擎
```

只是薄分发层：`--engine edge|sapi` 把其余参数**原样透传**给对应脚本（cwd 固定为 `explainer-video/`）；
`azure / volc / cosyvoice` 已登记在清单里但**未接入**——会打印接入说明并退出码 2。
新引擎按脚本头部的「引擎契约」写 `scripts/make_audio_<engine>.py`（产出 `narration.wav` + `words.json` + `timings.json`）后登记到 `ENGINES` 即可。

## 换成自己的音频

1. 录一条整段旁白（或任意 TTS），替换 `public/audio/narration.wav`（单声道 / 任意采样率，Remotion 会重采样）。
2. 生成 `timings.json`：`{"s1":{"start":0.15,"dur":11.41,"speech":10.96}, ...}`，`start` 是该场景口播起点（秒），`dur` 到下一场景起点（含停顿）。
3. 生成 `words.json`：`[{"text":"信托","startMs":150,"endMs":420}, ...]`（毫秒，绝对时间）。理想方案 `pip install whisperx && python scripts/align.py`；或照 `make_audio_edge.py` 的产物格式写。
4. 没有 `words.json` 也能播（字幕按场景均分，无逐字高亮；`on=词` 无法解析，编译给警告并把 `in` 记为 0）。
