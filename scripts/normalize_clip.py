#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
素材规范化 (v4.3): 把下载 / AI 生成的空镜、主持人视频统一转成「渲染友好」标准件。

用法:
  python scripts/normalize_clip.py <in> <out> [--size 1920x1080] [--fps 30] [--crf 20]
                                   [--gop 0] [--preset medium]
  python scripts/normalize_clip.py --check <file> [--size 1920x1080] [--fps 30] [--gop 0]

标准 (--check 按此判定, 全部 PASS 才算合格):
  · 容器 mp4, 仅视频流(无音轨, 空镜一律静音)
  · H.264 High / yuv420p / tv range / CFR 恒定帧率 (默认 30fps)
  · 分辨率严格等于 --size (cover 裁切: 先等比放大到铺满再居中裁掉多余, 不拉伸不黑边)
  · GOP ≤ 1 秒 (--gop 默认 = fps → 每秒 1 个关键帧), 保证 Remotion 逐帧定位快且稳
  · faststart (moov 前置), 方便边下边播/预览

为什么要规范化:
  · OffthreadVideo / Chromium 对 yuv444p、10bit、变帧率、超长 GOP、奇怪容器的解码支持不稳定,
    轻则色偏, 重则单帧超时 (1080p 渲染时尤其明显)
  · 原始素材带音轨时 OffthreadVideo 仍会解码音频, 白白占内存/CPU

约定: 授权/来源信息不写进文件, 统一登记在 public/ASSETS.md (授权清单)。
"""
import argparse
import json
import os
import subprocess
import sys
import time

sys.stdout.reconfigure(encoding="utf-8")


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def probe(path):
    """ffprobe 读取首条视频流 + 格式信息。"""
    p = run(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_format", "-show_streams", path,
        ]
    )
    if p.returncode != 0:
        raise RuntimeError("ffprobe 失败: %s\n%s" % (path, (p.stderr or "")[-500:]))
    info = json.loads(p.stdout or "{}")
    v = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
    a = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
    fmt = info.get("format", {})
    return v, a, fmt


def keyframes(path):
    """返回视频流关键帧的 pts_time 列表。"""
    p = run(
        [
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "frame=pts_time,key_frame", "-of", "csv=p=0", path,
        ]
    )
    # csv 列顺序固定为 key_frame,pts_time (与 -show_entries 书写顺序无关)
    out = []
    for line in (p.stdout or "").splitlines():
        parts = line.strip().split(",")
        if len(parts) >= 2 and parts[0] == "1":
            try:
                out.append(float(parts[1]))
            except ValueError:
                pass
    return out


def parse_ratio(s):
    try:
        n, d = s.split("/")
        return float(n) / float(d) if float(d) else 0.0
    except Exception:
        return 0.0


def check(path, size, fps, gop):
    """按标准逐项体检, 返回 (issues, 摘要字典)。"""
    v, a, fmt = probe(path)
    issues = []
    W, H = size
    if not v:
        return ["没有视频流"], {}
    codec = v.get("codec_name")
    prof = v.get("profile")
    pix = v.get("pix_fmt")
    cw, ch = int(v.get("width") or 0), int(v.get("height") or 0)
    r_fps = parse_ratio(v.get("r_frame_rate", "0/1"))
    a_fps = parse_ratio(v.get("avg_frame_rate", "0/1"))
    c_range = v.get("color_range")
    dur = float(v.get("duration") or fmt.get("duration") or 0)
    if codec != "h264":
        issues.append("编码 %s ≠ h264" % codec)
    if prof and prof != "High":
        issues.append("profile %s ≠ High" % prof)
    if pix != "yuv420p":
        issues.append("像素格式 %s ≠ yuv420p" % pix)
    if c_range not in (None, "tv", "unknown") and c_range != "tv":
        issues.append("色彩范围 %s ≠ tv" % c_range)
    if (cw, ch) != (W, H):
        issues.append("分辨率 %dx%d ≠ %dx%d" % (cw, ch, W, H))
    if abs(r_fps - fps) > 0.01 or abs(a_fps - fps) > 0.01:
        issues.append("帧率 r=%s avg=%s ≠ %s (需恒定帧率)" % (v.get("r_frame_rate"), v.get("avg_frame_rate"), fps))
    if a:
        issues.append("带 %d 条音轨 (空镜应静音)" % len(a))
    if dur <= 0:
        issues.append("读不到时长")
    ks = keyframes(path)
    max_gap = 0.0
    for x, y in zip(ks, ks[1:]):
        max_gap = max(max_gap, y - x)
    if ks and ks[0] > 1.0 / max(fps, 1) + 0.051:
        max_gap = max(max_gap, ks[0])
    if not ks:
        issues.append("找不到关键帧")
    elif max_gap > gop / float(fps) + 0.35:  # 帧边界取整留 0.35s 容差
        issues.append("关键帧最大间隔 %.2fs > %.2fs" % (max_gap, gop / float(fps)))
    # faststart 粗判: moov 在 mdat 之前
    try:
        with open(path, "rb") as f:
            head = f.read(4096)
        pos_moov = head.find(b"moov")
        pos_mdat = head.find(b"mdat")
        if pos_moov < 0 or (pos_mdat >= 0 and pos_moov > pos_mdat):
            issues.append("moov 不在文件头 (缺 faststart)")
    except OSError:
        pass
    summary = {
        "codec": codec, "profile": prof, "pix_fmt": pix, "size": "%dx%d" % (cw, ch),
        "fps": round(a_fps, 3), "duration": round(dur, 3),
        "keyframes": len(ks), "max_kf_gap": round(max_gap, 3),
        "audio_streams": len(a), "bytes": os.path.getsize(path),
    }
    return issues, summary


def normalize(src, dst, size, fps, crf, gop, preset):
    W, H = size
    vf = (
        "scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
        "crop={W}:{H},setsar=1,fps={fps},format=yuv420p"
    ).format(W=W, H=H, fps=fps)
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src,
        "-an", "-sn", "-dn", "-map_metadata", "-1",
        "-vf", vf,
        "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
        "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-color_range", "tv",
        "-r", str(fps), "-fps_mode", "cfr",
        "-g", str(gop), "-keyint_min", str(gop), "-sc_threshold", "0",
        "-movflags", "+faststart",
        dst,
    ]
    t0 = time.time()
    p = run(cmd)
    if p.returncode != 0:
        raise RuntimeError("ffmpeg 转码失败:\n" + (p.stderr or "")[-800:])
    return time.time() - t0


def main():
    ap = argparse.ArgumentParser(description="素材规范化: 转成渲染友好标准件 (h264/yuv420p/CFR/1s GOP/无音轨/faststart)")
    ap.add_argument("src", help="输入素材路径")
    ap.add_argument("dst", nargs="?", help="输出路径 (--check 模式不需要)")
    ap.add_argument("--size", default="1920x1080", help="目标分辨率 WxH (cover 裁切), 默认 1920x1080; 竖屏用 1080x1920")
    ap.add_argument("--fps", type=int, default=30, help="目标帧率 (恒定), 默认 30")
    ap.add_argument("--crf", type=int, default=20, help="x264 CRF, 默认 20")
    ap.add_argument("--gop", type=int, default=0, help="关键帧间隔帧数, 默认 0 = 跟随 fps (即每 1 秒一个)")
    ap.add_argument("--preset", default="medium", help="x264 preset, 默认 medium")
    ap.add_argument("--check", action="store_true", help="只体检不转码")
    args = ap.parse_args()

    try:
        W, H = [int(x) for x in args.size.lower().split("x")]
    except Exception:
        print("--size 格式应为 WxH, 如 1920x1080")
        return 2
    gop = args.gop if args.gop > 0 else args.fps

    if args.check:
        try:
            issues, sm = check(args.src, (W, H), args.fps, gop)
        except RuntimeError as e:
            print("ERROR:", e)
            return 2
        print("体检 %s" % args.src)
        print("  " + json.dumps(sm, ensure_ascii=False))
        if issues:
            print("  FAIL (%d):" % len(issues))
            for it in issues:
                print("    · " + it)
            print("  → 修复: python scripts/normalize_clip.py \"%s\" <out.mp4> --size %dx%d --fps %d" % (args.src, W, H, args.fps))
            return 1
        print("  PASS: 符合渲染友好标准")
        return 0

    if not args.dst:
        print("用法: normalize_clip.py <in> <out> [--size WxH] [--fps 30] [--crf 20] [--gop 0]; 或 --check <file>")
        return 2
    if not os.path.isfile(args.src):
        print("找不到输入: %s" % args.src)
        return 2
    if os.path.abspath(args.src) == os.path.abspath(args.dst):
        print("输入输出不能是同一文件")
        return 2
    try:
        v, a, fmt = probe(args.src)
        if not v:
            print("输入没有视频流: %s" % args.src)
            return 2
        print("输入: %s  %s %sx%s %s fps=%s  音轨=%d  时长=%.2fs  %.2fMB" % (
            args.src, v.get("codec_name"), v.get("width"), v.get("height"), v.get("pix_fmt"),
            v.get("avg_frame_rate"), len(a), float(fmt.get("duration") or 0),
            os.path.getsize(args.src) / 1048576.0,
        ))
        secs = normalize(args.src, args.dst, (W, H), args.fps, args.crf, gop, args.preset)
        issues, sm = check(args.dst, (W, H), args.fps, gop)
        print("输出: %s  %s  %.2fMB  耗时 %.1fs" % (
            args.dst, json.dumps(sm, ensure_ascii=False), os.path.getsize(args.dst) / 1048576.0, secs,
        ))
        if issues:
            print("WARN 体检未全过:")
            for it in issues:
                print("  · " + it)
            return 1
        print("OK 体检 PASS; 记得在 public/ASSETS.md 登记来源与授权")
        return 0
    except RuntimeError as e:
        print("ERROR:", e)
        return 2


if __name__ == "__main__":
    sys.exit(main())
