#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
离线样例资产生成器(Windows + 自带 Huihui 中文语音 + numpy)。

读取 script/sample.md 的口播文本, 生成:
  public/audio/scene_<id>.wav   每个场景的独立 TTS 配音
  public/audio/narration.wav    拼接后的整条旁白(场景间留 0.45s 停顿)
  public/audio/words.json       近似词级时间戳(按字符权重均分; 有 WhisperX 时用 scripts/align.py 替换)
  public/audio/timings.json     每个场景的实测 start / dur
  public/audio/bgm.wav          简单和弦氛围 BGM(numpy 合成)
  public/audio/sfx/*.wav        pop / whoosh / hit 三个提示音

用法: python scripts/make_sample.py [script/xxx.md]   (默认 script/sample.md; SAPI_RATE=1..10 调语速, 默认 1)
"""
import json
import os
import re
import subprocess
import sys
import wave

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT_MD = (
    os.path.abspath(sys.argv[1])
    if len(sys.argv) > 1
    else os.path.join(ROOT, "script", "sample.md")
)
AUD = os.path.join(ROOT, "public", "audio")
SFX = os.path.join(AUD, "sfx")
os.makedirs(SFX, exist_ok=True)

GAP = 0.45      # 场景之间的停顿(秒)
LEAD = 0.15     # 片头静音
TAIL = 1.0      # 片尾留白

PUNCT = "，。！？；：、…—,.!?;:"


def parse_script(path):
    scenes = []
    cur = None
    for raw in open(path, encoding="utf-8").read().replace("\r\n", "\n").split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line.startswith("# "):
            sid = line[2:].split("|")[0].strip()
            cur = {"id": sid, "parts": []}
            scenes.append(cur)
            continue
        if line.startswith("---") or line.startswith("%%"):
            continue
        if cur is None:
            continue
        cur["parts"].append(re.sub(r"^(口播|旁白|narration)\s*[:：]\s*", "", line))
    for s in scenes:
        s["text"] = "".join(s["parts"])
    return scenes


def tts(scenes):
    # SAPI_RATE: 语速 -10..10 (默认 1, 与旧版一致)。离线兜底时可用它贴近 edge 旁白的语速
    # (实测 Huihui: rate1≈3.7 字/s, rate3≈4.6 字/s ≈ edge Xiaoxiao +4%)。
    try:
        rate = max(-10, min(10, int(os.environ.get("SAPI_RATE", "1") or "1")))
    except ValueError:
        rate = 1
    ps = [
        "Add-Type -AssemblyName System.Speech",
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
        "$s.SelectVoice('Microsoft Huihui Desktop')",
        "$s.Rate = %d" % rate,
    ]
    for s in scenes:
        wav = os.path.join(AUD, "scene_%s.wav" % s["id"]).replace("\\", "/")
        txt = s["text"].replace("'", "''")
        ps.append("$s.SetOutputToWaveFile('%s')" % wav)
        ps.append("$s.Speak('%s')" % txt)
    ps += ["$s.Dispose()", "Write-Output 'tts-done'"]
    ps1 = os.path.join(AUD, "_tts.ps1")
    with open(ps1, "w", encoding="utf-8-sig") as f:
        f.write("\n".join(ps))
    subprocess.run(
        ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1],
        check=True,
    )


def read_wav(p):
    with wave.open(p, "rb") as w:
        return w.getparams(), w.readframes(w.getnframes())


def build_narration(scenes):
    """拼接各场景 wav, 记录实测时间轴。"""
    params0 = None
    chunks = []
    timings = {}
    cursor = 0.0
    for i, s in enumerate(scenes):
        wav = os.path.join(AUD, "scene_%s.wav" % s["id"])
        params, frames = read_wav(wav)
        if params0 is None:
            params0 = params
            lead_n = int(round(params.framerate * LEAD))
            chunks.append(b"\x00" * (lead_n * params.sampwidth * params.nchannels))
        dur = params.nframes / params.framerate
        s["speech"] = round(dur, 3)
        if i == 0:
            s["start"] = round(LEAD, 3)
        else:
            s["start"] = round(cursor, 3)
        gap_after = GAP if i < len(scenes) - 1 else TAIL
        s["dur"] = round(dur + gap_after, 3)
        timings[s["id"]] = {"start": s["start"], "dur": s["dur"], "speech": s["speech"]}
        chunks.append(frames)
        gap_n = int(round(params.framerate * gap_after))
        chunks.append(b"\x00" * (gap_n * params.sampwidth * params.nchannels))
        cursor = s["start"] + s["dur"]

    out = os.path.join(AUD, "narration.wav")
    with wave.open(out, "wb") as w:
        w.setnchannels(params0.nchannels)
        w.setsampwidth(params0.sampwidth)
        w.setframerate(params0.framerate)
        w.writeframes(b"".join(chunks))
    return timings, cursor


def tokenize(text):
    """中文逐字、连续英文数字成词, 标点并入前一个 token。"""
    toks = []
    buf = ""
    for ch in text:
        if re.match(r"[A-Za-z0-9.]", ch):
            buf += ch
            continue
        if buf:
            toks.append(buf)
            buf = ""
        if ch in PUNCT or ch == " ":
            if toks:
                toks[-1] += ch
            else:
                toks.append(ch)
        else:
            toks.append(ch)
    if buf:
        toks.append(buf)
    return toks


def build_words(scenes):
    """近似词级时间戳: 场景语速均匀, 按 token 有效字数加权分配。"""
    words = []
    for s in scenes:
        toks = tokenize(s["text"])
        t0 = (s["start"] + 0.02) * 1000
        t1 = (s["start"] + s["speech"] - 0.02) * 1000
        weights = [
            max(1, len(re.sub(r"[%s\s]" % re.escape(PUNCT), "", t))) for t in toks
        ]
        total = sum(weights) or 1
        cur = t0
        for t, w in zip(toks, weights):
            d = (t1 - t0) * w / total
            words.append({"text": t, "startMs": round(cur), "endMs": round(cur + d)})
            cur += d
    return words


def synth_bgm(total_sec, out_path):
    import numpy as np

    sr = 44100
    n = int(total_sec * sr)
    sig = np.zeros(n)
    chords = [
        (220.00, 261.63, 329.63),  # Am
        (174.61, 220.00, 261.63),  # F
        (196.00, 246.94, 293.66),  # G
        (130.81, 164.81, 196.00),  # C
    ]
    seg = 4.0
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
    sig = np.tanh(sig * 0.55)
    peak = np.max(np.abs(sig)) or 1.0
    sig = sig / peak * 0.5
    d = int(0.008 * sr)  # Haas: 右声道延迟 8ms 做一点立体声宽度
    right = np.concatenate([np.zeros(d), sig])[:n]
    st = np.stack([sig, right], axis=1)
    pcm = (st * 32767).astype(np.int16)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def synth_sfx():
    import numpy as np

    sr = 44100

    def save(name, v):
        v = v / (np.max(np.abs(v)) or 1.0) * 0.8
        pcm = (v * 32767).astype(np.int16)
        with wave.open(os.path.join(SFX, name), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            w.writeframes(pcm.tobytes())

    # pop: 上滑短音
    t = np.arange(int(0.14 * sr)) / sr
    f = 900 * np.exp(-t * 14) + 180
    save("pop.wav", np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 26))

    # whoosh: 低通噪声 + 钟形包络
    rng = np.random.default_rng(7)
    t = np.arange(int(0.5 * sr)) / sr
    noise = rng.standard_normal(len(t))
    filt = np.convolve(noise, np.ones(36) / 36, mode="same")
    save("whoosh.wav", filt * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 2)

    # hit: 低频一击
    t = np.arange(int(0.32 * sr)) / sr
    rng2 = np.random.default_rng(11)
    save(
        "hit.wav",
        np.sin(2 * np.pi * 85 * t) * np.exp(-t * 13)
        + 0.5 * rng2.standard_normal(len(t)) * np.exp(-t * 55),
    )


def main():
    scenes = parse_script(SCRIPT_MD)
    print("场景:", [s["id"] for s in scenes])
    tts(scenes)
    timings, total = build_narration(scenes)
    words = build_words(scenes)

    with open(os.path.join(AUD, "timings.json"), "w", encoding="utf-8") as f:
        json.dump(timings, f, ensure_ascii=False, indent=2)
    with open(os.path.join(AUD, "words.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)

    synth_bgm(total, os.path.join(AUD, "bgm.wav"))
    synth_sfx()

    print("总时长 %.2fs, words %d 个" % (total, len(words)))
    for sid, t in timings.items():
        print("  %s  start=%.2fs  dur=%.2fs  (speech %.2fs)" % (sid, t["start"], t["dur"], t["speech"]))
    print("输出:", os.path.relpath(AUD, ROOT))


if __name__ == "__main__":
    main()
