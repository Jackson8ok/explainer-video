#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
成片 / 旁白响度归一: EBU R128 loudnorm 两遍法 (必要时迭代校正) → 默认 -14 LUFS / 真峰 ≤ -1 dBTP。

用法:
  python scripts/loudnorm.py <in.mp4|in.wav> <out.mp4|out.wav> [--target -14] [--tp -1] [--lra 11]
                             [--audio-bitrate 256k] [--json]

  · 视频输入: 视频流 -c:v copy 不重编码(几乎瞬时), 仅音频过 loudnorm 后重编 AAC 48k 立体声
  · 音频输入: 输出 wav (pcm_s16le 48k)
  · 每一遍: 先测 (print_format=json) → 再带 measured_* 参数应用 (linear=true: 尽量只做静态增益,
    峰值会超 TP 时由 loudnorm 内部转动态限幅) → ebur128 复核; 未达 ±0.25 LU 或真峰超限则最多再迭代 2 遍
  · 滤波器的 TP 目标比 --tp 再低 0.4 dB, 给 AAC 重编码留过冲余量
"""
import argparse
import json
import os
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8")

VIDEO_EXT = (".mp4", ".mov", ".mkv", ".m4v", ".webm")
MAX_PASSES = 3
TOL_LU = 0.25


def run(cmd):
    return subprocess.run(
        cmd, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )


def measure(path, I, TP, LRA):
    """第一遍: 只测不写。返回 loudnorm print_format=json 字典。"""
    p = run(
        [
            "ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
            "-af", "loudnorm=I=%s:TP=%s:LRA=%s:print_format=json" % (I, TP, LRA),
            "-f", "null", "-",
        ]
    )
    txt = p.stderr or ""
    i, j = txt.rfind("{"), txt.rfind("}")
    if i < 0 or j < 0:
        raise RuntimeError("loudnorm 测量失败:\n" + txt[-800:])
    return json.loads(txt[i : j + 1])


def ebur128(path):
    """独立复核: 返回 (integrated LUFS, true peak dBFS)。"""
    p = run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
         "-af", "ebur128=peak=true", "-f", "null", "-"]
    )
    txt = p.stderr or ""
    its = re.findall(r"I:\s*(-?[\d.]+)\s*LUFS", txt)
    pks = re.findall(r"Peak:\s*(-?[\d.]+)\s*dBFS", txt)
    return (float(its[-1]) if its else None, float(pks[-1]) if pks else None)


def apply_once(src, dst, af, video_out, bitrate):
    ext = os.path.splitext(dst)[1].lower()
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src]
    if video_out:
        cmd += ["-map", "0:v:0?", "-map", "0:a:0", "-c:v", "copy"]
        cmd += ["-af", af, "-c:a", "aac", "-b:a", bitrate, "-ar", "48000"]
        if ext in (".mp4", ".mov", ".m4v"):
            cmd += ["-movflags", "+faststart"]
    else:
        cmd += ["-vn", "-af", af, "-ar", "48000", "-c:a", "pcm_s16le"]
    cmd += [dst]
    p = run(cmd)
    if p.returncode != 0:
        raise SystemExit("loudnorm 应用失败:\n" + (p.stderr or "")[-1200:])


def main():
    ap = argparse.ArgumentParser(description="loudnorm 响度归一 (-14 LUFS / -1 dBTP)")
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--target", type=float, default=-14.0, help="目标综合响度 LUFS, 默认 -14")
    ap.add_argument("--tp", type=float, default=-1.0, help="真峰上限 dBTP, 默认 -1")
    ap.add_argument("--lra", type=float, default=11.0, help="响度范围 LRA, 默认 11")
    ap.add_argument("--audio-bitrate", default="256k")
    ap.add_argument("--json", action="store_true", help="只输出 JSON 摘要")
    a = ap.parse_args()

    if not os.path.exists(a.src):
        raise SystemExit("输入不存在: %s" % a.src)
    dst_ext = os.path.splitext(a.dst)[1].lower()
    video_out = dst_ext in VIDEO_EXT
    tp_filter = a.tp - 0.4  # 给 AAC 重编码过冲留余量
    os.makedirs(os.path.dirname(os.path.abspath(a.dst)) or ".", exist_ok=True)
    stem, ext = os.path.splitext(a.dst)

    before_i, before_tp = ebur128(a.src)
    cur = a.src
    after_i = after_tp = None
    passes = 0
    modes = []
    for k in range(1, MAX_PASSES + 1):
        passes = k
        m = measure(cur, a.target, tp_filter, a.lra)
        af = (
            "loudnorm=I=%s:TP=%s:LRA=%s:measured_I=%s:measured_TP=%s:measured_LRA=%s"
            ":measured_thresh=%s:offset=%s:linear=true:print_format=summary"
            % (a.target, tp_filter, a.lra, m["input_i"], m["input_tp"], m["input_lra"],
               m["input_thresh"], m["target_offset"])
        )
        modes.append("linear" if abs(float(m.get("target_offset", 0))) < 12 else "dynamic")
        tmp = "%s.p%d%s" % (stem, k, ext)
        apply_once(cur, tmp, af, video_out, a.audio_bitrate)
        after_i, after_tp = ebur128(tmp)
        ok = (
            after_i is not None
            and abs(after_i - a.target) <= TOL_LU
            and (after_tp is None or after_tp <= a.tp + 0.05)
        )
        cur = tmp
        if ok:
            break
    if os.path.abspath(cur) != os.path.abspath(a.dst):
        os.replace(cur, a.dst)
    # 清理中间 pass 文件
    for k in range(1, MAX_PASSES + 1):
        f = "%s.p%d%s" % (stem, k, ext)
        if os.path.exists(f):
            os.remove(f)

    out = {
        "src": a.src,
        "dst": a.dst,
        "target_lufs": a.target,
        "target_tp": a.tp,
        "before": {"lufs": before_i, "tp": before_tp},
        "after": {"lufs": after_i, "tp": after_tp},
        "passes": passes,
        "modes": modes,
    }
    if a.json:
        print(json.dumps(out, ensure_ascii=False))
    else:
        print(
            "响度归一: %s LUFS (TP %s) → %s LUFS (TP %s)  目标 %s LUFS / ≤ %s dBTP  [%d 遍: %s]"
            % (before_i, before_tp, after_i, after_tp, a.target, a.tp, passes, "+".join(modes))
        )
        print("✓ " + a.dst)


if __name__ == "__main__":
    main()
