# 6 张关键帧拼成一张预览图 (仅交付展示用)
from PIL import Image
import os
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
out = os.path.join(root, "out")
names = ["test_f030.png", "f_121.png", "f_452.png", "f_750.png", "f_840.png", "f_1130.png"]
w, h = 960, 540
sheet = Image.new("RGB", (w * 2, h * 3), "#0a1220")
for i, n in enumerate(names):
    im = Image.open(os.path.join(out, n)).convert("RGB").resize((w, h), Image.LANCZOS)
    sheet.paste(im, ((i % 2) * w, (i // 2) * h))
dst = os.path.join(os.path.dirname(root), "outputs", "explainer-video_预览拼图.png")
sheet.save(dst)
print("saved", dst, sheet.size)
