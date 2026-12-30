# 素材清单模板（换数据出新片时逐项打勾）

> 每一项素材都要在 `public/ASSETS.md` 登记来源与授权；没登记的素材不要进成片。

| # | 类型 | 路径（public/ 下） | 来源 / 链接 | 授权 | 已登记 ASSETS.md | 备注 |
|---|------|--------------------|-------------|------|------------------|------|
| 1 | 开场场景图 | `images/auto-road.jpg` | AI 占位 | 内部 | [ ] | 正式发布前换实拍/授权图 |
| 2 | 条目场景图 × N | `images/auto-ecu.jpg` 等 | AI 占位 | 内部 | [ ] | 与 data.json `items[].image` 一一对应 |
| 3 | 空镜（可选） | `clips/xxx.mp4` | — | — | [ ] | 先过 `python scripts/normalize_clip.py <in> <out> --size 1920x1080` 与 `--check` |
| 4 | 主持人画面（可选） | `host/host_full.jpg` / `host_pip.jpg` 或 mp4 | AI 占位 | 内部 | [ ] | 见 README §5.1 |
| 5 | 配音 | `audio/narration.wav` + `words.json` + `timings.json` | edge-tts | 内部 demo | [ ] | `python scripts/tts.py --voice zh-CN-XiaoxiaoNeural --rate +4% --polish` |
| 6 | BGM | `audio/bgm.wav` | 合成 | 自制 | [ ] | 可换授权音乐 |
| 7 | 音效 | `audio/sfx/*.wav` | 合成 | 自制 | [ ] | hit / pop / whoosh |
| 8 | 数据表 | `templates/<模板>/data.json` | 自填 | — | — | 图表 `_source` 写清来源/口径/日期 |

## 出片步骤（同一个模板换一张表）

```bash
cd explainer-video
# 1) 建一期目录：拷模板三件套
cp templates/data-lesson/script.template.md script/<栏目>/<期>.md
cp templates/data-lesson/vars.json templates/data-lesson/data.json script/<栏目>/
# 2) 改 data.json（一张表）/ vars.json（栏目包装），编译自检
node scripts/compile.mjs script/<栏目>/<期>.md --check
# 3) 编译出 storyboard → 配音（读 storyboard 的口播）→ 回填实测时间轴
node scripts/compile.mjs script/<栏目>/<期>.md
python scripts/tts.py --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/<栏目>/<期>.md --check
# 4) 渲染（一次只跑一条；1080p 用 --concurrency 2）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/<期>_16x9.mp4 --incremental --concurrency 2
node scripts/render.mjs --comp ExplainerVideo9x16 --out out/<期>_9x16.mp4 --incremental --concurrency 2
```
