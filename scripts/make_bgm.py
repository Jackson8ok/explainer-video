#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_bgm.py —— 单独合成一条 BGM bed（不跑 TTS、不碰 public/audio）。

用法:
  python scripts/make_bgm.py --list
  python scripts/make_bgm.py <bed> <seconds> <out.wav>

bed: editorial（默认，与 v1–v5 的 bgm.wav 逐字节一致）/ minimal / cyber / warm，定义见 scripts/bgm_synth.py。
成片走 make_sample.py 时用环境变量 BGM_BED 选 bed（默认 editorial）。

示例:
  python scripts/make_bgm.py minimal 27.5 out/minimal_bgm.wav
  BGM_BED=cyber python scripts/make_sample.py script/v3-showcase.md
"""
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
from bgm_synth import BEDS, synth_bgm  # noqa: E402

USAGE = "用法: python scripts/make_bgm.py --list | <bed> <seconds> <out.wav>"


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__.strip())
        return 0 if argv else 2
    if argv[0] == "--list":
        for name, meta in BEDS.items():
            print("%-10s %s" % (name, meta["desc"]))
        return 0
    if len(argv) != 3:
        print(USAGE, file=sys.stderr)
        return 2
    bed, sec_s, out = argv
    if bed not in BEDS:
        print("未知 bed: %s（可选: %s）" % (bed, ", ".join(BEDS)), file=sys.stderr)
        return 2
    try:
        sec = float(sec_s)
    except ValueError:
        print("seconds 必须是数字: %r" % sec_s, file=sys.stderr)
        return 2
    if not (0.1 <= sec <= 3600):
        print("seconds 需在 0.1–3600 之间: %r" % sec_s, file=sys.stderr)
        return 2
    out_abs = os.path.abspath(out)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    synth_bgm(sec, out_abs, bed=bed)
    print("[bgm] bed=%s %.2fs → %s (%.1f KB)" % (bed, sec, out, os.path.getsize(out_abs) / 1024.0))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
