#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
style_learn.py — v5.3 Step ②：离线拉片学风格（视频 → style.json 草案）

输入一条参考视频（或一个视频目录），抽帧统计画面特征 → 推断风格包 token →
写出 `styles/<id>/style.json`（可直接被 compile.mjs 的 `style: <id>` 使用）+
`styles/<id>/report.md`（测量依据 / 置信度 / 待人工或 VLM 补的字段）。

    python scripts/style_learn.py <参考视频.mp4 | 目录> --id <id> \
        [--name 中文名] [--name-en 英文名] [--desc 描述] \
        [--frames 16] [--out styles/<id>] [--force] [--no-write]

不依赖任何大模型 / API key：纯本地 numpy + opencv 统计。能推断的：
  底色三段 bg0/bg1/bg2、墨色 ink（+派生 body/sub/mute）、强调/辅助色
  accent/cyan/violet/up/down（按色相聚类映射）、图表色板、卡片色、
  辉光 glow（高饱和核外圈亮度抬升）、暗角 vignette（角/中亮度比）、
  底纹点阵 dots（周期/点径/透明度）、字幕条 caption（底色/字色/高亮色）、
  背景类型（深色高饱和 → aurora，否则 plain）。
推断不了（草案里继承 default 或写中性推测，report.md 明确标出）：
  字体 fontFamily、圆角 radius、描边宽度、阴影 shadow、默认转场 transition、
  动效节奏。这些留给人工或后续 VLM 精修。

依赖：numpy、opencv-python（cv2）。见 styles/README.md「Step ② 拉片学风格」。
"""
import argparse
import datetime
import json
import os
import re
import sys

try:
    import numpy as np
    import cv2
except Exception as e:  # pragma: no cover
    print("✗ 需要 numpy 与 opencv-python：pip install numpy opencv-python（%s）" % e)
    sys.exit(1)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLES_DIR = os.path.join(ROOT, "styles")
VIDEO_EXT = (".mp4", ".mov", ".mkv", ".webm", ".m4v")

# ============================ 颜色小工具 ============================


def hexc(rgb):
    return "#%02x%02x%02x" % tuple(int(round(max(0.0, min(1.0, float(c))) * 255)) for c in rgb)


def rgb_of(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def lum_of(rgb):
    return 0.2126 * float(rgb[0]) + 0.7152 * float(rgb[1]) + 0.0722 * float(rgb[2])


def lum_hex(h):
    return lum_of(rgb_of(h))


def mix_hex(h1, h2, t):
    return hexc(rgb_of(h1) * (1 - t) + rgb_of(h2) * t)


def rgba_str(h, a):
    r, g, b = [int(round(float(c) * 255)) for c in rgb_of(h)]
    return "rgba(%d,%d,%d,%s)" % (r, g, b, ("%.2f" % a).rstrip("0").rstrip("."))


def hsv_vec(rgb):
    """rgb: HxWx3 float → h(0..360), s(0..1), v(0..1) 数组"""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1)
    mn = rgb.min(-1)
    d = mx - mn
    v = mx
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    m = d > 1e-6
    rr = np.where(m, r, 0)
    gg = np.where(m, g, 0)
    bb = np.where(m, b, 0)
    h = np.where(mx == rr, ((gg - bb) / np.maximum(d, 1e-6)) % 6,
                 np.where(mx == gg, (bb - rr) / np.maximum(d, 1e-6) + 2,
                          (rr - gg) / np.maximum(d, 1e-6) + 4)) * 60
    return np.where(m, h, 0), s, v


def lum_img(fr):
    return 0.2126 * fr[..., 0] + 0.7152 * fr[..., 1] + 0.0722 * fr[..., 2]


def mode_color(pix, q=16):
    """量化直方图众数 → (mean rgb, 占比)"""
    if len(pix) == 0:
        return None, 0.0
    idx = np.clip(np.floor(pix * q).astype(np.int32), 0, q - 1)
    key = idx[:, 0] * q * q + idx[:, 1] * q + idx[:, 2]
    vals, counts = np.unique(key, return_counts=True)
    k = vals[counts.argmax()]
    sel = key == k
    return pix[sel].mean(0), float(counts.max()) / len(pix)


def flat_mask(fr, thr=0.012):
    """梯度平坦区（背景/卡片内部），排除文字与描边"""
    L = lum_img(fr)
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)
    g = np.sqrt(gx * gx + gy * gy) / 4.0
    return g < thr, L


# ============================ 抽帧 ============================


def read_frames(path, n, maxw=960):
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError("无法打开视频：%s" % path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = total / fps if fps else 0.0
    frames = []
    w0 = h0 = 0
    for i in range(n):
        t = dur * (i + 0.5) / n
        idx = min(max(total - 1, 0), int(round(t * fps)))
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, fr = cap.read()
        if not ok:
            continue
        if w0 == 0:
            h0, w0 = fr.shape[:2]
        fr = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        h, w = fr.shape[:2]
        if w > maxw:
            fr = cv2.resize(fr, (maxw, int(round(h * maxw / w))), interpolation=cv2.INTER_AREA)
        frames.append((t, fr))
    cap.release()
    if not frames:
        raise RuntimeError("视频读不到帧：%s" % path)
    return dict(fps=fps, total=total, dur=dur, w0=w0, h0=h0, frames=frames)


def read_full_frames(path, n, maxw=1920):
    """底纹探测用：原分辨率（上限 1920）抽帧"""
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return []
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = total / fps if fps else 0.0
    out = []
    for i in range(n):
        t = dur * (i + 0.5) / n
        idx = min(max(total - 1, 0), int(round(t * fps)))
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, fr = cap.read()
        if not ok:
            continue
        fr = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        h, w = fr.shape[:2]
        if w > maxw:
            fr = cv2.resize(fr, (maxw, int(round(h * maxw / w))), interpolation=cv2.INTER_AREA)
        out.append(fr)
    cap.release()
    return out


# ============================ 各项测量 ============================


def measure_background(frames):
    """bg1 = 全画面平坦区众数；bg0/bg2 = 顶/底居中细条众数（避开暗角与内容）"""
    b1s, b0s, b2s, sats = [], [], [], []
    for _, fr in frames:
        H, W = fr.shape[:2]
        m, _L = flat_mask(fr)
        pix = fr[m]
        if len(pix) < 500:
            continue
        bg1, _ = mode_color(pix)
        b1s.append(bg1)
        hh, ss, vv = hsv_vec(fr[m].reshape(1, -1, 3).transpose(0, 1, 2))
        sats.append(float(np.median(ss)))

        def strip(x0, x1, y0, y1):
            mm = m[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
            pp = fr[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)][mm]
            return mode_color(pp)[0] if len(pp) > 60 else None

        t = strip(0.25, 0.75, 0.0, 0.045)
        b = strip(0.25, 0.75, 0.955, 1.0)
        if t is not None:
            b0s.append(t)
        if b is not None:
            b2s.append(b)
    if not b1s:
        raise RuntimeError("画面里找不到足够的平坦背景区（视频太短或太花）")
    bg1 = np.median(np.array(b1s), axis=0)
    bg0 = np.median(np.array(b0s), axis=0) if b0s else bg1
    bg2 = np.median(np.array(b2s), axis=0) if b2s else bg1
    return bg0, bg1, bg2, float(np.median(sats))


def measure_text(frames, bg1):
    """中央区低饱和、与底色反差大的像素 → 按反差排序取最实的一档当 ink"""
    bg_l = lum_of(bg1)
    chunks = []
    for _, fr in frames:
        H, W = fr.shape[:2]
        h, s, v = hsv_vec(fr)
        L = lum_img(fr)
        Y0, Y1 = int(0.08 * H), int(0.76 * H)
        X0, X1 = int(0.10 * W), int(0.90 * W)
        reg_l = L[Y0:Y1, X0:X1]
        reg_s = s[Y0:Y1, X0:X1]
        reg_c = fr[Y0:Y1, X0:X1]
        m = (reg_s < 0.25) & (np.abs(reg_l - bg_l) > 0.18)
        if m.sum() > 0:
            chunks.append(reg_c[m])
    if not chunks:
        return None, 0
    alltext = np.concatenate(chunks)
    rng = np.random.default_rng(0)
    if len(alltext) > 200000:
        alltext = alltext[rng.choice(len(alltext), 200000, replace=False)]
    tl = 0.2126 * alltext[:, 0] + 0.7152 * alltext[:, 1] + 0.0722 * alltext[:, 2]
    order = np.argsort(tl if bg_l > 0.5 else -tl)
    n = len(alltext)
    seg = alltext[order[:max(30, int(n * 0.02))]]
    return seg.mean(0), n


def measure_accents(frames, bg1, K=10):
    """高饱和像素 k-means 聚类 → 排除底色派 → 按色相映射语义色"""
    pix_all = []
    for _, fr in frames:
        h, s, v = hsv_vec(fr)
        m = (s > 0.35) & (v > 0.25)
        if m.sum() > 0:
            pix_all.append(fr[m])
    if not pix_all:
        return []
    acc = np.concatenate(pix_all)
    rng = np.random.default_rng(0)
    if len(acc) > 60000:
        acc = acc[rng.choice(len(acc), 60000, replace=False)]
    acc = acc.astype(np.float32)
    cv2.setRNGSeed(0)
    _, labels, centers = cv2.kmeans(
        acc, K, None,
        (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    cnt = np.bincount(labels.ravel(), minlength=K)
    hh, ss, vv = hsv_vec(centers.reshape(1, K, 3).astype(np.float32))
    out = []
    for k in range(K):
        c = centers[k]
        d_bg = float(np.abs(c - bg1).max())
        w = float(cnt[k]) / float(cnt.sum())
        item = dict(hex=hexc(c), rgb=c, w=w, h=float(hh[0, k] % 360), s=float(ss[0, k]), v=float(vv[0, k]),
                    d_bg=d_bg)
        # 排除：底色自身/暗底噪点（离底色太近、太暗、太灰）
        item["ok"] = (d_bg > 0.16) and (item["v"] >= 0.22) and (item["s"] >= 0.28)
        out.append(item)
    out.sort(key=lambda x: -x["w"])
    return out


def hue_in(h, ranges):
    for lo, hi in ranges:
        if lo <= h <= hi:
            return True
    return False


def infer_roles(clusters):
    """色相 → 语义色角色 + 调色板。返回 (roles, extras, notes)"""
    ok = [c for c in clusters if c["ok"]]
    notes = []
    used = set()
    fallback = set()

    def take(idx):
        used.add(idx)
        return clusters[idx]

    def best(ranges, pred=None):
        cand = []
        for i, c in enumerate(clusters):
            if not c["ok"] or i in used:
                continue
            if not hue_in(c["h"], ranges):
                continue
            if pred and not pred(c):
                continue
            cand.append(i)
        if not cand:
            return None
        cand.sort(key=lambda i: -clusters[i]["w"])
        return take(cand[0])

    roles = {}
    # —— accent：暖色优先（红/橙 > 黄）——
    acc = best([(335, 360), (0, 30)])
    if acc is None:
        acc = best([(30, 52)])
    if acc is None:
        acc = best([(52, 72)])
    if acc is None:
        rest = [i for i, c in enumerate(clusters) if c["ok"] and i not in used]
        if rest:
            rest.sort(key=lambda i: -clusters[i]["w"])
            acc = take(rest[0])
    if acc is None:
        notes.append("未找到高饱和强调色 → accent 回退到 default #ff9f45（低置信）")
        roles["accent"] = "#ff9f45"
        roles["accent_src"] = None
        fallback.add("accent")
    else:
        roles["accent"] = acc["hex"]
        roles["accent_src"] = acc

    # —— down：红系；若 accent 本身是红 → down = accent ——
    if acc is not None and hue_in(acc["h"], [(335, 360), (0, 15)]):
        roles["down"] = acc["hex"]
    else:
        d = best([(335, 360), (0, 15)])
        roles["down"] = d["hex"] if d is not None else mix_hex(roles["accent"], "#000000", 0.15)
        if d is None:
            notes.append("未找到红系聚类 → down 由 accent 压暗 15% 推测（低置信）")
            fallback.add("down")

    # —— up：绿系 ——
    u = best([(95, 165)])
    if u is not None:
        roles["up"] = u["hex"]
    else:
        hx = "#3f9e63" if lum_hex(roles["accent"]) < 0.6 else "#2f8f57"
        roles["up"] = hx
        fallback.add("up")
        notes.append("未找到绿系聚类 → up 回退 %s（低置信）" % hx)

    # —— cyan：青/蓝 ——
    c = best([(168, 222)])
    if c is not None:
        roles["cyan"] = c["hex"]
    else:
        roles["cyan"] = "#2a6f97" if lum_hex(roles["accent"]) < 0.5 else "#3f8fd0"
        fallback.add("cyan")
        notes.append("未找到青/蓝系聚类 → cyan 回退 %s（低置信）" % roles["cyan"])

    # —— violet：紫 ——
    v = best([(232, 300)])
    if v is not None:
        roles["violet"] = v["hex"]
    else:
        roles["violet"] = "#7b5ea7" if lum_hex(roles["accent"]) < 0.5 else "#8f83ff"
        fallback.add("violet")
        notes.append("未找到紫系聚类 → violet 回退 %s（低置信）" % roles["violet"])

    # —— palette：实测语义色 → 其余聚类（按占比）→ 回退语义色，去重后取 6 ——
    palette = []
    fb_list = []
    for key in ("accent", "cyan", "violet", "up", "down"):
        hx = roles[key]
        if hx in palette:
            continue
        if key in fallback:
            fb_list.append(hx)
        else:
            palette.append(hx)
    extras = []
    for i, cl in enumerate(clusters):
        if not cl["ok"] or i in used:
            continue
        hx = cl["hex"]
        dup = False
        for p in palette + extras:
            prgb = rgb_of(p)
            if float(np.abs(prgb - cl["rgb"]).max()) < 0.10:
                dup = True
                break
            ph, ps, pv = hsv_vec(prgb.reshape(1, 1, 3))
            dh = abs(float(ph[0, 0]) - cl["h"])
            dh = min(dh, 360.0 - dh)
            if dh < 25.0 and abs(float(ps[0, 0]) - cl["s"]) < 0.3:
                dup = True  # 同色相近似（如黄/浅黄、红/粉）不重复进色板
                break
        if not dup:
            extras.append(hx)
    palette_full = (palette + extras + fb_list)[:6]
    return roles, extras, palette_full, notes


def measure_glow(frames):
    """高饱和亮核（S>.45, L>.3）外圈：相对远处基线（dist 35–70）的亮度剖面。
    正抬升（halo）→ 柔光；负值 → 硬/软投影。返回 (halo, profile_sample)"""
    prof_acc = np.zeros(32)
    prof_cnt = np.zeros(32)
    for _, fr in frames:
        L = lum_img(fr)
        h, s, v = hsv_vec(fr)
        core = ((s > 0.45) & (L > 0.30)).astype(np.uint8)
        if core.sum() < 50:
            continue
        core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        if core.sum() < 30:
            continue
        dist = cv2.distanceTransform(1 - core, cv2.DIST_L2, 3)
        base_mask = (dist >= 35) & (dist <= 70)
        if base_mask.sum() < 500:
            continue
        base = float(np.median(L[base_mask]))
        for d in range(1, 33):
            m = (dist > d - 0.5) & (dist <= d + 0.5)
            if m.sum() > 0:
                prof_acc[d - 1] += float((L[m] - base).mean()) * m.sum()
                prof_cnt[d - 1] += m.sum()
    if prof_cnt[0] == 0:
        return 0.0, []
    prof = prof_acc / np.maximum(prof_cnt, 1)
    halo = float(np.mean(np.maximum(prof[2:14], 0.0)))  # d=3..14
    return halo, [round(float(x), 3) for x in prof[:16]]


def measure_vignette(frames, bg1):
    """四角小块亮度 / 左右中段竖条亮度 → 压暗比值"""
    ratios = []
    bg_l = lum_of(bg1)
    big_diff = np.abs(np.array([(0.2, 0.2, 0.2), (0.8, 0.8, 0.8)], dtype=np.float32) - bg1).max()
    for _, fr in frames:
        H, W = fr.shape[:2]
        m, L = flat_mask(fr)
        # 只取与底色接近的平坦像素（避免把卡片/彩带当背景）
        near = np.abs(fr - bg1.reshape(1, 1, 3)).max(-1) < 0.12

        def mean_l(x0, x1, y0, y1):
            mm = (m & near)[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
            ll = L[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
            return float(ll[mm].mean()) if mm.sum() > 25 else None

        cs = [mean_l(0, 0.07, 0, 0.08), mean_l(0.93, 1, 0, 0.08),
              mean_l(0, 0.07, 0.92, 1), mean_l(0.93, 1, 0.92, 1)]
        ms = [mean_l(0, 0.06, 0.35, 0.65), mean_l(0.94, 1, 0.35, 0.65)]
        if any(c is None for c in cs) or any(x is None for x in ms):
            continue
        cl = float(np.mean(cs))
        ml = float(np.mean(ms))
        if ml > max(0.05, bg_l * 0.3):
            ratios.append(cl / ml)
    if not ratios:
        return 0.0, None
    ratio = float(np.median(ratios))
    vig = max(0.0, min(0.5, (1.0 - ratio) * 2.2)) if ratio < 0.975 else 0.0
    return vig, ratio


def measure_caption(frames, bg1, ink_hex, accent_hex):
    """底部字幕条：最大连通块 → 内部众数=底色；高饱和高分位=高亮色"""
    bg_l = lum_of(bg1)
    found = []
    for _, fr in frames:
        H, W = fr.shape[:2]
        Yc0 = int(0.77 * H)
        band = fr[Yc0:int(0.96 * H)]
        db = np.abs(band - bg1.reshape(1, 1, 3)).max(-1) > 0.10
        mm = cv2.dilate(db.astype(np.uint8), np.ones((5, 5), np.uint8))
        nc, lab, st, _ = cv2.connectedComponentsWithStats(mm, 8)
        if nc <= 1:
            continue
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        x, y, w_, h_ = [int(v) for v in st[big, :4]]
        bw, bh = w_ / W, h_ / H
        if bw > 0.6 or bw < 0.06 or bh > 0.16 or bh < 0.04:
            continue
        inner = band[y + int(h_ * 0.18):y + h_ - int(h_ * 0.18),
                     x + int(w_ * 0.10):x + w_ - int(w_ * 0.10)]
        if inner.size < 150:
            continue
        iin = inner.reshape(-1, 3)
        cm, cf = mode_color(iin, 24)
        if cf < 0.03:
            continue
        hh, ss, vv = hsv_vec(inner.reshape(1, -1, 3))
        ss = ss[0]
        vv = vv[0]
        hp = (ss > 0.30) & (vv > 0.35)
        hl = None
        if hp.sum() > 12:
            score = ss[hp] * vv[hp]
            k = max(4, int(len(score) * 0.15))
            top = np.argsort(-score)[:k]
            hl = hexc(iin[hp][top].mean(0))
        found.append(dict(bg=cm, bg_hex=hexc(cm), conf=cf, hl=hl, n_hl=int(hp.sum()),
                          bbox=(x / W, (Yc0 + y) / H, bw, bh)))
    if not found:
        return dict(detected=False, bg="#000000", color="#ffffff", highlight=accent_hex, conf=0.0, hl_hex=None)
    bgm = np.median(np.array([f["bg"] for f in found]), axis=0)
    hsl = [f["hl"] for f in found if f["hl"]]
    hl_hex = None
    if hsl:
        rr = np.array([rgb_of(h) for h in hsl])
        hl_hex = hexc(np.median(rr, axis=0))
    cap_bg = hexc(bgm)
    cap_light = lum_hex(cap_bg) > 0.5
    return dict(detected=True, bg=cap_bg, color=(ink_hex if cap_light else "#ffffff"),
                highlight=(hl_hex or accent_hex), conf=float(np.median([f["conf"] for f in found])),
                hl_hex=hl_hex, n=len(found), n_hl=int(np.median([f["n_hl"] for f in found])),
                bbox=tuple(round(float(np.median([f["bbox"][i] for f in found])), 3) for i in range(4)))


def measure_card(frames, bg1):
    """中央区非底色的平坦众数 → 卡片底色"""
    cands = {}
    k = 24
    for _, fr in frames:
        H, W = fr.shape[:2]
        m, _L = flat_mask(fr)
        cm = m[int(0.15 * H):int(0.75 * H), int(0.15 * W):int(0.85 * W)]
        cp = fr[int(0.15 * H):int(0.75 * H), int(0.15 * W):int(0.85 * W)][cm]
        if len(cp) < 500:
            continue
        d = np.abs(cp - bg1).max(-1)
        cp2 = cp[d > 0.04]
        if len(cp2) < 300:
            continue
        idx = np.clip(np.floor(cp2 * k).astype(np.int32), 0, k - 1)
        key = idx[:, 0] * k * k + idx[:, 1] * k + idx[:, 2]
        vals, counts = np.unique(key, return_counts=True)
        kk = vals[counts.argmax()]
        sel = key == kk
        cov = float(sel.sum()) / max(1, len(cp))
        if cov < 0.18:
            continue
        cc = cp2[sel].mean(0)
        if float(np.abs(cc - bg1).max()) < 0.04:
            continue
        hx = hexc(cc)
        d0 = cands.setdefault(hx, dict(covs=[], rgb=cc, hits=0))
        d0["covs"].append(cov)
        d0["hits"] += 1
    if not cands:
        return None, 0.0
    best_hx = None
    best_score = -1
    for hx, d0 in cands.items():
        if d0["hits"] < 2 and len(cands) > 1:
            continue
        sc = float(np.median(d0["covs"])) * 100 + d0["hits"]
        if sc > best_score:
            best_score = sc
            best_hx = hx
    if best_hx is None:
        return None, 0.0
    return best_hx, float(np.median(cands[best_hx]["covs"]))


def measure_texture(frames_full, ink_hex, bg1):
    """底纹点阵：在若干背景补丁（四角内容区外）里挑证据最强的一块 ——
    去低频残差 → 连通域数点（数量/面积/极性）+ 频谱找周期。
    点太淡（连通域 <20）或频谱无周期峰 → 返回 None 判定（附原因）"""
    PATCHES = [(0.02, 0.34, 0.08, 0.34), (0.66, 0.98, 0.08, 0.34),
               (0.02, 0.32, 0.60, 0.86), (0.68, 0.98, 0.60, 0.86)]
    cands = []
    for fi, fr in enumerate(frames_full):
        H, W = fr.shape[:2]
        L = lum_img(fr)
        for (x0, x1, y0, y1) in PATCHES:
            p = L[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
            if p.shape[0] < 60 or p.shape[1] < 60:
                continue
            gy, gx = np.gradient(p)
            g = np.sqrt(gx * gx + gy * gy) * 2.0
            clean = float(np.percentile(g, 95))
            if clean > 0.015:  # 有内容/描边，不是干净背景
                continue
            resid = p - cv2.GaussianBlur(p, (0, 0), 3)
            rstd = float(resid.std())
            sigma = 1.4826 * float(np.median(np.abs(resid - np.median(resid))))
            thr = max(4.0 * sigma, 0.008)
            bw = (np.abs(resid) > thr).astype(np.uint8)
            n, lab, st, _cen = cv2.connectedComponentsWithStats(bw, 8)
            comps = []
            for j in range(1, n):
                a = int(st[j, cv2.CC_STAT_AREA])
                if a < 1 or a > 80:
                    continue
                mm = lab == j
                comps.append((a, float(resid[mm].mean())))
            ncomp = len(comps)
            # 频谱找周期
            win = np.hanning(resid.shape[1])[None, :] * np.hanning(resid.shape[0])[:, None]
            F = np.abs(np.fft.rfft2(resid * win)) ** 2
            px = F.sum(0)
            py = F.sum(1)

            def dom(prof, P, minper=12, maxper=80):
                kmin = int(np.ceil(P / maxper))
                kmax = min(int(np.floor(P / minper)), len(prof) - 2)
                if kmax <= kmin + 1:
                    return None, 0.0
                seg = prof[kmin:kmax]
                k = kmin + int(np.argmax(seg))
                a, b, c = prof[k - 1], prof[k], prof[k + 1]
                den = a - 2 * b + c
                d = 0.5 * (a - c) / den if abs(den) > 1e-12 else 0.0
                d = max(-0.5, min(0.5, float(d)))
                return P / (k + d), float(prof[k] / (np.median(seg) + 1e-12))

            perx, snrx = dom(px, resid.shape[1])
            pery, sny = dom(py, resid.shape[0])
            # 只有点状连通域够多（>=20）时，频谱证据才计入得分（避免噪声假峰）
            score = ncomp + (40.0 * max(0.0, snrx + sny - 2.0) if ncomp >= 20 else 0.0)
            c = dict(clean=clean, rstd=rstd, ncomp=ncomp, comps=comps, perx=perx, snrx=snrx,
                     pery=pery, sny=sny, frame=fi, W=W, patch=(x0, y0), score=score)
            cands.append(c)
    if not cands:
        return None
    best = max(cands, key=lambda c: c["score"])
    info = dict(clean=best["clean"], rstd=best["rstd"], ncomp=best["ncomp"], perx=best["perx"],
                snrx=best["snrx"], pery=best["pery"], sny=best["sny"], frame=best["frame"],
                score=best["score"])
    scale = 1920.0 / float(best["W"])  # 像素 → 设计像素（1920 宽画布）
    info["scale"] = scale
    comps = best["comps"]
    info["reason"] = None
    if len(comps) < 20:
        info["reason"] = "点状连通域不足（%d < 20），底纹过淡或不存在" % len(comps)
        return info
    strong = []
    if best["snrx"] >= 2.2 and best["perx"] is not None:
        strong.append(best["perx"])
    if best["sny"] >= 2.2 and best["pery"] is not None:
        strong.append(best["pery"])
    if not strong:
        info["reason"] = "频谱无显著周期峰（snr x=%.1f y=%.1f）" % (best["snrx"], best["sny"])
        return info
    period_px = float(np.mean(strong))
    spacing = int(round(period_px * scale))
    if spacing < 14 or spacing > 160:
        info["reason"] = "周期换算间距 %d design px 超出范围" % spacing
        return info
    signs = np.array([c[1] for c in comps])
    neg = signs < 0
    polarity = -1 if neg.sum() >= len(signs) - neg.sum() else 1
    sel = signs if polarity < 0 else -signs
    sel = sel[sel > 0]
    delta = float(np.mean(sel)) if len(sel) else 0.0
    areas = np.array([c[0] for c in comps], dtype=np.float32)
    r_px = float(np.sqrt(np.median(areas) / np.pi))
    delta_lum = abs(lum_hex(ink_hex) - lum_of(bg1))
    raw = delta / max(delta_lum, 0.2)
    # 低分辨率下小点被降采样稀释 → 按点径补偿（r_px≥2 即 1080p 参考片时不补偿）
    gain = 1.0 + 9.0 * max(0.0, 1.0 - r_px / 2.0)
    alpha = max(0.05, min(0.28, raw * gain))
    info.update(spacing=spacing, dot=round(max(1.0, min(5.0, r_px * scale * 1.12)), 1),
                alpha=round(alpha, 2), delta=delta, raw=raw, gain=gain, r_px=r_px,
                polarity=("darker" if polarity < 0 else "lighter"))
    return info


# ============================ 组装风格包 ============================


def build_style(aid, name, name_en, desc, source, m):
    light = m["light"]
    bg0, bg1, bg2 = m["bg0"], m["bg1"], m["bg2"]
    ink = m["ink"]
    roles = m["roles"]
    accent, cyan, violet, up, down = roles["accent"], roles["cyan"], roles["violet"], roles["up"], roles["down"]
    sub = mix_hex(ink, bg1, 0.32)
    body = mix_hex(ink, bg1, 0.12)
    mute = mix_hex(ink, bg1, 0.56)
    card = m["card"] or ("#ffffff" if light else None)
    color = dict(bg0=bg0, bg1=bg1, bg2=bg2, ink=ink, body=body, sub=sub, mute=mute,
                 accent=accent, cyan=cyan, violet=violet, up=up, down=down)
    if card:
        color["card"] = card
    if light:
        color.update(cardLine=ink, onAccent="#ffffff", onMedia="#ffffff", scrim=ink, dim=ink,
                     surface=mix_hex(bg2, card or "#ffffff", 0.55), surface2=(card or "#ffffff"),
                     vignette=ink, flash=(card or "#ffffff"), shadow=ink)
    else:
        color.update(onAccent=bg0, onMedia="#ffffff",
                     scrim=mix_hex(bg0, "#000000", 0.45), dim=mix_hex(bg0, "#000000", 0.62),
                     surface=mix_hex(bg0, bg1, 0.55), surface2=mix_hex(bg1, "#ffffff", 0.035),
                     vignette=mix_hex(bg0, "#000000", 0.68), flash="#ffffff", shadow="#000000")

    style = {
        "id": aid,
        "name": name or aid,
        "nameEn": name_en or aid,
        "description": desc or "由 style_learn.py 从参考视频自动学习生成的风格包草案（v5.3 Step ②）——个别 token 为测量/推测值，建议按 report.md 精修",
        "source": source,
        "color": color,
        "effect": {"glow": round(m["glow"], 2), "vignette": round(m["vignette"], 2)},
        "background": ({"kind": "plain", "grid": None,
                        "dots": m["dots"] if m["dots"] else None}
                       if light else
                       dict({"kind": m["bg_kind"]}, **({"dots": m["dots"]} if m["dots"] else {}))),
        "caption": m["caption"],
        "chart": {
            "palette": m["palette"],
            "text": sub,
            "grid": rgba_str(ink, 0.16 if light else 0.08),
            "gridStrong": rgba_str(ink, 0.45 if light else 0.22),
            "tick": rgba_str(ink, 0.58 if light else 0.42),
            "axisLabel": rgba_str(ink, 0.68 if light else 0.50),
            "value": ink,
            "footnote": rgba_str(ink, 0.62 if light else 0.72),
            "pointFill": bg0,
            "areaAlpha": 0.22 if light else 0.34,
        },
    }
    if light:
        # 浅色主题：default 的深色重投影会显脏 → 写一套中性柔影（推测值，report.md 已注明）
        style["shadow"] = {"card": "0 16px 40px rgba(0,0,0,0.16)", "text": "none",
                           "soft": "0 8px 20px rgba(0,0,0,0.18)", "caption": "0 6px 16px rgba(0,0,0,0.2)",
                           "label": "none", "chip": "none", "strong": "0 20px 48px rgba(0,0,0,0.22)"}
        style["caption"].update(border="none", shadow="0 6px 16px rgba(0,0,0,0.2)")
        ex = m["extras"]
        style["window"] = {"bg": card or "#ffffff", "barBg": bg1, "barLine": ink, "urlBg": "#ffffff",
                           "urlLine": ink, "contentBg": color["surface"], "footBg": card or "#ffffff",
                           "footLine": ink, "dots": [accent, (ex[0] if ex else accent), up]}
        style["photo"] = {"frameA": card or "#ffffff", "frameB": bg2, "tape": rgba_str(accent, 0.26),
                          "ink": ink, "mute": mute, "bg": bg2}
    return style


# ============================ 报告 ============================


def write_report(path, style, m, vids, n_frames):
    L = []
    A = L.append
    A("# 风格包 `%s` — 拉片学习报告" % style["id"])
    A("")
    A("- 名称：%s（%s）" % (style["name"], style["nameEn"]))
    A("- 生成：style_learn.py · %s" % datetime.datetime.now().strftime("%Y-%m-%d %H:%M"))
    A("- 参考视频：")
    for v in vids:
        A("  - `%s` — %.2fs · %dx%d · %d 帧采样" % (v["name"], v["dur"], v["w0"], v["h0"], v["sampled"]))
    A("- 主题判定：**%s**（底亮度 %.2f，底色饱和度 %.2f）" % ("浅色" if m["light"] else "深色", lum_hex(m["bg1"]), m["bg_sat"]))
    A("")
    A("## 推断结果（测量 → token）")
    A("")
    A("| token | 值 | 依据 | 置信度 |")
    A("|---|---|---|---|")
    A("| color.bg1 | `%s` | 全画面平坦像素众数 | 高 |" % m["bg1"])
    A("| color.bg0 | `%s` | 顶部居中亮条众数（略受暗角影响） | 中 |" % m["bg0"])
    A("| color.bg2 | `%s` | 底部居中亮条众数（略受暗角影响） | 中 |" % m["bg2"])
    A("| color.ink | `%s` | 中央区低饱和反差像素最实 2%% 均值（%s 像素） | 高 |" % (m["ink"], m["n_text"]))
    A("| color.accent | `%s` | 暖色聚类（h=%.0f°, 占比 %.1f%%） | %s |" % (
        m["roles"]["accent"], (m["roles"]["accent_src"]["h"] if m["roles"]["accent_src"] else -1),
        (100 * m["roles"]["accent_src"]["w"] if m["roles"]["accent_src"] else 0),
        "高" if m["roles"]["accent_src"] else "低（回退）"))
    for key in ("cyan", "violet", "up", "down"):
        A("| color.%s | `%s` | 色相聚类映射 | %s |" % (key, m["roles"][key], "中" if not any(key in n for n in m["role_notes"]) else "低（回退）"))
    A("| color.card | `%s` | 中央区非底色平坦众数（覆盖 %.0f%%） | %s |" % (
        m["card"] or "（未测得，继承 default）", 100 * m["card_cov"], "高" if m["card"] else "—"))
    A("| color.body/sub/mute | `%s` / `%s` / `%s` | 由 ink 与 bg1 按 12%% / 32%% / 56%% 混合派生 | 中（派生） |" % (
        style["color"]["body"], style["color"]["sub"], style["color"]["mute"]))
    cap = m["cap_info"]
    A("| caption.bg | `%s` | 底部最大连通块内部众数（%s） | %s |" % (
        cap["bg"], ("%d 帧命中，内部占比 %.2f" % (cap.get("n", 0), cap["conf"])) if cap["detected"] else "未检出 → 回退 default",
        "高" if cap["detected"] and cap["conf"] >= 0.08 else ("中" if cap["detected"] else "低（回退）")))
    A("| caption.highlight | `%s` | 字幕块内高饱和高分位像素（%s） | %s |" % (
        cap["highlight"], "实测" if cap.get("hl_hex") else "未检出 → 回退 accent",
        "中" if cap.get("hl_hex") else "低（回退）"))
    A("| caption.color | `%s` | 字幕底色亮/暗 → ink 或白 | 中 |" % cap["color"])
    A("| effect.glow | %.2f | 高饱和亮核外圈 d=3..14 平均亮度抬升 %.3f（正值=辉光） | 高 |" % (m["glow"], m["halo"]))
    A("| effect.vignette | %.2f | 四角/左右中段亮度比 %.3f → (1−r)×2.2 | 高 |" % (m["vignette"], m["vig_ratio"] if m["vig_ratio"] is not None else 1.0))
    A("| background.kind | `%s` | %s | 中 |" % (
        m["bg_kind"], "浅色底 → plain" if m["light"] else ("深色 + 底色饱和度高（%.2f>0.35）→ aurora" % m["bg_sat"] if m["bg_kind"] == "aurora" else "深色 + 底色饱和度低 → plain")))
    tx = m.get("texture")
    if m["dots"]:
        d = m["dots"]
        A("| background.dots | size %d · dot %s · alpha %s | 残差连通域 %d 个 + 频谱周期（%s），点径 %.2fpx@%d | 中 |" % (
            d["size"], d["dot"], d["alpha"], tx["ncomp"], ("snr x=%.1f y=%.1f" % (tx.get("snrx", 0), tx.get("sny", 0))), tx.get("r_px", 0), tx.get("scale", 1)))
    else:
        A("| background.dots | null | %s%s | — |" % (
            tx.get("reason", "未检测") if tx else "未检测",
            "；若参考片分辨率较低（<1080p）或底纹极淡可能漏检，可手填 background.dots（见 styles/README.md）" if tx else ""))
    A("| chart.palette | %s | 语义色 + 其余聚类补充 | 中 |" % (" ".join("`%s`" % p for p in m["palette"])))
    A("")
    A("## 未推断 / 推测的字段（待人工或 VLM 精修）")
    A("")
    A("- **fontFamily / fontWeight**：字体识别需要 OCR/VLM —— 继承 default（%s）；若参考片为特殊字体（如楷体），请手改 `fontFamily`。" % style["fontFamily"])
    A("- **radius / cardBorderWidth**：圆角与描边宽度未测量 —— 继承 default（sm 10 / md 18 / lg 28 / 描边 1px）。")
    A("- **transition**：默认转场未推断 —— 继承 default（cut 0.55s）。")
    if m["light"]:
        A("- **shadow / caption.border / window / photo**：浅色主题下 default 的深色重投影会显脏，脚本写了一套中性柔影与派生窗口色（**推测值**，非实测）；参考片若有硬投影/粗描边（如扁平矢量/手绘风格），请按 `styles/flat-vector`、`styles/hand-drawn` 手改。")
        A("- **cardLine**：浅色主题推测为 ink（同手绘包）；粗描边风格请把 `cardBorderWidth` 调为 2。")
    else:
        A("- **cardLine / window / photo / shadow**：深色主题继承 default（玻璃描边、深色窗口、黑色投影）。")
    A("- **chart.grid/gridStrong/tick/axisLabel/footnote/value/areaAlpha**：由 ink 与透明度派生（推测值）。")
    if m["role_notes"]:
        A("- **颜色回退**：" + "；".join(m["role_notes"]))
    A("")
    A("## 原始测量摘要")
    A("")
    A("```")
    A("bg0=%s bg1=%s bg2=%s  bg_sat=%.2f  bg_lum=%.3f" % (m["bg0"], m["bg1"], m["bg2"], m["bg_sat"], lum_hex(m["bg1"])))
    A("ink=%s (n=%d)  halo=%.4f  glow=%.2f  vig_ratio=%s  vignette=%.2f" % (
        m["ink"], m["n_text"], m["halo"], m["glow"], ("%.3f" % m["vig_ratio"]) if m["vig_ratio"] is not None else "n/a", m["vignette"]))
    A("ring profile d1..16: %s" % m["ring"])
    A("accent clusters (ok=可用):")
    for c in m["clusters"][:K_DUMP]:
        A("  %s w=%.1f%% h=%.0f s=%.2f v=%.2f d_bg=%.2f %s" % (
            c["hex"], 100 * c["w"], c["h"], c["s"], c["v"], c["d_bg"], "OK" if c["ok"] else "excluded"))
    if tx:
        A("texture: clean=%.4f rstd=%.4f ncomp=%d perx=%s snrx=%.1f pery=%s sny=%.1f" % (
            tx["clean"], tx["rstd"], tx["ncomp"],
            ("%.1f" % tx["perx"]) if tx.get("perx") else "n/a", tx.get("snrx", 0),
            ("%.1f" % tx["pery"]) if tx.get("pery") else "n/a", tx.get("sny", 0)))
        if "r_px" in tx:
            A("  -> spacing=%d dot=%.1f alpha=%.2f (r_px=%.2f delta=%.4f gain=%.2f %s)" % (
                tx["spacing"], tx["dot"], tx["alpha"], tx["r_px"], tx["delta"], tx["gain"], tx["polarity"]))
    if cap["detected"]:
        A("caption bbox=(x=%.3f y=%.3f w=%.3f h=%.3f) bg=%s conf=%.2f hl=%s n_hl=%d hits=%d" % (
            cap["bbox"][0], cap["bbox"][1], cap["bbox"][2], cap["bbox"][3], cap["bg"], cap["conf"],
            cap.get("hl_hex"), cap.get("n_hl", 0), cap.get("n", 0)))
    A("card=%s cov=%.2f" % (m["card"], m["card_cov"]))
    A("```")
    A("")
    A("## 下一步")
    A("")
    A("1. 样张验证：把 `script/style-swatch.md` 拷一份，front matter 改 `style: %s`，`node scripts/compile.mjs <副本> --out public/storyboard.json` 后 `node scripts/render.mjs --comp ExplainerVideo16x9 --out out/swatch_%s_16x9_draft.mp4 --draft --no-loudnorm`（记得先备份/渲完还原 `public/storyboard.json`）。" % (style["id"], style["id"]))
    A("2. 对照参考视频逐帧看差距，优先精修：字体、圆角、阴影/描边、转场。")
    A("3. 字段含义与取值见 `styles/README.md`。")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


K_DUMP = 10


# ============================ 主流程 ============================


def collect_videos(arg):
    if os.path.isdir(arg):
        vids = []
        for fn in sorted(os.listdir(arg)):
            if fn.lower().endswith(VIDEO_EXT):
                vids.append(os.path.join(arg, fn))
        if not vids:
            raise RuntimeError("目录里没有视频文件（%s）：%s" % ("/".join(VIDEO_EXT), arg))
        return vids
    if not os.path.exists(arg):
        raise RuntimeError("找不到参考视频：%s" % arg)
    return [arg]


def analyze(videos, n_frames):
    vinfos = []
    all_frames = []
    for vi, vp in enumerate(videos):
        rf = read_frames(vp, n_frames)
        vinfos.append(dict(name=os.path.basename(vp), dur=rf["dur"], w0=rf["w0"], h0=rf["h0"], sampled=len(rf["frames"])))
        for (t, fr) in rf["frames"]:
            all_frames.append((vi, t, fr))
    frames = [(t, fr) for (_vi, t, fr) in all_frames]
    m = {}
    # 1. 背景
    bg0, bg1, bg2, bg_sat = measure_background(frames)
    m.update(bg0=hexc(bg0), bg1=hexc(bg1), bg2=hexc(bg2), bg_sat=bg_sat, light=bool(lum_of(bg1) > 0.5))
    # 2. 文字 / 强调色
    ink, n_text = measure_text(frames, bg1)
    m["ink"] = hexc(ink) if ink is not None else ("#1b2130" if m["light"] else "#f2f7fa")
    m["n_text"] = n_text
    clusters = measure_accents(frames, bg1)
    roles, extras, palette, notes = infer_roles(clusters)
    m.update(clusters=clusters, roles=roles, extras=extras, palette=palette, role_notes=notes)
    # 3. 辉光 / 暗角
    halo, ring = measure_glow(frames)
    m["halo"] = halo
    m["ring"] = ring
    m["glow"] = max(0.0, min(1.0, halo / 0.035)) if halo > 0.012 else 0.0
    vig, ratio = measure_vignette(frames, bg1)
    m["vignette"] = vig
    m["vig_ratio"] = ratio
    # 4. 字幕条 / 卡片
    cap = measure_caption(frames, bg1, m["ink"], roles["accent"])
    m["caption"] = dict(bg=cap["bg"], color=cap["color"], highlight=cap["highlight"])
    m["cap_info"] = cap
    card, cov = measure_card(frames, bg1)
    m["card"] = card
    m["card_cov"] = cov
    # 5. 背景类型 / 底纹
    m["bg_kind"] = "aurora" if ((not m["light"]) and bg_sat > 0.35) else "plain"
    tex = None
    dots = None
    for vi, vp in enumerate(videos):
        full = read_full_frames(vp, n_frames)
        if not full:
            continue
        info = measure_texture(full, m["ink"], bg1)
        if info is None:
            continue
        if tex is None or info.get("score", 0) > tex.get("score", 0):
            tex = info
    m["texture"] = tex
    if tex and "spacing" in tex:
        dots = dict(color=m["ink"], alpha=tex["alpha"], size=int(tex["spacing"]), dot=tex["dot"])
    m["dots"] = dots
    return m, vinfos


def main():
    ap = argparse.ArgumentParser(description="v5.3 Step ②：离线拉片学风格（参考视频 → styles/<id>/style.json 草案 + report.md）")
    ap.add_argument("ref", help="参考视频路径，或包含视频的目录")
    ap.add_argument("--id", required=True, help="风格包 id（小写字母/数字/-/_，如 learned-flat）")
    ap.add_argument("--name", default=None, help="中文名（默认 = id）")
    ap.add_argument("--name-en", default=None, help="英文名（默认 = id）")
    ap.add_argument("--desc", default=None, help="一句话描述")
    ap.add_argument("--frames", type=int, default=16, help="每条视频采样帧数（默认 16）")
    ap.add_argument("--out", default=None, help="输出目录（默认 styles/<id>）")
    ap.add_argument("--force", action="store_true", help="覆盖已存在的输出目录")
    ap.add_argument("--no-write", action="store_true", help="只打印 style.json，不写文件")
    args = ap.parse_args()

    aid = args.id.strip()
    if not re.match(r"^[a-z0-9][a-z0-9_-]{1,30}$", aid):
        print("✗ 风格包 id 不合法（要小写字母/数字/-/_，2–31 位）：%s" % aid)
        sys.exit(1)
    out_dir = args.out or os.path.join(STYLES_DIR, aid)
    if os.path.exists(os.path.join(out_dir, "style.json")) and not (args.force or args.no_write):
        print("✗ 风格包已存在：%s（加 --force 覆盖）" % os.path.relpath(out_dir, ROOT))
        sys.exit(1)

    try:
        videos = collect_videos(args.ref)
        m, vinfos = analyze(videos, max(4, args.frames))
    except Exception as e:
        print("✗ %s" % e)
        sys.exit(1)

    source = "style_learn.py 离线学习：" + ", ".join(v["name"] for v in vinfos)
    style = build_style(aid, args.name, args.name_en, args.desc, source, m)

    # 报告里要用到 style.fontFamily（继承 default 的说明）
    style_for_report = dict(style)
    try:
        with open(os.path.join(STYLES_DIR, "default", "style.json"), encoding="utf-8") as f:
            dflt = json.load(f)
        style_for_report["fontFamily"] = dflt.get("fontFamily", "（default）")
    except Exception:
        style_for_report["fontFamily"] = "（default）"

    if args.no_write:
        print(json.dumps(style, ensure_ascii=False, indent=2))
        return
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "style.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(style, f, ensure_ascii=False, indent=2)
        f.write("\n")
    write_report(os.path.join(out_dir, "report.md"), style_for_report, m, vinfos, args.frames)

    # 控制台摘要
    rel = os.path.relpath(out_dir, ROOT).replace("\\", "/")
    print("✓ 学会风格包：%s  （%s / %s）" % (aid, style["name"], style["nameEn"]))
    print("  参考：%s" % ", ".join("%s(%.1fs %dx%d)" % (v["name"], v["dur"], v["w0"], v["h0"]) for v in vinfos))
    print("  主题：%s · 背景 %s · glow %.2f · vignette %.2f · 底纹 %s" % (
        "浅色" if m["light"] else "深色", m["bg_kind"], style["effect"]["glow"], style["effect"]["vignette"],
        ("dots size=%d dot=%s alpha=%s" % (m["dots"]["size"], m["dots"]["dot"], m["dots"]["alpha"])) if m["dots"] else "无"))
    c = style["color"]
    print("  颜色：bg %s/%s/%s  ink %s  accent %s  cyan %s  violet %s  up %s  down %s  card %s" % (
        c["bg0"], c["bg1"], c["bg2"], c["ink"], c["accent"], c["cyan"], c["violet"], c["up"], c["down"], c.get("card", "-")))
    print("  字幕：bg %s color %s highlight %s" % (style["caption"]["bg"], style["caption"]["color"], style["caption"]["highlight"]))
    print("  调色板：%s" % " ".join(style["chart"]["palette"]))
    if m["role_notes"]:
        for n in m["role_notes"]:
            print("  · " + n)
    print("  → %s/style.json + report.md（草案：字体/圆角/阴影/转场 未推断，见 report.md）" % rel)
    print("  用法：脚本 front matter 加一行  style: %s" % aid)


if __name__ == "__main__":
    main()
