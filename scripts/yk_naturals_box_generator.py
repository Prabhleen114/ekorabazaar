#!/usr/bin/env python3
"""
YK Naturals Packaging Box & Poster Template Generator
-----------------------------------------------------
Recreates clean, studio-grade product box mockups and 12-shade showcase posters
for:
  1. Tempera Paint (500 ml Each Color / Set of 12)   [ref: products/7420 & 03e9000d]
  2. Premium Acrylic Colour Set (100/250/500 ml)     [ref: products/6515]
  3. Mica / Pigment Box (general-purpose recolorable box)

Automatically recolors the packaging box & bottle/jar body according to the
shade/product name (preserving 3D lighting, specular highlights, creases, and
shadows), adapts label/logo text contrast for dark vs. light colors, and renames
the packaging with the specified brand (default: "YK Naturals"), product title,
shade name, size, and SKU.

Dependencies: Pillow (PIL >= 10.0)
Usage examples:
  python scripts/yk_naturals_box_generator.py --template tempera --name "Teal Green"
  python scripts/yk_naturals_box_generator.py --template tempera --name "Sunset Orange" --color "#FF6B35"
  python scripts/yk_naturals_box_generator.py --template tempera --mode set
  python scripts/yk_naturals_box_generator.py --template acrylic --mode set --size "100 ml"
  python scripts/yk_naturals_box_generator.py --template acrylic --name "Cobalt Blue" --size "250 ml"
  python scripts/yk_naturals_box_generator.py --template box --name "Golden Gold Mica Powder" --size "25 g"
  python scripts/yk_naturals_box_generator.py --preset showcase
  python scripts/yk_naturals_box_generator.py --preset tempera-all
  python scripts/yk_naturals_box_generator.py --batch variants.json
"""

from __future__ import annotations

import argparse
import colorsys
import json
import math
import os
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

RGB = Tuple[int, int, int]
RGBA = Tuple[int, int, int, int]

# ─── Brand Identity Defaults ───────────────────────────────────────────────────
DEFAULT_BRAND = "YK Naturals"
DEFAULT_OUT_DIR = Path("public/images/templates/yk-naturals")

BRAND_NAVY: RGB = (16, 42, 76)
BRAND_FOREST: RGB = (26, 77, 56)
BRAND_GOLD: RGB = (204, 160, 74)
BRAND_CREAM: RGB = (249, 246, 240)
BRAND_CHARCOAL: RGB = (30, 34, 42)
BRAND_SLATE: RGB = (92, 102, 118)

# ─── Comprehensive Color Name Dictionary ───────────────────────────────────────
COLOR_MAP: Dict[str, str] = {
    # Tempera 12 shades (ref: 7420 / 03e9000d)
    "pink": "#E24E95",
    "red": "#D92626",
    "black": "#1E2024",
    "yellow": "#F5C419",
    "brown": "#6D4428",
    "white": "#F4F5F7",
    "teal green": "#165C4B",
    "teal": "#0D7D7B",
    "orange": "#EB6428",
    "peach or light orange/ skin": "#E5B28D",
    "peach or light orange": "#E5B28D",
    "peach / skin": "#E5B28D",
    "peach": "#F1B08E",
    "skin": "#E2B591",
    "blue": "#1F4FB6",
    "parrot green": "#6CC04A",
    "purple or violet": "#5D3397",
    "purple": "#6B3AA0",
    "violet": "#5B329B",
    # Acrylic 12 shades (ref: 6515)
    "dark blue": "#113A85",
    "cobalt blue": "#1C4EAD",
    "royal blue": "#1D44A8",
    "light blue": "#2BA4E8",
    "sky blue": "#4AB8F0",
    "navy": "#142B59",
    "dark green": "#0F5A31",
    "forest green": "#165B3A",
    "light green": "#23A95D",
    "green": "#1D8C4E",
    "lime green": "#75C836",
    "seagreen": "#239B83",
    "sea green": "#239B83",
    "crimson red": "#B81D33",
    "ruby red": "#C21F3A",
    "cherry red": "#C81E2B",
    "rose": "#D95D82",
    "baby pink": "#F299B6",
    "magenta": "#C92A7B",
    "lavender": "#9C7DC9",
    "chocolate brown": "#5A3825",
    "biscoff": "#A96E44",
    "cadmium yellow": "#F4B918",
    "sunshine yellow": "#F8CE1E",
    "sunset orange": "#F06430",
    "pumpkin orange": "#E66824",
    "vivid tangelo orange": "#EE6C22",
    "tangerine": "#F27422",
    "burgundy red": "#7B1E32",
    "wine red": "#73233A",
    "bronze": "#9E6E3B",
    "silver": "#C2C7CF",
    "gray": "#7D8590",
    "grey": "#7D8590",
    "charcoal": "#2F353D",
    "ivory": "#F3EFE2",
    "cream": "#EFE6D2",
    "turquoise": "#1FAAB0",
    "cyan": "#169EC2",
    "aqua": "#34B8C4",
    "coral": "#ED6E5C",
    "maroon": "#6E1A2A",
    "plum": "#6A2B5B",
    "indigo": "#35368A",
    "mustard": "#D6A11E",
    "olive": "#6B7830",
    "mint": "#64C69F",
    # Mica & Pigment shades (ref: Micas & Pigments catalog)
    "blue pearl": "#2C6AA8",
    "antik violet": "#6E4A85",
    "white mica (silver)": "#DDE1E7",
    "white mica": "#DDE1E7",
    "shadow violet": "#4C3B68",
    "russet red": "#8E342D",
    "black pearl": "#282D36",
    "rus berry": "#8C2C4E",
    "golden gold": "#D4A32E",
    "gold": "#D4A32E",
    "blue 620": "#1F64B8",
    "rose c025": "#D25884",
    "red violet": "#8B2C68",
    "grape purple": "#663286",
    "amber": "#C97D22",
    "copper": "#B6643C",
    "emerald": "#157F54",
    "jade": "#2C9472",
    "sapphire": "#1B4696",
    "ruby": "#B81D3A",
    "ochre": "#C9922C",
    "sienna": "#9A4A2E",
    "terracotta": "#C15A3E",
    "peach bloom": "#E9A286",
    "lilac": "#B291CF",
}

TEMPERA_SET_SHADES: List[Tuple[str, str]] = [
    ("White", "#F4F5F7"),
    ("Brown", "#6D4428"),
    ("Parrot Green", "#6CC04A"),
    ("Black", "#1E2024"),
    ("Teal Green", "#165C4B"),
    ("Pink", "#E24E95"),
    ("Purple", "#5D3397"),
    ("Orange", "#EB6428"),
    ("Yellow", "#F5C419"),
    ("Blue", "#1F4FB6"),
    ("Peach / Skin", "#E5B28D"),
    ("Red", "#D92626"),
]

ACRYLIC_SET_SHADES: List[Tuple[str, str]] = [
    ("Black", "#1C1E22"),
    ("Brown", "#7A4B2A"),
    ("Dark Blue", "#113A85"),
    ("Dark Green", "#0F5A31"),
    ("Light Green", "#1BA858"),
    ("Light Blue", "#2CA5E8"),
    ("Orange", "#F06430"),
    ("Pink", "#E75B92"),
    ("Red", "#D82124"),
    ("Violet", "#512894"),
    ("White", "#F2F4F7"),
    ("Yellow", "#F8C816"),
]

MICA_SHOWCASE_SHADES: List[Tuple[str, str]] = [
    ("Golden Gold", "#D4A32E"),
    ("Dark Green", "#0F5A31"),
    ("Blue Pearl", "#2C6AA8"),
    ("Russet Red", "#8E342D"),
    ("Antik Violet", "#6E4A85"),
    ("Rose C025", "#D25884"),
]


# ─── Color Utilities ───────────────────────────────────────────────────────────
def hex_to_rgb(hex_color: str) -> RGB:
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) == 3:
        cleaned = "".join(c * 2 for c in cleaned)
    if len(cleaned) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", cleaned):
        raise ValueError(f"Invalid hex color: {hex_color!r}")
    return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))


def rgb_to_hex(rgb: RGB) -> str:
    return "#{:02X}{:02X}{:02X}".format(
        max(0, min(255, int(rgb[0]))),
        max(0, min(255, int(rgb[1]))),
        max(0, min(255, int(rgb[2]))),
    )


def scale_rgb(rgb: RGB, factor: float) -> RGB:
    return tuple(max(0, min(255, int(round(c * factor)))) for c in rgb)  # type: ignore[return-value]


def blend_rgb(a: RGB, b: RGB, t: float) -> RGB:
    t = max(0.0, min(1.0, t))
    return (
        int(round(a[0] + (b[0] - a[0]) * t)),
        int(round(a[1] + (b[1] - a[1]) * t)),
        int(round(a[2] + (b[2] - a[2]) * t)),
    )


def luminance(rgb: RGB) -> float:
    def lin(c: int) -> float:
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])


def is_light(rgb: RGB, threshold: float = 0.42) -> bool:
    return luminance(rgb) >= threshold


def contrast_text(bg: RGB) -> RGB:
    return (24, 28, 36) if is_light(bg, 0.45) else (252, 252, 254)


def accent_for(bg: RGB) -> RGB:
    if is_light(bg, 0.55):
        return BRAND_NAVY
    if luminance(bg) < 0.08:
        return BRAND_GOLD
    h, l, s = colorsys.rgb_to_hls(bg[0] / 255.0, bg[1] / 255.0, bg[2] / 255.0)
    r, g, b = colorsys.hls_to_rgb((h + 0.08) % 1.0, min(0.88, l + 0.35), min(1.0, max(0.35, s)))
    return (int(r * 255), int(g * 255), int(b * 255))


def resolve_color_from_name(name: str, explicit_hex: Optional[str] = None) -> Tuple[RGB, str]:
    """Resolves a shade/product name to an accurate (RGB, hex) pair."""
    if explicit_hex:
        rgb = hex_to_rgb(explicit_hex)
        return rgb, rgb_to_hex(rgb)

    raw = name.strip().lower()
    if re.fullmatch(r"#?[0-9a-f]{6}", raw) or re.fullmatch(r"#[0-9a-f]{3}", raw):
        rgb = hex_to_rgb(raw)
        return rgb, rgb_to_hex(rgb)

    # Strip common product suffixes so "Dark Green Mica Powder" matches "dark green"
    cleaned = re.sub(
        r"\b(mica|powder|shiner|pearl|paint|tempera|acrylic|colour|color|liquid|pigment|dye|soap|candle|cosmetic|set of \d+|500\s*ml|250\s*ml|100\s*ml|50\s*ml|30\s*ml|25\s*g|25\s*gm|50\s*g|100\s*g)\b",
        " ",
        raw,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -–—|,/")

    # 1. Exact match (cleaned or raw)
    for key in (raw, cleaned):
        if key in COLOR_MAP:
            hx = COLOR_MAP[key]
            return hex_to_rgb(hx), hx

    # 2. Longest substring match from dictionary
    matches = [k for k in COLOR_MAP if k in raw]
    if matches:
        best = max(matches, key=len)
        hx = COLOR_MAP[best]
        return hex_to_rgb(hx), hx

    # 3. Deterministic tasteful hue hash fallback so any custom name still recolors cleanly
    seed = sum(ord(ch) * (i + 7) for i, ch in enumerate(raw))
    hue = (seed % 360) / 360.0
    r, g, b = colorsys.hls_to_rgb(hue, 0.44, 0.62)
    rgb = (int(r * 255), int(g * 255), int(b * 255))
    return rgb, rgb_to_hex(rgb)


def slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "_", text.strip().lower()).strip("_")
    return s or "variant"


def make_sku(template: str, name: str, size: str) -> str:
    prefix = {"tempera": "TMP", "acrylic": "ACR", "box": "PKG"}.get(template, "YKN")
    code = re.sub(r"[^A-Z0-9]", "", name.upper())[:6] or "STD"
    sz = re.sub(r"[^A-Z0-9]", "", size.upper())[:5]
    return f"YKN-{prefix}-{code}" + (f"-{sz}" if sz else "")


# ─── Font Loader (Windows + Cross-Platform Fallback) ───────────────────────────
FONT_SEARCH_DIRS = [
    Path(r"C:\Windows\Fonts"),
    Path("/usr/share/fonts/truetype/dejavu"),
    Path("/usr/share/fonts/truetype/liberation"),
    Path("/System/Library/Fonts"),
]

FONT_ALIASES = {
    "display": ["georgiab.ttf", "palab.ttf", "cambriab.ttf", "segoeuib.ttf", "arialbd.ttf", "DejaVuSerif-Bold.ttf"],
    "serif": ["georgia.ttf", "pala.ttf", "cambriai.ttf", "DejaVuSerif.ttf"],
    "script": ["segoescb.ttf", "segoesc.ttf", "BRUSHSCI.TTF", "FRSCRIPT.TTF", "georgiai.ttf", "ariali.ttf"],
    "bold": ["segoeuib.ttf", "bahnschrift.ttf", "trebucbd.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"],
    "heavy": ["impact.ttf", "arialbd.ttf", "segoeuib.ttf", "DejaVuSans-Bold.ttf"],
    "semibold": ["bahnschrift.ttf", "Candarab.ttf", "segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"],
    "regular": ["segoeui.ttf", "calibri.ttf", "arial.ttf", "DejaVuSans.ttf"],
    "light": ["segoeuil.ttf", "calibril.ttf", "segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"],
    "italic": ["segoeuii.ttf", "georgiai.ttf", "ariali.ttf", "DejaVuSans-Oblique.ttf"],
    "mono": ["consolab.ttf", "consola.ttf", "DejaVuSansMono.ttf"],
}


def load_font(style: str, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = FONT_ALIASES.get(style, FONT_ALIASES["regular"])
    for folder in FONT_SEARCH_DIRS:
        if not folder.exists():
            continue
        for fname in candidates:
            fp = folder / fname
            if fp.exists():
                try:
                    return ImageFont.truetype(str(fp), size=size)
                except OSError:
                    continue
    return ImageFont.load_default()


def fit_font(
    draw: ImageDraw.ImageDraw,
    text: str,
    style: str,
    max_width: int,
    start_size: int,
    min_size: int = 12,
) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for sz in range(start_size, min_size - 1, -2):
        f = load_font(style, sz)
        bbox = draw.textbbox((0, 0), text, font=f)
        if bbox[2] - bbox[0] <= max_width:
            return f
    return load_font(style, min_size)


def draw_centered(
    draw: ImageDraw.ImageDraw,
    cx: float,
    y: float,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: RGBA | RGB,
    anchor: str = "mt",
) -> Tuple[int, int, int, int]:
    draw.text((cx, y), text, font=font, fill=fill, anchor=anchor)
    return draw.textbbox((cx, y), text, font=font, anchor=anchor)


def wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
) -> List[str]:
    words = text.split()
    if not words:
        return [""]
    lines: List[str] = []
    cur = words[0]
    for w in words[1:]:
        test = f"{cur} {w}"
        bw = draw.textbbox((0, 0), test, font=font)[2]
        if bw <= max_width:
            cur = test
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


# ─── Botanical Brand Emblem (YK Naturals) ──────────────────────────────────────
def draw_leaf_icon(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    size: float,
    color: RGBA | RGB,
) -> None:
    """Draws a crisp minimalist double-leaf botanical mark."""
    # Right leaf
    r_pts = []
    for i in range(21):
        t = i / 20.0
        ang = t * math.pi
        x = cx + size * 0.42 * math.sin(ang) * (1.0 - 0.15 * t) + size * 0.18 * math.sin(t * math.pi)
        y = cy + size * 0.48 - size * 0.96 * t
        r_pts.append((x, y))
    for i in range(20, -1, -1):
        t = i / 20.0
        ang = t * math.pi
        x = cx - size * 0.08 * math.sin(ang) + size * 0.12 * math.sin(t * math.pi)
        y = cy + size * 0.48 - size * 0.96 * t
        r_pts.append((x, y))
    draw.polygon(r_pts, fill=color)

    # Smaller left leaf
    l_pts = []
    for i in range(17):
        t = i / 16.0
        x = cx - size * 0.05 - size * 0.46 * math.sin(t * math.pi) * (0.65 + 0.35 * t)
        y = cy + size * 0.44 - size * 0.62 * t
        l_pts.append((x, y))
    for i in range(16, -1, -1):
        t = i / 16.0
        x = cx - size * 0.05 - size * 0.10 * math.sin(t * math.pi)
        y = cy + size * 0.44 - size * 0.62 * t
        l_pts.append((x, y))
    draw.polygon(l_pts, fill=color)

    # Stem
    draw.line(
        [(cx - size * 0.04, cy + size * 0.56), (cx + size * 0.06, cy + size * 0.25)],
        fill=color,
        width=max(2, int(size * 0.08)),
    )


def draw_brand_badge(
    img: Image.Image,
    cx: float,
    cy: float,
    width: int,
    brand: str,
    fg: RGB,
    accent: RGB,
    card_bg: Optional[RGBA] = None,
    tagline: Optional[str] = "PURE CRAFT SUPPLIES",
) -> None:
    """Draws the YK Naturals monogram + wordmark cleanly centered at (cx, cy)."""
    draw = ImageDraw.Draw(img, "RGBA")
    h = int(width * (0.56 if tagline else 0.44))
    if card_bg is not None:
        pad = 8
        draw.rounded_rectangle(
            [cx - width / 2 - pad, cy - h / 2 - pad, cx + width / 2 + pad, cy + h / 2 + pad],
            radius=16,
            fill=card_bg,
            outline=(accent[0], accent[1], accent[2], 140),
            width=2,
        )

    # Leaf emblem above wordmark
    leaf_sz = max(20, int(width * 0.20))
    draw_leaf_icon(draw, cx, cy - h * 0.22, leaf_sz, accent)

    # Brand wordmark
    parts = brand.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].upper() == "YK":
        yk_font = fit_font(draw, brand.upper(), "display", int(width * 0.90), int(width * 0.16), 14)
        nat_font = load_font("semibold", max(10, int(width * 0.075)))
        draw_centered(draw, cx, cy + h * 0.02, parts[0].upper(), yk_font, fg, anchor="mt")
        draw_centered(draw, cx, cy + h * 0.23, parts[1].upper(), nat_font, accent, anchor="mt")
        if tagline:
            tag_font = load_font("regular", max(8, int(width * 0.045)))
            draw_centered(draw, cx, cy + h * 0.36, tagline, tag_font, (*fg, 195), anchor="mt")
    else:
        bf = fit_font(draw, brand.upper(), "display", int(width * 0.88), int(width * 0.15), 14)
        draw_centered(draw, cx, cy + h * 0.06, brand.upper(), bf, fg, anchor="mt")
        if tagline:
            tag_font = load_font("regular", max(8, int(width * 0.045)))
            draw_centered(draw, cx, cy + h * 0.30, tagline, tag_font, (*fg, 195), anchor="mt")


# ─── Realistic 3D Bottle Renderer ──────────────────────────────────────────────
def render_bottle(
    base_color: RGB,
    width: int,
    height: int,
    brand: str = DEFAULT_BRAND,
    cap_style: str = "fliptop",
    label_title: Optional[str] = None,
    label_sub: Optional[str] = None,
    show_brand: bool = True,
) -> Image.Image:
    """Renders a realistic glossy cylindrical plastic paint bottle with specular lighting."""
    ss = 2  # 2x supersampling for ultra-crisp edges
    W, H = width * ss, height * ss
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas, "RGBA")

    cap_h = int(H * 0.175)
    neck_h = int(H * 0.055)
    body_top = cap_h + neck_h
    body_h = H - body_top - int(H * 0.015)
    body_left = int(W * 0.06)
    body_right = W - int(W * 0.06)
    body_w = body_right - body_left
    neck_w = int(body_w * 0.44)
    neck_l = (W - neck_w) // 2
    neck_r = neck_l + neck_w
    cap_w = int(body_w * 0.48)
    cap_l = (W - cap_w) // 2
    cap_r = cap_l + cap_w

    # 1. Bottle body mask (smooth rounded shoulder cylindrical HDPE bottle shape)
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    shoulder_r = int(body_w * 0.20)
    bottom_r = int(body_w * 0.07)
    # Upper rounded shoulders
    md.rounded_rectangle([body_left, body_top, body_right, body_top + shoulder_r * 2 + bottom_r], radius=shoulder_r, fill=255)
    # Main straight body + gentle rounded bottom
    md.rounded_rectangle([body_left, body_top + shoulder_r, body_right, body_top + body_h], radius=bottom_r, fill=255)
    # Neck ring + neck
    md.rectangle([neck_l, cap_h - 4, neck_r, body_top + shoulder_r // 2], fill=255)
    md.rounded_rectangle([neck_l - int(W * 0.03), body_top - int(H * 0.025), neck_r + int(W * 0.03), body_top + int(H * 0.005)], radius=4 * ss, fill=255)

    # 2. Cylindrical horizontal shading gradient (preserves highlights on white & shadows on black!)
    shade_strip = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = shade_strip.load()
    lum = luminance(base_color)
    for x in range(body_left, body_right + 1):
        u = max(0.0, min(1.0, (x - body_left) / max(1, body_w - 1)))  # 0..1 across bottle
        # Cylindrical Lambert + dual specular highlights
        curve = max(0.0, math.sin(u * math.pi))
        spec_l = math.exp(-((u - 0.23) / 0.055) ** 2)
        spec_r = math.exp(-((u - 0.80) / 0.045) ** 2) * 0.45
        edge_ao = 0.62 + 0.38 * (curve ** 0.55)
        if lum < 0.04:
            # Deep black needs crisp visible specular reflection
            c = tuple(
                int(min(255, base_color[i] * edge_ao + (spec_l * 95 + spec_r * 55)))
                for i in range(3)
            )
        elif lum > 0.80:
            # White needs crisp subtle cool shadow modeling
            cool_sh = 0.78 + 0.22 * curve
            c = tuple(
                int(min(255, base_color[i] * cool_sh + (spec_l * 35 + spec_r * 18)))
                for i in range(3)
            )
        else:
            lit = scale_rgb(base_color, edge_ao * 1.06)
            hi = blend_rgb(lit, (255, 255, 255), spec_l * 0.46 + spec_r * 0.28)
            # Darken far right edge slightly for 3D wrap
            rim_dark = 1.0 - max(0.0, (u - 0.86) / 0.14) * 0.18
            c = scale_rgb(hi, rim_dark)
        for y in range(cap_h - 4, body_top + body_h + 1):
            px[x, y] = (*c, 255)

    # Top shoulder soft highlight & bottom ambient occlusion
    sh_overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh_overlay, "RGBA")
    sd.ellipse(
        [body_left + int(body_w * 0.08), body_top + int(H * 0.008), body_right - int(body_w * 0.08), body_top + int(H * 0.055)],
        fill=(255, 255, 255, 58 if lum > 0.1 else 42),
    )
    sd.rectangle([body_left, body_top + body_h - int(H * 0.055), body_right, body_top + body_h + 2], fill=(0, 0, 0, 38))
    sh_overlay = sh_overlay.filter(ImageFilter.GaussianBlur(radius=4 * ss))

    bottle_layer = Image.composite(shade_strip, Image.new("RGBA", (W, H), (0, 0, 0, 0)), mask)
    bottle_layer = Image.composite(Image.alpha_composite(bottle_layer, sh_overlay), Image.new("RGBA", (W, H), (0, 0, 0, 0)), mask)
    canvas = Image.alpha_composite(canvas, bottle_layer)

    # 3. Flip-top cap (clean glossy white or translucent frost for acrylic)
    cap_mask = Image.new("L", (W, H), 0)
    cmd = ImageDraw.Draw(cap_mask)
    cap_top = int(H * 0.018)
    cap_bot = cap_h + int(H * 0.008)
    cmd.rounded_rectangle([cap_l, cap_top, cap_r, cap_bot], radius=int(cap_w * 0.14), fill=255)

    cap_shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cpx = cap_shade.load()
    is_frost = cap_style == "frost"
    for x in range(cap_l, cap_r + 1):
        u = max(0.0, min(1.0, (x - cap_l) / max(1, cap_w - 1)))
        curve = max(0.0, math.sin(u * math.pi))
        spec = math.exp(-((u - 0.25) / 0.09) ** 2)
        base_v = 232 if not is_frost else 224
        val = int(min(255, base_v * (0.80 + 0.20 * curve) + spec * 32))
        a = 255 if not is_frost else 230
        col = (val, val + 1 if val < 255 else 255, min(255, val + 3), a)
        for y in range(cap_top, cap_bot + 1):
            cpx[x, y] = col

    cap_layer = Image.composite(cap_shade, Image.new("RGBA", (W, H), (0, 0, 0, 0)), cap_mask)
    cd = ImageDraw.Draw(cap_layer, "RGBA")
    # Flip-top notch & seam
    seam_y = cap_top + int((cap_bot - cap_top) * 0.62)
    cd.line([(cap_l + 4, seam_y), (cap_r - 4, seam_y)], fill=(155, 162, 174, 150), width=max(1, ss))
    # Subtle thumb indent
    indent_w = int(cap_w * 0.24)
    indent_h = int((cap_bot - cap_top) * 0.26)
    cd.rounded_rectangle(
        [cap_l + int(cap_w * 0.08), seam_y - indent_h - 2, cap_l + int(cap_w * 0.08) + indent_w, seam_y - 2],
        radius=4 * ss,
        fill=(195, 200, 210, 120),
        outline=(155, 162, 172, 130),
        width=max(1, ss // 2),
    )
    canvas = Image.alpha_composite(canvas, cap_layer)

    # 4. Crisp YK Naturals label printed on bottle front
    if show_brand:
        bd = ImageDraw.Draw(canvas, "RGBA")
        fg = contrast_text(base_color)
        ac = (242, 208, 120) if not is_light(base_color, 0.45) else BRAND_FOREST
        label_cx = W / 2
        label_cy = body_top + body_h * 0.44
        if label_title:
            # Clean translucent/crisp studio band label for hero bottles
            lbl_top = body_top + int(body_h * 0.20)
            lbl_bot = body_top + int(body_h * 0.78)
            lbl_l = body_left + int(body_w * 0.09)
            lbl_r = body_right - int(body_w * 0.09)
            card_fill = (255, 255, 255, 236) if not is_light(base_color, 0.85) else (248, 250, 252, 244)
            bd.rounded_rectangle(
                [lbl_l, lbl_top, lbl_r, lbl_bot],
                radius=10 * ss,
                fill=card_fill,
                outline=(base_color[0], base_color[1], base_color[2], 120),
                width=2 * ss,
            )
            # Top color accent bar on bottle label
            bd.rounded_rectangle(
                [lbl_l + 6 * ss, lbl_top + 6 * ss, lbl_r - 6 * ss, lbl_top + 18 * ss],
                radius=4 * ss,
                fill=(*base_color, 255),
            )
            draw_leaf_icon(bd, label_cx, lbl_top + int((lbl_bot - lbl_top) * 0.22), body_w * 0.14, BRAND_FOREST)
            bf = fit_font(bd, brand.upper(), "display", int((lbl_r - lbl_l) * 0.84), int(body_w * 0.12), 10 * ss)
            draw_centered(bd, label_cx, lbl_top + int((lbl_bot - lbl_top) * 0.34), brand.upper(), bf, BRAND_NAVY)

            # Divider
            div_y = lbl_top + int((lbl_bot - lbl_top) * 0.49)
            bd.line([(lbl_l + 18 * ss, div_y), (lbl_r - 18 * ss, div_y)], fill=(*BRAND_GOLD, 180), width=2 * ss)

            tf = fit_font(bd, label_title.upper(), "bold", int((lbl_r - lbl_l) * 0.82), int(body_w * 0.11), 9 * ss)
            draw_centered(bd, label_cx, div_y + 10 * ss, label_title.upper(), tf, BRAND_CHARCOAL)
            if label_sub:
                sf = fit_font(bd, label_sub, "regular", int((lbl_r - lbl_l) * 0.82), int(body_w * 0.085), 8 * ss)
                draw_centered(bd, label_cx, div_y + 38 * ss, label_sub, sf, BRAND_SLATE)
            # Bottom swatch bar
            pill_y = lbl_bot - int((lbl_bot - lbl_top) * 0.14)
            bd.rounded_rectangle(
                [lbl_l + 14 * ss, pill_y, lbl_r - 14 * ss, lbl_bot - 12 * ss],
                radius=6 * ss,
                fill=(*base_color, 255),
            )
        else:
            # Minimal stamped logo (for lineup bottles in Set of 12 poster)
            draw_leaf_icon(bd, label_cx, label_cy - body_w * 0.18, body_w * 0.22, ac)
            yk_f = fit_font(bd, "YK", "display", int(body_w * 0.65), int(body_w * 0.22), 10)
            nt_f = fit_font(bd, "NATURALS", "semibold", int(body_w * 0.72), int(body_w * 0.11), 7)
            draw_centered(bd, label_cx, label_cy - body_w * 0.02, "YK", yk_f, fg)
            draw_centered(bd, label_cx, label_cy + body_w * 0.21, "NATURALS", nt_f, (*fg, 225))

    return canvas.resize((width, height), Image.Resampling.LANCZOS)


# ─── Realistic 3D Product Box Renderer ─────────────────────────────────────────
def render_product_box(
    box_color: RGB,
    brand: str,
    product_title: str,
    variant_name: str,
    size_label: str,
    subtitle: str,
    badges: List[str],
    sku: str,
    width: int = 560,
    height: int = 680,
    accent_override: Optional[RGB] = None,
    box_style: str = "retail",
) -> Image.Image:
    """
    Renders a crisp 3D isometric-perspective retail packaging box (front face,
    right side depth face, top tuck flap) dynamically recolored & renamed.
    """
    ss = 2
    W, H = width * ss, height * ss
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas, "RGBA")

    # Box geometry (3/4 front-right view)
    margin_l = int(W * 0.06)
    front_w = int(W * 0.68)
    side_w = int(W * 0.19)
    top_h = int(H * 0.085)
    body_h = int(H * 0.80)
    shift_y = int(H * 0.032)  # perspective tilt up to the right

    fx0 = margin_l
    fy0 = int(H * 0.11)
    fx1 = fx0 + front_w
    fy1 = fy0 + body_h
    sx1 = fx1 + side_w
    sy_top_r = fy0 - shift_y
    sy_bot_r = fy1 - shift_y

    # Color shading for 3 faces
    light_box = is_light(box_color, 0.45)
    front_top = blend_rgb(box_color, (255, 255, 255), 0.10 if not light_box else 0.04)
    front_bot = scale_rgb(box_color, 0.88 if not light_box else 0.94)
    side_top = scale_rgb(box_color, 0.72 if not light_box else 0.84)
    side_bot = scale_rgb(box_color, 0.56 if not light_box else 0.74)
    top_face_col = blend_rgb(box_color, (255, 255, 255), 0.24 if not light_box else 0.02)
    fg = contrast_text(box_color)
    ac = accent_override or (BRAND_FOREST if light_box else (238, 200, 108))
    if not light_box and luminance(box_color) < 0.05:
        ac = BRAND_GOLD

    # 1. Ground contact shadow
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh, "RGBA")
    sd.polygon(
        [
            (fx0 - 10 * ss, fy1 + 8 * ss),
            (fx1 + 4 * ss, fy1 + 14 * ss),
            (sx1 + 24 * ss, sy_bot_r + 10 * ss),
            (sx1 - 10 * ss, sy_bot_r - 20 * ss),
            (fx0 + 20 * ss, fy1 - 8 * ss),
        ],
        fill=(15, 22, 34, 62),
    )
    sh = sh.filter(ImageFilter.GaussianBlur(radius=14 * ss))
    canvas = Image.alpha_composite(canvas, sh)

    # 2. Top tuck flap face (clearly visible 3D lid tilt)
    top_lift = int(H * 0.042)
    top_poly = [
        (fx0, fy0),
        (fx0 + int(side_w * 0.90), fy0 - shift_y - top_lift),
        (sx1, sy_top_r - top_lift),
        (fx1, fy0),
    ]
    d.polygon(top_poly, fill=(*top_face_col, 255))
    # Tuck crease line on top
    d.line(
        [(fx0 + int(front_w * 0.08), fy0 - int(top_lift * 0.35)), (fx1 - int(front_w * 0.04), fy0 - int(top_lift * 0.35))],
        fill=(*scale_rgb(box_color, 0.65), 115),
        width=2 * ss,
    )
    sy_top_r = sy_top_r - top_lift

    # 3. Right side face with vertical gradient
    side_mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(side_mask).polygon([(fx1, fy0), (sx1, sy_top_r), (sx1, sy_bot_r), (fx1, fy1)], fill=255)
    side_grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(side_grad)
    for y in range(sy_top_r, fy1 + 1):
        t = (y - sy_top_r) / max(1, fy1 - sy_top_r)
        sdraw.line([(fx1, y), (sx1, y)], fill=(*blend_rgb(side_top, side_bot, t), 255))
    canvas = Image.alpha_composite(canvas, Image.composite(side_grad, Image.new("RGBA", (W, H), (0, 0, 0, 0)), side_mask))

    # Side panel decorative elements (vertical brand + SKU + barcode)
    sd2 = ImageDraw.Draw(canvas, "RGBA")
    side_cx = (fx1 + sx1) / 2
    side_fg = contrast_text(side_top)
    # Barcode block near bottom of side panel
    bc_l = fx1 + int(side_w * 0.18)
    bc_r = sx1 - int(side_w * 0.18)
    bc_b = sy_bot_r - int(body_h * 0.05)
    bc_t = bc_b - int(body_h * 0.11)
    sd2.rounded_rectangle([bc_l, bc_t, bc_r, bc_b], radius=4 * ss, fill=(255, 255, 255, 232))
    bx = bc_l + 6 * ss
    idx = 0
    while bx < bc_r - 6 * ss:
        bw = (1 + (idx * 3 + len(sku)) % 3) * ss
        sd2.rectangle([bx, bc_t + 8 * ss, bx + bw, bc_b - 16 * ss], fill=(22, 26, 32, 255))
        bx += bw + (2 + (idx % 2)) * ss
        idx += 1
    sku_side_f = fit_font(sd2, sku, "mono", int(bc_r - bc_l - 4 * ss), 9 * ss, 6 * ss)
    draw_centered(sd2, (bc_l + bc_r) / 2, bc_b - 13 * ss, sku, sku_side_f, (30, 34, 42))

    # Vertical rotated side text
    vt_img = Image.new("RGBA", (int(body_h * 0.56), int(side_w * 0.65)), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vt_img, "RGBA")
    vf = fit_font(vd, f"{brand.upper()}  •  {size_label.upper()}", "semibold", vt_img.width - 10, int(side_w * 0.24), 10 * ss)
    draw_centered(vd, vt_img.width / 2, vt_img.height / 2, f"{brand.upper()}  •  {size_label.upper()}", vf, (*side_fg, 200), anchor="mm")
    vt_rot = vt_img.rotate(90, expand=True)
    canvas.alpha_composite(vt_rot, (int(side_cx - vt_rot.width / 2), int(fy0 + body_h * 0.14)))

    # 4. Front face with smooth gradient & subtle glossy diagonal sheen
    front_grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(front_grad)
    for y in range(fy0, fy1 + 1):
        t = (y - fy0) / max(1, body_h)
        fdraw.line([(fx0, y), (fx1, y)], fill=(*blend_rgb(front_top, front_bot, t), 255))
    # Subtle matte-box sheen
    sheen = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shd = ImageDraw.Draw(sheen, "RGBA")
    shd.polygon(
        [
            (fx0, fy0),
            (fx0 + int(front_w * 0.42), fy0),
            (fx0 + int(front_w * 0.12), fy1),
            (fx0, fy1),
        ],
        fill=(255, 255, 255, 24 if not light_box else 16),
    )
    front_grad = Image.alpha_composite(front_grad, sheen)
    front_mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(front_mask).rectangle([fx0, fy0, fx1, fy1], fill=255)
    canvas = Image.alpha_composite(canvas, Image.composite(front_grad, Image.new("RGBA", (W, H), (0, 0, 0, 0)), front_mask))

    # Crisp edge highlights along box corners
    ed = ImageDraw.Draw(canvas, "RGBA")
    ed.line([(fx1, fy0), (fx1, fy1)], fill=(255, 255, 255, 110 if not light_box else 160), width=2 * ss)
    ed.line([(fx0, fy0), (fx1, fy0)], fill=(255, 255, 255, 130 if not light_box else 190), width=2 * ss)
    ed.line([(fx1, fy0), (sx1, sy_top_r)], fill=(255, 255, 255, 95), width=2 * ss)
    ed.rectangle([fx0, fy0, fx1, fy1], outline=(0, 0, 0, 28), width=ss)

    # 5. Front Panel Graphic Layout (Clean, Luxury, Editorial Craft Brand)
    cx = (fx0 + fx1) / 2
    inner_l = fx0 + int(front_w * 0.08)
    inner_r = fx1 - int(front_w * 0.08)
    inner_w = inner_r - inner_l

    # Upper clean cream/white label card for crystal-clear readability on ANY color!
    card_t = fy0 + int(body_h * 0.065)
    card_b = fy0 + int(body_h * 0.675)
    card_bg = (252, 250, 246, 246) if box_style != "acrylic" else (255, 255, 255, 248)
    ed.rounded_rectangle(
        [inner_l, card_t, inner_r, card_b],
        radius=16 * ss,
        fill=card_bg,
        outline=(ac[0], ac[1], ac[2], 150),
        width=2 * ss,
    )

    # Thin color header bar inside card
    ed.rounded_rectangle(
        [inner_l + 10 * ss, card_t + 10 * ss, inner_r - 10 * ss, card_t + 26 * ss],
        radius=6 * ss,
        fill=(*box_color, 255),
    )

    # YK Naturals leaf logo + wordmark inside card
    leaf_y = card_t + int((card_b - card_t) * 0.165)
    leaf_col = BRAND_FOREST if box_style != "acrylic" else BRAND_NAVY
    draw_leaf_icon(ed, cx, leaf_y, front_w * 0.095, leaf_col)

    brand_parts = brand.strip().split(" ", 1)
    if len(brand_parts) == 2:
        b_f1 = fit_font(ed, brand.upper(), "display", int(inner_w * 0.84), int(front_w * 0.105), 14 * ss)
        b_y = card_t + int((card_b - card_t) * 0.255)
        draw_centered(ed, cx, b_y, brand.upper(), b_f1, BRAND_NAVY)
    else:
        b_f1 = fit_font(ed, brand.upper(), "display", int(inner_w * 0.84), int(front_w * 0.105), 14 * ss)
        b_y = card_t + int((card_b - card_t) * 0.255)
        draw_centered(ed, cx, b_y, brand.upper(), b_f1, BRAND_NAVY)

    # Gold divider rule
    div_y = card_t + int((card_b - card_t) * 0.375)
    ed.line([(inner_l + 32 * ss, div_y), (inner_r - 32 * ss, div_y)], fill=(*BRAND_GOLD, 210), width=2 * ss)

    # Product Title (wrapped cleanly, e.g. TEMPERA PAINT / PREMIUM ACRYLIC COLOUR)
    title_f = fit_font(ed, product_title.upper(), "bold", int(inner_w * 0.86), int(front_w * 0.088), 14 * ss)
    t_lines = wrap_text(ed, product_title.upper(), title_f, int(inner_w * 0.86))
    ty = div_y + 18 * ss
    for line in t_lines[:2]:
        bb = draw_centered(ed, cx, ty, line, title_f, BRAND_CHARCOAL)
        ty = bb[3] + 6 * ss

    # Subtitle (e.g. "Water Based • Non-Toxic")
    sub_f = fit_font(ed, subtitle, "regular", int(inner_w * 0.86), int(front_w * 0.044), 9 * ss)
    draw_centered(ed, cx, ty + 6 * ss, subtitle, sub_f, BRAND_SLATE)

    # Color Swatch Dot + Variant Name Pill inside card
    pill_t = card_b - int((card_b - card_t) * 0.26)
    pill_b = pill_t + int(body_h * 0.078)
    pill_fg = contrast_text(box_color)
    ed.rounded_rectangle(
        [inner_l + 18 * ss, pill_t, inner_r - 18 * ss, pill_b],
        radius=12 * ss,
        fill=(*box_color, 255),
        outline=(20, 26, 36, 48) if light_box else None,
        width=2 * ss if light_box else 0,
    )
    var_f = fit_font(ed, variant_name.upper(), "bold", int(inner_w * 0.72), int(front_w * 0.072), 11 * ss)
    draw_centered(ed, cx, (pill_t + pill_b) / 2, variant_name.upper(), var_f, pill_fg, anchor="mm")

    # Size & SKU row at bottom of card
    meta_f = fit_font(ed, f"NET {size_label}  •  {sku}", "semibold", int(inner_w * 0.84), int(front_w * 0.040), 8 * ss)
    draw_centered(ed, cx, pill_b + 14 * ss, f"NET {size_label.upper()}  •  {sku}", meta_f, BRAND_SLATE)

    # Lower colored panel — clean minimal badge pills (no clutter!)
    lower_t = card_b + int(body_h * 0.045)
    for bi, btext in enumerate(badges[:3]):
        by = lower_t + bi * int(body_h * 0.068)
        bf = fit_font(ed, btext, "semibold", int(inner_w * 0.78), int(front_w * 0.046), 9 * ss)
        # Checkmark dot
        dot_r = 8 * ss
        dot_x = inner_l + 18 * ss
        ed.ellipse([dot_x - dot_r, by + 4 * ss, dot_x + dot_r, by + 4 * ss + 2 * dot_r], fill=(*ac, 255))
        ed.text((dot_x + 20 * ss, by + 1 * ss), btext, font=bf, fill=(*fg, 240))

    return canvas.resize((width, height), Image.Resampling.LANCZOS)


# ─── Template 1A: Tempera Paint Single Box + Bottle Mockup ────────────────────
def build_tempera_single(
    name: str,
    color_rgb: RGB,
    brand: str = DEFAULT_BRAND,
    size: str = "500 ml",
    sku: Optional[str] = None,
) -> Image.Image:
    W, H = 1200, 1200
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Soft tinted studio background
    bg_tint = blend_rgb((252, 252, 253), color_rgb, 0.07)
    for y in range(H):
        t = y / H
        c = blend_rgb((255, 255, 255), bg_tint, t)
        d.line([(0, y), (W, y)], fill=(*c, 255))

    # Subtle decorative watercolor circle behind hero products
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow, "RGBA")
    gd.ellipse([120, 130, 1080, 960], fill=(*blend_rgb(color_rgb, (255, 255, 255), 0.78), 115))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=45))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img, "RGBA")

    # Top header bar (clean YK Naturals branding)
    top_f = load_font("semibold", 24)
    d.text((64, 52), brand.upper(), font=load_font("display", 32), fill=BRAND_NAVY)
    d.text((64, 92), "TEMPERA PAINT  •  WATER BASED", font=top_f, fill=BRAND_SLATE)

    # Top-right color swatch pill
    swatch_w, swatch_h = 280, 64
    sx0, sy0 = W - 64 - swatch_w, 48
    d.rounded_rectangle([sx0, sy0, sx0 + swatch_w, sy0 + swatch_h], radius=32, fill=(255, 255, 255, 238), outline=(220, 224, 230, 255), width=2)
    d.ellipse([sx0 + 14, sy0 + 12, sx0 + 54, sy0 + 52], fill=(*color_rgb, 255), outline=(30, 34, 42, 60), width=2)
    sw_f = fit_font(d, name.upper(), "bold", swatch_w - 82, 22, 13)
    d.text((sx0 + 68, sy0 + swatch_h / 2), name.upper(), font=sw_f, fill=BRAND_CHARCOAL, anchor="lm")

    # Soft ground surface shadow (alpha-composited so RGB conversion never turns black)
    gsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(gsh, "RGBA").ellipse([105, 926, 1090, 992], fill=(20, 26, 38, 34))
    img = Image.alpha_composite(img, gsh.filter(ImageFilter.GaussianBlur(radius=18)))
    d = ImageDraw.Draw(img, "RGBA")

    final_sku = sku or make_sku("tempera", name, size)

    # 3D Box on Left
    box = render_product_box(
        box_color=color_rgb,
        brand=brand,
        product_title="Tempera Paint",
        variant_name=name,
        size_label=size,
        subtitle="Water Base  •  Washable  •  Non-Toxic",
        badges=[
            "Safe for Children & Schools",
            "Smooth, Creamy Matte Coverage",
            "Easy Soap & Water Cleanup",
        ],
        sku=final_sku,
        width=560,
        height=720,
        box_style="tempera",
    )
    img.alpha_composite(box, (90, 230))

    # 3D Bottle on Right with soft contact shadow
    bsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(bsh, "RGBA").ellipse([710, 922, 1040, 976], fill=(15, 22, 34, 66))
    bsh = bsh.filter(ImageFilter.GaussianBlur(radius=12))
    img = Image.alpha_composite(img, bsh)

    bottle = render_bottle(
        base_color=color_rgb,
        width=330,
        height=700,
        brand=brand,
        cap_style="fliptop",
        label_title=name,
        label_sub=f"Tempera • {size}",
        show_brand=True,
    )
    img.alpha_composite(bottle, (710, 255))

    # Signature bottom yellow banner (faithful to ref 7420/03e9000d!)
    d = ImageDraw.Draw(img, "RGBA")
    bar_y0, bar_y1 = 1045, 1140
    d.rectangle([0, bar_y0, W, bar_y1], fill=(246, 204, 24, 255))
    banner_f = fit_font(d, "water base colour safe for children  •  non-toxic & washable", "bold", W - 120, 36, 18)
    draw_centered(d, W / 2, (bar_y0 + bar_y1) / 2, "Water-Base Colour Safe for Children  •  Non-Toxic & Washable", banner_f, (20, 24, 30), anchor="mm")

    return img.convert("RGB")


# ─── Template 1B: Tempera Paint Set of 12 Poster (ref: 03e9000d / 7420) ────────
def build_tempera_set_poster(
    brand: str = DEFAULT_BRAND,
    size: str = "500 ml",
    hero_color: RGB = (217, 38, 38),
) -> Image.Image:
    W, H = 1200, 1200
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Warm soft sunlit cream gradient background
    for y in range(H):
        t = y / H
        c = blend_rgb((255, 249, 224), (244, 247, 252), t)
        d.line([(0, y), (W, y)], fill=(*c, 255))

    # Soft watercolor splashes in background
    spl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(spl, "RGBA")
    sd.ellipse([-90, 260, 330, 740], fill=(246, 208, 120, 70))
    sd.ellipse([660, 200, 1260, 820], fill=(235, 178, 198, 62))
    sd.ellipse([180, 620, 760, 1080], fill=(166, 220, 204, 58))
    spl = spl.filter(ImageFilter.GaussianBlur(radius=42))
    img = Image.alpha_composite(img, spl)
    d = ImageDraw.Draw(img, "RGBA")

    # Top-right YK Naturals card
    draw_brand_badge(
        img,
        cx=1030,
        cy=112,
        width=210,
        brand=brand,
        fg=BRAND_NAVY,
        accent=BRAND_FOREST,
        card_bg=(255, 255, 255, 245),
        tagline="PURE CRAFT SUPPLIES",
    )

    # Bold Title (recreated cleanly from ref)
    d = ImageDraw.Draw(img, "RGBA")
    title_f = load_font("heavy", 92)
    d.text((62, 62), "TEMPERA PAINT", font=title_f, fill=(72, 56, 26))
    sub_f = load_font("bold", 44)
    d.text((66, 170), "Set of 12 Colours", font=sub_f, fill=(192, 34, 34))
    # SKU Pill
    d.rounded_rectangle([66, 232, 390, 294], radius=10, fill=(20, 24, 30, 255))
    draw_centered(d, 228, 263, "YKN-TMP-SET12", load_font("bold", 34), (246, 204, 24), anchor="mm")
    d.text((412, 263), f"{size} Each Bottle", font=load_font("semibold", 26), fill=BRAND_SLATE, anchor="lm")

    # 12 color bottles neatly in 2 rows of 6 on left/center
    start_x = 58
    gap_x = 122
    lbl_f = load_font("bold", 13)
    for row_idx in range(2):
        row_y = 355 if row_idx == 0 else 665
        for col_idx in range(6):
            shade_name, shade_hex = TEMPERA_SET_SHADES[row_idx * 6 + col_idx]
            srgb = hex_to_rgb(shade_hex)
            bx = start_x + col_idx * gap_x
            # Ground shadow
            sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(sh, "RGBA").ellipse([bx + 8, row_y + 225, bx + 102, row_y + 248], fill=(0, 0, 0, 42))
            img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(5)))
            bt = render_bottle(srgb, 108, 238, brand=brand, cap_style="fliptop", show_brand=True)
            img.alpha_composite(bt, (bx, row_y))
            d = ImageDraw.Draw(img, "RGBA")
            draw_centered(d, bx + 54, row_y + 248, shade_name, lbl_f, BRAND_CHARCOAL)

    # Hero Box + Bottle on the right
    hsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(hsh, "RGBA").ellipse([812, 922, 1168, 978], fill=(15, 22, 34, 68))
    img = Image.alpha_composite(img, hsh.filter(ImageFilter.GaussianBlur(12)))
    hero_bt = render_bottle(hero_color, 260, 560, brand=brand, cap_style="fliptop", label_title="Set of 12", label_sub=f"Tempera • {size}")
    img.alpha_composite(hero_bt, (860, 392))

    # Bottom yellow safety banner
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 1045, W, 1140], fill=(246, 204, 24, 255))
    bf = load_font("bold", 38)
    draw_centered(d, W / 2, 1092, "Water-Base Colour Safe for Children  •  Non-Toxic", bf, (20, 24, 30), anchor="mm")

    return img.convert("RGB")


# ─── Template 2A: Acrylic Colour Single Box + Bottle Mockup ────────────────────
def build_acrylic_single(
    name: str,
    color_rgb: RGB,
    brand: str = DEFAULT_BRAND,
    size: str = "100 ml",
    sku: Optional[str] = None,
) -> Image.Image:
    W, H = 1200, 1200
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Crisp studio gradient with artistic paint sweep corners
    for y in range(H):
        t = y / H
        c = blend_rgb((252, 253, 255), (242, 245, 250), t)
        d.line([(0, y), (W, y)], fill=(*c, 255))

    # Left & right subtle acrylic brush accents tinted with the product color
    spl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(spl, "RGBA")
    sd.ellipse([-180, 260, 220, 860], fill=(*color_rgb, 62))
    sd.ellipse([980, 120, 1380, 720], fill=(*BRAND_NAVY, 38))
    spl = spl.filter(ImageFilter.GaussianBlur(radius=38))
    img = Image.alpha_composite(img, spl)
    d = ImageDraw.Draw(img, "RGBA")

    # Top header
    d.text((64, 52), brand.upper(), font=load_font("display", 32), fill=BRAND_NAVY)
    d.text((64, 92), "PREMIUM ACRYLIC COLOUR  •  ARTIST GRADE", font=load_font("semibold", 22), fill=BRAND_SLATE)

    # Top-right size badge
    d.rounded_rectangle([W - 260, 48, W - 64, 112], radius=32, fill=BRAND_NAVY)
    draw_centered(d, W - 162, 80, size.upper(), load_font("bold", 26), (255, 255, 255), anchor="mm")

    final_sku = sku or make_sku("acrylic", name, size)

    # Soft ground surface shadow (alpha-composited so RGB conversion never turns black)
    gsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(gsh, "RGBA").ellipse([105, 926, 1090, 992], fill=(16, 26, 44, 38))
    img = Image.alpha_composite(img, gsh.filter(ImageFilter.GaussianBlur(radius=18)))
    d = ImageDraw.Draw(img, "RGBA")

    # 3D Box
    box = render_product_box(
        box_color=color_rgb,
        brand=brand,
        product_title="Acrylic Colour",
        variant_name=name,
        size_label=size,
        subtitle="Rich Pigment  •  Smooth Flow  •  Fast Dry",
        badges=[
            "Rich & Vibrant Pigment Load",
            "Works on Canvas, Resin & Wood",
            "Easy to Blend & Layer",
        ],
        sku=final_sku,
        width=560,
        height=720,
        box_style="acrylic",
    )
    img.alpha_composite(box, (90, 230))

    # Tall glossy acrylic bottle on right
    bsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(bsh, "RGBA").ellipse([725, 922, 1030, 976], fill=(15, 22, 34, 68))
    img = Image.alpha_composite(img, bsh.filter(ImageFilter.GaussianBlur(12)))
    bottle = render_bottle(
        base_color=color_rgb,
        width=310,
        height=700,
        brand=brand,
        cap_style="frost",
        label_title=name,
        label_sub=f"Acrylic • {size}",
        show_brand=True,
    )
    img.alpha_composite(bottle, (720, 255))

    # Navy signature footer (matching ref 6515!)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 1095, W, H], fill=BRAND_NAVY)
    ff = load_font("semibold", 26)
    draw_centered(d, W / 2, 1148, f"{brand.upper()}   |   RICH PIGMENT • SMOOTH FLOW   |   Paint Your Imagination", ff, (245, 248, 252), anchor="mm")

    return img.convert("RGB")


# ─── Template 2B: Premium Acrylic Colour Set of 12 Poster (ref: 6515) ─────────
def _draw_feature_icon(draw: ImageDraw.ImageDraw, kind: str, cx: float, cy: float, r: int) -> None:
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 235), width=3)
    w = 3
    if kind == "palette":
        draw.arc([cx - r * 0.55, cy - r * 0.5, cx + r * 0.55, cy + r * 0.55], 0, 300, fill="white", width=w)
        for dx, dy in [(-10, -8), (4, -10), (12, 0), (-8, 8)]:
            draw.ellipse([cx + dx - 3, cy + dy - 3, cx + dx + 3, cy + dy + 3], fill="white")
    elif kind == "brush":
        draw.line([(cx - 14, cy + 12), (cx + 12, cy - 14)], fill="white", width=4)
        draw.polygon([(cx - 18, cy + 16), (cx - 10, cy + 10), (cx - 12, cy + 2)], fill="white")
    elif kind == "clock":
        draw.ellipse([cx - 14, cy - 14, cx + 14, cy + 14], outline="white", width=3)
        draw.line([(cx, cy), (cx, cy - 8)], fill="white", width=3)
        draw.line([(cx, cy), (cx + 7, cy + 4)], fill="white", width=3)
    elif kind == "layers":
        for dy in (-9, 0, 9):
            draw.polygon([(cx, cy + dy - 6), (cx + 16, cy + dy), (cx, cy + dy + 6), (cx - 16, cy + dy)], outline="white", width=2)
    elif kind == "sparkle":
        draw.polygon([(cx, cy - 15), (cx + 5, cy - 5), (cx + 15, cy), (cx + 5, cy + 5), (cx, cy + 15), (cx - 5, cy + 5), (cx - 15, cy), (cx - 5, cy - 5)], outline="white", width=3)


def _draw_craft_medallion(kind: str, size: int = 160) -> Image.Image:
    ss = 2
    S = size * ss
    c = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(c, "RGBA")
    if kind == "canvas":
        # Stylized mountain sunset painting
        for y in range(S):
            t = y / S
            col = blend_rgb((70, 148, 224), (248, 178, 92), t)
            d.line([(0, y), (S, y)], fill=(*col, 255))
        d.ellipse([S * 0.42, S * 0.30, S * 0.58, S * 0.46], fill=(255, 244, 184, 255))
        d.polygon([(0, S * 0.72), (S * 0.28, S * 0.42), (S * 0.58, S * 0.74)], fill=(54, 72, 132, 255))
        d.polygon([(S * 0.42, S * 0.74), (S * 0.76, S * 0.38), (S, S * 0.74)], fill=(86, 52, 118, 255))
        d.rectangle([0, S * 0.72, S, S], fill=(32, 92, 162, 255))
        for i in range(5):
            yy = S * (0.76 + i * 0.04)
            d.line([(S * (0.28 + i * 0.03), yy), (S * (0.72 - i * 0.03), yy)], fill=(252, 206, 134, 160), width=4)
    elif kind == "resin":
        # Ocean wave resin coaster
        d.ellipse([10, 10, S - 10, S - 10], fill=(12, 54, 118, 255))
        d.pieslice([10, 10, S - 10, S - 10], 140, 320, fill=(24, 132, 178, 255))
        d.arc([30, 60, S - 30, S - 20], 185, 345, fill=(238, 248, 255, 230), width=16)
        d.pieslice([10, 10, S - 10, S - 10], 20, 155, fill=(198, 168, 132, 255))
    else:
        # Botanical painted concrete pot
        d.rectangle([0, 0, S, S], fill=(232, 236, 228, 255))
        d.rounded_rectangle([S * 0.22, S * 0.38, S * 0.78, S * 0.90], radius=24, fill=(216, 212, 200, 255), outline=(170, 166, 156, 255), width=4)
        for dx, dy in [(-24, -18), (0, -28), (24, -18), (-18, 14), (20, 12)]:
            draw_leaf_icon(d, S * 0.50 + dx * ss * 0.65, S * 0.64 + dy * ss * 0.65, 42, (46, 112, 66, 220))
        # Succulent crown
        for ang in range(0, 360, 45):
            rad = math.radians(ang)
            px = S * 0.50 + math.cos(rad) * 44
            py = S * 0.34 + math.sin(rad) * 20
            d.ellipse([px - 28, py - 24, px + 28, py + 24], fill=(64, 136, 82, 255))
        d.ellipse([S * 0.42, S * 0.24, S * 0.58, S * 0.40], fill=(104, 178, 112, 255))

    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).ellipse([6, 6, S - 6, S - 6], fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out = Image.composite(c, out, mask)
    ImageDraw.Draw(out, "RGBA").ellipse([6, 6, S - 6, S - 6], outline=(255, 255, 255, 255), width=8)
    return out.resize((size, size), Image.Resampling.LANCZOS)


def build_acrylic_set_poster(
    brand: str = DEFAULT_BRAND,
    size: str = "100 ml",
) -> Image.Image:
    W, H = 1200, 1200
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Soft studio paint-splash background edges (pink left, blue right)
    spl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(spl, "RGBA")
    sd.ellipse([-140, 220, 210, 740], fill=(235, 76, 148, 92))
    sd.ellipse([-60, 320, 150, 680], fill=(242, 118, 172, 95))
    sd.ellipse([1010, 180, 1360, 760], fill=(24, 116, 218, 108))
    sd.ellipse([1060, 290, 1320, 710], fill=(56, 162, 232, 92))
    spl = spl.filter(ImageFilter.GaussianBlur(radius=28))
    img = Image.alpha_composite(img, spl)
    d = ImageDraw.Draw(img, "RGBA")

    # Top-left "12 SHADES" navy paint-splash badge
    d.ellipse([-64, -76, 215, 195], fill=BRAND_NAVY)
    draw_centered(d, 86, 62, "12", load_font("heavy", 64), (255, 255, 255), anchor="mm")
    draw_centered(d, 86, 112, "SHADES", load_font("bold", 26), (255, 255, 255), anchor="mm")

    # Top-right YK Naturals brand card
    draw_brand_badge(
        img,
        cx=1042,
        cy=92,
        width=215,
        brand=brand,
        fg=BRAND_NAVY,
        accent=BRAND_FOREST,
        card_bg=(255, 255, 255, 248),
        tagline="PURE CRAFT SUPPLIES",
    )

    # Ribbon banner below brand card: BRIGHT BOLD BEAUTIFUL COLORS
    d = ImageDraw.Draw(img, "RGBA")
    rx0, rx1, ry0, ry1 = 966, 1118, 176, 384
    d.polygon([(rx0, ry0), (rx1, ry0), (rx1, ry1), (1042, ry1 - 26), (rx0, ry1)], fill=(255, 255, 255, 245), outline=BRAND_NAVY, width=2)
    draw_centered(d, 1042, 208, "BRIGHT", load_font("bold", 26), (226, 48, 128))
    draw_centered(d, 1042, 244, "BOLD", load_font("heavy", 32), (24, 112, 208))
    draw_centered(d, 1042, 286, "BEAUTIFUL", load_font("bold", 22), (20, 148, 86))
    draw_centered(d, 1042, 318, "COLORS", load_font("bold", 24), (24, 28, 36))

    # Center Headlines (recreated cleanly from ref 6515)
    draw_centered(d, 560, 26, "Premium", load_font("script", 74), (26, 26, 32))
    draw_centered(d, 560, 112, "ACRYLIC", load_font("heavy", 118), BRAND_NAVY)
    draw_centered(d, 560, 246, "COLOUR SET", load_font("bold", 68), (20, 32, 54))

    # Gradient paint ribbon: 12 VIBRANT SHADES
    rib_w, rib_h = 490, 56
    rl, rt = 560 - rib_w // 2, 336
    rib = Image.new("RGBA", (rib_w, rib_h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rib)
    for x in range(rib_w):
        t = x / max(1, rib_w - 1)
        c = blend_rgb((228, 42, 124), (246, 178, 18), t)
        rd.line([(x, 0), (x, rib_h)], fill=(*c, 255))
    rmask = Image.new("L", (rib_w, rib_h), 0)
    ImageDraw.Draw(rmask).rounded_rectangle([0, 0, rib_w, rib_h], radius=28, fill=255)
    img.alpha_composite(Image.composite(rib, Image.new("RGBA", (rib_w, rib_h), (0, 0, 0, 0)), rmask), (rl, rt))
    d = ImageDraw.Draw(img, "RGBA")
    draw_centered(d, 560, rt + rib_h / 2, f"12 VIBRANT SHADES  •  {size.upper()}", load_font("bold", 28), (255, 255, 255), anchor="mm")

    draw_centered(d, 560, 412, "Rich Pigment  •  Smooth Flow  •  Perfect Finish", load_font("semibold", 24), BRAND_NAVY)

    # 12 Acrylic Bottles lined up cleanly across middle
    bt_w, bt_h = 84, 248
    start_x = 64
    gap_x = 90
    row_y = 468
    for i, (shade_name, shade_hex) in enumerate(ACRYLIC_SET_SHADES):
        bx = start_x + i * gap_x
        srgb = hex_to_rgb(shade_hex)
        # Soft ground shadow
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh, "RGBA").ellipse([bx + 6, row_y + bt_h - 14, bx + bt_w - 6, row_y + bt_h + 12], fill=(0, 0, 0, 42))
        img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(5)))
        bt = render_bottle(srgb, bt_w, bt_h, brand=brand, cap_style="frost", show_brand=True)
        img.alpha_composite(bt, (bx, row_y))

    # Color swatch pill strip underneath bottles
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([54, 728, 1146, 812], radius=42, fill=(250, 251, 253, 248), outline=(226, 230, 238, 255), width=2)
    lbl_f = load_font("semibold", 12)
    for i, (shade_name, shade_hex) in enumerate(ACRYLIC_SET_SHADES):
        cx = start_x + i * gap_x + bt_w / 2
        srgb = hex_to_rgb(shade_hex)
        d.ellipse([cx - 11, 744, cx + 11, 766], fill=(*srgb, 255), outline=(30, 34, 42, 110) if shade_name == "White" else None, width=2)
        draw_centered(d, cx, 776, shade_name, lbl_f, BRAND_CHARCOAL)

    # Navy brush-stroke 5-feature bar
    d.rounded_rectangle([52, 834, 1148, 944], radius=24, fill=BRAND_NAVY)
    features = [
        ("palette", "RICH & VIBRANT", "PIGMENT"),
        ("brush", "SMOOTH", "CONSISTENCY"),
        ("clock", "FAST", "DRYING"),
        ("layers", "EXCELLENT", "COVERAGE"),
        ("sparkle", "EASY TO BLEND", "& APPLY"),
    ]
    fw = (1148 - 52) / 5
    for i, (icon_kind, l1, l2) in enumerate(features):
        fx = 52 + fw * (i + 0.5)
        if i > 0:
            dx = 52 + fw * i
            d.line([(dx, 852), (dx, 926)], fill=(255, 255, 255, 70), width=2)
        _draw_feature_icon(d, icon_kind, fx, 870, 22)
        draw_centered(d, fx, 901, l1, load_font("bold", 13), (255, 255, 255))
        draw_centered(d, fx, 918, l2, load_font("semibold", 12), (222, 232, 245))

    # Bottom section: Perfect For + 3 circular craft medallions + Ideal For badge
    d.text((64, 962), "Perfect For", font=load_font("script", 34), fill=(214, 46, 112))
    pf_items = [
        "Canvas Painting",
        "Resin Art",
        "Concrete Art",
        "DIY Crafts & Décor",
        "Wood, Ceramic & More",
    ]
    pf_f = load_font("semibold", 17)
    for i, item in enumerate(pf_items):
        iy = 1006 + i * 24
        # Crisp vector checkmark (avoids missing Unicode glyph boxes on Windows fonts)
        cx0, cy0 = 66, iy + 11
        d.line([(cx0, cy0), (cx0 + 5, cy0 + 5), (cx0 + 13, cy0 - 5)], fill=(214, 46, 112), width=3)
        d.text((88, iy), item, font=pf_f, fill=BRAND_NAVY)

    for i, kind in enumerate(["canvas", "resin", "pot"]):
        med = _draw_craft_medallion(kind, 152)
        img.alpha_composite(med, (356 + i * 194, 962))

    # Rainbow "IDEAL FOR ARTISTS, STUDENTS & CREATORS" badge
    d = ImageDraw.Draw(img, "RGBA")
    draw_centered(d, 1044, 966, "IDEAL FOR", load_font("bold", 18), BRAND_NAVY)
    badge_lines = [
        ("ARTISTS", (226, 46, 122)),
        ("STUDENTS", (242, 134, 24)),
        ("& CREATORS", (22, 154, 112)),
    ]
    for i, (txt, col) in enumerate(badge_lines):
        by = 994 + i * 36
        d.rounded_rectangle([944, by, 1144, by + 32], radius=10, fill=(*col, 240))
        draw_centered(d, 1044, by + 16, txt, load_font("bold", 20), (255, 255, 255), anchor="mm")

    # Footer bar (YK Naturals — zero Matin Impex!)
    d.rectangle([0, 1138, W, H], fill=BRAND_NAVY)
    draw_centered(
        d,
        W / 2,
        1169,
        f"{brand.upper()}    |    Crafted for Makers & Studios    |    Paint Your Imagination",
        load_font("semibold", 22),
        (246, 248, 252),
        anchor="mm",
    )
    return img.convert("RGB")


# ─── Template 3: General-Purpose Recolorable Product / Mica Box ────────────────
def build_generic_box(
    name: str,
    color_rgb: RGB,
    brand: str = DEFAULT_BRAND,
    size: str = "25 g",
    product_title: str = "Mica Powder",
    subtitle: str = "Cosmetic Grade  •  Pearl Shimmer",
    sku: Optional[str] = None,
) -> Image.Image:
    W, H = 1200, 1200
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    d = ImageDraw.Draw(img, "RGBA")

    bg_tint = blend_rgb((252, 251, 248), color_rgb, 0.08)
    for y in range(H):
        c = blend_rgb((255, 255, 255), bg_tint, y / H)
        d.line([(0, y), (W, y)], fill=(*c, 255))

    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow, "RGBA").ellipse([200, 160, 1000, 960], fill=(*blend_rgb(color_rgb, (255, 255, 255), 0.72), 110))
    img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(48)))
    d = ImageDraw.Draw(img, "RGBA")

    d.text((64, 52), brand.upper(), font=load_font("display", 32), fill=BRAND_NAVY)
    d.text((64, 92), f"{product_title.upper()}  •  {size.upper()}", font=load_font("semibold", 22), fill=BRAND_SLATE)

    # Swatch circle preview on right
    d.ellipse([W - 144, 48, W - 64, 128], fill=(*color_rgb, 255), outline=(255, 255, 255, 255), width=4)

    final_sku = sku or make_sku("box", name, size)
    box = render_product_box(
        box_color=color_rgb,
        brand=brand,
        product_title=product_title,
        variant_name=name,
        size_label=size,
        subtitle=subtitle,
        badges=[
            "Ultra-Fine Mineral Shimmer",
            "Resin, Soap & Candle Friendly",
            "Resealable Freshness Pack",
        ],
        sku=final_sku,
        width=680,
        height=820,
        box_style="mica",
    )
    img.alpha_composite(box, (260, 195))

    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 1095, W, H], fill=BRAND_FOREST)
    draw_centered(d, W / 2, 1148, f"{brand.upper()}   •   {product_title.upper()}   •   {name.upper()}", load_font("bold", 26), (250, 248, 242), anchor="mm")
    return img.convert("RGB")


# ─── CLI Dispatch ──────────────────────────────────────────────────────────────
def generate_one(
    template: str,
    mode: str,
    name: str,
    color_hex: Optional[str],
    brand: str,
    size: str,
    sku: Optional[str],
    out_dir: Path,
    filename: Optional[str] = None,
) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    color_rgb, resolved_hex = resolve_color_from_name(name, color_hex)

    if template == "tempera":
        if mode == "set":
            img = build_tempera_set_poster(brand=brand, size=size or "500 ml", hero_color=color_rgb)
            fname = filename or f"tempera_set_12_{slugify(brand)}.png"
        else:
            img = build_tempera_single(name=name, color_rgb=color_rgb, brand=brand, size=size or "500 ml", sku=sku)
            fname = filename or f"tempera_{slugify(name)}_{slugify(size or '500ml')}.png"
    elif template == "acrylic":
        if mode == "set":
            img = build_acrylic_set_poster(brand=brand, size=size or "100 ml")
            fname = filename or f"acrylic_set_12_{slugify(size or '100ml')}_{slugify(brand)}.png"
        else:
            img = build_acrylic_single(name=name, color_rgb=color_rgb, brand=brand, size=size or "100 ml", sku=sku)
            fname = filename or f"acrylic_{slugify(name)}_{slugify(size or '100ml')}.png"
    else:
        img = build_generic_box(name=name, color_rgb=color_rgb, brand=brand, size=size or "25 g", sku=sku)
        fname = filename or f"box_{slugify(name)}_{slugify(size or '25g')}.png"

    out_path = out_dir / fname
    img.save(out_path, format="PNG", optimize=True)
    print(f"[OK] {out_path}  (color={resolved_hex}, brand={brand!r}, name={name!r}, size={size!r})")
    return out_path


def run_preset(preset: str, brand: str, out_dir: Path) -> List[Path]:
    saved: List[Path] = []
    if preset == "showcase":
        saved.append(generate_one("tempera", "set", "Red", "#D92626", brand, "500 ml", None, out_dir))
        saved.append(generate_one("tempera", "single", "Pink", "#E24E95", brand, "500 ml", None, out_dir))
        saved.append(generate_one("tempera", "single", "Red", "#D92626", brand, "500 ml", None, out_dir))
        saved.append(generate_one("tempera", "single", "Teal Green", "#165C4B", brand, "500 ml", None, out_dir))
        saved.append(generate_one("tempera", "single", "Yellow", "#F5C419", brand, "500 ml", None, out_dir))
        saved.append(generate_one("acrylic", "set", "Set of 12", None, brand, "100 ml", None, out_dir))
        saved.append(generate_one("acrylic", "single", "Cobalt Blue", "#1C4EAD", brand, "250 ml", None, out_dir))
        saved.append(generate_one("acrylic", "single", "Crimson Red", "#B81D33", brand, "500 ml", None, out_dir))
        saved.append(generate_one("box", "single", "Golden Gold", "#D4A32E", brand, "25 g", None, out_dir, "mica_golden_gold_25g.png"))
    elif preset == "tempera-all":
        saved.append(generate_one("tempera", "set", "Red", "#D92626", brand, "500 ml", None, out_dir))
        for shade_name, shade_hex in TEMPERA_SET_SHADES:
            saved.append(generate_one("tempera", "single", shade_name, shade_hex, brand, "500 ml", None, out_dir))
    elif preset == "acrylic-all":
        for sz in ("100 ml", "250 ml", "500 ml"):
            saved.append(generate_one("acrylic", "set", "Set of 12", None, brand, sz, None, out_dir))
        for shade_name, shade_hex in ACRYLIC_SET_SHADES:
            saved.append(generate_one("acrylic", "single", shade_name, shade_hex, brand, "100 ml", None, out_dir))
    elif preset == "mica-showcase":
        for shade_name, shade_hex in MICA_SHOWCASE_SHADES:
            saved.append(generate_one("box", "single", shade_name, shade_hex, brand, "25 g", None, out_dir, f"mica_{slugify(shade_name)}_25g.png"))
    else:
        raise ValueError(f"Unknown preset: {preset}")
    return saved


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Rename & recolor YK Naturals product boxes and posters.")
    parser.add_argument("--template", choices=["tempera", "acrylic", "box"], default="tempera", help="Which product template to render.")
    parser.add_argument("--mode", choices=["single", "set"], default="single", help="'single' for box+bottle mockup, 'set' for full 12-shade poster.")
    parser.add_argument("--name", default="Pink", help="Shade or product variant name (drives box label & auto-color).")
    parser.add_argument("--color", default=None, help="Optional hex color override (e.g. '#165C4B').")
    parser.add_argument("--brand", default=DEFAULT_BRAND, help="Brand name printed on packaging (default: 'YK Naturals').")
    parser.add_argument("--size", default="", help="Size label (e.g. '500 ml', '100 ml', '25 g').")
    parser.add_argument("--sku", default=None, help="Optional explicit SKU override.")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR, help="Output directory for generated PNGs.")
    parser.add_argument("--preset", choices=["showcase", "tempera-all", "acrylic-all", "mica-showcase"], default=None, help="Generate a full batch preset.")
    parser.add_argument("--batch", type=Path, default=None, help="Path to JSON file listing items: [{template, mode, name, color, size, sku}].")
    args = parser.parse_args(argv)

    if args.preset:
        run_preset(args.preset, args.brand, args.out_dir)
        return 0

    if args.batch:
        entries = json.loads(args.batch.read_text(encoding="utf-8"))
        if not isinstance(entries, list):
            raise SystemExit("Batch JSON must be a list of item objects.")
        for entry in entries:
            generate_one(
                template=entry.get("template", args.template),
                mode=entry.get("mode", "single"),
                name=entry["name"],
                color_hex=entry.get("color"),
                brand=entry.get("brand", args.brand),
                size=entry.get("size", ""),
                sku=entry.get("sku"),
                out_dir=args.out_dir,
                filename=entry.get("filename"),
            )
        return 0

    generate_one(
        template=args.template,
        mode=args.mode,
        name=args.name,
        color_hex=args.color,
        brand=args.brand,
        size=args.size,
        sku=args.sku,
        out_dir=args.out_dir,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
