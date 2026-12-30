---
title: ASIL 是怎么评出来的
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: ASIL, HARA, 严重度, 暴露概率, 可控性, 冗余
---

# s1 | 开场：ASIL 等级怎么评？引出 HARA
%% cam | 0=1.02,0,0 | 2.3=1.03,0,0 | 4.4=1.07,-16,-6 | 6.4=1.05,-8,-4 | 8.9=1.12,-36,-14
%% Host | mode=full | to=pip | at=2.35 | pos=br | src=host/host_full.jpg | pipSrc=host/host_pip.jpg | in=0
%% TitleCard | title=ASIL 是怎么评出来的 | sub=HARA 三问 · 功能安全基础课 02 | tag=汽车功能安全 · 02 | accent=orange | align=left | size=0.8 | in=0.25 | out=2.3
%% BRoll | clips/broll-road.mp4 | kenburns=in | dim=0.72 | caption=行驶场景 · 示例空镜 | in=2.35
%% KeywordStamp | HARA | sub=危害分析与风险评估 | accent=orange | x=0.5 | y=0.44 | on=HARA
%% sfx | at=2.35 | file=audio/sfx/whoosh.wav | volume=0.42
%% sfx | at=7.58 | file=audio/sfx/hit.wav | volume=0.42
口播: 上期说到,ASIL 分 A 到 D 四级。那这个等级到底怎么评出来?靠的是一套叫 HARA 的方法。

# s2 | 三问：严重度 · 暴露概率 · 可控性
%% enter | zoom-through | dur=0.55
%% cam | 0=1.02,0,0 | 2.9=1.05,-12,-5 | 4.6=1.03,0,0 | 7.4=1.07,-20,-8 | 9.9=1.05,-8,0
%% Image | images/auto-ecu.jpg | fit=full | kenburns=in | dim=0.68 | caption=整车电子电气架构 · 场景示意 | in=0.12
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% NumberHit | 3 | label=个问题 · 定出 ASIL 等级 | accent=cyan | size=1 | x=0.5 | y=0.42 | on=三个 | out=2.85
%% KeywordStamp | 严重度 | x=0.24 | y=0.34 | size=0.72 | accent=cyan | rotate=-3 | on=严重度
%% KeywordStamp | 暴露概率 | x=0.74 | y=0.48 | size=0.72 | accent=violet | rotate=2 | on=暴露概率
%% KeywordStamp | 可控性 | x=0.30 | y=0.62 | size=0.72 | accent=orange | rotate=-2 | on=可控性
%% sfx | at=0.45 | file=audio/sfx/hit.wav | volume=0.38
%% sfx | at=2.97 | file=audio/sfx/pop.wav | volume=0.42
%% sfx | at=6.10 | file=audio/sfx/pop.wav | volume=0.42
%% sfx | at=9.02 | file=audio/sfx/pop.wav | volume=0.42
口播: 它只问三个问题:后果有多严重,叫严重度;场景出现得有多频繁,叫暴露概率;驾驶员能不能救回来,叫可控性。

# s3 | 查表：三维打分 → ASIL 等级
%% enter | wipe | dur=0.6
%% cam | 0=1.03,0,0 | 2.9=1.04,-8,-4 | 5.6=1.06,-14,-6 | 8.9=1.0,0,0
%% punch | at=8.75 | s=1.045
%% Image | images/auto-proving.jpg | fit=full | kenburns=in | dim=0.76 | caption=高附着力试验场 · 场景示意 | in=0.1
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% WebShot | images/hara-table.jpg | url=standards.example.org/iso-26262/hara-table | caption=HARA 评分表 · 示例（可控性 C3） | source=示例表 | width=1100 | hl=0.759,0.30,0.197,0.21 | accent=orange | on=查
%% Magnifier | images/hara-table.jpg | fx=0.855 | fy=0.401 | ar=1.6 | x=0.75 | y=0.43 | r=0.10 | zoom=1.6 | label=ASIL D | accent=orange | on=D
%% sfx | at=0.1 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=1.82 | file=audio/sfx/pop.wav | volume=0.45
%% sfx | at=7.73 | file=audio/sfx/pop.wav | volume=0.42
口播: 三个维度各自打分,再查一张表,就能定出 ASIL 等级。分数越高,要求越严,D 级一点都不能含糊。

# s4 | 收尾：等级越高，要求越狠
%% enter | flash | dur=0.45
%% cam | 0=1.05,0,4 | 3.4=1.01,0,0 | 6.9=1.0,0,0
%% punch | at=3.9 | s=1.06
%% punch | at=5.88 | s=1.04
%% Image | images/auto-fog.jpg | fit=full | kenburns=out | dim=0.6 | in=0.05
%% Host | mode=pip | pos=bl | src=host/host_pip.jpg | in=0.2
%% TitleCard | title=等级越高，要求越狠 | sub=汽车功能安全 · 下期见 | accent=orange | size=0.9 | on=等级越高
%% sfx | at=0.05 | file=audio/sfx/hit.wav | volume=0.45
%% sfx | at=3.9 | file=audio/sfx/pop.wav | volume=0.4
%% sfx | at=5.88 | file=audio/sfx/pop.wav | volume=0.3
口播: 一句话:等级越高,冗余和验证就得越狠;守住这条底线,才叫功能安全。
