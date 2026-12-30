#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
统一配音入口 (v4.3): 选引擎 → 转调对应脚本；其余参数原样透传。

用法 (在 explainer-video 目录下):
  python scripts/tts.py                                    # 默认 edge 引擎 (= make_audio_edge.py 的默认参数)
  python scripts/tts.py --engine edge --voice zh-CN-YunxiNeural --rate +6% --polish
  python scripts/tts.py --engine sapi script/v3-showcase.md   # 离线兜底 (Windows SAPI, 参数透传给 make_sample.py)
  python scripts/tts.py --list                             # 看引擎清单与状态
  TTS_ENGINE=sapi python scripts/tts.py                    # 也可用环境变量指定默认引擎

引擎契约 (新引擎照此接入即可):
  读  public/storyboard.json 里各场景的 narration → 写出
    public/audio/narration.wav  整条旁白 (按 LEAD 0.15s / 场景间隔 0.45s / 片尾 1.0s 拼接)
    public/audio/words.json     词级时间戳 [{word, start, end}, ...] (秒, 绝对时间)
    public/audio/timings.json   [{id, start, dur}, ...] (秒, 绝对时间)
  跑完必须重新编译: node scripts/compile.mjs <稿件> public/storyboard.json --check

  · edge     ✅ 已接入 → scripts/make_audio_edge.py (edge-tts 神经语音; 需联网, 支持 --proxy)
  · sapi     ✅ 已接入 → scripts/make_sample.py    (Windows 自带语音; 离线兜底; 同时生成 bgm/sfx)
  · azure    ⛔ 未接入 (Azure 官方语音服务: 音色名与 edge 相同, 商用请走官方; 配 AZURE_SPEECH_KEY / REGION)
  · volc     ⛔ 未接入 (火山引擎语音合成: 配 VOLC_APP_ID / VOLC_TOKEN, 返回词级时间戳需开启「字级时间戳」)
  · cosyvoice ⛔ 未接入 (本地 CosyVoice / F5-TTS 等开源模型: 需 GPU, 词级时间戳可用 scripts/align.py 对齐)
"""
import os
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ENGINES = {
    "edge": ("scripts/make_audio_edge.py", "已接入 · edge-tts 神经语音 (推荐, 需联网/代理)"),
    "sapi": ("scripts/make_sample.py", "已接入 · Windows SAPI 离线兜底 (机械音, 含 bgm/sfx)"),
    "azure": (None, "未接入 · Azure 官方语音 (商用同音色; 配 AZURE_SPEECH_KEY/REGION)"),
    "volc": (None, "未接入 · 火山引擎 TTS (配 VOLC_APP_ID/VOLC_TOKEN, 开字级时间戳)"),
    "cosyvoice": (None, "未接入 · 本地开源模型 CosyVoice/F5-TTS (需 GPU, 词级用 align.py)"),
}


def list_engines():
    print("可用引擎 (--engine <name>; 默认 %s, 也可用环境变量 TTS_ENGINE):" % (os.environ.get("TTS_ENGINE") or "edge"))
    for k, (script, desc) in ENGINES.items():
        print("  %-10s %s%s" % (k, desc, "  → " + script if script else ""))


def main(argv):
    if "--list" in argv or "-l" in argv:
        list_engines()
        return 0
    if "-h" in argv or "--help" in argv:
        print(__doc__.strip())
        return 0

    engine = os.environ.get("TTS_ENGINE") or "edge"
    rest = []
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--engine" and i + 1 < len(argv):
            engine = argv[i + 1]
            i += 2
            continue
        if a.startswith("--engine="):
            engine = a.split("=", 1)[1]
            i += 1
            continue
        rest.append(a)
        i += 1
    engine = engine.strip().lower()

    if engine not in ENGINES:
        print("未知引擎: %s" % engine)
        list_engines()
        return 2
    script, _desc = ENGINES[engine]
    if not script:
        print("引擎 %s 尚未接入 (适配层预留)。可选：" % engine)
        print("  · 直接改用 --engine edge (神经语音, 音色与 Azure 官方同名) 或 --engine sapi (离线兜底)")
        print("  · 或自备音频: 覆盖 public/audio/narration.wav + words.json + timings.json 后重新编译")
        print("  · 接入方法见本脚本头部「引擎契约」: 写 scripts/make_audio_%s.py 后登记到 ENGINES" % engine)
        return 2

    target = os.path.join(ROOT, script)
    if not os.path.isfile(target):
        print("找不到引擎脚本: %s" % target)
        return 2
    cmd = [sys.executable, target] + rest
    print("[tts] engine=%s → %s %s" % (engine, script, " ".join(rest)))
    return subprocess.call(cmd, cwd=ROOT)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
