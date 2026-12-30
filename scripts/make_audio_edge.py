#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
在线神经语音配音 (edge-tts) —— 比 Windows 自带 Huihui 机械音更有"活人感"。

流程:
  1. 读 public/storyboard.json 里每个场景的口播文本（无口播的静音场——如 series 片尾题卡
     endcard——自动跳过：不合成、不占时间轴，由 compile 接在正文最后一场之后）
  2. 调 edge-tts (微软 Edge 朗读接口, 需联网) 逐场景合成 mp3, 同时收集 WordBoundary 词级时间戳
  3. ffmpeg 解码为 22050Hz 单声道 s16 wav, Python 裁掉头尾静音
  4. 按 LEAD 0.15s / 场景间隔 0.45s / 片尾 1.0s 拼接成 public/audio/narration.wav
  5. 写出 public/audio/words.json (词级时间戳) 与 public/audio/timings.json (场景 start/dur)
  6. --polish 时再过一遍人声美化链 (高/低切+EQ+压缩+限幅+响度归一) 写到 narration.wav,
     原始拼接另存 narration_raw.wav; 此外还会备份上一版为 narration_prev.wav

用法 (在 explainer-video 目录下):
  pip install edge-tts                 # 一次性依赖; 需要能访问 speech.platform.bing.com
  python scripts/make_audio_edge.py                              # 晓晓 原速
  python scripts/make_audio_edge.py --voice zh-CN-YunxiNeural --rate +6% --polish
  python scripts/make_audio_edge.py --voice zh-CN-XiaoyiNeural --rate +3% --pitch +2Hz --polish
  python scripts/make_audio_edge.py --proxy http://127.0.0.1:7890   # 走本地代理
  python scripts/make_audio_edge.py --no-trim                    # 不裁头尾静音

跑完后务必重新编译再渲染:
  npm run compile && npm run render

常用音色 (--voice):
  zh-CN-XiaoxiaoNeural  女声, 自然亲和 (默认)
  zh-CN-XiaoyiNeural    女声, 更年轻活泼
  zh-CN-YunxiNeural     男声, 解说感强, 知识/解说区常用
  zh-CN-YunjianNeural   男声, 沉稳有力 (体育/大片解说)
  zh-CN-YunyangNeural   男声, 新闻播音
  zh-CN-liaoning-XiaobeiNeural / zh-CN-shaanxi-XiaoniNeural  东北/陕西口音
  zh-HK-HiuMaanNeural / zh-TW-HsiaoChenNeural  粤语 / 台湾腔

混音链说明 (配合 Remotion 内已有的 bgm 自动混音):
  · 本脚本的 --polish 只作用于旁白; BGM 音量由脚本 front-matter 的 bgmVolume (默认 0.16) 控制
  · 目标响度: 旁白 -16 LUFS / 真峰 -1 dBTP (短视频平台通用), 成片由 Remotion 混音后自动过 alimiter
  · 若想要"口播时 BGM 自动压低"(sidechain ducking), 生成后可手动预混一条 bgm:
      ffmpeg -i bgm.wav -i narration.wav -filter_complex ^
        "[0:a][1:a]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[duck];^
         [duck]volume=1.6[bg]" -map "[bg]" -ar 44100 public/audio/bgm_ducked.wav
    再把 front-matter 的 bgm 改成 audio/bgm_ducked.wav、bgmVolume 调到 0.9 左右
  · 成片导出: npx remotion render src/index.ts ExplainerVideo16x9 out/video_16x9.mp4
    (Remotion 默认 aac 320k; 若平台要求更低码率, 再用 ffmpeg -c:v copy -c:a aac -b:a 192k 转一遍)

注意: 本脚本在离线沙箱里只做过模块级检查(接口签名/时间轴逻辑), 未真正调通在线接口;
      请在你本机联网环境运行, 若失败优先检查网络或加 --proxy。
"""
import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, "public")
AUD = os.path.join(PUB, "audio")
BOARD = os.path.join(PUB, "storyboard.json")

SR = 22050          # 与现有流水线一致
LEAD = 0.15         # 片头静音
GAP = 0.45          # 场景之间的停顿(与 make_sample.py 一致)
TAIL = 1.0          # 片尾留白
EDGE_DIR = os.path.join(AUD, "_edge")   # 逐场景 mp3 缓存(可重听/排查)
THR = 300           # 裁静音阈值 (s16 幅值, 约 -41 dBFS)

PUNCT = "，。！？；：、…—,.!?;:"

# 人声美化链: 去低频轰鸣 -> 减闷(240Hz) -> 提清晰度(3.2k) -> 空气感(10.5k) -> 轻压缩 -> 限幅 -> 响度归一到 -16 LUFS
POLISH = (
    "highpass=f=75,"
    "equalizer=f=240:t=q:w=1.2:g=-2,"
    "equalizer=f=3200:t=q:w=1.2:g=2.5,"
    "equalizer=f=10500:t=q:w=1.2:g=1.5,"
    "acompressor=threshold=-18dB:ratio=3:attack=8:release=150:makeup=2,"
    "alimiter=limit=0.95,"
    "loudnorm=I=-16:TP=-1:LRA=9"
)


def die(msg):
    print("✗ " + msg)
    sys.exit(1)


def read_wav(p):
    with wave.open(p, "rb") as w:
        return w.getparams(), w.readframes(w.getnframes())


def to_mono16(frames, sw, ch):
    """解码后的 wav 统一转 s16 单声道样本列表 (只支持 16bit)。"""
    import array

    a = array.array("h")
    a.frombytes(frames)
    if sys.byteorder == "big":
        a.byteswap()
    if ch > 1:
        a = array.array("h", [a[i] for i in range(0, len(a), ch)])
    return a


def trim_silence(wav_path, no_trim=False):
    """裁掉头尾静音, 原地重写 wav; 返回被裁掉的头部时长(秒)。"""
    params, frames = read_wav(wav_path)
    if no_trim:
        return 0.0
    sr = params.framerate
    a = to_mono16(frames, params.sampwidth, params.nchannels)
    n = len(a)
    first = 0
    while first < n and abs(a[first]) <= THR:
        first += 1
    if first >= n:
        return 0.0  # 全静音, 不动
    last = n - 1
    while last > first and abs(a[last]) <= THR:
        last -= 1
    lead_trim = max(0.0, first / sr - 0.04)      # 前面留 40ms
    tail_trim = max(0.0, (n - 1 - last) / sr - 0.12)  # 后面留 120ms 收尾
    i0 = int(lead_trim * sr)
    i1 = max(i0 + 1, n - int(tail_trim * sr))
    a2 = a[i0:i1]
    pcm = a2.tobytes()
    if sys.byteorder == "big":
        a2.byteswap()
        pcm = a2.tobytes()
    with wave.open(wav_path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm)
    return lead_trim


def tokenize(text):
    """兜底: 没有 WordBoundary 时按字符权均分。与 make_sample.py 的规则一致。"""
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


def uniform_words(text, t0_ms, t1_ms):
    toks = tokenize(text)
    weights = [max(1, len(re.sub(r"[%s\s]" % re.escape(PUNCT), "", t))) for t in toks]
    total = sum(weights) or 1
    out = []
    cur = t0_ms
    for t, w in zip(toks, weights):
        d = (t1_ms - t0_ms) * w / total
        out.append({"text": t, "startMs": round(cur), "endMs": round(cur + d)})
        cur += d
    return out


async def _stream_one(text, voice, rate, pitch, proxy):
    import edge_tts

    kwargs = dict(rate=rate, pitch=pitch, boundary="WordBoundary")
    if proxy:
        kwargs["proxy"] = proxy
    comm = edge_tts.Communicate(text, voice, **kwargs)
    audio = bytearray()
    bounds = []
    async for chunk in comm.stream():
        typ = chunk.get("type")
        if typ == "audio":
            audio.extend(chunk["data"])
        elif typ == "WordBoundary":
            # offset / duration 单位是 100ns -> 毫秒
            bounds.append(
                {
                    "text": str(chunk.get("text") or ""),
                    "offsetMs": (chunk.get("offset") or 0) / 10000.0,
                    "durMs": (chunk.get("duration") or 0) / 10000.0,
                }
            )
    return bytes(audio), bounds


async def synth_all(scenes, voice, rate, pitch, proxy, retries=5):
    """逐场景合成; 返回 {id: (mp3_path, [bounds])}。"""
    os.makedirs(EDGE_DIR, exist_ok=True)
    out = {}
    for s in scenes:
        sid = s["id"]
        text = (s.get("narration") or "").strip()
        if not text:
            # 静音场（如 series 片尾题卡 endcard，compile 自动追加）: 不对它做 TTS
            print(f"  [edge] {sid}: 无口播文本 → 跳过（静音场）")
            out[sid] = None
            continue
        mp3 = os.path.join(EDGE_DIR, f"scene_{sid}.mp3")
        last_err = None
        for attempt in range(1, retries + 1):
            try:
                audio, bounds = await _stream_one(text, voice, rate, pitch, proxy)
                if not audio:
                    raise RuntimeError("接口没有返回音频数据")
                with open(mp3, "wb") as f:
                    f.write(audio)
                out[sid] = (mp3, bounds)
                print(
                    f"  [edge] {sid}: {len(audio)/1024:.0f} KB, 词边界 {len(bounds)} 条"
                    + (f" (第 {attempt} 次成功)" if attempt > 1 else "")
                )
                last_err = None
                break
            except Exception as e:  # noqa: BLE001
                last_err = e
                if attempt < retries:
                    await asyncio.sleep(1.2 * attempt)
        if last_err is not None:
            raise RuntimeError(
                f"场景 {sid} 合成失败: {last_err}. "
                "请检查能否访问 speech.platform.bing.com (必要时加 --proxy), 或换 --voice 重试"
            ) from last_err
    return out


def decode_to_wav(mp3, wav):
    ff = shutil.which("ffmpeg")
    if not ff:
        die("找不到 ffmpeg, 请先安装并加入 PATH")
    cmd = [
        ff, "-y", "-loglevel", "error", "-i", mp3,
        "-map_metadata", "-1", "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", wav,
    ]
    subprocess.run(cmd, check=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="edge-tts 神经语音配音 -> narration.wav / words.json / timings.json")
    ap.add_argument("--voice", default="zh-CN-XiaoxiaoNeural", help="音色, 默认 zh-CN-XiaoxiaoNeural")
    ap.add_argument("--rate", default="+0%", help="语速, 如 +6%% / -4%%, 默认 +0%%")
    ap.add_argument("--pitch", default="+0Hz", help="音高, 如 +2Hz / -2Hz, 默认 +0Hz")
    ap.add_argument("--proxy", default=os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or "", help="HTTP 代理, 如 http://127.0.0.1:7890")
    ap.add_argument("--polish", action="store_true", help="旁白过 ffmpeg 人声美化链 (EQ+压缩+限幅+响度归一)")
    ap.add_argument("--no-trim", action="store_true", help="不裁每个场景头尾静音")
    args = ap.parse_args()

    if not os.path.isfile(BOARD):
        die("缺少 public/storyboard.json, 请先运行 npm run compile")
    board = json.load(open(BOARD, encoding="utf-8"))
    scenes_all = board.get("scenes") or []
    # 只给有口播文本的场景配音; 静音场(片尾题卡 endcard)由 compile 接在正文最后一场之后
    scenes = [s for s in scenes_all if (s.get("narration") or "").strip()]
    if not scenes:
        die("storyboard.json 里没有带口播文本的场景")

    try:
        import edge_tts  # noqa: F401
    except Exception:  # noqa: BLE001
        die("未安装 edge-tts, 请先执行: pip install edge-tts")

    skipped = len(scenes_all) - len(scenes)
    print(
        f"♪ edge-tts  音色={args.voice}  语速={args.rate}  音高={args.pitch}  场景数={len(scenes)}"
        + (f"（跳过静音场 {skipped}）" if skipped else "")
    )
    tts = asyncio.run(synth_all(scenes, args.voice, args.rate, args.pitch, args.proxy))

    # 1) 解码 + 裁静音 + 记录每场景的词
    chunks = []
    timings = {}
    words = []
    cursor = LEAD
    for i, s in enumerate(scenes):
        sid = s["id"]
        mp3, bounds = tts[sid]
        wav = os.path.join(AUD, f"scene_{sid}.wav")
        decode_to_wav(mp3, wav)
        lead_trim = trim_silence(wav, no_trim=args.no_trim)
        params, frames = read_wav(wav)
        dur = params.nframes / params.framerate
        gap_after = GAP if i < len(scenes) - 1 else TAIL
        start = round(cursor, 3)
        timings[sid] = {"start": start, "dur": round(dur + gap_after, 3), "speech": round(dur, 3)}
        chunks.append(frames)
        chunks.append(b"\x00" * (int(round(params.framerate * gap_after)) * params.nchannels * params.sampwidth))

        # 2) 词级时间戳: 绝对毫秒 = 场景起点 + (边界偏移 - 头部裁掉的静音)
        base = start * 1000.0 - lead_trim * 1000.0
        scene_words = []
        for b in bounds:
            t = b["text"].strip()
            if not t:
                continue
            a0 = max(start * 1000.0, base + b["offsetMs"])
            a1 = min(start * 1000.0 + dur * 1000.0, max(a0 + 10.0, base + b["offsetMs"] + b["durMs"]))
            scene_words.append({"text": t, "startMs": round(a0), "endMs": round(a1)})
        if not scene_words:
            # 接口没给词边界: 按字数均分兜底
            scene_words = uniform_words(s["narration"], start * 1000.0 + 20, (start + dur) * 1000.0 - 20)
            print(f"  ⚠ {sid}: 没有拿到 WordBoundary, 已按字数均分近似词级时间戳")
        words.extend(scene_words)
        cursor = start + timings[sid]["dur"]

    # 3) 拼旁白
    lead_n = int(round(SR * LEAD))
    pcm_all = b"\x00" * (lead_n * 2) + b"".join(chunks)
    nar = os.path.join(AUD, "narration.wav")
    prev = os.path.join(AUD, "narration_prev.wav")
    if os.path.isfile(nar):
        shutil.copyfile(nar, prev)
    with wave.open(nar, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm_all)

    # 4) 美化
    if args.polish:
        raw = os.path.join(AUD, "narration_raw.wav")
        shutil.copyfile(nar, raw)
        ff = shutil.which("ffmpeg") or "ffmpeg"
        cmd = [ff, "-y", "-loglevel", "error", "-i", raw, "-af", POLISH, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", nar]
        subprocess.run(cmd, check=True)
        print("  ✓ 已过美化链 -> narration.wav (原始版 narration_raw.wav)")

    # 5) 写 json
    with open(os.path.join(AUD, "timings.json"), "w", encoding="utf-8") as f:
        json.dump(timings, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(os.path.join(AUD, "words.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
        f.write("\n")

    total = max(v["start"] + v["dur"] for v in timings.values())
    print("━" * 56)
    for s in scenes:
        t = timings[s["id"]]
        print(f"  [{s['id']}] {t['start']:.2f}s → {t['start'] + t['dur']:.2f}s  语音 {t['speech']:.2f}s")
    print(f"  总时长 ≈ {total:.2f}s   词条 {len(words)} 条   语音文件 {args.voice}")
    print("  下一步: npm run compile  (重算时间轴/on=词 卡点)  →  npm run render")
    print("  上一版旁白已备份为 public/audio/narration_prev.wav (想回退直接覆盖回来)")


if __name__ == "__main__":
    main()
