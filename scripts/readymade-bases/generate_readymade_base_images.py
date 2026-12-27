#!/usr/bin/env python3
"""
Ekora Bazaar — Readymade Base Bottle Mockup Generator
=====================================================
Renders each Readymade Base product's exact name & formulation note onto the
single canonical master studio bottle template (`template_1.jpg`) per category:
  - reed  (Scented Reed Diffuser Bases)
  - attar (Ready-to-Use Attars)
  - car   (Car Freshener Readymade Bases)

Applies Playfair Display bold typography, cylindrical horizontal curvature warp,
local label brightness/paper-tone multiply shading, and micro-grain before
exporting validated, optimized WebP images into `public/images/products/readymade-bases/{cat}/`.
"""

import argparse
import itertools
import json
import os
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent.parent
TPL_DIR = HERE / "templates"
SCENES_PATH = TPL_DIR / "scenes.json"
PLAYFAIR_FONT = REPO_ROOT / "scripts" / "fine-fragrances" / "fonts" / "PlayfairDisplay-Bold.ttf"
DEFAULT_OUTDIR = REPO_ROOT / "public" / "images" / "products" / "readymade-bases"

TEXT_COLOR = (30, 26, 23)
SUB_COLOR = (74, 67, 60)

_FONT_CACHE: Dict[Tuple[int, int], ImageFont.FreeTypeFont] = {}


def load_playfair(size_px: float, weight: int = 700) -> ImageFont.FreeTypeFont:
    key = (max(8, int(round(size_px))), int(weight))
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    if PLAYFAIR_FONT.exists():
        font = ImageFont.truetype(str(PLAYFAIR_FONT), key[0])
        try:
            font.set_variation_by_axes([key[1]])
        except Exception:
            pass
    else:
        font = ImageFont.load_default()
    _FONT_CACHE[key] = font
    return font


def text_width(text: str, font: ImageFont.FreeTypeFont, tracking_px: float) -> float:
    if not text:
        return 0.0
    return sum(font.getlength(ch) for ch in text) + tracking_px * max(0, len(text) - 1)


def draw_tracked(
    draw: ImageDraw.ImageDraw,
    cx: float,
    baseline_y: float,
    text: str,
    font: ImageFont.FreeTypeFont,
    tracking_px: float,
    fill: Tuple[int, int, int, int],
):
    w = text_width(text, font, tracking_px)
    x = cx - w / 2.0
    for ch in text:
        draw.text((x, baseline_y), ch, font=font, fill=fill, anchor="ls")
        x += font.getlength(ch) + tracking_px


def best_wrap(words: List[str], font: ImageFont.FreeTypeFont, tracking_px: float, max_w: float, n_lines: int) -> Optional[List[str]]:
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
        spread = max(widths) - min(widths)
        score = max(widths) + spread * 0.18
        if best is None or score < best_score:
            best, best_score = parts, score
    return best


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "base"


def render_bottle_label(
    category: str,
    template_idx: int,
    product_name: str,
    subtitle: str = "",
    badge_line: str = "",
    out_width: int = 800,
    scenes: Optional[dict] = None,
) -> Image.Image:
    if scenes is None:
        with open(SCENES_PATH, "r", encoding="utf-8") as f:
            scenes = json.load(f)

    t_key = f"template_{template_idx}"
    scene = scenes[category][t_key]
    tpl_path = TPL_DIR / category / f"{t_key}.jpg"
    plate = np.array(Image.open(tpl_path).convert("RGB"), dtype=np.float32)
    h, w, _ = plate.shape

    x0 = int(round(scene["safe_x0"] * w))
    x1 = int(round(scene["safe_x1"] * w))
    y0 = int(round(scene["safe_y0"] * h))
    y1 = int(round(scene["safe_y1"] * h))
    box_w = max(80, x1 - x0)
    box_h = max(60, y1 - y0)

    S = 4
    cw, ch = box_w * S, box_h * S
    canvas = Image.new("RGBA", (cw, ch), (255, 255, 255, 0))
    draw = ImageDraw.Draw(canvas)

    clean_title = " ".join(str(product_name).split()).upper()
    words = clean_title.split(" ")

    has_sub = bool(subtitle.strip())
    has_badge = bool(badge_line.strip())
    reserved_h = (ch * 0.22 if has_sub else 0.0) + (ch * 0.14 if has_badge else 0.0)
    avail_title_h = ch * 0.86 - reserved_h
    max_text_w = cw * 0.90

    chosen = None
    max_sz = min(38.0, ch / (S * 2.1))
    min_sz = 11.0
    size = max_sz
    while size >= min_sz - 1e-6:
        font = load_playfair(size * S, 700)
        track = 0.6 * S * (size / max_sz) ** 0.5
        for n_lines in range(1, min(3, len(words)) + 1):
            parts = best_wrap(words, font, track, max_text_w, n_lines)
            if not parts:
                continue
            cap_h = size * S * 0.72
            step_h = size * S * 1.18
            blk_h = cap_h + (n_lines - 1) * step_h
            if blk_h <= avail_title_h:
                chosen = (font, track, parts, size, cap_h, step_h, blk_h)
                break
        if chosen:
            break
        size -= 0.5

    if chosen is None:
        font = load_playfair(min_sz * S, 700)
        track = 0.25 * S
        parts = best_wrap(words, font, track, 10 ** 9, min(3, len(words))) or [clean_title]
        cap_h = min_sz * S * 0.72
        step_h = min_sz * S * 1.18
        blk_h = cap_h + (len(parts) - 1) * step_h
        chosen = (font, track, parts, min_sz, cap_h, step_h, blk_h)

    font, track, parts, size, cap_h, step_h, blk_h = chosen

    # Compute total vertical stack for optical centering (keep micro-lines >= 10.5px crisp)
    badge_font = load_playfair(max(10.5, size * 0.42) * S, 600)
    sub_font = load_playfair(max(10.5, size * 0.43) * S, 600)
    badge_h = badge_font.size * 0.72 if has_badge else 0.0
    badge_gap = ch * 0.06 if has_badge else 0.0
    sub_h = sub_font.size * 0.72 if has_sub else 0.0
    sub_gap = ch * 0.08 if has_sub else 0.0

    total_h = badge_h + badge_gap + blk_h + sub_gap + sub_h
    top_y = (ch - total_h) / 2.0
    cx = cw / 2.0

    y = top_y
    if has_badge:
        b_txt = " ".join(badge_line.split()).upper().replace("HOUSE OF EKORA • ", "").strip()
        b_track = 1.4 * S
        while text_width(b_txt, badge_font, b_track) > max_text_w and badge_font.size > 34:
            badge_font = load_playfair((badge_font.size - 2) / S, 600)
        draw_tracked(draw, cx, y + badge_h, b_txt, badge_font, b_track, (*SUB_COLOR, 235))
        y += badge_h + badge_gap

    for i, line in enumerate(parts):
        draw_tracked(draw, cx, y + cap_h + i * step_h, line, font, track, (*TEXT_COLOR, 245))
    y += blk_h

    if has_sub:
        y += sub_gap
        s_txt = " ".join(subtitle.split()).upper()
        s_track = 0.65 * S
        while text_width(s_txt, sub_font, s_track) > max_text_w and sub_font.size > 38:
            sub_font = load_playfair((sub_font.size - 2) / S, 600)
        draw_tracked(draw, cx, y + sub_h, s_txt, sub_font, s_track, (*SUB_COLOR, 238))

    # Downsample cleanly & softly apply cylindrical foreshortening along X
    flat = np.array(canvas.resize((box_w, box_h), Image.LANCZOS), dtype=np.float32)

    # Apply subtle barrel curvature warp to match bottle curvature (attar template_4 is flat rectangular glass!)
    curvature = 0.0 if (category == "attar" and template_idx == 4) else 0.045
    if curvature > 0:
        u = np.linspace(-1.0, 1.0, box_w, dtype=np.float32)
        src_u = np.arcsin(np.clip(u * np.sin(np.pi * 0.24), -0.99, 0.99)) / (np.pi * 0.24)
        src_x = np.clip((src_u + 1.0) * 0.5 * (box_w - 1), 0, box_w - 1.001)
        x_lo = np.floor(src_x).astype(np.int32)
        fr = (src_x - x_lo)[None, :, None]
        flat = flat[:, x_lo, :] * (1.0 - fr) + flat[:, x_lo + 1, :] * fr

    # Ink-on-paper physical composite: preserve local lighting & paper grain from template ROI
    roi = plate[y0:y1, x0:x1, :]
    ink_rgb = flat[:, :, :3]
    ink_alpha = (flat[:, :, 3:4] / 255.0) * 0.93

    # Multiply ink tint gently by normalized local ROI paper brightness so curved shadows pass through the ink
    paper_ref = np.array(scene["paper_rgb"], dtype=np.float32)[None, None, :]
    local_shade = np.clip(roi / np.maximum(paper_ref, 40.0), 0.55, 1.15)
    shaded_ink = np.clip(ink_rgb * local_shade, 0, 255)

    out_roi = roi * (1.0 - ink_alpha) + shaded_ink * ink_alpha
    plate[y0:y1, x0:x1, :] = out_roi

    out_img = Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8))
    if out_width and out_width < out_img.width:
        out_h = int(round(out_img.height * (out_width / out_img.width)))
        out_img = out_img.resize((out_width, out_h), Image.LANCZOS)
    return out_img


def main():
    ap = argparse.ArgumentParser(description="Generate Ekora Bazaar Readymade Base bottle mockups from the single canonical master template per category")
    ap.add_argument("--manifest", help="JSON manifest array of { category: 'reed'|'attar'|'car', name, subtitle?, badge?, slug?, template? }")
    ap.add_argument("--category", choices=["reed", "attar", "car"], help="Single item category")
    ap.add_argument("--name", help="Single item name")
    ap.add_argument("--subtitle", default="", help="Optional small subtitle below scent name")
    ap.add_argument("--badge", default="", help="Optional small top line above scent name")
    ap.add_argument("--template", type=int, choices=[1, 2, 3, 4], default=1)
    ap.add_argument("--allow-legacy-template", action="store_true", help="Explicit override to allow non-master templates (2-4)")
    ap.add_argument("--outdir", default=str(DEFAULT_OUTDIR))
    ap.add_argument("--width", type=int, default=800)
    ap.add_argument("--quality", type=int, default=88)
    args = ap.parse_args()

    with open(SCENES_PATH, "r", encoding="utf-8") as f:
        scenes = json.load(f)

    jobs = []
    if args.manifest:
        with open(args.manifest, "r", encoding="utf-8") as f:
            jobs = json.load(f)
    elif args.category and args.name:
        jobs = [{
            "category": args.category,
            "name": args.name,
            "subtitle": args.subtitle,
            "badge": args.badge,
            "template": args.template,
        }]
    else:
        ap.error("Provide either --manifest or both --category and --name")

    out_root = Path(args.outdir)
    results = []
    for idx, job in enumerate(jobs):
        cat = job["category"]
        name = str(job["name"] or "").strip()
        if not name:
            raise ValueError(f"Job {idx} is missing a valid product name")
        requested_tpl = int(job.get("template") or 1)
        if requested_tpl != 1 and not args.allow_legacy_template:
            tpl_idx = 1
        else:
            tpl_idx = requested_tpl
        slug = job.get("slug") or slugify(name)
        sub_dir = out_root / cat
        sub_dir.mkdir(parents=True, exist_ok=True)
        out_path = sub_dir / f"{slug}.webp"
        rendered = render_bottle_label(
            category=cat,
            template_idx=tpl_idx,
            product_name=name,
            subtitle=job.get("subtitle", ""),
            badge_line=job.get("badge", ""),
            out_width=args.width,
            scenes=scenes,
        )
        rendered.save(out_path, "WEBP", quality=args.quality, method=4)
        file_bytes = out_path.stat().st_size
        if file_bytes < 5_000 or rendered.width < 400 or rendered.height < 400:
            raise RuntimeError(f"Validation failed for {out_path}: {rendered.size}, {file_bytes} bytes")
        rel_web = f"/images/products/readymade-bases/{cat}/{slug}.webp"
        results.append({
            "id": job.get("id"),
            "category": cat,
            "name": name,
            "template": tpl_idx,
            "bytes": file_bytes,
            "size": f"{rendered.width}x{rendered.height}",
            "image": rel_web,
        })
        print(f"[OK] ({cat}/template_{tpl_idx}) {name} -> {rel_web} ({rendered.width}x{rendered.height}, {file_bytes // 1024}KB)")

    print(f"\nGenerated and validated {len(results)} Readymade Base mockup(s) using single master template per category.")


if __name__ == "__main__":
    main()
