# 素材清单与授权登记（public/ASSETS.md）

> v4.3 素材层配套。凡进入 `public/` 并在成片里出现的素材（图 / 空镜 / 主持人 / 音频），都在这里登记
> **来源、授权方式、是否占位**。发布前逐行过一遍「状态」列：占位素材要么替换、要么确认可商用。
>
> 登记约定：
> - **来源**：自制 / 程序生成 / AI 生成 / 下载链接（尽量写原始页面 URL）/ 拍摄者
> - **授权**：`自制` · `CC0` · `CC BY 4.0（需署名：xxx）` · `已购商用授权（订单号/日期）` · `AI 生成（工具名）` · `占位（发布前必须替换）`
> - 视频素材一律先过 `python scripts/normalize_clip.py <in> <out> --size 1920x1080 --fps 30`（竖屏用 `--size 1080x1920`），
>   再 `--check` 体检 PASS 才进 `public/clips/`（或 `public/host/` 视频源）

## 1. 当前仓库自带素材（v3-showcase《ASIL 是怎么评出来的》在用）

| 文件 | 类型 | 来源 | 授权 / 状态 | 备注 |
|---|---|---|---|---|
| `images/auto-ecu.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位（右下角"AI生成"水印） | v3 s2 整车电子电气架构示意 |
| `images/auto-proving.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位 | v3 s3 高附着力试验场示意 |
| `images/auto-fog.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位 | v3 s4 收尾底图 |
| `images/auto-road.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位 | 同时是 `clips/broll-road.mp4` 的母图 |
| `images/auto-sensors.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位 | auto-safety / v2 样例用 |
| `images/auto-crash-test.jpg` | 场景图 1536×1024 | AI 生成占位 | ⚠️ 占位 | auto-safety / v2 样例用 |
| `images/hara-table.jpg` | 表格图 1600×1000 | 程序生成：`scripts/make_hara_table.py`（PIL） | ✅ 自制（演示用简化表，非 ISO 26262-3 正式表格，图内脚注已注明） | v3 s3 WebShot + Magnifier 用；`--check` 恒过 |
| `images/bg-skyline.jpg` / `bg-vault.jpg` / `channel-pipes.jpg` / `regulation.jpg` / `active-mgmt.jpg` | 场景图 1536×959 | AI 生成占位 | ⚠️ 占位（"AI生成"水印） | 信托样例 / v1–v2 样例用 |
| `clips/broll-road.mp4` | 空镜视频 12s / 1920×1080 / 30fps | 程序生成：`auto-road.jpg` 经 ffmpeg zoompan 缓推 | ✅ 自制派生（无第三方版权） | 已是标准件：h264 High / yuv420p / tv / CFR 30 / 1s GOP / 无音轨 / faststart（`normalize_clip.py --check` PASS）。**不是实拍**，正式稿建议换实拍/授权空镜 |
| `host/host_full.jpg`（1536×959）/ `host/host_pip.jpg`（1024×1438） | 主持人占位插画 | AI 生成占位 | ⚠️ 占位（`Host` 默认角标「主持人 · 占位」） | 换真人：见 README §5；真人口播视频同样先过 `normalize_clip.py` |
| `audio/narration.wav`（+ `_edge/scene_s1..s4.mp3`、`scene_s1..s4.wav`、`narration_raw.wav`） | 旁白 36.83s | edge-tts 合成：`zh-CN-XiaoxiaoNeural --rate +4% --polish` | ⚠️ 仅内部演示：edge-tts 走微软 Edge 在线朗读通道，**商用请换** Azure 官方语音服务（同音色）、火山/通义等商用 TTS 或真人配音 | 生成脚本 `scripts/make_audio_edge.py`；词级时间戳 `words.json` / `timings.json` 为脚本产物 |
| `audio/narration_prev.wav` | 旁白备份 43.17s | 旧版 SAPI Huihui（`scripts/make_sample.py`） | ✅ 本机系统语音离线合成，仅留档对比 | 不参与当前成片 |
| `audio/bgm.wav` | 背景音乐 7.6MB | 程序合成：`scripts/bgm_synth.py` `synth_bgm()`（numpy 和弦氛围；默认 bed `editorial` 与旧版逐字节一致；`scripts/make_bgm.py` 可单独生成 `minimal` / `cyber` / `warm` 三种 bed） | ✅ 自制（无第三方版权） | 成片里按 `bgmVolume 0.16` 混音 + 自动闪避 |
| `audio/sfx/whoosh.wav` / `pop.wav` / `hit.wav` | 提示音效（合成兜底） | 程序合成：`scripts/make_sample.py` `synth_sfx()` | ✅ 自制 | v5.4 起 compare-lesson 模板 / cmp-demo 改用 `audio/sfx/lib/` 的 CC0 实录音（见 1.1），这 3 个合成音留作兜底；其余样张脚本仍指向它们 |
| `storyboard.json` | 编译产物 | `scripts/compile.mjs` 生成 | —（不入授权登记，仅说明） | 由 `script/*.md` + 音频时间戳编译而来 |

> 一句话：**带 ⚠️ 的都是"占位/仅演示"，对外发布前替换或确认；带 ✅ 的自制/程序生成素材可放心用。**

### 1.1 音效库 `audio/sfx/lib/`（18 件，CC0 实录音，2026-12-30 引入；v5.6 补 6 件 foley）

来源：GitHub 仓库 [`Barty-Bart/motion-graphics`](https://github.com/Barty-Bart/motion-graphics) → `skills/sound-effects/sfx/`（其 manifest.json / LICENSES.md 标注 bundled 103 条全部 CC0 1.0，原始素材来自 Freesound 与 Kenney）。
本机 `kenney.nl` / `freesound.org` 无法直连，故经该仓库原样取得（OGG 未转码，字节与上游一致；md5 已入 `out/_bak_v3_edge/audio_full.md5`）。
CC0 免署名可商用；下表「原名 / 作者」为上游 manifest 的自愿署名信息（`fs-…` = 上游文件名，即 Freesound 原声编号）。

| lib 文件 | 原名（作者） | 来源 URL | 授权 | 时长 | RMS | 角色 / 备注 |
|---|---|---|---|---|---|---|
| `lib/pop.ogg` | "POP SFX Neutral"（ethernel0） | https://freesound.org/people/ethernel0/sounds/776016/ | CC0 1.0 | 0.12s | −15.2 dB | 默认 pop：题卡 / 卡片 / 要点弹入 |
| `lib/pop-soft.ogg` | Kenney Interface Sounds `drop_002` | https://kenney.nl/assets/interface-sounds | CC0 1.0 | 0.19s | −18.6 dB | 轻一点的第二声 pop（备选） |
| `lib/pop-in.ogg` | "pop in sfx"（Sadiquecat） | https://freesound.org/people/Sadiquecat/sounds/824189/ | CC0 1.0 | 0.21s | −21.1 dB | 备选 pop（偏轻，用时可提音量） |
| `lib/whoosh.ogg` | "fast simple chop 5"（dave.des） | https://freesound.org/people/dave.des/sounds/127197/ | CC0 1.0 | 0.48s | −16.5 dB | 转场 wipe / 图表开画 |
| `lib/whoosh-alt.ogg` | "Whoosh"（qubodup） | https://freesound.org/people/qubodup/sounds/60013/ | CC0 1.0 | 0.43s | −17.5 dB | 备选 whoosh |
| `lib/hit.ogg` | "soft_impact3"（peoplearehappy） | https://freesound.org/people/peoplearehappy/sounds/841274/ | CC0 1.0 | 0.27s | −10.4 dB | NumberHit 落地；**RMS 比合成 hit 高 ~9.6 dB**，cmp-demo volume 0.42→0.24（实测峰 +2.6 dB / 起音 0.15s RMS +4.0 dB，仍低于旁白 ~7 dB；严格同档 ≈0.14） |
| `lib/hit-light.ogg` | "impact"（SamsterBirdies） | https://freesound.org/people/SamsterBirdies/sounds/745291/ | CC0 1.0 | 0.26s | −24.1 dB | 轻击（备选） |
| `lib/confirm.ogg` | Kenney Interface Sounds `confirmation_002` | https://kenney.nl/assets/interface-sounds | CC0 1.0 | 0.53s | −13.9 dB | 片尾题卡（`series.endSfx`，volume 0.3） |
| `lib/bell.ogg` | "soft notifications bell ding"（LegitCheese） | https://freesound.org/people/LegitCheese/sounds/571513/ | CC0 1.0 | 0.69s | −25.0 dB | 柔和铃音（偏轻，用时可提音量） |
| `lib/tick.ogg` | "tick"（Jummit） | https://freesound.org/people/Jummit/sounds/528561/ | CC0 1.0 | 0.08s | −14.9 dB | UI 轻点 |
| `lib/click.ogg` | "Classic Click"（adh.dreaming） | https://freesound.org/people/adh.dreaming/sounds/671105/ | CC0 1.0 | 0.09s | −21.5 dB | 点击 |
| `lib/riser.ogg` | "Cinematic Riser #3 subtle"（BeaconStudio） | https://freesound.org/people/BeaconStudio/sounds/859482/ | CC0 1.0 | 2.01s | −16.0 dB | 渐强（build_up） |
| `lib/keyboard.ogg` | `fs-447909-keyboard-typing`（Breviceps） | https://freesound.org/people/Breviceps/sounds/447909/ | CC0 1.0 | 3.80s | −28.7 dB | v5.6 foley：键盘敲击（录音偏轻，用时可提音量） |
| `lib/data.ogg` | `fs-511418-data-reveal-sound`（Sky_Motion） | https://freesound.org/people/Sky_Motion/sounds/511418/ | CC0 1.0 | 2.03s | −21.4 dB | v5.6 foley：数据揭晓 / 数字滚动 |
| `lib/blip.ogg` | Kenney Digital Audio `pepSound1` | https://kenney.nl/assets/digital-audio | CC0 1.0 | 0.32s | −9.5 dB | v5.6 foley：数字 / 要点提示音（**RMS 很响，volume 建议 ≤0.15**） |
| `lib/swipe.ogg` | `fs-702773-swipe-wav`（LilMati） | https://freesound.org/people/LilMati/sounds/702773/ | CC0 1.0 | 0.84s | −18.7 dB | v5.6 foley：划屏 / 翻页（纸翻感） |
| `lib/scroll.ogg` | Kenney Interface Sounds `scroll_001` | https://kenney.nl/assets/interface-sounds | CC0 1.0 | 0.96s | −22.0 dB | v5.6 foley：列表 / 长文滚动 |
| `lib/stamp.ogg` | Kenney Impact Sounds `impactSoft_heavy_000` | https://kenney.nl/assets/impact-sounds | CC0 1.0 | 0.51s | −16.4 dB | v5.6 foley：印章 / 结论落地 |

> RMS 为 ffmpeg 解码后 48kHz 单声道全长 RMS（合成三件对照：pop −13.5 / whoosh −16.4 / hit −20.0 dB）。选音量先用「RMS + 20·log10(volume)」粗对齐，再按实渲实测校准（cmp-demo 三方解码 `out/_cmp01/verify_sfx_lib.py` 起音对齐 0.15s 窗 vs 旧合成版：pop 9 声 峰 −0.8 dB / RMS −2.6 dB ≈ 同档，0.26–0.38 沿用原值；whoosh 0.34 总能量持平（0.6s 窗 −0.4 dB）但包络前重后轻（起音 0.15s +7.0 dB、峰 +3.2 dB）；hit 0.42→0.24 峰 +2.6 dB / RMS +4.0 dB（源 RMS 差 9.6 dB、音量只降 4.9 dB，严格同档 ≈0.14）；片尾 confirm 0.30 峰 +2.7 dB / 起音 +3.9 dB（0.53s 持续音，片尾无旁白））。真实录音自带衰减尾巴（实测 4 个 −44.6…−47.5 dB，低于主峰 25 dB 以上）。

## 2. 新素材登记表（换稿 / 加素材时往下追加）

| 文件 | 类型 | 来源（URL / 拍摄者 / 工具） | 授权 | 体检 | 备注 |
|---|---|---|---|---|---|
| `clips/example.mp4` | 空镜 10s | https://example.com/stock/123 | CC0 | `normalize_clip.py --check` PASS（1920×1080 / 30fps / gop 30 / 无音轨） | 替代 `broll-road.mp4` 示例行，复制后改写 |

常用免费可商用图库/视频库（使用时仍要逐条核对具体素材的 License 并登记到这里）：
Pexels、Pixabay、Unsplash（图片）、Wikimedia Commons（注意 CC BY / CC BY-SA 署名要求）、
以及各 AI 生成工具（保留生成记录，按平台条款确认商用许可）。
