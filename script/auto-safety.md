---
title: 汽车功能安全基础简介
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: 功能安全, 不合理风险, 安全目标, ASIL, 冗余
---

# s1 | 开场：主持人出镜 → 缩成小窗 + 核心标准 ISO 26262
%% cam | 0=1.02,0,0 | 2.3=1.03,0,0 | 4.3=1.07,-18,-8 | 8.0=1.05,-10,-4 | 11.5=1.12,-40,-16
%% punch | at=10.15 | s=1.08
%% Host | mode=full | to=pip | at=2.35 | pos=br | src=host/host_full.jpg | pipSrc=host/host_pip.jpg | in=0
%% TitleCard | title=汽车功能安全 | sub=1 分钟入门 · ISO 26262 | tag=功能安全基础课 · 01 | accent=orange | align=left | size=0.86 | in=0.25 | out=2.3
%% Image | images/auto-road.jpg | fit=full | kenburns=in | dim=0.72 | caption=智能电动车 · 场景示意 | in=2.35
%% StatPop | value=26262 | label=ISO 26262 · 道路车辆功能安全国际标准 | source=2011 年首版 · 2018 年第二版 · 示例 | accent=orange | in=2.7
%% Callout | style=ring | on=二六二六二 | x=0.30 | y=0.34 | w=0.40 | h=0.23 | accent=orange
%% sfx | at=2.35 | file=audio/sfx/whoosh.wav | volume=0.42
%% sfx | at=2.7 | file=audio/sfx/pop.wav | volume=0.45
%% sfx | at=10.15 | file=audio/sfx/pop.wav | volume=0.35
口播: 车越来越聪明,可电子系统一旦出故障,谁来兜底?这期聊聊汽车功能安全,和它的核心标准 ISO 二六二六二。

# s2 | 定义：一句话说清什么是功能安全
%% enter | zoom-through | dur=0.55
%% cam | 0=1.02,0,0 | 3.4=1.06,-14,-6 | 4.8=1.03,0,0 | 7.2=1.10,-30,-12
%% punch | at=5.9 | s=1.07
%% Image | images/auto-ecu.jpg | fit=full | kenburns=in | dim=0.68 | caption=整车电子电气架构 · 场景示意 | in=0.12
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% DefinitionCard | term=功能安全 | en=Functional Safety | def=不存在由电子电气系统故障引发的不合理风险 | tags=ISO 26262,覆盖全生命周期 | accent=cyan | on=不存在
%% sfx | at=2.16 | file=audio/sfx/pop.wav | volume=0.4
%% sfx | at=5.9 | file=audio/sfx/pop.wav | volume=0.35
口播: 什么是功能安全?就是不存在由电子电气系统故障引发的不合理风险。

# s3 | 为什么难：上百个电控单元环环相扣
%% enter | wipe | dur=0.6
%% cam | 0=1.04,0,0 | 3.8=1.06,-14,-4 | 5.2=1.09,-28,-10 | 6.5=1.05,-10,0 | 8.0=1.10,-34,-12 | 11.0=1.0,0,0
%% punch | at=7.95 | s=1.08
%% Image | images/auto-sensors.jpg | fit=full | kenburns=left | dim=0.62 | caption=感知 · 决策 · 执行 · 场景示意 | in=0.12
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% IconRow | items=感知,决策,执行 | icons=globe,chip,bolt | accent=cyan | on=感知
%% sfx | at=0.1 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=3.78 | file=audio/sfx/pop.wav | volume=0.4
%% sfx | at=7.95 | file=audio/sfx/hit.wav | volume=0.32
口播: 现在的车装着上百个电控单元,感知、决策、执行环环相扣。任何一环失效,都可能把车带向危险。

# s4 | 怎么防：ASIL 四级 + 典型部件
%% layout: row
%% enter | slide-over | dur=0.5
%% cam | 0=1.02,0,0 | 5.0=1.05,-12,-4 | 8.45=1.09,-26,-8 | 9.6=1.04,-6,0 | 12.2=1.08,-20,-6 | 14.8=1.0,0,0
%% punch | at=8.45 | s=1.07
%% Image | images/auto-proving.jpg | fit=full | kenburns=in | dim=0.74 | caption=高附着力试验场 · 场景示意 | in=0.1
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% ChartECharts | option={"backgroundColor":"transparent","title":{"text":"ASIL：四个安全完整性等级","subtext":"由危害分析（HARA）评出 · D 级要求最严","left":16,"top":4,"textStyle":{"color":"#f2f7fa","fontSize":32,"fontWeight":700},"subtextStyle":{"color":"#9fb3c8","fontSize":22}},"grid":{"left":132,"right":70,"top":112,"bottom":18},"xAxis":{"type":"value","max":4.5,"show":false},"yAxis":{"type":"category","data":["ASIL A","ASIL B","ASIL C","ASIL D"],"axisLine":{"show":false},"axisTick":{"show":false},"axisLabel":{"color":"#dbe7f3","fontSize":26,"fontWeight":700,"margin":16}},"series":[{"type":"bar","data":[1,2,3,4],"barWidth":42,"showBackground":true,"backgroundStyle":{"color":"rgba(255,255,255,0.06)","borderRadius":[0,12,12,0]},"itemStyle":{"borderRadius":[0,12,12,0],"color":{"type":"linear","x":0,"y":0,"x2":1,"y2":0,"colorStops":[{"offset":0,"color":"#2f88a3"},{"offset":1,"color":"#ff9f45"}]}},"label":{"show":false}}]} | width=1480 | height=560 | drawFrames=160 | in=0.15 | out=9.25
%% PhotoCard | images/auto-crash-test.jpg | caption=碰撞测试 · 场景示意 | source=示例配图 | rotate=-2.5 | in=9.5
%% QuoteCard | 转向、制动、安全气囊，通常按 ASIL D 开发 | who=行业常见做法 | accent=orange | in=9.8
%% sfx | at=0.15 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=8.45 | file=audio/sfx/pop.wav | volume=0.4
%% sfx | at=9.3 | file=audio/sfx/whoosh.wav | volume=0.42
%% sfx | at=9.8 | file=audio/sfx/pop.wav | volume=0.5
口播: 怎么防?按严重度、暴露概率、可控性,评出 ASIL 等级:A 到 D 四级,D 级最高。转向、制动、安全气囊,通常都按 D 级开发。

# s5 | 收尾：出了故障，也不失控
%% enter | flash | dur=0.45
%% cam | 0=1.05,0,4 | 4.2=1.01,0,0 | 10.6=1.0,0,0
%% punch | at=3.95 | s=1.06
%% punch | at=9.6 | s=1.05
%% Image | images/auto-road.jpg | fit=full | kenburns=out | dim=0.7 | in=0.05
%% Host | mode=pip | pos=bl | src=host/host_pip.jpg | in=0.2
%% TitleCard | title=出了故障，也不失控 | sub=汽车功能安全 · 下期见 | accent=orange | size=0.9 | on=而是
%% sfx | at=0.05 | file=audio/sfx/hit.wav | volume=0.45
%% sfx | at=3.95 | file=audio/sfx/pop.wav | volume=0.4
%% sfx | at=9.6 | file=audio/sfx/pop.wav | volume=0.3
口播: 一句话:功能安全不是保证永不出错,而是定下安全目标,靠冗余和监控,让车出了故障也不失控。
