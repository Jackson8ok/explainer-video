---
title: {{data.title}}
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: {{data.keywords}}
vars: vars.json
data: data.json
---
// ============ 数据课模板 · 口播稿（v5.1）============
// 用法：整目录拷到 script/<你的栏目>/，改 data.json / vars.json 即可换一期新片。
// 语法：双花括号 name 取 vars.json；data.xxx 取 data.json（对象/数组会序列化成 JSON）；
//       %% each item in data.items … %% end 按数组逐项展开场景（块内可用 item.xxx / @index / @n）。
// 注意：本段是模板注释，必须留在第一个 "# " 场景行之前（场景行之后的行会被当成上一场的口播）。
// 场景 id 只能含字母/数字/下划线（TTS 会用它命名 scene_<id>.mp3/wav）。
// 配音后可选：把每个条目场的 KeywordStamp 从 in=0.35 改成 on=<关键词>，让印章卡在念到它的那一刻（改后 hit 的 at 按实际 in+0.23 重算）。
// 动效音效（%% sfx）：TitleCard 用 pop；转场 wipe / zoom-through 与图表开画用 whoosh；KeywordStamp 落地（in+0.23s）用 hit；
//   图表画完（in 0.15 + drawFrames 150/30 = 5.17s）用 pop —— 图表场口播若短于 5.5s，请调小 drawFrames 并同步改 at=。
// 图表脚注：data.json 里 chart._source 会被编译器自动提升为图表右下角的 source 脚注（也可显式写 source=...）。
// 风格包（v5.3，可选）：front matter 加一行 `style: flat-vector`（或 `hand-drawn`）整包切换视觉，不写 = default 深空科技；字段见 styles/README.md。

# open | 开场：抛出本期问题
%% cam | 0=1.02,0,0 | 2.4=1.03,0,0 | 4.0=1.06,-12,-4
%% Image | images/auto-road.jpg | fit=full | kenburns=in | dim=0.72 | caption={{series}} · 场景示意 | in=0.1
%% TitleCard | title={{data.title}} | sub={{data.subtitle}} | tag={{tag}} | accent=orange | align=left | size=0.8 | in=0.3
%% sfx | at=0.31 | file=audio/sfx/pop.wav | volume=0.35
口播: {{data.opening}}

%% each item in data.items
# point{{@n}} | {{item.name}} · {{item.tagline}}
%% enter | wipe | dur=0.5
%% sfx | at=0.08 | file=audio/sfx/whoosh.wav | volume=0.36
%% Image | {{item.image}} | fit=full | kenburns=in | dim=0.74 | caption={{item.caption}} | in=0.1
%% KeywordStamp | {{item.name}} | sub={{item.tagline}} · {{item.note}} | accent=cyan | x=0.5 | y=0.44 | in=0.35
%% sfx | at=0.58 | file=audio/sfx/hit.wav | volume=0.42
口播: {{item.narration}}
%% end

# chart | 数据图表：收个尾
%% enter | zoom-through | dur=0.55
%% ChartECharts | option={{data.chart}} | width=1480 | height=560 | drawFrames=150 | in=0.15
%% sfx | at=0.12 | file=audio/sfx/whoosh.wav | volume=0.36
%% sfx | at=5.17 | file=audio/sfx/pop.wav | volume=0.26
口播: {{data.summary}}
