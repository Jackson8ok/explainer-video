# 数据课模板（v5.1：换一张数据表，出一期新片）

模板三件套：

| 件 | 文件 | 作用 |
|----|------|------|
| 口播稿模板 | `script.template.md` | DSL 标注稿 + `{{占位符}}` + `%% each` 循环；场景结构与镜头手法固定在稿里 |
| 数据表 schema | `data.schema.json` | `data.json` 的字段说明（draft-07 JSON Schema） |
| 素材清单 | `assets-checklist.md` | 换数据时要逐项过一遍的素材 / 授权 / 出片步骤 |

配套示例：`data.json`（示例数据：ASIL 四个等级）、`vars.json`（栏目包装：`series / episode / tag`）。
该示例已走通实渲（2026-12-24）：拷成 `script/tpl-demo/`（vars 改 03 期）→ edge 配音 42.79s → 成片 42.86s（1080p 16:9 / 9:16），`_source` 脚注已目检；成片见 `outputs/汽车功能安全03_ASIL的四个等级_*.mp4`。

## 模板语法（`scripts/compile.mjs` v5.1）

- front matter 加 `vars: vars.json` / `data: data.json`（路径相对 md 所在目录，找不到再相对项目根）。
- `{{name}}` → 取 vars.json 的 name；`{{data.xxx}}` → 取 data.json（点路径可下钻：`{{data.chart}}`）。
  字符串/数字原样替换，对象/数组序列化成紧凑 JSON（所以 `option={{data.chart}}` 可整段喂给 ChartECharts）。
- `%% each item in data.items` … `%% end`：按数组逐项把块内行展开一遍；块内用 `{{item.xxx}}`、`{{@index}}`（0 起）、`{{@n}}`（1 起）。
  `data.items` 若是对象（字典）则按 key 展开，块内多一个 `{{item.key}}`。数据源为空 / 未定义 / 缺 `%% end` 都直接报错并给出行号。
- 占位符没定义 → 编译报错：`模板变量未定义: {{xxx}}（文件 第 N 行）`，退出码 1。
- 图表脚注：`chart._source` 自动提升为图表右下角的 `source` 脚注（从 option 移除）；也可在 DSL 里显式写 `source=...`。
- 场景 id 只能含字母 / 数字 / 下划线（TTS 用 `scene_<id>.mp3/wav` 命名）；循环里用 `point{{@n}}` 生成 `point1…`。

## 自检（示例数据，开箱可跑）

```bash
cd explainer-video
node scripts/compile.mjs templates/data-lesson/script.template.md out/_tpl/storyboard.json --check
```

## 换一期新片

```bash
cp -r templates/data-lesson script/<栏目>       # 或只拷 3 个文件到已有目录
# 改 data.json（标题/条目/口播/图表）、vars.json（栏目名/期数/角标）
node scripts/compile.mjs script/<栏目>/script.template.md --check          # 先看结构对不对
node scripts/compile.mjs script/<栏目>/script.template.md                  # 写 public/storyboard.json
python scripts/tts.py --voice zh-CN-XiaoxiaoNeural --rate +4% --polish     # 配音 → words/timings
node scripts/compile.mjs script/<栏目>/script.template.md --check          # 实测时间轴回填后再检一次
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/<期>_16x9.mp4 --incremental --concurrency 2
```

`items` 增删几条，`point1…pointN` 场景就自动增删几场——不用手改稿子里的场景结构。
配音后可以把每个条目场里的 `KeywordStamp ... in=0.35` 换成 `on=<关键词>`，让印章卡在念到它的瞬间（改后同场 hit 的 `at=` 按 `in+0.23` 重算）。

**动效音效**（2026-12-30 补，模板已内置 `%% sfx`）：open TitleCard `pop` 0.31；point 场转场 wipe `whoosh` 0.08 + KeywordStamp 落地 `hit` 0.58（in 0.35 + 0.23）；chart 场 zoom-through / 图表开画 `whoosh` 0.12 + 画完 `pop` 5.17（in 0.15 + drawFrames 150/30）；图表场口播短于 5.5s 时请调小 `drawFrames` 并同步改 `at=`。`script/tpl-demo/`（03 期实渲稿）同步补了同款 sfx，**已出的 03 期成片为补前版（无 sfx）**。音色默认指向合成三件 `audio/sfx/*.wav`；想换 CC0 实录音就把 `file=` 改成 `audio/sfx/lib/` 的对应文件（pop→`lib/pop.ogg`、whoosh→`lib/whoosh.ogg`、hit→`lib/hit.ogg`），注意 `lib/hit.ogg` 源文件 RMS 高 ~10 dB，`volume` 要跟着从 0.42 降（cmp-demo 实测：0.24 ≈ 比旧合成版峰高 +2.6 dB / RMS +4.0 dB，仍低于旁白；严格同档 ≈0.14；对照表见 `public/ASSETS.md` §1.1）。
