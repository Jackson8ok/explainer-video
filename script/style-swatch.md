---
title: 风格样张 · Style Swatch
fps: 30
style: default
keywords: 风格包
---
// ============ 风格样张（v5.3 Style Swatch）============
// 用途：同一份脚本、同一套组件，只改 front matter 的 `style:` 一行，
//       看 default / flat-vector / hand-drawn 三种风格包在同一内容上的差别。
// 用法：把下面 style 改成 <id> 后
//       node scripts/compile.mjs script/style-swatch.md
//       node scripts/render.mjs --comp ExplainerVideo16x9 --out out/swatch_<id>_16x9_draft.mp4 --draft --no-loudnorm
// 本稿无配音/无 BGM：时长按字数估算（≈18.4s），字幕走 fallback（按标点断句）。
// 本稿不写 `%% enter`，各场入场转场 = 风格包的 transition.default（default=cut / flat-vector=wipe / hand-drawn=fade）。
// 动效音效：每个组件动效配了一声（TitleCard / DefinitionCard / CompareCard / IconRow 用 pop，KeywordStamp / NumberHit 落地用 hit，
//   ChartECharts 开画用 whoosh）；at= 按元素 in= / drawFrames 算好。w4 图表画完（1.77s）与 NumberHit 落地（1.73s）几乎同时 → 只留 hit。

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
