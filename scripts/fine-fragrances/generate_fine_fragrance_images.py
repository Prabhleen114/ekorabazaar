#!/usr/bin/env python3
"""
Ekora Bazaar — Fine Fragrances Label & Bottle Mock-up Generator (Playfair Display)

Writes each fragrance name in bold Playfair Display onto the Ekora Bazaar master
floral label template and wraps it onto the photorealistic studio aluminium bottle
with cylindrical warp, measured light falloff, edge shadow, and micro grain.

USAGE:
  # Single fragrance (writes optimized WebP mockup to public/images/products/fine-fragrances/)
  python scripts/fine-fragrances/generate_fine_fragrance_images.py "Aventus Inspired"

  # Batch from JSON manifest (expects list of { "label": "...", "slug": "..." })
  python scripts/fine-fragrances/generate_fine_fragrance_images.py --json path/to/manifest.json

  # Batch from CSV (columns: name or label, optional slug, prefix, size, batch)
  python scripts/fine-fragrances/generate_fine_fragrance_images.py --csv names.csv

  # Optional flat label PNG output too:
  python scripts/fine-fragrances/generate_fine_fragrance_images.py "Aventus Inspired" --save-label
"""

import argparse
import csv
import itertools
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
FONTS = os.path.join(HERE, "fonts")
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
DEFAULT_OUTDIR = os.path.join(REPO_ROOT, "public", "images", "products", "fine-fragrances")

PLAYFAIR_FONT = os.path.join(FONTS, "PlayfairDisplay-Bold.ttf")

# Exact coordinates measured in the 288x576 master floral label template
CFG = {
    "label_design_size": (288, 576),
    "text_color": (28, 24, 22),
    # Generous vertical zone between top divider line (y=124) and middle divider (y=268)
    "name_box": {"x0": 66, "x1": 218, "y0": 134, "y1": 258},
    "name": {
        "uppercase": True,
        "max_size": 24.0,
        "min_size": 9.5,
        "max_lines": 4,
        "weight": 700,
        "tracking": 0.25,
        "line_spacing": 1.15,
    },
    "prefix": {
        "size": 6.4,
        "weight": 600,
        "tracking": 1.8,
        "gap_below": 8.0,
    },
    "bottom_left": {"x0": 77, "x1": 140, "baseline_y": 460, "size": 6.4, "weight": 600, "tracking": 1.2},
    "bottom_right": {"x0": 149, "x1": 208, "baseline_y": 460, "size": 6.4, "weight": 600, "tracking": 1.2},
    "render_scale": 4,
}

with open(os.path.join(ASSETS, "scene.json"), "r", encoding="utf-8") as _f:
    SCENE = json.load(_f)

_FONT_CACHE = {}
_BLANK_LABEL_CACHE = None
_PLATE_CACHE = None


def load_playfair(size_px: float, weight: int = 700) -> ImageFont.FreeTypeFont:
    key = (int(round(size_px)), int(weight))
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    if not os.path.exists(PLAYFAIR_FONT):
        raise FileNotFoundError(
            f"Playfair Display font not found at {PLAYFAIR_FONT}. "
            "Place PlayfairDisplay[wght].ttf (or PlayfairDisplay-Bold.ttf) in scripts/fine-fragrances/fonts/."
        )
    font = ImageFont.truetype(PLAYFAIR_FONT, max(1, key[0]))
    try:
        font.set_variation_by_axes([key[1]])
    except Exception:
        pass
    _FONT_CACHE[key] = font
    return font


def text_width(text: str, font: ImageFont.FreeTypeFont, tracking_px: float) -> float:
    if not text:
        return 0.0
    return sum(font.getlength(ch) for ch in text) + tracking_px * (len(text) - 1)


def draw_tracked(draw: ImageDraw.ImageDraw, cx: float, baseline_y: float, text: str,
                 font: ImageFont.FreeTypeFont, tracking_px: float, fill: tuple):
    w = text_width(text, font, tracking_px)
    x = cx - w / 2.0
    for ch in text:
        draw.text((x, baseline_y), ch, font=font, fill=fill, anchor="ls")
        x += font.getlength(ch) + tracking_px


def best_wrap(words, font, tracking_px, max_w, n_lines):
    n = len(words)
    if n_lines > n:
        return None
    if n_lines == 1:
        line = " ".join(words)
        return [line] if text_width(line, font, tracking_px) <= max_w else None
    best, best_score = None, None
    for cuts in itertools.combinations(range(1, n), n_lines - 1):
        parts, prev = [], 0
        for c in list(cuts) + [n]:
            parts.append(" ".join(words[prev:c]))
            prev = c
        widths = [text_width(p, font, tracking_px) for p in parts]
        if max(widths) > max_w:
            continue
        # Balance lines softly while minimizing the widest line
        spread = max(widths) - min(widths)
        score = max(widths) + spread * 0.15
        if best is None or score < best_score:
            best, best_score = parts, score
    return best


def _get_blank_label():
    global _BLANK_LABEL_CACHE
    if _BLANK_LABEL_CACHE is None:
        hires = os.path.join(ASSETS, "label_blank_hires.png")
        src = hires if os.path.exists(hires) else os.path.join(ASSETS, "label_blank.png")
        base = Image.open(src).convert("RGB")
        dw, dh = CFG["label_design_size"]
        target_scale = CFG["render_scale"]
        if base.width / dw < target_scale:
            base = base.resize((dw * target_scale, dh * target_scale), Image.LANCZOS)
        _BLANK_LABEL_CACHE = (base, base.width / dw)
    return _BLANK_LABEL_CACHE[0].copy(), _BLANK_LABEL_CACHE[1]


def _get_plate_data():
    global _PLATE_CACHE
    if _PLATE_CACHE is None:
        plate = np.array(Image.open(os.path.join(ASSETS, SCENE["plate"])).convert("RGB"), np.float32)
        sx = np.load(os.path.join(ASSETS, "label_shade.npy"))
        sy = np.load(os.path.join(ASSETS, "label_rows.npy"))
        _PLATE_CACHE = (plate, sx, sy)
    return _PLATE_CACHE


def make_label(name: str, prefix: str = "", size_text: str = "", batch_text: str = "") -> Image.Image:
    """Render fragrance name in bold Playfair Display onto the blank Ekora master label."""
    img, S = _get_blank_label()
    draw = ImageDraw.Draw(img)
    color = CFG["text_color"]

    box = CFG["name_box"]
    cx = (box["x0"] + box["x1"]) / 2.0 * S
    box_w = (box["x1"] - box["x0"]) * S
    box_h = (box["y1"] - box["y0"]) * S

    pcfg, ncfg = CFG["prefix"], CFG["name"]
    prefix_text = " ".join(str(prefix).split()).upper() if prefix else ""
    clean_name = " ".join(str(name).split())
    shown = clean_name.upper() if ncfg["uppercase"] else clean_name
    words = shown.split(" ")

    prefix_font = load_playfair(pcfg["size"] * S, pcfg["weight"])
    prefix_track = pcfg["tracking"] * S
    prefix_h = pcfg["size"] * S * 0.70 if prefix_text else 0.0
    prefix_gap = pcfg["gap_below"] * S if prefix_text else 0.0

    # Keep short 2-word names like "AVENTUS INSPIRED" cleanly on 2 balanced lines
    chosen = None
    size = ncfg["max_size"]
    while size >= ncfg["min_size"] - 1e-6:
        font = load_playfair(size * S, ncfg["weight"])
        track = ncfg["tracking"] * S * (size / ncfg["max_size"]) ** 0.5
        for n_lines in range(1, min(ncfg["max_lines"], len(words)) + 1):
            parts = best_wrap(words, font, track, box_w, n_lines)
            if parts is None:
                continue
            cap_h = size * S * 0.70
            block_h = cap_h + (n_lines - 1) * size * S * ncfg["line_spacing"]
            if prefix_h + prefix_gap + block_h <= box_h:
                chosen = (font, track, parts, size, cap_h)
                break
        if chosen:
            break
        size -= 0.5

    if not chosen:
        size = ncfg["min_size"]
        font = load_playfair(size * S, ncfg["weight"])
        track = ncfg["tracking"] * S * (size / ncfg["max_size"]) ** 0.5
        parts = best_wrap(words, font, track, 10 ** 9, min(ncfg["max_lines"], len(words))) or [shown]
        chosen = (font, track, parts, size, size * S * 0.70)
        print(f"  ! '{clean_name}' squeezed to minimum font size {size}", file=sys.stderr)

    font, track, parts, size, cap_h = chosen
    line_step = size * S * ncfg["line_spacing"]
    block_h = cap_h + (len(parts) - 1) * line_step
    group_h = prefix_h + prefix_gap + block_h
    top = box["y0"] * S + (box_h - group_h) / 2.0

    y = top
    if prefix_text:
        draw_tracked(draw, cx, y + prefix_h, prefix_text, prefix_font, prefix_track, color)
        y += prefix_h + prefix_gap
    for i, line in enumerate(parts):
        draw_tracked(draw, cx, y + cap_h + i * line_step, line, font, track, color)

    for key, text in (("bottom_left", size_text), ("bottom_right", batch_text)):
        if not text:
            continue
        c = CFG[key]
        f = load_playfair(c["size"] * S, c["weight"])
        tr = c["tracking"] * S
        txt = str(text).upper()
        max_w = (c["x1"] - c["x0"]) * S
        while text_width(txt, f, tr) > max_w and f.size > 8:
            f = load_playfair(f.size - 1, c["weight"])
        draw_tracked(draw, (c["x0"] + c["x1"]) / 2.0 * S, c["baseline_y"] * S, txt, f, tr, color)

    return img


def make_mockup(label_img: Image.Image, out_width: int = 720) -> Image.Image:
    """Wrap the flat label around the photographed aluminium bottle scene."""
    plate_base, sx, sy = _get_plate_data()
    out = plate_base.copy()

    cx, R = SCENE["center_x"], SCENE["body_radius"]
    top, bot = int(round(SCENE["label_top"])), int(round(SCENE["label_bottom"]))
    h = bot - top
    arc_w = h * label_img.width / label_img.height
    SS = 2

    flat = np.array(label_img.resize((int(round(arc_w * SS)), h * SS), Image.LANCZOS), np.float32)
    fw = flat.shape[1]
    half_screen = R * np.sin(min(arc_w / 2.0 / R, np.pi / 2 * 0.999))
    x0, x1 = int(np.floor(cx - half_screen)) - 2, int(np.ceil(cx + half_screen)) + 2

    xs = (np.arange(x0 * SS, x1 * SS) + 0.5) / SS
    u = np.clip((xs - cx) / R, -1, 1)
    src = (R * np.arcsin(u) + arc_w / 2.0) * SS - 0.5
    valid = (src >= 0) & (src <= fw - 1)
    s0 = np.clip(np.floor(src).astype(int), 0, fw - 2)
    fr = (np.clip(src, 0, fw - 1) - s0)[None, :, None]
    wrapped = flat[:, s0, :] * (1 - fr) + flat[:, s0 + 1, :] * fr
    alpha = valid.astype(np.float32)[None, :].repeat(flat.shape[0], 0)

    wrapped = np.array(
        Image.fromarray(np.clip(wrapped, 0, 255).astype(np.uint8)).resize((x1 - x0, h), Image.LANCZOS),
        np.float32,
    )
    alpha = (
        np.array(
            Image.fromarray((alpha * 255).astype(np.uint8)).resize((x1 - x0, h), Image.LANCZOS),
            np.float32,
        )[..., None]
        / 255.0
    )

    cols = np.arange(x0, x1)
    shade_x = np.interp(cols + 0.5, SCENE["shade_x0"] + 0.5 + np.arange(len(sx)), sx)
    rows_abs = np.arange(top, bot)
    shade_y = np.interp(rows_abs + 0.5, SCENE["old_top"] + 0.5 + np.arange(len(sy)), sy)
    shade = (shade_x[None, :, None] ** SCENE.get("shade_gamma", 1.0)) * shade_y[:, None, None]
    paper = np.array(SCENE["paper_peak"], np.float32) / 255.0
    lit = wrapped * paper[None, None, :] * shade

    # Hair-thin edge shading so the paper label sits naturally on the curved metal cylinder
    edge = np.clip(1.0 - np.minimum(cols - (cx - half_screen), (cx + half_screen) - cols) / 3.0, 0, 1)
    lit *= (1 - 0.14 * edge)[None, :, None]
    vt = np.clip(1.0 - (rows_abs - top) / 3.0, 0, 1)
    vb = np.clip(1.0 - (bot - rows_abs) / 3.0, 0, 1)
    lit *= (1 - 0.10 * np.maximum(vt, vb))[:, None, None]

    if SCENE.get("blur", 0) > 0:
        lit = np.array(
            Image.fromarray(np.clip(lit, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(SCENE["blur"])),
            np.float32,
        )
    lit += np.random.default_rng(3).normal(0, SCENE.get("grain", 1.2), lit.shape).astype(np.float32)

    reg = out[top:bot, x0:x1]
    out[top:bot, x0:x1] = reg * (1 - alpha) + lit * alpha
    under = out[bot:bot + 7, x0:x1]
    fall = (1 - np.arange(7) / 7.0)[:, None, None] * 0.10
    mask_x = np.clip(alpha[-1:, :, :], 0, 1)
    out[bot:bot + 7, x0:x1] = under * (1 - fall * mask_x)

    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    if out_width and out_width < img.width:
        out_h = int(round(img.height * (out_width / img.width)))
        img = img.resize((out_width, out_h), Image.LANCZOS)
    return img


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "fragrance"


def _render_one(args_tuple):
    job, outdir, fmt, quality, width, save_label, label_outdir, default_prefix, default_size, default_batch = args_tuple
    label_text = job.get("label") or job.get("name")
    slug = job.get("slug") or slugify(label_text)
    prefix = job.get("prefix", default_prefix)
    size_t = job.get("size", default_size)
    batch_t = job.get("batch", default_batch)

    label_img = make_label(label_text, prefix=prefix, size_text=size_t, batch_text=batch_t)
    if save_label:
        os.makedirs(label_outdir, exist_ok=True)
        label_img.save(os.path.join(label_outdir, f"{slug}_label.png"))

    mockup = make_mockup(label_img, out_width=width)
    out_path = os.path.join(outdir, f"{slug}.{fmt}")
    if fmt == "webp":
        mockup.save(out_path, "WEBP", quality=quality, method=4)
    elif fmt in ("jpg", "jpeg"):
        mockup.save(out_path, "JPEG", quality=quality, optimize=True)
    else:
        mockup.save(out_path, "PNG")
    return slug, out_path


def main():
    ap = argparse.ArgumentParser(description="Ekora Bazaar Fine Fragrances label & bottle generator (Playfair Display)")
    ap.add_argument("names", nargs="*", help="Fragrance label name(s)")
    ap.add_argument("--json", help="JSON manifest file: list of {label/name, slug?, prefix?, size?, batch?}")
    ap.add_argument("--csv", help="CSV file with 'name' or 'label' column")
    ap.add_argument("--prefix", default="", help="Optional small uppercase line above the name (default: none)")
    ap.add_argument("--size", default="", help="Optional bottom-left text (e.g. '1 KG')")
    ap.add_argument("--batch", default="", help="Optional bottom-right text (e.g. 'B-024')")
    ap.add_argument("--outdir", default=DEFAULT_OUTDIR)
    ap.add_argument("--fmt", default="webp", choices=["webp", "png", "jpg"])
    ap.add_argument("--quality", type=int, default=80)
    ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--save-label", action="store_true", help="Also save flat print-ready PNG labels")
    ap.add_argument("--label-outdir", default=os.path.join(HERE, "output-labels"))
    ap.add_argument("--workers", type=int, default=1, help="Parallel worker processes (default: 1)")
    args = ap.parse_args()

    jobs = [{"label": n} for n in args.names]
    if args.json:
        with open(args.json, "r", encoding="utf-8") as f:
            jobs += json.load(f)
    if args.csv:
        with open(args.csv, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                norm = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
                name = norm.get("label") or norm.get("name") or norm.get("fragrance")
                if name:
                    jobs.append({"label": name, "slug": norm.get("slug", ""), "prefix": norm.get("prefix", args.prefix)})

    if not jobs:
        ap.error("Provide fragrance name(s), --json, or --csv")

    os.makedirs(args.outdir, exist_ok=True)
    tasks = [
        (job, args.outdir, args.fmt, args.quality, args.width, args.save_label, args.label_outdir, args.prefix, args.size, args.batch)
        for job in jobs
    ]

    done = 0
    if args.workers > 1 and len(tasks) > 1:
        with ProcessPoolExecutor(max_workers=args.workers) as ex:
            futures = [ex.submit(_render_one, t) for t in tasks]
            for fut in as_completed(futures):
                slug, _ = fut.result()
                done += 1
                if done % 50 == 0 or done == len(tasks):
                    print(f"[{done}/{len(tasks)}] rendered (latest: {slug})")
    else:
        for t in tasks:
            slug, out_path = _render_one(t)
            done += 1
            if len(tasks) <= 10 or done % 50 == 0 or done == len(tasks):
                print(f"[{done}/{len(tasks)}] {slug} -> {out_path}")


if __name__ == "__main__":
    main()
