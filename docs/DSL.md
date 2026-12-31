# DSL 标注稿语法 v2（DSL v2）

> 从 README §3 拆出。相关：[CLI 命令](CLI.md) · [模板](TEMPLATES.md) · [架构与图层](ARCHITECTURE.md)

```markdown
---
title: 信托为什么缩水了          # 仅记录，可任意
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: 信托, 缩水, 通道业务, 资管新规   # 字幕里长期高亮的关键词（橙色加粗）
---

# s1 | 开场：主持人 → 小窗 + 大数字        ← 开一个新场景，| 前是 id，后是显示名
%% cam | 0=1.02,0,0 | 2.3=1.03,0,0 | 4.2=1.07,-18,-8   ← 镜头关键帧：秒=缩放,x,y
%% punch | at=3.84 | s=1.08                 ← 关键词"怼一下"：at 秒处放大到 s 再回弹
%% enter | zoom-through | dur=0.55          ← 本场景入场转场
%% Host | mode=full | to=pip | at=2.35 | pos=br | src=host/host_full.jpg | pipSrc=host/host_pip.jpg
%% TitleCard | title=信托为什么缩水了 | sub=3 分钟看懂一笔大账 | accent=orange | align=left | size=0.86 | in=0.25 | out=2.3
%% Image | images/bg-skyline.jpg | fit=full | kenburns=in | dim=0.72 | caption=城市天际线 · 场景示意 | in=2.35
%% StatPop | value=3.2 | unit=万亿 | label=信托业管理资产规模 · 示例数据 | accent=orange | in=2.7 | out=8.05
%% Callout | style=ring | on=3.2 | x=0.349 | y=0.341 | w=0.294 | h=0.226 | accent=orange | out=8.05
%% sfx | at=2.35 | file=audio/sfx/whoosh.wav | volume=0.42
口播: 信托为什么缩水了?先看一个数字,3.2 万亿。
这是信托业的管理资产规模,比前一年缩水了近一成。
```

规则（实现见 `scripts/compile.mjs` 顶部注释）：

- **front matter**（`---` 包住）：`title / fps / width / height / narration / bgm / bgmVolume / words / keywords`，以及可选的
  `style`（v5.3 风格包）、`series` / `short`（v5.2 一稿多版，见下）。
  `keywords` 用逗号/顿号分隔，驱动字幕里的关键词高亮。
- `# s1 | 开场` 开一个新场景；`%% layout: center`（默认）或 `%% layout: row`（主体横排，窄屏自动改竖排）。
- **`%% cam | t=s,x,y | ...`** 镜头关键帧：`t` 秒处相机缩放 `s`、偏移 `x,y`（1920×1080 设计像素，竖屏按比例缩放）。
  关键帧之间平滑缓动，缺省 `0=1,0,0`。推近幅度建议 1.0~1.12。
- **`%% punch | at=<秒> | s=<缩放>`** 瞬间"怼一下"再弹回（约 0.4s 衰减脉冲），`s` 缺省 1.06，建议 ≤ 1.10。
- **`%% enter | <转场> | dur=<秒>`**（或 `%% transition | ...`）本场景**入场**转场，`cut`（默认）/
  `fade` / `slide-over` / `zoom-through` / `flash` / `wipe`；`dur` 缺省 0.55。
  转场期间上一场景会在背后多停留 `dur` 秒做退场动画（新场景盖在上面进场）。
- **`%% 组件名 | k=v | ...`** 一个画面元素。**第一个不带 `=` 的值是位置参数**：
  `TitleCard→title`、`StatPop→value`、`DefinitionCard→term`、`Image / PhotoCard→src`、`QuoteCard→quote`、
  `KeywordStamp→text`、`NumberHit→value`、`Magnifier / WebShot / BRoll→src`；
  其余一律 `key=value`。
- `in` / `out`：元素入场 / 退场时间，**相对场景起点的秒数**（`in=0` 缺省，`out` 无 = 到场景结束）。
- **`on=<词>`**：等价于"口播念到这个词的时刻入场"。编译时在 `words.json` 拼出的整段口播里找该词，
  优先取落在本场景时间窗内的那次出现，换算成 `in` 并删掉 `on` 字段。适合 `Callout / Spotlight / StatPop / QuoteCard` 卡点。
- 数组字段 `labels / values / tags / leftPoints / rightPoints / points / items / icons` 用逗号（中英文均可）分隔；
  `values` 自动转成数字。
- `%% sfx | at=<秒> | file=<public 下的相对路径> | volume=<0~1>`：场景内音效。
- 其余非空行都是口播文本（可带 `口播:` / `旁白:` / `narration:` 前缀，多行自动拼接）。
- 场景时长优先取 `public/audio/timings.json` 的实测值；没有则按字数估算。
- 每次编译后控制台会打印每个场景的元素清单、转场、镜头/怼点数量与总时长。
- 加 `--suggest-cuts` 会在末尾多打印一张"切点建议"表：逐场景列出句末标点处与 ≥0.28s 停顿处的时间（场景内相对秒），
  直接拿去填 `punch at=` / `sfx at=` / 元素 `in=` / `enter dur=`，不用手翻 `words.json`。
- 加 `--check` 做**编译期静态检查**：缺素材（`public/images|clips|host|audio` 不存在）、`on=` 未命中（error）或多义/回退（warn）、
  `in/out/punch/sfx/cam` 越界、转场 `dur` 超过场景时长、overlay 越界/压字幕带/压主持人小窗/互相重叠（**按组件几何估算**，最终以抽帧目检为准）、
  `WebShot hl` 必须是 4 个 0~1 的数、`ChartECharts option` 必须是合法 JSON。有 error 时退出码 1。
- 加 `--auto-cuts` 把切点（句末标点、或 ≥0.36s 停顿）直接回填成 `punch`（s=1.05）与 `sfx pop`（句末标点处），
  同位置 0.45s 内已有则跳过；每场最多 3 个 punch / 2 个 sfx；回填结果直接写进 storyboard 并打印清单。

## 模板：vars / data / each（v5.1，可选）

给"同一个栏目结构、换数据出新片"用。现有两个栏目模板（都在 `templates/`，各有 `README.md`）：
`data-lesson/`（数据课：图片铺底 + 印章条目 + 一张图，v5.1）与 `compare-lesson/`（对比课：A vs B 怎么选，纯卡片 / 图表，v5.4）。
换稿流程见 [TEMPLATES.md](TEMPLATES.md)。

- front matter 加 `vars: vars.json` 与 `data: data.json`（路径相对 md 所在目录，找不到再相对项目根）。
- **`{{name}}`** 取 `vars.json` 的字段（栏目名 / 期数 / 角标等包装）；**`{{data.xxx}}`** 取 `data.json`
  （点路径下钻：`{{data.chart}}`、`{{data.items.0.name}}`）。字符串 / 数字原样替换，对象 / 数组序列化成紧凑 JSON
  ——所以 `%% ChartECharts | option={{data.chart}}` 可把整段 ECharts option 直接从数据表喂进来。
  占位符可用于正文任意位置（口播、标题、图注、option、分类标签…）以及 front matter 的值（如 `title: {{data.title}}`）。
- **`%% each item in data.items`** … **`%% end`**：循环块按数组逐项展开（块里一般写一整场 `# point{{@n}} | …` 场景）；
  块内可用 `{{item.xxx}}`、`{{@index}}`（0 起）、`{{@n}}`（1 起）。`data.items` 是对象（字典）时按 key 展开，
  块内多一个 `{{item.key}}`；数据源也可直接写逗号列表 `a,b,c`。数组为空 / 未定义 / 缺 `%% end` 直接报错（退出码 1）。
- 占位符未定义 → 编译报错并带行号：`✗ 模板变量未定义: {{xxx}}（foo.md 第 12 行）`。
- 循环里生成的场景 id 只能含字母 / 数字 / 下划线（TTS 用 `scene_<id>.mp3/wav` 命名），如 `point{{@n}}` → `point1…`。
- **图表脚注**：`option` JSON 里带 `_source` 字段时，编译期自动提升为元素 prop `source`（从 option 移除），
  渲染成图表右下角的小字脚注；也可在 DSL 里显式写 `source=...`（优先）。
- 模板注释（`//` 开头的行）要写在第一个 `# ` 场景行**之前**——场景行之后的所有普通行都会并入上一场口播。
- **实渲验证（2026-12-24）**：模板示例（`templates/data-lesson/` 拷成一期，vars 改 03 期）走通 TTS → compile → render 全链路：edge 配音 42.79s（6 场：open 8.54 / p1 6.65 / p2 6.51 / p3 7.56 / p4 6.69 / chart 6.69）→ 成片 42.86s / 1284 帧；1080p 16:9 243.7s、9:16 246.3s（c=2，6 段全 MISS）；`_source` → 右下角 `source` 脚注在两画幅均实渲目检（细节见 [VERIFICATION.md](VERIFICATION.md)）。
- **第二栏目模板 `compare-lesson/`（v5.4，2026-12-28）**：结构固定 7 场 + 片尾——`open`（TitleCard + cam 慢推）→ `%% each side in data.sides` 展开 `side1…sideN`（DefinitionCard）→ `vs`（CompareCard）→ `chart`（ChartECharts，`option={{data.chart}}`，`width=1480 height=560 drawFrames=120`）→ `key`（NumberHit）→ `verdict`（IconRow）→ `series.endCard` 自动追加 `endcard`；`vars.json` 的 `column / episode / tag / style / short` 同时驱动系列包装、风格包与短版；`data.json` 的 `chart` 不写死颜色（`ChartECharts` `themeOption()` 按风格包 token 兜底，v5.4 起含 `title` / `legend` 文字色）。示例数据（`templates/compare-lesson/` 拷成一期，新能源车基础课 01 期《磷酸铁锂 vs 三元锂》）实渲：edge 配音 47.01s → 成片 49.41s / 1483 帧，16:9 / 9:16 / 1:1 三比例草稿 + 预览拼图 `docs/assets/preview-compare-lesson.png`（详见 `templates/compare-lesson/README.md` 与 [VERIFICATION.md](VERIFICATION.md)）。

## 一稿多版：series 系列包装 / short 短版 / 1:1（v5.2，可选）

同一份标注稿出多个版本，front matter 两行（都可不写，不影响老稿）：

```
series: {"name":"风格实验课","brand":"风格实验课","issue":"01","ep":"一份脚本 · 三种视觉语言","intro":1.9,"endCard":true,"endTitle":"…","endSub":"…","endDur":2.4}
short: 9
```

**`series:`**（写一行 JSON，或直接写栏目名字符串）→ 编译归一化后写进 `meta.series`，由 `SeriesOverlay` 画在所有场次之上、字幕之下：
- `name` 栏目名（必填）｜`brand` 角标前缀（缺省 = name）｜`issue` 期号（纯数字/字母自动显示成「第 01 期」，「第…期」原样）｜`ep` 本期标题（片头标副行）
- `intro` 片头标时长秒（`true`→2.2，`false`/缺省→0；`≤0.45s` 时淡入来不及完成，不显示）｜`corner` / `progress` / `chapters` 置 `false` 可单独关掉角标 / 进度条 / 章节条
- `endCard: true` 自动在末尾追加一场 `endcard`（fade 0.35s，TitleCard：`endTitle` 缺省=title，`endSub` 缺省=「栏目名 · 第 N 期」，`endDur` 缺省 2.4、最小 0.8）；片尾场不出章节条
- `endSfx` 片尾题卡入场音效（public 下相对路径，如 `"endSfx":"audio/sfx/lib/confirm.ogg"`；片尾 TitleCard `in=0.1` → 编译成 `sfx:[{at:0.1, file, volume:0.3}]`；省略 = 片尾无 sfx；短版片尾共用同一函数，同样带）
- 章节条文案取场景 `# id | 显示名` 的 `label`（schema 已加 `label` 字段；老稿只有 id 时退化为 id）
- 外观全部走风格包 token：底板 `scrim` + `onMedia` 字、描边 `cardLine`、圆角 `radius.pill/md`、投影 `shadow.chip/card`、进度条 `accent→cyan` 渐变、刻度 `bg1`——深/浅色包都能看

**`short: N`**（或命令行 `--short N`，命令行优先；`--short 20` 单独用 = 只出短版写到 out）：
- 选场：**首场必留**；其余按权重 `口播字数 + 30×元素数` 从大到小贪心塞进 N 秒（`used + dur ≤ N`），再按原顺序重排时间线；首场已超目标则只留首场
- 带旁白时：`ffmpeg` 一次 filter_complex 切片拼接 → `public/audio/_variants/<slug>_short.<ext>`（首片从 0 起，保留片头 lead-in）；`words.json` 按切片过滤 + 重排 → `<slug>_short_words.json`；`meta.variant="short"`、`series.intro=0`（短版不放片头标）
- 没有旁白的稿（如 swatch）：短版不引用音频，直接可渲

**`--variants`**：`compile.mjs in.md out/x.json --variants` → 主版写到 `out/x.json`，短版写到同目录 `x.short.json`（两份都跑 `--check`）；`--variants` 但没给时长会报错；`--short` 不是正数、`series` 不是合法 JSON 也会明确报错。换画幅只是渲染时换 `--comp`（16x9 / 9x16 / 1x1 用同一份 storyboard）。

**实渲（2026-12-25）**：`script/swatch-series.md` → 主版 20.84s / 626 帧（16:9 草稿 md5 `5129f79a…`、1:1 草稿 `d14ba847…`）+ 短版 9.68s / 291 帧（`7ffd8a10…`）；带旁白短版用 `script/v3-showcase.md --variants --short 20`（选 s1+s2 = 19.48s，切片音频 19.475s / 51 词）与 `--short 19`（选 s1+s3 = 19.05s，验证非连续切片的时间戳重排）验证。

**短版实渲（2026-12-30）**：对比课模板示例数据编译出的 `cmp_demo.short.json`（19.192s / 576 帧，open + verdict + 片尾，切片旁白 16.79s / 36 词）三比例草稿实渲 + 音效/旁白差分验证 PASS（见 [VERIFICATION.md](VERIFICATION.md)；预览拼图 `docs/assets/preview-compare-lesson-short.png`，草稿视频见 GitHub Releases）。

## 组件清单（18 个画面组件）

| 类型 | 作用 | 必填 | 可选 |
|---|---|---|---|
| `TitleCard` | 大标题卡（tag / 标题 / 发光横线 / 副标题） | title | sub, tag, accent, align(center/left), size, in, out |
| `StatPop` | 大数字滚动计数 + 单位 + 发光下划线 + 注释 | value(数字) | unit, label, source, decimals, accent, in, out |
| `DefinitionCard` | 名词解释卡（中文术语 + 英文 + 释义 + 标签胶囊） | term, def | en, tags, accent, in, out |
| `ChartLine` | 纯 SVG 折线图：弧长同步描画 + 面积显露 + 数据点逐个弹出 + 重点年份旗标 | labels, values | title, sub, unit, highlight, accent, in, out, drawFrom, drawFrames, hlAt |
| `CompareCard` | 左右对比卡（右卡延迟入场时先占位，不跳动） | leftTitle, leftPoints, rightTitle, rightPoints | leftColor, rightColor, in, out, rightDelay |
| `ChartECharts` | ECharts 任意图表（柱/饼/雷达…），按帧把数据从 0 增长到目标值 | option(单行 JSON) | width, height, source(右下角脚注；option._source 自动提升), in, out, drawFrames |
| `Image` | 场景图：`fit=full` 整屏背景 / `fit=half` 半屏配图；Ken Burns 推拉 | src | fit, kenburns(in/out/left/right), dim, caption, source, kbDur, in, out |
| `PhotoCard` | 拍立得照片卡（白边、微斜、投影） | src | caption, source, rotate, width, in, out |
| `IconRow` | 三枚线性图标 + 文字要点 | items | icons, accent, in, out |
| `QuoteCard` | 金句卡（大引号 + 一句结论 + 出处） | quote | who, role, accent, in, out |
| `Callout` | 标注：`ring` 椭圆圈 / `box` 方框 / `underline` 下划线 / `tag` 带箭头标签 | ring/box/underline: x,y,w,h；tag: text,x,y,tx,ty | style, accent, lw, on, in, out |
| `Spotlight` | 聚光灯：压暗四周、只留指定区域 | x,y,w,h | dim, soft, accent, stroke, on, in, out |
| `Host` | 主持人：`full` 全屏出镜 → `to=pip` 连续缩小飞角；`pip` 角落小窗；`side` 侧栏 | — | mode, to, at, pos(br/bl/tr/tl), src, pipSrc, w, label, in, out |
| `KeywordStamp` | **v3** 关键词"砸屏"：2.2 倍瞬间砸到 1 倍 + 落地衰减抖动 + 倾斜强调色块 + 可选副标胶囊 | text | sub, x, y(0~1 屏幕比例，缺省 .5/.44), size, accent, rotate(度，缺省 -3), on, in, out |
| `NumberHit` | **v3** 关键数字"冲击"：2.4 倍砸下 + 扩散光环 + 抖动 + 可选涨跌箭头；和 StatPop 互补（overlay，可叠任意画面） | value | unit, label, decimals, direction(up/down), accent, x, y, size, on, in, out |
| `Magnifier` | **v3** 局部放大镜（圆形镜片 + 描边 + 玻璃反光 + 手柄）：按源图坐标 (fx,fy) 放大 zoom 倍，可选 label 胶囊 | src | fx, fy(0~1 源图比例), ar(源图 w/h), x, y(镜心屏幕比例), r(半径占屏高比例，缺省 .15), zoom, label, accent, marker, in, out |
| `WebShot` | **v3** 网页 / 截图窗框（浏览器三点 + 地址栏 + 锁 + 内容 + 底部图注），可叠高亮框；走主体排版流 | src | url, caption, source, width(横屏设计像素，缺省 1280), hl(`x,y,w,h` 相对图片 0~1), accent, on, in, out |
| `BRoll` | **v3** 视频空镜：整屏静音 b-roll（OffthreadVideo，cover 裁切）+ Ken Burns 缓推 + 压暗 / 暗角 + 左上图注；垫在背景层 | src | kenburns(in/out/left/right/none), dim(缺省 .6), caption, source, playbackRate, kbDur, in, out |

- `accent / leftColor / rightColor` 取值：`orange | cyan | violet | green | red`（`src/theme.tsx` 的 `accentOf`；配色最终由风格包 token 决定）。
- `Callout / Spotlight` 的 `x,y,w,h` 是 **0~1 的屏幕比例**（相对整帧 1920×1080 设计坐标），
  `tag` 的 `x,y` 是标签胶囊所在位置、`tx,ty` 是箭头指向的目标点。先渲染一张 `remotion still` 来量坐标（词级时间轴直接看 `public/audio/words.json` 的 `startMs/endMs`）。
- `Image / PhotoCard / Host` 的 `src` 是 **public 下的相对路径**，如 `images/bg-skyline.jpg`、`host/host_pip.jpg`
  （不要写 `public/` 前缀，也不要写绝对路径）。
- `IconRow` 的 `icons` 可选用：`bank trend shield lock bolt doc coins alert globe check car chip`（线性图标，描边风格）。
- `ChartECharts` 的 `option=` 后面直接跟一段**单行 JSON**（值里不能有 `|`）；`width` 是横屏设计像素宽（默认 1480，
  竖屏自动取屏宽 86%）。数据图建议先手写/让 LLM 生成 ECharts option JSON 再贴进来。
- **v3 强调组件的用法要点**（完整示例见 `script/v3-showcase.md`）：
  - `KeywordStamp` / `NumberHit` / `Magnifier` 是 overlay，`x,y` 都是 **0~1 屏幕比例**（相对整帧），
    横竖屏通用但观感不同——一屏里摆 2~3 个时建议错开 `x/y` 成阶梯状，避免竖屏互相压住（样例 s2 即如此）。
  - `NumberHit` 的 `value` 是数字时会用 `fmt(value, decimals)` 格式化；`direction=up/down` 会加 ▲/▼ 箭头。
  - `Magnifier` 的 `fx,fy` 是**源图自身**的比例坐标，`ar` 填源图宽高比（如 `hara-table.jpg` 1600×1000 → `ar=1.6`），
    组件内部按"满屏 cover 适配"换算焦点，横竖屏都能对准；`marker=true` 只在底图就是该图且满屏铺开时才好用。
  - `WebShot` 的 `hl` 高亮框和 `Magnifier` 的 `fx,fy` 可以指向同一张图的不同区域（样例 s3：高亮整格 D + 放大镜把人拉近看）。
  - `BRoll` 没有 `loop`：片段比场景短会停在最后一帧，所以空镜素材要 ≥ 场景时长（样例 `clips/broll-road.mp4` 为 12s）。
  - 空镜/表格图这类非 AI 素材可以用脚本确定性生成：`scripts/make_hara_table.py`（PIL 画评分表）、
    `ffmpeg -loop 1 -i 图 -vf zoompan=...`（图片缓推成 mp4，产出后再过 `scripts/normalize_clip.py` 转标准件）。
  - 外来的空镜 / 主持人口播视频先 `python scripts/normalize_clip.py <in> <out>` 转成标准件（h264 / yuv420p / 30fps CFR /
    1s GOP / 无音轨 / faststart），`--check` PASS 后再进 `public/`，并在 `public/ASSETS.md` 登记来源与授权（见 [CLI.md](CLI.md) 与 `public/ASSETS.md`）。
- 时间轴调优参数（`drawFrom / drawFrames / hlAt / rightDelay / kbDur`）单位是**帧**（30fps 下 1 秒 = 30 帧），
  `Host` 的 `at` 是场景内秒数；直接看 `public/audio/words.json` 的词级时间轴来对点。
