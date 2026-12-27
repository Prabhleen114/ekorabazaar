#!/usr/bin/env python3
"""
Builds two classy plain-background studio product images for product 0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a:
  1. public/images/products/pouch-natural-5x3.webp
     Clean editorial studio cutout & upscale of the CEO's uploaded natural jute reference on #FAF8F5.
  2. public/images/products/pouch-cream-gold-5x3.webp
     Authentic original product extracted cleanly via OpenCV GrabCut + deskewed onto #FAF8F5,
     with woven bag body re-toned to rich matte Cream cloth while preserving the signature
     metallic satin Gold top collar/border and Gold satin drawstring ribbons intact.
"""

from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRATCH = Path(r"C:\Users\prabh\.gemini\antigravity\brain\ef07c067-2ff7-449a-ad68-c8ba06dc93c5\scratch")
UPLOADED = Path(r"C:\Users\prabh\.gemini\antigravity\brain\ef07c067-2ff7-449a-ad68-c8ba06dc93c5\.user_uploaded")

REF_NATURAL = UPLOADED / "media_1798326558418_4a3b1e2c.jpg"
ORIG_GOLD = SCRATCH / "pouch_orig_1.jpg"
OUT_DIR = REPO_ROOT / "public" / "images" / "products"


def studio_canvas(size=1000, top_rgb=(251, 249, 246), bot_rgb=(245, 241, 234)) -> Image.Image:
    """Create a subtle luxury studio seamless backdrop."""
    t = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    top = np.array(top_rgb, dtype=np.float32)[None, None, :]
    bot = np.array(bot_rgb, dtype=np.float32)[None, None, :]
    arr = np.clip(top * (1.0 - t) + bot * t, 0, 255).astype(np.uint8)
    arr = np.repeat(arr, size, axis=1)
    return Image.fromarray(arr, mode="RGB").convert("RGBA")


def place_centered_on_studio(fg_rgba: Image.Image, target_fill=0.82, size=1000, shadow_strength=0.22) -> Image.Image:
    """Resize segmented foreground cleanly (upscaling if smaller!) and composite onto seamless #FAF8F5 studio."""
    canvas = studio_canvas(size=size)
    bbox = fg_rgba.getbbox()
    cropped = fg_rgba.crop(bbox) if bbox else fg_rgba
    cw, ch = cropped.size
    max_dim = int(size * target_fill)
    scale = min(max_dim / max(1, cw), max_dim / max(1, ch))
    new_w = max(1, int(round(cw * scale)))
    new_h = max(1, int(round(ch * scale)))

    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)
    if scale > 1.2:
        # Subtle crispening after clean studio upscale
        rgb = resized.convert("RGB").filter(ImageFilter.UnsharpMask(radius=0.9, percent=70, threshold=2))
        resized = Image.merge("RGBA", (*rgb.split(), resized.getchannel("A")))

    px = (size - new_w) // 2
    py = (size - new_h) // 2 + int(size * 0.01)

    # Realistic soft bottom ambient shadow
    alpha_ch = np.array(resized.getchannel("A"), dtype=np.float32)
    y_weight = np.linspace(0.15, 1.0, new_h, dtype=np.float32)[:, None]
    sh_alpha = np.clip(alpha_ch * shadow_strength * y_weight, 0, 255).astype(np.uint8)
    shadow = Image.new("RGBA", (new_w, new_h), (72, 60, 48, 0))
    shadow.putalpha(Image.fromarray(sh_alpha, mode="L"))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))

    canvas.alpha_composite(shadow, (px + 2, py + 12))
    canvas.alpha_composite(resized, (px, py))
    return canvas.convert("RGB")


def build_natural_pouch(ref_path: Path) -> Image.Image:
    """Extract reference natural jute pouch + folded stack cleanly removing the rectangular frame."""
    raw = Image.open(ref_path).convert("RGB")
    w, h = raw.size
    # Trim the dark outer border & white rectangular frame margin
    cropped = raw.crop((int(w * 0.058), int(h * 0.145), int(w * 0.955), int(h * 0.875)))
    bgr = cv2.cvtColor(np.array(cropped), cv2.COLOR_RGB2BGR)
    ch, cw = bgr.shape[:2]

    # Build GrabCut initialization mask via floodfill from corners of light neutral pixels
    rgb = np.array(cropped, dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Background candidates: neutral off-white/greyish floor shadow connected to image border
    bg_like = ((luma > 202) & (chroma < 18)).astype(np.uint8)
    num_labels, labels = cv2.connectedComponents(bg_like, connectivity=4)
    border_labels = set()
    border_labels.update(labels[0, :].tolist())
    border_labels.update(labels[-1, :].tolist())
    border_labels.update(labels[:, 0].tolist())
    border_labels.update(labels[:, -1].tolist())
    border_labels.discard(0)

    ext_bg = np.isin(labels, list(border_labels))

    gc_mask = np.full((ch, cw), cv2.GC_PR_FGD, dtype=np.uint8)
    gc_mask[ext_bg] = cv2.GC_PR_BGD
    ext_sure = ext_bg & ((luma > 226) & (chroma < 14))
    gc_mask[ext_sure] = cv2.GC_BGD
    # Clear horizontal bottom studio-card cut line across bottom 4%
    gc_mask[int(ch * 0.96):, :] = np.where((luma[int(ch * 0.96):, :] > 195) & (chroma[int(ch * 0.96):, :] < 18), cv2.GC_BGD, gc_mask[int(ch * 0.96):, :])
    gc_mask[:4, :] = cv2.GC_BGD
    gc_mask[-4:, :] = cv2.GC_BGD
    gc_mask[:, :4] = cv2.GC_BGD
    gc_mask[:, -4:] = cv2.GC_BGD

    # Definite foreground: warm jute pixels away from image edge
    fg_sure = (~ext_bg) & (r - b > 24) & (luma < 205)
    gc_mask[fg_sure] = cv2.GC_FGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, gc_mask, None, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_MASK)

    fg_bin = np.where((gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # Strip lingering low-chroma flat table floor pixels near the bottom perimeter (prevents straight shadow line)
    is_near_bot = np.zeros_like(fg_bin, dtype=bool)
    is_near_bot[int(ch * 0.88):, :] = True
    fg_bin = np.where((ext_bg | is_near_bot) & (luma > 205) & (chroma < 16), 0, fg_bin).astype(np.uint8)
    # Keep large foreground regions (main upright pouch + left stacked bags)
    n_fg, fg_labels, fg_stats, _ = cv2.connectedComponentsWithStats(fg_bin, connectivity=8)
    clean_fg = np.zeros_like(fg_bin)
    for lid in range(1, n_fg):
        if fg_stats[lid, cv2.CC_STAT_AREA] > 200:
            clean_fg[fg_labels == lid] = 255

    # Gentle anti-aliased edge feathering + slight erode to kill white border halo
    clean_fg = cv2.erode(clean_fg, np.ones((2, 2), np.uint8), iterations=1)
    alpha_soft = cv2.GaussianBlur(clean_fg.astype(np.float32), (3, 3), 0.7)

    rgba = Image.fromarray(np.dstack([np.array(cropped), np.clip(alpha_soft, 0, 255).astype(np.uint8)]), "RGBA")
    studio = place_centered_on_studio(rgba, target_fill=0.84, size=1000, shadow_strength=0.20)
    studio = ImageEnhance.Contrast(studio).enhance(1.04)
    studio = ImageEnhance.Color(studio).enhance(1.04)
    return studio


def build_cream_gold_pouch(orig_path: Path) -> Image.Image:
    """
    Extract authentic drawstring pouch + metallic satin gold collar from original product photo,
    deskew straight onto #FAF8F5 studio canvas, and transform ONLY the woven bag body into
    warm Cream cloth while keeping the metallic Gold cuff border and Gold satin ribbons authentic.
    """
    raw = Image.open(orig_path).convert("RGB")
    # Deskew so top gold cuff & bottom seam are level
    raw = raw.rotate(-4.0, resample=Image.Resampling.BICUBIC, fillcolor=(66, 65, 63))
    bgr = cv2.cvtColor(np.array(raw), cv2.COLOR_RGB2BGR)
    h, w = bgr.shape[:2]
    rgb = np.array(raw, dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Seed GrabCut with dark neutral grey wood table as background and warm golden/bright fabric as foreground
    gc_mask = np.full((h, w), cv2.GC_PR_BGD, dtype=np.uint8)
    gc_mask[int(h * 0.12):int(h * 0.89), int(w * 0.03):int(w * 0.94)] = cv2.GC_PR_FGD
    sure_fg = (r - b > 26) & (luma > 130)
    sure_fg[:int(h * 0.12), :] = False
    sure_fg[int(h * 0.89):, :] = False
    sure_fg[:, :int(w * 0.03)] = False
    sure_fg[:, int(w * 0.94):] = False
    gc_mask[sure_fg] = cv2.GC_FGD

    gc_mask[:int(h * 0.10), :] = cv2.GC_BGD
    gc_mask[int(h * 0.91):, :] = cv2.GC_BGD
    gc_mask[:, :int(w * 0.015)] = cv2.GC_BGD
    gc_mask[:, int(w * 0.96):] = cv2.GC_BGD
    dark_neutral = (luma < 115) & ((r - b) < 22)
    dn_n, dn_lbl = cv2.connectedComponents(dark_neutral.astype(np.uint8), connectivity=4)
    ext_dn = set(dn_lbl[0, :].tolist()) | set(dn_lbl[-1, :].tolist()) | set(dn_lbl[:, 0].tolist()) | set(dn_lbl[:, -1].tolist())
    ext_dn.discard(0)
    gc_mask[np.isin(dn_lbl, list(ext_dn))] = cv2.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, gc_mask, None, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_MASK)

    fg_bin = np.where((gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    contours, _ = cv2.findContours(fg_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if contours:
        largest = max(contours, key=cv2.contourArea)
        solid = np.zeros_like(fg_bin)
        cv2.drawContours(solid, [largest], -1, 255, thickness=cv2.FILLED)
        fg_bin = solid

    ys, xs = np.where(fg_bin > 0)
    y_min, y_max = int(ys.min()), int(ys.max())
    pouch_h = y_max - y_min

    # Measure actual left/right side seam bounds from the lower body (45%..80% of pouch height)
    mid_rows = fg_bin[y_min + int(pouch_h * 0.45):y_min + int(pouch_h * 0.80), :]
    left_edges = [int(np.where(row > 0)[0].min()) for row in mid_rows if np.any(row > 0)]
    right_edges = [int(np.where(row > 0)[0].max()) for row in mid_rows if np.any(row > 0)]
    seam_left = int(np.median(left_edges)) if left_edges else int(xs.min())
    seam_right = int(np.median(right_edges)) if right_edges else int(xs.max())

    yy, xx = np.mgrid[0:h, 0:w]
    cuff_end_y = y_min + int(pouch_h * 0.140)
    ribbon_zone_y = y_min + int(pouch_h * 0.34)

    # Protect ONLY protruding ribbons strictly outside main pouch seams!
    is_lower_body = (yy > cuff_end_y) & (fg_bin > 0)
    is_protruding_cord = (yy < ribbon_zone_y) & ((xx < seam_left - 2) | (xx > seam_right + 2))
    body_mask = (is_lower_body & (~is_protruding_cord)).astype(np.float32)
    body_mask = cv2.GaussianBlur(body_mask, (5, 5), 1.4)

    # Soft warm Cream linen-cloth shading (rich warm cream with natural shadow depth)
    luma_norm = np.clip((luma - 50.0) / 185.0, 0.0, 1.0)
    cream_v = 165.0 + 82.0 * np.power(luma_norm, 0.68)
    cream_rgb = np.stack([
        np.clip(cream_v * 1.00, 0, 255),     # R: warm ivory cream
        np.clip(cream_v * 0.955, 0, 255),    # G
        np.clip(cream_v * 0.855, 0, 255),    # B
    ], axis=-1)

    cream_blur = cv2.bilateralFilter(cream_rgb.astype(np.uint8), d=7, sigmaColor=22, sigmaSpace=5).astype(np.float32)

    # Rich warm metallic gold sheen for cuff border + ribbons
    gold_boosted = np.stack([
        np.clip(r * 1.12 + 8, 0, 255),
        np.clip(g * 1.06 + 4, 0, 255),
        np.clip(b * 0.84, 0, 255),
    ], axis=-1)

    bm3 = body_mask[:, :, None]
    final_rgb = np.clip(gold_boosted * (1.0 - bm3) + cream_blur * bm3, 0, 255).astype(np.uint8)

    # Clean anti-aliased edge
    alpha_clean = cv2.erode(fg_bin, np.ones((4, 4), np.uint8), iterations=1)
    alpha_clean = cv2.GaussianBlur(alpha_clean.astype(np.float32), (5, 5), 1.0)

    rgba = Image.fromarray(np.dstack([final_rgb, np.clip(alpha_clean, 0, 255).astype(np.uint8)]), "RGBA")
    studio = place_centered_on_studio(rgba, target_fill=0.84, size=1000, shadow_strength=0.22)
    studio = ImageEnhance.Contrast(studio).enhance(1.03)
    return studio


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    natural_studio = build_natural_pouch(REF_NATURAL)
    out_nat = OUT_DIR / "pouch-natural-5x3.webp"
    natural_studio.save(out_nat, "WEBP", quality=92)
    print(f"[OK] Saved {out_nat}")

    cream_studio = build_cream_gold_pouch(ORIG_GOLD)
    out_cream = OUT_DIR / "pouch-cream-gold-5x3.webp"
    cream_studio.save(out_cream, "WEBP", quality=92)
    print(f"[OK] Saved {out_cream}")


if __name__ == "__main__":
    main()
