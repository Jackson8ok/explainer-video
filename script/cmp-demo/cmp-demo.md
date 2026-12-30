---
title: {{data.title}}
fps: 30
style: {{style}}
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: {{data.keywords}}
series: {"name":"{{column}}","brand":"{{column}}","issue":"{{episode}}","ep":"{{data.title}}","intro":1.9,"endCard":true,"endTitle":"{{data.title}}","endSub":"{{column}} · 第 {{episode}} 期 · 下期见","endDur":2.4,"endSfx":"audio/sfx/lib/confirm.ogg"}
short: {{short}}
vars: vars.json
data: data.json
---
// ============ 对比课模板 · 口播稿（v5.1 模板 + v5.2 系列包装/短版 + v5.3 风格包）============
// 用法：整目录拷到 script/<栏目>/，改 data.json（本期内容）与 vars.json（栏目名/期号/风格包/短版秒数）即可换一期新片。
// 结构固定：open 提问 → %% each side in data.sides（两位选手各一场 DefinitionCard 名词卡）
//          → vs 正面对比（CompareCard）→ chart 数据图表（ChartECharts，chart._source 自动变右下角脚注）
//          → key 关键数字（NumberHit）→ verdict 怎么选（IconRow）→ 片尾题卡（series.endCard 自动追加）。
// 语法：双花括号 name 取 vars.json；data.xxx 取 data.json（对象/数组序列化成紧凑 JSON，可整段喂 option=）；
//       %% each side in data.sides … %% end 按选手数增删场景（场景 id 自动为 side1…sideN，块内 @n 从 1 起）。
// 注意：模板注释行（// 开头）也会跑占位符替换——别在注释里写双花括号占位符示例，写了会被当变量解析；
//       本段必须留在第一个 "# " 场景行之前（场景行之后的 // 行会被当成上一场口播）；
//       场景 id 只能含字母/数字/下划线（TTS 用 scene_<id>.mp3/wav 命名）。
// 视觉：front matter 的 style 行绑风格包 —— vars.json 的 style 改成 flat-vector / hand-drawn / learned-flat / default 即整包换肤；
//       data.json 的 chart / NumberHit 不写死颜色，标题·图例·坐标轴·调色板由 ChartECharts 按风格包 token 兜底。
// 包装：front matter 的 series 行从 vars.json（column / episode）+ data.title 拼出 —— 片头标 / 角标 / 章节条 / 进度条 / 片尾题卡。
// 短版：front matter 的 short 行取自 vars.json 的 short（秒）+ 编译加 --variants → 另存 <名>.short.json（首场必留，其余按权重裁到目标秒数）。
// 图表场：drawFrames=120（4s 画完）—— 图表场口播建议 ≥ 5.5s；口播太短就调小 drawFrames，否则柱子没画完就切场。
// 图表底部图例：data.json 的 legend.bottom 与 grid.bottom 要一起留够（示例 grid.bottom=96），否则图例压住 x 轴标签。
// 配音后可选：把 verdict 场 IconRow 的 in=0.15 改成 on=<关键词>，让要点卡在念到它的那一刻。
// 动效音效（%% sfx）：每个动效都配了一声 —— 音色取 public/audio/sfx/lib/ 的 CC0 实录音（来源登记见 public/ASSETS.md）：
//   TitleCard / DefinitionCard（主卡 + 0.27s 后正文各一声，第二声略轻）/ CompareCard（左卡 + 0.4s 后右卡）
//   / IconRow（三项间隔 0.3s 各一声）用 lib/pop.ogg；ChartECharts 开画用 lib/whoosh.ogg、画完（in+drawFrames/30）用 lib/pop.ogg；
//   NumberHit 落地（in+0.24s）用 lib/hit.ogg（源文件 RMS 高 ~10dB，所以 volume 0.24 而非 0.42）；片尾题卡用 series 的 endSfx（lib/confirm.ogg）。
//   at= 是按对应 in= / drawFrames= 算好的常量，改了那些值请同步改 at=（例：in 0.15→0.3，则 at 0.17→0.32）；音量 0.24–0.38 低于旁白，嫌吵可整体乘 0.7。

# open | 开场：抛出本期问题
%% cam | 0=1.02,0,0 | 2.4=1.03,0,0 | 4.0=1.06,-12,-4
%% TitleCard | title={{data.title}} | sub={{data.subtitle}} | tag={{tag}} | accent=orange | size=0.78 | in=0.3
%% sfx | at=0.31 | file=audio/sfx/lib/pop.ogg | volume=0.35
口播: {{data.opening}}

%% each side in data.sides
# side{{@n}} | {{side.name}} · {{side.en}}
%% DefinitionCard | term={{side.name}} | en={{side.en}} | def={{side.def}} | tags={{side.tags}} | accent={{side.accent}} | in=0.15
%% sfx | at=0.17 | file=audio/sfx/lib/pop.ogg | volume=0.34
%% sfx | at=0.44 | file=audio/sfx/lib/pop.ogg | volume=0.26
口播: {{side.narration}}
%% end

# vs | 正面对比：A vs B
%% CompareCard | leftTitle={{data.compare.leftTitle}} | leftPoints={{data.compare.leftPoints}} | leftColor={{data.compare.leftColor}} | rightTitle={{data.compare.rightTitle}} | rightPoints={{data.compare.rightPoints}} | rightColor={{data.compare.rightColor}} | in=0.15
%% sfx | at=0.17 | file=audio/sfx/lib/pop.ogg | volume=0.36
%% sfx | at=0.57 | file=audio/sfx/lib/pop.ogg | volume=0.36
口播: {{data.compare.narration}}

# chart | 数据说话：多维度对比
%% ChartECharts | option={{data.chart}} | width=1480 | height=560 | drawFrames=120 | in=0.15
%% sfx | at=0.17 | file=audio/sfx/lib/whoosh.ogg | volume=0.34
%% sfx | at=4.17 | file=audio/sfx/lib/pop.ogg | volume=0.26
口播: {{data.chartNarration}}

# key | 关键数字
%% NumberHit | value={{data.highlight.value}} | unit={{data.highlight.unit}} | label={{data.highlight.label}} | accent={{data.highlight.accent}} | size=0.9 | in=0.3
%% sfx | at=0.53 | file=audio/sfx/lib/hit.ogg | volume=0.24
口播: {{data.highlight.narration}}

# verdict | 怎么选：三条建议
%% IconRow | items={{data.verdict.items}} | icons={{data.verdict.icons}} | accent={{data.verdict.accent}} | in=0.15
%% sfx | at=0.17 | file=audio/sfx/lib/pop.ogg | volume=0.38
%% sfx | at=0.47 | file=audio/sfx/lib/pop.ogg | volume=0.32
%% sfx | at=0.77 | file=audio/sfx/lib/pop.ogg | volume=0.26
口播: {{data.verdict.narration}}
