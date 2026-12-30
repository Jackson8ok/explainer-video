#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
用 WhisperX 给 public/audio/narration.wav 做词级对齐, 输出 public/audio/words.json
(格式与 make_sample.py 的近似版本完全一致, 直接覆盖即可)。

安装(需联网):
    pip install whisperx

用法:
    python scripts/align.py [public/audio/narration.wav] [public/audio/words.json]

注意: 首次运行会下载模型; 中文标点通常不带, CaptionLayer 按字数断句也能工作。
"""
import json
import os
import sys


def main():
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    audio = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "public", "audio", "narration.wav")
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, "public", "audio", "words.json")

    import whisperx  # 延迟导入, 没装也不影响其它脚本

    device = "cpu"  # 有 NVIDIA 显卡可改 "cuda"
    compute_type = "int8" if device == "cpu" else "float16"

    audio_data = whisperx.load_audio(audio)
    model = whisperx.load_model("small", device, compute_type=compute_type, language="zh")
    result = model.transcribe(audio_data, language="zh")

    align_model, meta = whisperx.load_align_model(language_code="zh", device=device)
    aligned = whisperx.align(result["segments"], align_model, meta, audio_data, device)

    words = []
    for seg in aligned["segments"]:
        for w in seg.get("words", []):
            if "start" not in w or "end" not in w:
                continue
            txt = (w.get("word") or "").strip()
            if not txt:
                continue
            words.append(
                {
                    "text": txt,
                    "startMs": round(w["start"] * 1000),
                    "endMs": round(w["end"] * 1000),
                }
            )
    with open(out, "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
    print("words: %d -> %s" % (len(words), out))


if __name__ == "__main__":
    main()
