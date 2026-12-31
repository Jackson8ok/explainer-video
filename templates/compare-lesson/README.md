# 对比课模板（v5.1 模板 × v5.2 系列包装/短版 × v5.3 风格包：换一份 data.json，出一期「A vs B 怎么选」）

第二个栏目模板（第一个是 `templates/data-lesson/` 数据课）。数据课是「图片 + 印章 + 一张图」的条目罗列型；
对比课是**纯卡片 / 图表**的「两位选手 + 正面对比 + 示意评分 + 关键数字 + 怎么选」型，不依赖场景图。

模板三件套：

| 件 | 文件 | 作用 |
|----|------|------|
| 口播稿模板 | `script.template.md` | DSL 标注稿 + `{{占位符}}` + `%% each` 循环；7 场结构（+ 片尾自动追加）固定在稿里 |
| 数据表 schema | `data.schema.json` | `data.json` 的字段说明（draft-07 JSON Schema） |
| 素材清单 | `assets-checklist.md` | 换一期时逐项过一遍的素材 / 授权 / 出片步骤 |

配套示例：`data.json`（示例：磷酸铁锂 vs 三元锂，图表为**示意评分**）、`vars.json`（栏目包装：`column / episode / tag / style / short`）。

## 一期片的结构（模板固定，换数据只改内容）

| 场 | id | 组件 | 来源字段 |
|----|----|------|----------|
| 开场提问 | `open` | TitleCard（+ cam 慢推） | `data.title / subtitle` + `vars.tag` |
| 选手名词卡 × N | `side1…sideN`（`%% each side in data.sides`） | DefinitionCard | `data.sides[]`（name / en / def / tags / accent / narration） |
| 正面对比 | `vs` | CompareCard | `data.compare`（leftTitle / leftPoints / leftColor / rightTitle / rightPoints / rightColor / narration） |
| 数据图表 | `chart` | ChartECharts | `data.chart`（ECharts option，`_source` → 脚注）+ `chartNarration` |
| 关键数字 | `key` | NumberHit | `data.highlight`（value / unit / label / accent / narration） |
| 怎么选 | `verdict` | IconRow | `data.verdict`（items / icons / accent / narration） |
| 片尾题卡 | `endcard` | TitleCard（compiler 自动追加） | `series.endCard`（由 `vars.column / episode` + `data.title` 拼出） |

`data.sides` 增删一条，`side1…sideN` 场景自动增删；`%% each` 块内的 `{{@n}}` 从 1 起。

## 本模板绑定的三个「data 驱动」开关

- **风格包（v5.3）**：front matter `style: {{style}}` ← `vars.json` 的 `style`。
  改成 `flat-vector`（米白扁平 / 示例默认）、`hand-drawn`（纸感手绘）、`learned-flat`（暖米平涂）或 `default`（深空科技）即整包换肤（转场也跟包走）。
  `data.json` 的 `chart` / `NumberHit` **不写死颜色**：标题 / 副标题 / 图例 / 坐标轴 / 调色板由 `ChartECharts` 按风格包 token 兜底（v5.3 起 `themeOption` 也管 `title` / `legend` 文字色，之前只有坐标轴）。
- **系列包装（v5.2）**：front matter `series:` 一行 JSON，用 `{{column}} / {{episode}} / {{data.title}}` 占位符拼出——
  片头标（intro 1.9s）/ 角标 / 章节条（01 开场、02/03 选手、04 对比、05 图表… 取场景序号）/ 进度条 / 片尾题卡（endCard + endDur 2.4s + `"endSfx":"audio/sfx/lib/confirm.ogg"` 片尾入场音效，`compile.mjs` 编成片尾场 `sfx:[{at:0.1,file,volume:0.3}]`）。
  不想要片尾题卡就把 `series:` 里的 `"endCard":true` 改 `false`；整行删掉则无系列包装。
- **短版（v5.2）**：front matter `short: {{short}}` ← `vars.json` 的 `short`（秒）。
  `--variants` 一次编译出「主版 + 短版」（`*.short.json`）；短版首场必留，其余按权重（口播字数 + 30×元素数）裁到目标秒数并切片旁白音频。

## 模板语法（`scripts/compile.mjs` v5.1，与数据课相同）

- front matter 加 `vars: vars.json` / `data: data.json`（路径相对 md 所在目录，找不到再相对项目根）。
- `{{name}}` → 取 vars.json 的 name；`{{data.xxx}}` → 取 data.json（点路径可下钻：`{{data.compare.leftTitle}}`、`{{data.chart}}`）。
  字符串 / 数字原样替换，对象 / 数组序列化成紧凑 JSON（所以 `option={{data.chart}}` 可整段喂给 ChartECharts）。
  front matter 里的字符串值也会跑占位符替换（`title` / `keywords` / `style` / `series` / `short` 都可以写 `{{…}}`）。
- `%% each side in data.sides` … `%% end`：按数组逐项把块内行展开一遍；块内用 `{{side.xxx}}`、`{{@index}}`（0 起）、`{{@n}}`（1 起）。
- **数组型元素参数**（`tags` / `leftPoints` / `rightPoints` / `items` / `icons`）在 data.json 里写**分隔符字符串**（`,` `，` `、` 都行），不要写 JSON 数组——DSL 按分隔符切。
- 占位符没定义 → 编译报错 `模板变量未定义: {{xxx}}（文件 第 N 行）`，退出码 1。所以 `vars.json` 里 `style` / `short` / `column` / `episode` / `tag` 五个键缺一不可（除非同步删掉 front matter 里对应行）。
- 图表脚注：`chart._source` 自动提升为图表右下角的 `source` 脚注（从 option 移除）；也可在 DSL 里显式写 `source=...`。

## 动效音效（`%% sfx`，2026-12-30 补）

模板里**每个组件动效都配了一声**（全部写在场景行之后，`at=` 是按元素 `in=` / `drawFrames` 按帧算好的常量，30fps；音色用 `public/audio/sfx/lib/` 的 **CC0 实录音库**）：

| 场 | 组件 | 动效 | sfx | `at=` 怎么来的 | volume |
|----|------|------|-----|---------------|--------|
| open | TitleCard | 整卡弹入 | `lib/pop.ogg` | `in=0.3` → 0.31 | 0.35 |
| side1 / side2 | DefinitionCard | 主卡弹入 | `lib/pop.ogg` | `in=0.15` → 0.17 | 0.34 |
| side1 / side2 | DefinitionCard | 正文 / 标签 +8 帧（0.267s）弹入 | `lib/pop.ogg`（略轻） | 0.17 + 8/30 → 0.44 | 0.26 |
| vs | CompareCard | 左卡弹入 | `lib/pop.ogg` | `in=0.15` → 0.17 | 0.36 |
| vs | CompareCard | 右卡（rightDelay 12 帧 = 0.4s）弹入 | `lib/pop.ogg` | 0.17 + 12/30 → 0.57 | 0.36 |
| chart | ChartECharts | 图表开画（柱子长出来） | `lib/whoosh.ogg` | `in=0.15` → 0.17 | 0.34 |
| chart | ChartECharts | 画完（drawFrames=120 = 4.0s） | `lib/pop.ogg` | (5+120)/30 → 4.17 | 0.26 |
| key | NumberHit | 数字砸下来（ring 扩散） | `lib/hit.ogg` | `in=0.3` + 0.24s（7 帧）→ 0.53 | 0.24 |
| verdict | IconRow | 三项依次弹入（间隔 9 帧 = 0.3s） | `lib/pop.ogg` ×3 | 0.17 / 0.47 / 0.77 | 0.38 / 0.32 / 0.26 |
| endcard | TitleCard | 片尾题卡入场（`in=0.1`） | `lib/confirm.ogg` | `series.endSfx` → 编译成 `at=0.1` | 0.30 |

- `at=` 与动效是**帧级对齐**的：改了 `in=` / `drawFrames=` / `rightDelay`，请同步改同场的 `at=`（例：`in 0.15→0.3` 则 `0.17→0.32`）。
- 音量 0.24–0.38 都低于旁白（旁白 −16 LUFS 档），嫌吵可整体乘 0.7。换音色前先看 `ASSETS.md` §1.1 的 RMS 列，按「RMS + 20·log10(volume)」粗对齐，再实渲复测。**对旧合成版的实测**（起音对齐 0.15s 窗，见 `verify_sfx_lib.py`）：pop 9 声 峰 −0.8 dB / RMS −2.6 dB ≈ 同档；whoosh 0.34 总能量持平（0.6s 窗 −0.4 dB）但包络前重后轻（起音 +7.0 dB、峰 +3.2 dB）；**`lib/hit.ogg` 源 RMS 比合成 hit 高 ~9.6 dB，volume 0.42→0.24 后仍比旧版峰高 +2.6 dB / RMS +4.0 dB**（仍低于旁白 ~7 dB；要严格同档 ≈0.14）；片尾 `confirm.ogg` 0.3 峰 +2.7 dB / 起音 +3.9 dB（0.53s 持续音，片尾无旁白）。真实录音自带衰减尾巴（实测 4 个，−44.6…−47.5 dB，低于主峰 25 dB 以上）。
- 片尾音效走 `series.endSfx`（`compile.mjs` v5.4 新增，短版片尾同样生效），不用手写 `%% sfx`；不写则片尾无声。
- 音色：`public/audio/sfx/lib/` 的 CC0 实录音库（18 件 = 2026-12-30 引入 12 件 + v5.6 foley 6 件；来源 URL / 授权 / RMS 逐件登记在 `public/ASSETS.md` §1.1）。本模板用到 `pop.ogg`（ethernel0 "POP SFX Neutral"）/ `whoosh.ogg`（dave.des）/ `hit.ogg`（peoplearehappy "soft_impact3"）/ `confirm.ogg`（Kenney confirmation_002）；库里另有 pop-soft / pop-in / whoosh-alt / hit-light / bell / tick / click / riser（v5.6 起还有键盘 keyboard / 数据揭晓 data / 提示 blip / 划屏 swipe / 滚动 scroll / 印章 stamp）可换着用。原合成三件 `public/audio/sfx/*.wav` 保留兜底（其余样张脚本仍指向它们）。
- **验证方式**（`python out/_cmp01/verify_sfx_lib.py <new.mp4> <synth.mp4> <presfx.mp4> [tag]`，三画幅结果留档 `out/_cmp01/verify_sfx_lib_results.txt`）：三方解码 `lib 轨 = new − 无 sfx 基线`、`synth 轨 = 旧合成 − 无 sfx 基线`；lib 轨 20ms 包络（5ms 步进）检出阈上事件 18 个 → 间隔 <0.15s 合并后 **14 个主事件 = 14 条 sfx 全命中**（Δ −0.01…−0.04s，帧对齐；另 4 个是录音自然衰减尾巴 −44.6…−47.5 dB、低于主峰 25 dB 以上），主事件窗外 |lib| 最大 −43.1 dB（同样是尾巴；旧合成版是逐样本 0）；逐事件给 lib vs synth 的 20ms 包络峰与起音对齐 0.15s 窗 RMS。**不能用标称 `at=` 对齐窗口**——帧取整使实际起音早 15–30ms，短促 pop 会被窗口漏掉、误报 −17 dB。

## 自检（示例数据，开箱可跑）

```bash
cd explainer-video
node scripts/compile.mjs templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --check
# 示例数据无音频 → 按字数估算：8 场 ≈ 59.56s（open 8.44 / side1 7.96 / side2 7.48 / vs 8.92 / chart 7.72 / key 6.04 / verdict 10.60 / endcard 2.40），0 错 0 警
# 带短版一起检（写 public/audio 没问题，会临时生成 public/audio/_variants/，检完删掉即可）
node scripts/compile.mjs templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --variants --check
```

## 实渲验证（2026-12-28，示例数据 → 新能源车基础课 01 期《磷酸铁锂 vs 三元锂》）

模板四个文件原样拷成 `script/cmp-demo/`（`cmp-demo.md` + `data.json` + `data.schema.json` + `vars.json`）走通「模板 → edge 配音 → 编译 → 三比例草稿」全链路：

- **配音**：`tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish` → 旁白 47.01s / words 114 条（WordBoundary 真词级）；BGM 用 `make_sample.synth_bgm(49.41)` 重铺 49.41s（覆盖片尾题卡）。
- **编译**：`compile --check` 0 错 0 警，8 场 49.41s / 1483 帧（30fps）：open 0.15–7.21 / side1 7.21–13.84 / side2 13.84–19.66 / vs 19.66–27.08 / chart 27.08–32.80（drawFrames=120 → 4s 画完 + 1.57s 停顿）/ key 32.80–37.43 / verdict 37.43–47.01 / endcard 47.01–49.41（`series.endCard` 自动追加）；未写 `%% enter` 的场次取 flat-vector 的 wipe 0.35s，片尾 fade 0.35s。
- **短版（`--variants`，12-28 只编译目检；12-30 已三比例实渲，见下）**：目标 20s → 选 open + verdict + endcard = 19.19s（正文 16.79s）；切片旁白 `public/audio/_variants/cmp_demo_short.wav` 16.79s + 重排词时间戳 36 条。
- **三比例草稿实渲**（`--draft --no-loudnorm`，串行 16:9 → 9:16 → 1:1；9:16 / 1:1 用 `--no-bundle` 复用同一 bundle）：16:9 149s（md5 `38fa49364937ce2e85e28628b36ea1ed`）/ 9:16 137s（`f0afde4e65e2ebde6593aed56a02957a`）/ 1:1 137s（`4cff9daa1fde972d4839661b18b69c52`），各 1483 帧 / 49.41s，960×540 / 540×960 / 540×540。成片与对照拼图在 `outputs/explainer-video_v5.4_对比课模板_*`。
- **2026-12-30 补动效音效（合成音版，已被下行 CC0 版替换）**：模板加 12 条 `%% sfx` + `series.endSfx` → `cmp_demo.json` md5 `511a32aa24988897b2df2e004c3123ed`（时间轴不变 49.41s / 1483 帧，8 场 sfx 数组齐）/ 短版 `cb315e676fd45d8eafdb721f9e9d2ec5`；三比例重渲一次过（16:9 306.8s / 9:16 215.8s / 1:1 195.7s）：16:9 md5 `b6f7016c8ede0b6af177f6bb274d63eb`（2,773,258 B）/ 9:16 `69ccbaa11249256ff4e87f242170b8ee`（2,507,498 B）/ 1:1 `0b692c9139c3c822f04a6bd25c92ed9f`（2,510,476 B）；差分验证 14/14 sfx 事件命中（三画幅一致），无 sfx 窗与旧版逐样本相同；拼图 md5 `302c3dda3bac97b0dd916df05c6884ca`（2,202×1,759，1,108,236 B）。旧（无 sfx）md5 仅作留档：`38fa4936…` / `f0afde4e…` / `4cff9daa…`，快照 `out/_cmp01/_presfx/`；合成音版快照 `out/_cmp01/_prelib/`。
- **2026-12-30 换 CC0 实录音库重渲（当前 outputs 版）**：14 个音位改用 `audio/sfx/lib/` 真实录音（`pop.ogg` ×9 / `whoosh.ogg` / `hit.ogg`（volume 0.42→0.24）/ `series.endSfx` `confirm.ogg`），`at=` 全部不变；`script.template.md` = `script/cmp-demo/cmp-demo.md` 同稿 md5 `03fef4d649c4a51c68289bc97050d306` → `cmp_demo.json` md5 `fbb7740240060e7a2655e66cadd61c0b`（49.41s / 1483 帧）/ 短版 `8f37504a71c4278b50a3749d7a3713d9`（19.19s，`_variants/cmp_demo_short.wav` 16.792s 与旧一致）。三比例草稿重渲一次过（16:9 195s / 9:16 143s / 1:1 145s，串行 `run_renders.sh`，`--draft --no-loudnorm`，9:16 / 1:1 `--no-bundle`）：16:9 md5 `e84c7c268ff32ac00c250cad37f7d303`（2,772,961 B）/ 9:16 `5e5369a1c29bc00c3917bb34787afb0b`（2,507,162 B）/ 1:1 `b5255f0003dd8b28c89be6fc8335b1ab`（2,510,624 B），各 1483 帧 / 49.451s。三方验证三画幅均 PASS（`verify_sfx_lib.py`）：14/14 主事件命中、4 个衰减尾巴并入、三画幅解码音轨逐样本一致（lib 轨样本和 −342.2947）；响度 vs 旧合成版：pop −0.8 dB 峰 / −2.6 dB RMS，whoosh 总能量 −0.4 dB（起音 +7.0 dB），hit +2.6 dB 峰 / +4.0 dB RMS，片尾 confirm +2.7 dB 峰（明细见上「动效音效」）。拼图重出 md5 `8463d80f8ca9faa44c7b7289b8a1f6be`（2,202×1,759，1,108,226 B）；`restore_canonical.py` 还原规范态（audio manifest 30/30 = 18 原音频 + 12 lib，文件列表无多无缺，storyboard `94c92ca6…`）。
- **2026-12-30 晚 短版实渲验证（`cmp_demo.short.json` 19.192s / 576 帧，三比例草稿 + 去 sfx 基线差分）**：短版 = open 0.15–7.21 + verdict 7.21–16.792 + endcard 16.792–19.192（切片旁白 `audio/_variants/cmp_demo_short.wav` 16.792s / 36 词，重排后首词 0.30s、末词 15.68s；`series.intro=0` 无片头标，章节条 01 开场 / 02 怎么选，片尾 2.4s 无旁白仅 bgm + confirm）。`out/_cmp01/run_short_render.sh`：`cp -r out/_cmp01/audio/. public/audio/`（把切片音频和本期 bgm.wav 铺回 public，`public/audio/bgm.wav` 此时是 49.41s 的 cmp-demo 版）→ `cmp_demo.short.json` 拷成 `public/storyboard.json` → 串行 `--draft --no-loudnorm`：16:9 190s md5 `fbdafce388032245e9dd5889838ae82a`（992,601 B）/ 9:16 94s `280853fea635897c50a66689896c6d37`（912,928 B）/ 1:1 107s `7e64a4794ff2fe85090ed40085704937`（912,118 B），各 576 帧 / 19.200s（960×540 / 540×960 / 540×540）→ 换成去 sfx board（`cmp_demo.short.nosfx.json`，`make_short_nosfx.py` 清 5 条 sfx，md5 `1b8c70b3…`）**重新 bundle** 渲 16:9 基线 152s（md5 `c89145b5424969d06692d7c2eca7d245`）→ trap 还原规范态。验证 `out/_cmp01/verify_short.py`（留档 `verify_short_results.txt`）**PASS**：三画幅解码音轨逐样本一致（48k mono 921,600 样本，样本和 −144.8375）；`lib 轨 = 16:9 − 基线` 阈上 6 事件 → 合并 1 个尾巴（8.00s −47.5 dB）→ **5 主事件全命中**：open pop 0.46 / verdict pop 7.38·7.68·7.98 / endcard confirm 16.89（Δ −0.01…−0.03s；包络峰 −19.9 / −19.2 / −20.7 / −22.4 / −17.7 dB）；窗外 |lib| 最大 −46.6 dB（尾巴）；基线各窗 RMS：open 旁白 −19.8 dB、verdict 旁白 −19.2 dB、片尾仅 bgm −34.1 dB、片头留白 −68.5 dB；基线包络 vs 切片旁白包络相关 0.9970 @ lag 0（旁白逐字对齐切片）。拼图 `make_preview_cmp_short.py` → `outputs/explainer-video_v5.4_对比课模板_短版20s_三比例_预览拼图.png`（2,202×1,759，890,820 B，md5 `086ee88b029eb3007579d3063593a4d0`）目检 OK；三支草稿拷 `outputs/explainer-video_v5.4_对比课模板_短版20s_磷酸铁锂vs三元锂_{16x9,9x16,1x1}_草稿.mp4`；`restore_canonical.py` → audio manifest 30/30 ALL OK、storyboard `94c92ca6…`。
- **目检修 1 处排版**：`chart` 底部图例压住 x 轴标签（三画幅都有）→ `data.json` 的 `grid.bottom` 46 → 96（`legend.bottom: 2` 独占底部一行），重渲后图例 / x 轴标签 / `_source` 脚注各就各位（模板注释里也加了提醒）。
- **顺带补的组件兜底**：ECharts 6 的 `title` / `legend` 默认文字色是深灰、不随主题走 → `ChartECharts.tsx` 的 `themeOption()` 增 `mergeTitle` / `mergeLegend`（`chart.text / footnote / tick` 兜底，显式颜色仍优先），不写死颜色的 `data.json` 图表在浅色包上也清晰可读（详见 `styles/README.md`）。

## 换一期新片

```bash
cp -r templates/compare-lesson script/<栏目>        # 或只拷 4 个文件到已有目录
cd script/<栏目> && mv script.template.md <期>.md && cd ../..
# 改 data.json（本期 A/B 对比）、vars.json（栏目名 / 期号 / 风格包 / 短版秒数）
node scripts/compile.mjs script/<栏目>/<期>.md out/_tpl2/storyboard.json --check   # 先看结构对不对
node scripts/compile.mjs script/<栏目>/<期>.md public/storyboard.json              # 写 public/storyboard.json
python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish   # 配音 → words/timings
node scripts/compile.mjs script/<栏目>/<期>.md public/storyboard.json --check      # 实测时间轴回填后再检一次
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/<期>_16x9.mp4 --incremental --concurrency 2
node scripts/render.mjs --comp ExplainerVideo9x16 --out out/<期>_9x16.mp4 --incremental --concurrency 2
```

短版渲染：把 `--variants` 产出的 `*.short.json` 拷成 `public/storyboard.json`，同时确保 `public/audio/_variants/<slug>_short.*`（切片旁白 + 词时间戳）和本期 `bgm.wav` 已在 `public/audio/`，再渲（改过 storyboard 不要用 `--no-bundle`，必须重新 bundle；2026-12-30 已按此法三比例实渲验证，见上）。

## 与数据课模板的区别（选型）

| | `data-lesson/` 数据课 | `compare-lesson/` 对比课 |
|---|---|---|
| 场景 | 图片铺底 + KeywordStamp 印章 × N 条 + 一张图 | 纯卡片：名词卡 × N → CompareCard → 图表 → NumberHit → IconRow |
| 依赖素材 | 每一条要一张场景图（`images/`） | 不需要图（`assets-checklist.md` 全是音频 / 数据项） |
| 系列包装 | 无（v5.1 产物） | `series:` 片头标 / 角标 / 章节条 / 进度条 / 片尾题卡（v5.2） |
| 风格包 | 不绑（默认深色包；chart 颜色写死深色） | `vars.style` 绑包，chart 不写死颜色（v5.3 token 兜底） |
| 短版 | 无 | `vars.short` + `--variants` |
