#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
成片抽帧 QA (v5.5): 对渲染产物 mp4 做「空白帧 / 冻结帧」自动体检。

用法:
  python scripts/frame_qa.py out/draft_16x9.mp4
  python scripts/frame_qa.py outputs/xxx_16x9_草稿.mp4 outputs/xxx_9x16_草稿.mp4 outputs/xxx_1x1_草稿.mp4
  python scripts/frame_qa.py out/x.mp4 --samples 8 --min-std 3.0 --min-diff 1.2 --pair-diff 0.25 \
                                     --json out/x.qa.json --save-frames out/qa_frames
  node scripts/render.mjs --comp ExplainerVideo16x9 --out out/x.mp4 --qa    # 渲完自动跑 (失败 → 退出码 1)

查什么 (只看成片像素, 不依赖源码 / 浏览器):
  1. ffprobe 取时长 / 分辨率; 均匀取样 N 个时刻  t_i = ((i + 0.45) / N) × 时长   (i = 0 … N-1)
  2. ffmpeg 逐点抽 1 帧 → 灰度 → 等比缩到宽 --width (默认 480) 的原始像素
     (三画幅 960×540 / 540×960 / 540×540 缩完同尺度, 草稿 / 正片用同一套阈值)
  3. 空白帧: 任一抽样帧灰度 std < --min-std (默认 3.0) → 整帧近乎纯色 (黑屏 / 白屏 / 漏渲染)
  4. 冻结: 相邻抽样帧平均绝对差的最大值 < --min-diff (默认 1.2) → 全程没动 (静态图 / 时间轴卡死)
     另按对判: 任意一对相邻抽样帧平均绝对差 < --pair-diff (默认 0.25) → 该段疑似卡住
     (抽样间隔 = 时长/N, 默认 8 帧; 成片里有动效 / 字幕 / 背景动效, 正常远高于阈值;
      确认是刻意的静止段可调低该阈值或 --pair-diff 0 关掉按对判)
  5. 抽帧解码失败也算 issue

退出码: 0 全过 · 1 有 issue · 2 用法 / 依赖 / 读视频失败。
--json <file> 落盘完整报告 {passed, params, videos:[{video, passed, duration, width, height,
frames:[{t, mean, std}], diffs:[{t0, t1, meanAbsDiff}], minStd, maxDiff, minPairDiff, issues}]}。
--save-frames <dir> 把空白帧 / 冻结段的抽样帧存成 PGM (P5) 便于目检。

阈值标定 (本仓库 2026-12-30 实测; 见 docs/VERIFICATION.md「成片抽帧 QA」):
  · 29 支真实草稿 + 成片 (v1–v5.4, 三画幅, 深色 / 浅色风格包, 含片尾静止题卡, 9.7–57.0s):
    minStd 最低 4.36 (v1 深色 9:16 成片片头暗场, 只有一条字幕; 次低 5.23 = 同批 16:9), 其余 27 支 ≥ 11.19;
    maxDiff 最低 5.66 (同批 9:16 成片; 草稿最低 5.67 = 短版 9:16); 相邻对最小平均绝对差最低 0.69 (短版 9:16 verdict 静止卡)
    → 默认 3.0 / 1.2 / 0.25 留 1.4–4.7 倍余量 (未沿用上游 4.5 的空白阈值: 它会把我们深色片的正常暗场误判为空白)
  · 合成反例: 纯黑 / 纯白 5s → 空白帧命中; 单帧静图循环 5s → 冻结命中;
    动 4s + 静 4s → 按对判命中尾段 3 对 (4.45→7.45s); 中段 3s 黑场 → 空白帧命中
"""
import argparse
import json
import os
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8")

try:
    import numpy as np
except ImportError:  # pragma: no cover
    print("[frame_qa] 需要 numpy: pip install numpy", file=sys.stderr)
    sys.exit(2)


def run(cmd):
    return subprocess.run(cmd, capture_output=True, stdin=subprocess.DEVNULL)


def probe(path):
    """ffprobe: 时长 + 显示宽高 (兼容带旋转元数据的手机片)。"""
    p = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path])
    if p.returncode != 0:
        raise RuntimeError("ffprobe 失败: %s" % p.stderr.decode("utf-8", "replace").strip()[-300:])
    info = json.loads(p.stdout.decode("utf-8", "replace") or "{}")
    v = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
    if not v:
        raise RuntimeError("没有视频流")
    dur = float(info.get("format", {}).get("duration") or v.get("duration") or 0)
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = int(float(sd["rotation"]))
    if abs(rot) % 180 == 90:
        w, h = h, w
    return {"duration": dur, "width": w, "height": h}


def grab_gray(path, t, width):
    """抽 t 秒处 1 帧 → 灰度 → 缩到宽 width → numpy uint8 (H×W)。"""
    vf = "scale=%d:-2:flags=area,format=gray" % width
    p = run([
        "ffmpeg", "-nostdin", "-v", "error", "-ss", "%.3f" % t, "-i", path,
        "-frames:v", "1", "-vf", vf, "-f", "rawvideo", "-an", "-sn", "-",
    ])
    if p.returncode != 0 or not p.stdout:
        raise RuntimeError("抽帧失败: %s" % p.stderr.decode("utf-8", "replace").strip()[-200:])
    n = len(p.stdout)
    if n % width != 0:
        raise RuntimeError("抽帧字节数异常: %d (width=%d)" % (n, width))
    return np.frombuffer(p.stdout, dtype=np.uint8).reshape(n // width, width)


def save_pgm(path, arr):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "wb") as f:
        f.write(b"P5\n%d %d\n255\n" % (arr.shape[1], arr.shape[0]))
        f.write(arr.tobytes())


def check_video(path, opts):
    issues = []
    meta = probe(path)
    dur, w, h = meta["duration"], meta["width"], meta["height"]
    if dur <= 0:
        raise RuntimeError("时长异常: %r" % dur)
    n = opts["samples"]
    times = [round(((i + 0.45) / n) * dur, 3) for i in range(n)]

    frames, arrs = [], []
    for i, t in enumerate(times):
        try:
            arr = grab_gray(path, t, opts["width"])
        except RuntimeError as e:
            issues.append("[t=%.2fs] %s" % (t, e))
            frames.append({"t": t, "mean": None, "std": None})
            arrs.append(None)
            continue
        std, mean = float(arr.std()), float(arr.mean())
        frames.append({"t": t, "mean": round(mean, 2), "std": round(std, 2)})
        arrs.append(arr)
        if std < opts["min_std"]:
            issues.append(
                "[t=%.2fs] 空白帧: 灰度 std=%.2f < %.2f (整帧近乎纯色: 黑屏/白屏/漏渲)" % (t, std, opts["min_std"])
            )
            if opts.get("save_frames"):
                save_pgm(os.path.join(opts["save_frames"], "blank_%02d_t%.2fs.pgm" % (i, t)), arr)

    diffs = []
    for i in range(len(times) - 1):
        a, b = arrs[i], arrs[i + 1]
        rec = {"t0": times[i], "t1": times[i + 1], "meanAbsDiff": None}
        if a is not None and b is not None and a.shape == b.shape:
            d = float(np.abs(b.astype(np.float32) - a.astype(np.float32)).mean())
            rec["meanAbsDiff"] = round(d, 3)
            # 两端都非空白 (std ≥ min-std) 才按「分段冻结」报; 两帧都黑/白时空白帧已报过, 不再重复
            fa, fb = frames[i]["std"], frames[i + 1]["std"]
            if d < opts["pair_diff"] and fa is not None and fb is not None and fa >= opts["min_std"] and fb >= opts["min_std"]:
                issues.append(
                    "[t=%.2f→%.2fs] 疑似冻结段: 相邻抽样帧平均绝对差 %.3f < %.2f (该段几乎无变化)"
                    % (times[i], times[i + 1], d, opts["pair_diff"])
                )
                if opts.get("save_frames"):
                    save_pgm(os.path.join(opts["save_frames"], "frozen_%02d_t%.2fs.pgm" % (i, times[i])), a)
        diffs.append(rec)

    valid_d = [d["meanAbsDiff"] for d in diffs if d["meanAbsDiff"] is not None]
    max_diff = max(valid_d) if valid_d else 0.0
    min_pair = min(valid_d) if valid_d else 0.0
    if valid_d and max_diff < opts["min_diff"]:
        issues.append(
            "冻结: 相邻抽样帧最大平均绝对差 %.3f < %.2f (全程静止: 静态图/时间轴卡死)" % (max_diff, opts["min_diff"])
        )

    valid_std = [f["std"] for f in frames if f["std"] is not None]
    min_std = min(valid_std) if valid_std else 0.0
    return {
        "video": path,
        "passed": not issues,
        "duration": round(dur, 3),
        "width": w,
        "height": h,
        "samples": n,
        "minStd": round(min_std, 2),
        "maxDiff": round(max_diff, 3),
        "minPairDiff": round(min_pair, 3),
        "frames": frames,
        "diffs": diffs,
        "issues": issues,
    }


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="成片抽帧 QA: 空白帧 / 冻结帧自动体检 (退出码 1 = 不合格)",
        epilog="阈值标定与实测见 docs/VERIFICATION.md「成片抽帧 QA」; render.mjs --qa 渲完自动调用。",
    )
    ap.add_argument("videos", nargs="+", help="要体检的 mp4 (可多个; 任一不合格即退出码 1)")
    ap.add_argument("--samples", type=int, default=8, help="抽样帧数 (默认 8)")
    ap.add_argument("--min-std", type=float, default=3.0, help="空白帧阈值: 灰度 std 下限 (默认 3.0)")
    ap.add_argument("--min-diff", type=float, default=1.2, help="冻结阈值: 相邻抽样帧最大平均绝对差下限 (默认 1.2)")
    ap.add_argument("--pair-diff", type=float, default=0.25, help="分段冻结阈值: 任意一对相邻抽样帧平均绝对差下限 (默认 0.25; 0 关闭)")
    ap.add_argument("--width", type=int, default=480, help="抽帧缩放宽度 px (默认 480, 三画幅同尺度)")
    ap.add_argument("--json", dest="json_out", default="", help="完整 JSON 报告落盘路径")
    ap.add_argument("--save-frames", default="", help="把空白 / 冻结的抽样帧存成 PGM 到这个目录")
    args = ap.parse_args(argv)
    if args.samples < 2:
        ap.error("--samples 至少 2")
    if args.width < 16:
        ap.error("--width 至少 16")

    opts = {
        "samples": args.samples,
        "min_std": args.min_std,
        "min_diff": args.min_diff,
        "pair_diff": args.pair_diff,
        "width": args.width,
        "save_frames": args.save_frames,
    }
    videos, fatal = [], 0
    for path in args.videos:
        print("[frame_qa] %s" % path)
        try:
            r = check_video(path, opts)
        except Exception as e:  # 读视频失败 = 用法级错误
            print("  ✗ 无法体检: %s" % e)
            videos.append({"video": path, "passed": False, "error": str(e), "issues": [str(e)]})
            fatal += 1
            continue
        videos.append(r)
        mark = "✓ PASS" if r["passed"] else "✗ FAIL"
        print(
            "  %s  %.2fs  %d×%d  samples=%d  minStd=%.2f  maxDiff=%.3f  minPairDiff=%.3f"
            % (mark, r["duration"], r["width"], r["height"], r["samples"], r["minStd"], r["maxDiff"], r["minPairDiff"])
        )
        print("  std : " + "  ".join("%.1f" % f["std"] if f["std"] is not None else "—" for f in r["frames"]))
        print(
            "  diff: "
            + "  ".join("%.2f" % d["meanAbsDiff"] if d["meanAbsDiff"] is not None else "—" for d in r["diffs"])
        )
        print("  t(s): " + "  ".join("%.2f" % f["t"] for f in r["frames"]))
        for msg in r["issues"]:
            print("  ✗ %s" % msg)

    passed = sum(1 for v in videos if v.get("passed"))
    report = {"passed": passed == len(videos), "params": opts, "videos": videos}
    if args.json_out:
        os.makedirs(os.path.dirname(args.json_out) or ".", exist_ok=True)
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
        print("[frame_qa] 报告 → %s" % args.json_out)
    code = 2 if fatal else (0 if passed == len(videos) else 1)
    print("[frame_qa] %d/%d PASS%s" % (passed, len(videos), "" if code == 0 else "  → FAIL (exit %d)" % code))
    return code


if __name__ == "__main__":
    sys.exit(main())
