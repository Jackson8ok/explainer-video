---
title: 为什么要做汽车功能安全
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: 功能安全, 电控单元, 失效, 安全目标, 冗余, 降级
series: {"name":"汽车功能安全基础课","brand":"汽车功能安全","issue":"04","ep":"为什么要做汽车功能安全","intro":2.2,"endCard":true,"endTitle":"为什么要做汽车功能安全","endSub":"汽车功能安全基础课 · 第 04 期 · 下期见","endDur":2.4}
---
// ============ 04 期《为什么要做汽车功能安全》（2026-12-25）============
// v5.2 系列包装实装：front matter series: → 片头标 / 右上角标 / 左上章节条 / 顶部进度条 / 片尾题卡。
// 流程：compile（估时长）→ edge 配音（scripts/tts.py）→ compile --check（按实测时间回填 on= 并校时）
//       → render 16:9 / 9:16（1080p）+ 草稿；--variants --short 18 另出短版；--comp ExplainerVideo1x1 方版。
// 注意：配音会覆盖 public/audio，跑前备份、跑完还原 v3-showcase 规范态。
// 片尾题卡(endcard)无口播文本：compile 自动追加；edge 配音脚本自动跳过静音场（不合成、不占时间轴）。
// 写死秒数（punch / sfx at / out / cam 关键帧）按 2026-12-25 edge 实测词级时间对齐。

# why1 | 开场：为什么要做功能安全
%% cam | 0=1.02,0,0 | 2.3=1.03,0,0 | 4.3=1.07,-16,-6 | 6.3=1.05,-8,-4 | 8.5=1.12,-34,-14
%% Host | mode=full | to=pip | at=2.35 | pos=br | src=host/host_full.jpg | pipSrc=host/host_pip.jpg | in=0
%% TitleCard | title=为什么要做汽车功能安全 | sub=上亿行代码 · 上百个电控单元 | tag=汽车功能安全 · 04 | accent=orange | align=left | size=0.8 | in=0.25 | out=2.25
%% BRoll | clips/broll-road.mp4 | kenburns=in | dim=0.72 | caption=行驶场景 · 示例空镜 | in=2.35
%% sfx | at=2.35 | file=audio/sfx/whoosh.wav | volume=0.42
口播: 一辆智能汽车，背后是上亿行代码和上百个电控单元。为什么汽车行业，要专门做一套功能安全？

# why2 | 复杂度：上百个电控单元
%% enter | zoom-through | dur=0.55
%% cam | 0=1.02,0,0 | 2.4=1.05,-12,-5 | 3.9=1.03,0,0 | 6.7=1.07,-20,-8 | 10.0=1.09,-26,-12
%% punch | at=6.95 | s=1.05
%% Image | images/auto-ecu.jpg | fit=full | kenburns=in | dim=0.68 | caption=整车电子电气架构 · 场景示意 | in=0.12
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% NumberHit | 100 | unit=+ | label=个电控单元 · 环环相扣 | accent=cyan | size=0.86 | x=0.5 | y=0.4 | on=上百个 | out=3.75
%% IconRow | items=感知,决策,执行 | icons=globe,chip,bolt | accent=cyan | on=感知
%% sfx | at=0.2 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=1.45 | file=audio/sfx/pop.wav | volume=0.42
口播: 先说复杂。上百个电控单元环环相扣：感知、决策、执行，任何一环失效，都可能把车带向危险。

# why3 | 电子失效：突发、系统性
%% enter | wipe | dur=0.6
%% cam | 0=1.03,0,0 | 2.2=1.04,-8,-4 | 4.4=1.06,-14,-6 | 8.2=1.0,0,0
%% punch | at=2.5 | s=1.04
%% punch | at=6.85 | s=1.05
%% Image | images/auto-fog.jpg | fit=full | kenburns=in | dim=0.74 | caption=雨雾天气 · 场景示意 | in=0.1
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% CompareCard | leftTitle=机械失效 | leftPoints=磨损老化,多有先兆,定期更换 | leftColor=cyan | rightTitle=电子失效 | rightPoints=随机突发,系统性缺陷,事后难查 | rightColor=orange | in=0.55
%% sfx | at=0.1 | file=audio/sfx/whoosh.wav | volume=0.35
口播: 更棘手的是，电子失效往往突发、系统性：同一个缺陷，可能藏在每一辆车上，事后很难查出。

# why4 | 代价：把风险管在设计阶段
%% enter | zoom-through | dur=0.55
%% cam | 0=1.03,0,0 | 2.4=1.05,-10,-4 | 4.7=1.07,-18,-8 | 8.6=1.02,0,0
%% punch | at=5.45 | s=1.06
%% Image | images/auto-proving.jpg | fit=full | kenburns=in | dim=0.76 | caption=试验场测试 · 场景示意 | in=0.1
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% PhotoCard | images/auto-crash-test.jpg | caption=碰撞测试 · 场景示意 | source=示例配图 | rotate=-2.5 | in=0.2 | out=5.2
%% KeywordStamp | 设计阶段 | sub=事前预防 · 而不是事后补救 | accent=orange | x=0.5 | y=0.44 | size=0.62 | on=设计阶段
%% sfx | at=0.15 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=5.45 | file=audio/sfx/hit.wav | volume=0.42
口播: 而一旦出事，代价就是生命和召回。所以要把风险管在设计阶段，而不是等出了事再补救。

# why5 | 标准：ISO 26262 与安全目标
%% enter | slide-over | dur=0.5
%% cam | 0=1.02,0,0 | 2.4=1.04,-10,-4 | 5.0=1.06,-16,-6 | 9.2=1.0,0,0
%% punch | at=5.12 | s=1.04
%% Image | images/auto-sensors.jpg | fit=full | kenburns=in | dim=0.72 | caption=传感器探测 · 场景示意 | in=0.1
%% Host | mode=pip | pos=br | src=host/host_pip.jpg | in=0.2
%% StatPop | value=26262 | label=ISO 26262 · 给每个系统定下安全目标 | source=2011 年首版 · 2018 年第二版 · 示例 | accent=orange | in=0.3 | out=4.95
%% IconRow | items=冗余,监控,降级 | icons=shield,alert,trend | accent=green | on=冗余
%% sfx | at=0.1 | file=audio/sfx/whoosh.wav | volume=0.35
%% sfx | at=5.12 | file=audio/sfx/pop.wav | volume=0.4
口播: 于是有了 ISO 二六二六二：给每个系统定下安全目标，再用冗余、监控和降级，把风险压到可接受。

# why6 | 收尾：出了故障，依然可控
%% enter | flash | dur=0.45
%% cam | 0=1.05,0,4 | 3.4=1.01,0,0 | 7.2=1.0,0,0
%% punch | at=3.8 | s=1.06
%% punch | at=5.4 | s=1.05
%% Image | images/auto-road.jpg | fit=full | kenburns=out | dim=0.6 | in=0.05
%% Host | mode=pip | pos=bl | src=host/host_pip.jpg | in=0.2
%% TitleCard | title=出了故障，依然可控 | sub=汽车功能安全基础课 · 04 | accent=orange | size=0.9 | on=可控
%% sfx | at=0.05 | file=audio/sfx/hit.wav | volume=0.45
%% sfx | at=5.4 | file=audio/sfx/pop.wav | volume=0.4
口播: 一句话：功能安全不是保证永不出错，而是出了故障，车依然可控、可预期。
