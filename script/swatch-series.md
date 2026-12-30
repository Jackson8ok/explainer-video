---
title: 一份脚本 · 三种视觉语言
fps: 30
style: default
keywords: 风格包
series: {"name":"风格实验课","brand":"风格实验课","issue":"01","ep":"一份脚本 · 三种视觉语言","intro":1.9,"endCard":true,"endTitle":"一份脚本 · 三种视觉语言","endSub":"风格实验课 · 第 01 期 · 下期见","endDur":2.4,"endSfx":"audio/sfx/pop.wav"}
short: 9
---
// ============ 一稿多版样张（v5.2：系列包装 + 短版 + 1:1）============
// 内容 = script/style-swatch.md 同款 5 场（w1–w5），只多了 front matter 的两行：
//   series: {...}   系列化包装（片头标 / 角标 / 章节条 / 进度条 / 片尾题卡）→ SeriesOverlay
//   short: 9        短版目标时长（秒）：首场必留，其余按权重（口播字数 + 30×元素数）贪心塞进 9s
// 用法：
//   node scripts/compile.mjs script/swatch-series.md out/_v52/swatch_series.json --variants --check
//     → 主版 swatch_series.json（18.44s + 片尾 2.4s = 20.84s）
//     → 短版 swatch_series.short.json（w1 + w4 + 片尾 ≈ 9.68s）
//   渲染：把某一份 json 拷成 public/storyboard.json（先备份规范态），
//   主版 --comp ExplainerVideo16x9 / ExplainerVideo1x1，短版 --comp ExplainerVideo16x9，渲完还原。
// 动效音效：每个组件动效配了一声（pop / hit / whoosh，at= 按 in= / drawFrames 算好）；片尾题卡由 series.endSfx 配 pop。
//   w4 图表画完（1.77s）与 NumberHit 落地（1.73s）几乎同时 → 只留 hit。

# w1 | 开场：标题卡 + 关键词印章
%% TitleCard | title=风格样张 | sub=一份脚本 · 三种视觉语言 | tag=STYLE SWATCH | accent=orange | size=0.78 | in=0.15
%% sfx | at=0.17 | file=audio/sfx/pop.wav | volume=0.35
%% KeywordStamp | 风格切换 | sub=同一套组件 | accent=cyan | x=0.5 | y=0.74 | size=0.42 | in=1.5
%% sfx | at=1.73 | file=audio/sfx/hit.wav | volume=0.42
口播: 同一份脚本，三种风格。

# w2 | 名词卡：风格包
%% DefinitionCard | term=风格包 | en=Style Pack | def=把配色、字体、圆角、阴影、字幕和动效偏好写进一份 JSON，渲染时整包切换。 | tags=配色,字体,圆角,字幕,图表 | accent=violet | in=0.15
%% sfx | at=0.17 | file=audio/sfx/pop.wav | volume=0.34
%% sfx | at=0.44 | file=audio/sfx/pop.wav | volume=0.26
口播: 配色字体，都来自风格包。

# w3 | 对比卡：A vs B
%% CompareCard | leftTitle=深空科技 | leftPoints=渐变底,玻璃卡片,柔光 | leftColor=cyan | rightTitle=扁平矢量 | rightPoints=米白底,硬投影,粗描边 | rightColor=orange | in=0.15
%% sfx | at=0.17 | file=audio/sfx/pop.wav | volume=0.36
%% sfx | at=0.57 | file=audio/sfx/pop.wav | volume=0.36
口播: 左右对比，一眼看出差别。

# w4 | 图表：跟着风格走
%% ChartECharts | option={"grid":{"left":80,"right":40,"top":64,"bottom":60},"xAxis":{"type":"category","data":["配色","字体","卡片","字幕","图表"],"axisLabel":{"fontSize":26}},"yAxis":{"type":"value","max":10,"splitNumber":4,"axisLabel":{"fontSize":24}},"series":[{"type":"bar","colorBy":"data","barWidth":"46%","itemStyle":{"borderRadius":[8,8,0,0]},"label":{"show":true,"position":"top","fontSize":22},"data":[8,7,9,6,5]}]} | width=1360 | height=500 | drawFrames=48 | source=示意数据 · 仅用于风格对比 | in=0.15
%% sfx | at=0.17 | file=audio/sfx/whoosh.wav | volume=0.34
%% NumberHit | value=3 | unit=种风格 | accent=cyan | x=0.85 | y=0.17 | size=0.5 | in=1.5
%% sfx | at=1.73 | file=audio/sfx/hit.wav | volume=0.42
口播: 图表与标注，也跟着换。

# w5 | 图标行：要点
%% IconRow | items=统一配色,统一字体,统一动效 | icons=trend,doc,bolt | accent=green | in=0.15
%% sfx | at=0.17 | file=audio/sfx/pop.wav | volume=0.38
%% sfx | at=0.47 | file=audio/sfx/pop.wav | volume=0.32
%% sfx | at=0.77 | file=audio/sfx/pop.wav | volume=0.26
口播: 几个要点，同样统一。
