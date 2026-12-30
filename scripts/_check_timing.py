# -*- coding: utf-8 -*-
import json, os, sys
sys.stdout.reconfigure(encoding="utf-8")
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
w = json.load(open(os.path.join(here, "public", "audio", "words.json"), encoding="utf-8"))
# 每 8 个词打一行: 词@秒
line = []
for i, t in enumerate(w):
    line.append("%s@%.2f" % (t["text"].strip(), t["startMs"] / 1000))
    if len(line) == 8:
        print(" ".join(line))
        line = []
if line:
    print(" ".join(line))
