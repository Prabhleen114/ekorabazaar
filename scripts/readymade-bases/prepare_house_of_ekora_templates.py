#!/usr/bin/env python3
"""
Copy the 12 studio mockup plates into `scripts/readymade-bases/templates/` and
replace only the "YK NATURALS" header text on templates that carry it with
clean paper texture from the same column + cylindrical warped "HOUSE OF EKORA".
"""

import shutil
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
ARTIFACTS = Path(r"C:\Users\prabh\.gemini\antigravity\brain\ef07c067-2ff7-449a-ad68-c8ba06dc93c5")
TPL_DIR = REPO_ROOT / "scripts" / "readymade-bases" / "templates"
PLAYFAIR_FONT = REPO_ROOT / "scripts" / "fine-fragrances" / "fonts" / "PlayfairDisplay-Bold.ttf"

SOURCES: Dict[str, List[Tuple[int, str, bool]]] = {
    "reed": [
        (1, "reed_base_template_1_1798323209171.jpg", False),
        (2, "reed_template_2_travertine_1798322399494.jpg", True),
        (3, "reed_template_3_linen_oak_1798322407491.jpg", True),
        (4, "reed_template_4_slate_luxury_1798322415416.jpg", True),
    ],
    "attar": [
        (1, "attar_template_1_1798322382006.jpg", True),
        (2, "attar_template_2_1798322388720.jpg", True),
        (3, "attar_template_3_1798322399185.jpg", True),
        (4, "attar_template_4_1798322455146.jpg", True),
    ],
    "car": [
        (1, "car_template_1_1798322387487.jpg", True),
        (2, "car_template_2_1798322399350.jpg", True),
        (3, "car_template_3_1798322408562.jpg", True),
        (4, "car_template_4_1798322417237.jpg", True),
    ],
}


def load_font(px: int) -> ImageFont.FreeTypeFont:
    if PLAYFAIR_FONT.exists():
        f = ImageFont.truetype(str(PLAYFAIR_FONT), px)
        try:
            f.set_variation_by_axes([600])
        except Exception:
            pass
        return f
    return ImageFont.load_default()


def draw_tracked(draw: ImageDraw.ImageDraw, cx: float, baseline_y: float, text: str, font: ImageFont.FreeTypeFont, tracking: float, fill: Tuple[int, int, int, int]):
    total_w = sum(font.getlength(c) for c in text) + tracking * max(0, len(text) - 1)
    x = cx - total_w / 2.0
    for c in text:
        draw.text((x, baseline_y), c, font=font, fill=fill, anchor="ls")
        x += font.getlength(c) + tracking


def replace_yk_header(plate_path: Path, is_flat: bool = False):
    arr = np.array(Image.open(plate_path).convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    lum = arr.mean(axis=2)

    # 1. Label left/right edges from central gradient
    strip_x = lum[int(h * 0.52):int(h * 0.62), :].mean(axis=0)
    dx = np.abs(np.diff(strip_x))
    xl = int(w * 0.34) + int(np.argmax(dx[int(w * 0.34):int(w * 0.43)]))
    xr = int(w * 0.57) + int(np.argmax(dx[int(w * 0.57):int(w * 0.66)]))
    half_w = min(abs(w // 2 - xl), abs(xr - w // 2))
    if half_w < int(w * 0.09):
        half_w = int(w * 0.12)
    lx0 = max(int(w * 0.37), w // 2 - half_w)
    lx1 = min(int(w * 0.63), w // 2 + half_w)

    # 2. Pure blank paper reference in center [0.54..0.61]
    clean_band = arr[int(h * 0.54):int(h * 0.61), :, :]
    paper_rgb = np.median(clean_band[:, lx0 + 28:lx1 - 28, :], axis=(0, 1))
    mid_paper_l = float(paper_rgb.mean())
    col_profile = np.median(clean_band, axis=0)  # (W, 3)

    # 3. Detect actual TOP paper border of the label (where pixels match paper_rgb closely)
    center_slice = arr[:, w // 2 - 20:w // 2 + 20, :]
    color_dist = np.linalg.norm(center_slice - paper_rgb[None, None, :], axis=2).mean(axis=1)
    label_y0 = int(h * 0.41)
    for y in range(int(h * 0.36), int(h * 0.48)):
        if float(color_dist[y:y + 5].mean()) < 18.0:
            label_y0 = y
            break

    # Stay well inside any double-line frame border at top & sides
    paper_inner_y0 = label_y0 + 18
    scan_x0 = lx0 + int((lx1 - lx0) * 0.14)
    scan_x1 = lx1 - int((lx1 - lx0) * 0.14)

    # Find horizontal header ink inside [paper_inner_y0 .. 0.51*h, scan_x0..scan_x1]
    y_scan_end = int(h * 0.51)
    roi_scan = arr[paper_inner_y0:y_scan_end, scan_x0:scan_x1, :]
    ref_band = col_profile[scan_x0:scan_x1][None, :, :]
    is_dark = (ref_band.mean(axis=2) - roi_scan.mean(axis=2)) > 15.0
    row_frac = is_dark.mean(axis=1)

    # Top hairline rules (if any) span > 62% of width; letters of "YK NATURALS" span 3%..58%
    text_idx = np.where((row_frac > 0.025) & (row_frac <= 0.62))[0]
    rule_idx = np.where(row_frac > 0.62)[0]

    # Exclude any thin horizontal frame line at the very top of paper_inner_y0 (y < paper_inner_y0 + 8)
    valid_text = [int(i) for i in text_idx if int(i) >= 4]
    if valid_text:
        y_top = paper_inner_y0 + valid_text[0] - 4
        y_bot = paper_inner_y0 + valid_text[-1] + 4
        # Never overwrite a bottom divider line below YK NATURALS
        rules_below = [paper_inner_y0 + int(r) for r in rule_idx if paper_inner_y0 + int(r) >= paper_inner_y0 + valid_text[-1] + 2]
        if rules_below:
            y_bot = min(y_bot, rules_below[0] - 3)
        # Never overwrite a top frame border above YK NATURALS
        rules_above = [paper_inner_y0 + int(r) for r in rule_idx if paper_inner_y0 + int(r) < paper_inner_y0 + valid_text[0]]
        if rules_above:
            y_top = max(y_top, rules_above[-1] + 3)
    else:
        y_top = label_y0 + 22
        y_bot = label_y0 + 52

    y_top = max(label_y0 + 16, y_top)
    y_bot = max(y_top + 18, min(y_scan_end - 8, y_bot))
    ph, pw = y_bot - y_top, scan_x1 - scan_x0

    # 4. Glyph-selective erase: replace ONLY dilated glyph pixels inside [y_top..y_bot, scan_x0..scan_x1]
    sub = arr[y_top:y_bot, scan_x0:scan_x1, :]
    sub_dark = ((ref_band.mean(axis=2) - sub.mean(axis=2)) > 14.0).astype(np.uint8) * 255
    mask_img = Image.fromarray(sub_dark, mode="L").filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.4))
    clean_mask = (np.array(mask_img, dtype=np.float32) / 255.0)[:, :, None]
    clean_mask = np.clip(clean_mask * 1.35, 0.0, 1.0)

    # Take clean paper patch from [0.54..0.61] with column-matched curvature shading + micro grain
    src_y0 = int(h * 0.545)
    paper_patch = arr[src_y0:src_y0 + ph, scan_x0:scan_x1, :].copy()
    # Match slight vertical tone of non-ink surrounding paper in the same header strip
    non_ink = (sub_dark == 0)
    if np.any(non_ink):
        hdr_paper_mean = sub[non_ink].mean(axis=0)
        patch_mean = paper_patch.mean(axis=(0, 1))
        ratio = np.clip(hdr_paper_mean / np.maximum(patch_mean, 40.0), 0.88, 1.12)
        paper_patch = np.clip(paper_patch * ratio[None, None, :], 0, 255)

    arr[y_top:y_bot, scan_x0:scan_x1, :] = sub * (1.0 - clean_mask) + paper_patch * clean_mask

    # 5. Render crisp Playfair Display "HOUSE OF EKORA" at 4x supersampling inside header box
    S = 4
    cw, ch = pw * S, ph * S
    canvas = Image.new("RGBA", (cw, ch), (255, 255, 255, 0))
    draw = ImageDraw.Draw(canvas)

    txt = "HOUSE OF EKORA"
    font_px = max(12.5, min(17.5, ph * 0.56))
    font = load_font(int(round(font_px * S)))
    track = 1.05 * S
    while sum(font.getlength(c) for c in txt) + track * (len(txt) - 1) > cw * 0.86 and font_px > 9.0:
        font_px -= 0.5
        font = load_font(int(round(font_px * S)))
        track = 0.85 * S

    cap_h = font_px * S * 0.72
    baseline_y = (ch + cap_h) / 2.0
    draw_tracked(draw, cw / 2.0, baseline_y, txt, font, track, (36, 31, 26, 238))

    flat = np.array(canvas.resize((pw, ph), Image.LANCZOS), dtype=np.float32)
    if not is_flat:
        u = np.linspace(-1.0, 1.0, pw, dtype=np.float32)
        src_u = np.arcsin(np.clip(u * np.sin(np.pi * 0.18), -0.99, 0.99)) / (np.pi * 0.18)
        src_x = np.clip((src_u + 1.0) * 0.5 * (pw - 1), 0, pw - 1.001)
        x_lo = np.floor(src_x).astype(np.int32)
        fr = (src_x - x_lo)[None, :, None]
        flat = flat[:, x_lo, :] * (1.0 - fr) + flat[:, x_lo + 1, :] * fr

    roi = arr[y_top:y_bot, scan_x0:scan_x1, :]
    ink_alpha = (flat[:, :, 3:4] / 255.0) * 0.93
    local_shade = np.clip(roi / np.maximum(mid_paper_l, 40.0), 0.72, 1.12)
    shaded_ink = np.clip(flat[:, :, :3] * local_shade, 0, 255)
    arr[y_top:y_bot, scan_x0:scan_x1, :] = roi * (1.0 - ink_alpha) + shaded_ink * ink_alpha

    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(plate_path, "JPEG", quality=94)


def main():
    for cat, items in SOURCES.items():
        cat_dir = TPL_DIR / cat
        cat_dir.mkdir(parents=True, exist_ok=True)
        for idx, filename, needs_header_patch in items:
            src = ARTIFACTS / filename
            if not src.exists():
                raise FileNotFoundError(f"Missing source template image: {src}")
            dst = cat_dir / f"template_{idx}.jpg"
            shutil.copy2(src, dst)
            if needs_header_patch:
                replace_yk_header(dst, is_flat=(cat == "attar" and idx == 4))
                print(f"[OK] {cat}/template_{idx}.jpg -> HOUSE OF EKORA")
            else:
                print(f"[OK] {cat}/template_{idx}.jpg copied natively (HOUSE OF EKORA)")


if __name__ == "__main__":
    main()
