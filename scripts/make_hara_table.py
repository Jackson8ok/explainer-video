# -*- coding: utf-8 -*-
"""
make_hara_table.py —— 生成 v3 样例用的 HARA 评分表示意图（public/images/hara-table.jpg，1600×1000）

版式（演示用简化表，非正式标准表格）:
  行 = 严重度 S3 很高 / S2 高 / S1 一般
  列 = 暴露概率 E1 极低 / E2 低 / E3 中 / E4 高
  单元格 = ASIL 等级（QM / A / B / C / D），D 用强调色描边
配合 WebShot 的 hl=0.759,0.30,0.197,0.21 与 Magnifier 的 fx=0.858, fy=0.405 使用。

用法: python scripts/make_hara_table.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "images", "hara-table.jpg")

W, H = 1600, 1000
BG = "#f5f7fa"
INK = "#0f1b2e"
SUB = "#64748b"

FONT_REG = r"C:\Windows\Fonts\msyh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"


def f(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


LEVEL = {
    "QM": ("#e5e7eb", "#475569"),
    "A": ("#cdeef3", "#0e7490"),
    "B": ("#c7d7fb", "#1d4ed8"),
    "C": ("#d8d0fb", "#5b21b6"),
    "D": ("#ffd9b0", "#9a3412"),
}

ROWS = [
    ("S3", "很高", ["A", "B", "C", "D"]),
    ("S2", "高", ["QM", "A", "B", "C"]),
    ("S1", "一般", ["QM", "QM", "A", "B"]),
]
COLS = [("E1", "极低"), ("E2", "低"), ("E3", "中"), ("E4", "高")]

# 表格几何：x 70..1530，行头 200，4 列 × 315
X0 = 70
ROW_HDR_W = 200
COL_W = 315
Y0 = 210
HDR_H = 90
ROW_H = 210


def center_text(d, cx, cy, lines, fill=INK):
    """lines: [(text, font, fill)] 竖向居中堆叠"""
    gaps = 6
    hs = []
    for text, font, _ in lines:
        bb = d.textbbox((0, 0), text, font=font)
        hs.append(bb[3] - bb[1])
    total = sum(hs) + gaps * (len(lines) - 1)
    y = cy - total / 2
    for (text, font, col), h in zip(lines, hs):
        bb = d.textbbox((0, 0), text, font=font)
        w = bb[2] - bb[0]
        d.text((cx - w / 2 - bb[0], y - bb[1]), text, font=font, fill=col)
        y += h + gaps


def main():
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # 标题区
    d.text((70, 48), "HARA 评分表（示例）", font=f(56, True), fill=INK)
    d.text((70, 132), "可控性 C3 · 严重度 × 暴露概率 → ASIL", font=f(30), fill=SUB)

    # 表头
    d.rounded_rectangle(
        (X0, Y0, X0 + ROW_HDR_W - 8, Y0 + HDR_H - 8), radius=14, fill="#e8edf4"
    )
    center_text(
        d,
        X0 + (ROW_HDR_W - 8) / 2,
        Y0 + (HDR_H - 8) / 2,
        [("严重度 ↓", f(26, True), INK), ("暴露概率 →", f(22), SUB)],
    )
    for j, (code, label) in enumerate(COLS):
        cx = X0 + ROW_HDR_W + j * COL_W
        d.rounded_rectangle((cx, Y0, cx + COL_W - 8, Y0 + HDR_H - 8), radius=14, fill="#e8edf4")
        center_text(
            d,
            cx + (COL_W - 8) / 2,
            Y0 + (HDR_H - 8) / 2,
            [("{} {}".format(code, label), f(32, True), INK)],
        )

    # 数据行
    for i, (code, label, cells) in enumerate(ROWS):
        cy = Y0 + HDR_H + i * ROW_H
        d.rounded_rectangle(
            (X0, cy, X0 + ROW_HDR_W - 8, cy + ROW_H - 8), radius=14, fill="#ffffff",
            outline="#d7dfea", width=2,
        )
        center_text(
            d,
            X0 + (ROW_HDR_W - 8) / 2,
            cy + (ROW_H - 8) / 2,
            [(code, f(44, True), INK), (label, f(28), SUB)],
        )
        for j, lv in enumerate(cells):
            cx = X0 + ROW_HDR_W + j * COL_W
            bg, fg = LEVEL[lv]
            box = (cx, cy, cx + COL_W - 8, cy + ROW_H - 8)
            d.rounded_rectangle(box, radius=18, fill=bg)
            if lv == "D":
                d.rounded_rectangle(box, radius=18, outline="#ff9f45", width=7)
            center_text(d, cx + (COL_W - 8) / 2, cy + (ROW_H - 8) / 2, [(lv, f(64, True), fg)])

    # 脚注
    d.text(
        (70, 944),
        "示例性简化表 · 仅用于演示（正式评估按 ISO 26262-3 HARA 流程）",
        font=f(24),
        fill=SUB,
    )

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    img.save(OUT, quality=92)
    print("saved", OUT, img.size)


if __name__ == "__main__":
    main()
