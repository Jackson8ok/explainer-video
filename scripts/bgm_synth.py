#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
bgm_synth.py —— 程序合成 BGM bed（纯 numpy 正弦/谐波叠加，零外部素材）。

4 种 bed（make_sample.py 读环境变量 BGM_BED；单独生成用 scripts/make_bgm.py）:
  editorial  默认。Am–F–G–C 四和弦长音 pad（4s 一段）—— 与 v1–v5 的 bgm.wav 逐字节一致
  minimal    极简。低频根音 drone + 五声音阶稀疏拨弦（1.5s 一颗）
  cyber      赛博。八分音符琶音（100 BPM，Am–F–G–C）+ 根音 sub bass
  warm       暖色。大调七和弦长音 pad（5s 一段，Cmaj–Am7–Fmaj7–G）+ 轻微颤音 + 气声底噪

用法:
  from bgm_synth import synth_bgm, BEDS
  synth_bgm(total_sec, out_path, bed="editorial")
"""
import wave

import numpy as np

SR = 44100

# 每种 bed 的「和声骨架」都用同一组朴素正弦叠层；差别在节奏型 / 音区 / 包络 / 驱动量。
_EDITORIAL_CHORDS = [
    (220.00, 261.63, 329.63),  # Am
    (174.61, 220.00, 261.63),  # F
    (196.00, 246.94, 293.66),  # G
    (130.81, 164.81, 196.00),  # C
]


def _bed_editorial(n, sr):
    """默认 bed：原 v1–v5 synth_bgm 代码原样搬入，不要动常数（逐字节兼容）。"""
    sig = np.zeros(n)
    chords = _EDITORIAL_CHORDS
    seg = 4.0
    total_sec = n / sr
    tt = np.arange(int(seg * sr)) / sr
    env = np.minimum(1.0, tt / 0.5) * np.minimum(1.0, (seg - tt) / 0.6)
    for k in range(int(np.ceil(total_sec / seg)) + 1):
        f1, f2, f3 = chords[k % 4]
        v = (
            0.34 * np.sin(2 * np.pi * f1 * tt)
            + 0.28 * np.sin(2 * np.pi * f2 * tt + 0.6)
            + 0.24 * np.sin(2 * np.pi * f3 * tt + 1.1)
            + 0.22 * np.sin(2 * np.pi * (f1 / 2) * tt)
        ) * env
        a = int(k * seg * sr)
        b = min(n, a + len(v))
        if a >= n:
            break
        sig[a:b] += v[: b - a]
    return sig, {"drive": 0.55, "peak": 0.5, "haas_ms": 8.0}


def _bed_minimal(n, sr):
    """极简 bed：低音区根音 drone（6s 一段） + 每 1.5s 一颗五声音阶拨弦。"""
    sig = np.zeros(n)
    rng = np.random.default_rng(21)
    seg = 6.0
    roots = [110.00, 87.31, 130.81, 98.00]  # A2 F2 C3 G2
    total_sec = n / sr
    tt = np.arange(int(seg * sr)) / sr
    env = np.minimum(1.0, tt / 1.2) * np.minimum(1.0, (seg - tt) / 1.5)
    for k in range(int(np.ceil(total_sec / seg)) + 1):
        a = int(k * seg * sr)
        if a >= n:
            break
        f = roots[k % 4]
        v = (0.30 * np.sin(2 * np.pi * f * tt) + 0.10 * np.sin(2 * np.pi * 2 * f * tt + 0.4)) * env
        b = min(n, a + len(v))
        sig[a:b] += v[: b - a]
    notes = [440.00, 523.25, 587.33, 659.25, 783.99, 880.00]  # A4 C5 D5 E5 G5 A5
    step = 1.5
    pl = np.arange(int(1.6 * sr)) / sr
    for j in range(int(total_sec / step) + 1):
        f = notes[int(rng.integers(0, len(notes)))]
        a = int((j * step + 0.25) * sr)
        if a >= n:
            break
        b = min(n, a + len(pl))
        pluck = (0.20 * np.sin(2 * np.pi * f * pl) + 0.06 * np.sin(2 * np.pi * 2 * f * pl)) * np.exp(-pl * 3.2)
        sig[a:b] += pluck[: b - a]
    return sig, {"drive": 0.0, "peak": 0.38, "haas_ms": 6.0}


def _bed_cyber(n, sr):
    """赛博 bed：100 BPM 八分音符琶音（每和弦 16 颗，4.8s 一段） + 根音 sub bass。"""
    sig = np.zeros(n)
    chords = _EDITORIAL_CHORDS
    total_sec = n / sr
    seg = 4.8
    pattern = [0, 1, 2, 3, 2, 1, 0, 2, 0, 1, 2, 3, 2, 1, 3, 1]
    eighth = 0.3
    nt = np.arange(int(0.42 * sr)) / sr
    nh = np.arange(4) + 1.0  # 4 个谐波近似锯齿（带限）
    env_n = np.minimum(1.0, nt / 0.004) * np.exp(-nt * 7.0)
    # 根音 sub bass（慢包络）
    bt = np.arange(int(seg * sr)) / sr
    env_b = np.minimum(1.0, bt / 0.4) * np.minimum(1.0, (seg - bt) / 0.5)
    for k in range(int(np.ceil(total_sec / seg)) + 1):
        a_seg = int(k * seg * sr)
        if a_seg >= n:
            break
        c = chords[k % 4]
        f1 = c[0]
        bass = 0.20 * np.sin(2 * np.pi * (f1 / 2) * bt) * env_b
        b = min(n, a_seg + len(bass))
        sig[a_seg:b] += bass[: b - a_seg]
        arp = [c[0], c[1], c[2], c[0] * 2.0]
        for i, idx in enumerate(pattern):
            f = arp[idx]
            tone = sum(np.sin(2 * np.pi * h * f * nt) / h for h in nh) * 0.5
            a = a_seg + int(i * eighth * sr)
            if a >= n:
                break
            b = min(n, a + len(tone))
            sig[a:b] += (0.55 * tone * env_n)[: b - a]
    return sig, {"drive": 0.6, "peak": 0.5, "haas_ms": 10.0}


def _bed_warm(n, sr):
    """暖色 bed：大调七和弦长音 pad（5s 一段） + 0.25Hz 轻颤音 + 低通气声底噪。"""
    sig = np.zeros(n)
    rng = np.random.default_rng(5)
    total_sec = n / sr
    seg = 5.0
    chords = [
        (130.81, 164.81, 196.00, 261.63),  # C
        (110.00, 130.81, 164.81, 196.00),  # Am7
        (87.31, 110.00, 130.81, 164.81),   # Fmaj7
        (98.00, 123.47, 146.83, 196.00),   # G
    ]
    tt = np.arange(int(seg * sr)) / sr
    env = np.minimum(1.0, tt / 0.9) * np.minimum(1.0, (seg - tt) / 1.1)
    vib = 0.15 * np.sin(2 * np.pi * 0.25 * tt)
    for k in range(int(np.ceil(total_sec / seg)) + 1):
        a = int(k * seg * sr)
        if a >= n:
            break
        v = np.zeros(len(tt))
        for i, f in enumerate(chords[k % 4]):
            v += (0.30 - 0.04 * i) * np.sin(2 * np.pi * f * tt + vib + 0.5 * i)
            v += 0.06 * np.sin(2 * np.pi * 2 * f * tt + 1.3 * i)
        v *= env
        b = min(n, a + len(v))
        sig[a:b] += v[: b - a]
    # 气声：低通噪声（48 点滑动平均）当底噪
    noise = rng.standard_normal(n)
    air = np.convolve(noise, np.ones(48) / 48.0, mode="same")
    sig = sig + 0.05 * air
    return sig, {"drive": 0.4, "peak": 0.42, "haas_ms": 8.0}


BEDS = {
    "editorial": {"desc": "默认 · Am–F–G–C 长音 pad（4s/段），与 v1–v5 逐字节一致", "fn": _bed_editorial},
    "minimal": {"desc": "极简 · 根音 drone（6s/段） + 五声音阶稀疏拨弦", "fn": _bed_minimal},
    "cyber": {"desc": "赛博 · 100 BPM 八分音符琶音 + sub bass（4.8s/段）", "fn": _bed_cyber},
    "warm": {"desc": "暖色 · 大调七和弦 pad（5s/段） + 轻颤音 + 气声", "fn": _bed_warm},
}
DEFAULT_BED = "editorial"


def _finish(sig, out_path, drive, peak, haas_ms, sr):
    n = len(sig)
    if drive:
        sig = np.tanh(sig * drive)
    pk = np.max(np.abs(sig)) or 1.0
    sig = sig / pk * peak
    d = int(haas_ms / 1000.0 * sr)  # Haas：右声道延迟几毫秒做一点立体声宽度
    if d > 0:
        right = np.concatenate([np.zeros(d), sig])[:n]
    else:
        right = sig
    st = np.stack([sig, right], axis=1)
    pcm = (st * 32767).astype(np.int16)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def synth_bgm(total_sec, out_path, bed=DEFAULT_BED):
    """合成 total_sec 秒的 stereo 16-bit WAV 到 out_path。bed 见 BEDS。"""
    if bed not in BEDS:
        raise ValueError("未知 BGM bed: %r（可选: %s）" % (bed, ", ".join(BEDS)))
    sr = SR
    n = int(round(total_sec * sr))
    sig, opt = BEDS[bed]["fn"](n, sr)
    _finish(sig, out_path, opt["drive"], opt["peak"], opt["haas_ms"], sr)
