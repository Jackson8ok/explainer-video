# 素材清单模板（对比课 · 换一期数据时逐项打勾）

> 每一项素材都要在 `public/ASSETS.md` 登记来源与授权；没登记的素材不要进成片。
> 对比课是**纯卡片 / 图表栏目**（DefinitionCard → CompareCard → ChartECharts → NumberHit → IconRow），不依赖场景图。

| # | 类型 | 路径（public/ 下） | 来源 / 链接 | 授权 | 已登记 ASSETS.md | 备注 |
|---|------|--------------------|-------------|------|------------------|------|
| 1 | 配音 | `audio/narration.wav` + `words.json` + `timings.json` | edge-tts | 内部 demo | [ ] | `python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish`（断网走 `--engine sapi`） |
| 2 | BGM | `audio/bgm.wav` | 合成 | 自制 | [ ] | 长度要盖到「旁白总长 + 片尾 2.4s」；不够长用 `make_sample.synth_bgm(<秒>, "public/audio/bgm.wav")` 重生成 |
| 3 | 音效 | `audio/sfx/lib/*.ogg`（+ 合成兜底 `audio/sfx/*.wav`） | GitHub `Barty-Bart/motion-graphics` → `skills/sound-effects/sfx/`（Freesound / Kenney 原素材） | CC0 1.0（免署名） | [ ] | 18 件 CC0 库 + 3 件合成兜底；来源 / 授权 / RMS 见 `public/ASSETS.md` §1.1；模板已内置 `%% sfx`（pop / whoosh / hit / confirm） |
| 4 | 图表数据 | `templates/compare-lesson/data.json` 的 `chart` | 自填 | — | — | 示意分 / 实测值都行，**必须**在 `chart._source` 写明来源 / 口径 / 日期（「示意数据」要标出来） |
| 5 | 关键数字 | `data.json` 的 `highlight` | 自填 | — | — | 数字与图表口径一致；`label` 里重复口径（如「· 示意数据」） |
| 6 | 风格包 | `vars.json` 的 `style` + `styles/<id>/style.json` | 本仓库 | 自制 | — | `flat-vector`（米白扁平）/ `hand-drawn`（纸感手绘）/ `learned-flat`（暖米平涂）/ `default`（深空科技） |
| 7 | 系列包装 | front matter `series:`（由 `vars.json` 的 column / episode + `data.title` 拼出） | 自填 | — | — | 片头标 / 角标 / 章节条 / 进度条 / 片尾题卡；`endSub` 含「第 N 期 · 下期见」 |
| 8 | 场景图（可选） | `images/xxx.jpg`、`clips/xxx.mp4` | — | — | [ ] | 纯卡片栏目默认不用图；想加可在 `open` 场加 `%% Image`（参考 `templates/data-lesson/`） |
| 9 | 主持人画面（可选） | `host/host_full.jpg` / `host_pip.jpg` 或 mp4 | AI 占位 | 内部 | [ ] | 见 README §5.1 |

## 出片步骤（同一个模板换一份 data.json）

```bash
cd explainer-video
# 1) 建一期目录：拷模板
cp -r templates/compare-lesson script/<栏目>
cd script/<栏目> && mv script.template.md <期>.md && cd ../..
# 2) 改 data.json（本期 A/B 对比）/ vars.json（栏目名 · 期号 · 风格包 · 短版秒数），编译自检
node scripts/compile.mjs script/<栏目>/<期>.md out/_tpl2/storyboard.json --check
# 3) 编译出 storyboard → 配音（读 storyboard 的口播）→ 回填实测时间轴
node scripts/compile.mjs script/<栏目>/<期>.md public/storyboard.json
python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/<栏目>/<期>.md public/storyboard.json --check
# 4) 渲染（一次只跑一条；1080p 用 --concurrency 2）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/<期>_16x9.mp4 --incremental --concurrency 2
node scripts/render.mjs --comp ExplainerVideo9x16 --out out/<期>_9x16.mp4 --incremental --concurrency 2
# 5) 收尾：还原 public/ 规范态（storyboard + audio 备份见 out/_bak_v3_edge/）
```
