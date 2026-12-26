import json
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

base_dir = Path("scripts/readymade-bases/templates")
scenes = {}

sheet = Image.new("RGB", (4 * 360, 3 * 360), (240, 240, 240))

for r_idx, cat in enumerate(("reed", "attar", "car")):
    scenes[cat] = {}
    for c_idx, idx in enumerate(range(1, 5)):
        p = base_dir / cat / f"template_{idx}.jpg"
        im = Image.open(p).convert("RGB")
        arr = np.array(im, dtype=np.float32)
        h, w, _ = arr.shape
        lum = arr.mean(axis=2)

        # Label left/right edges from central gradient
        strip_x = lum[int(h * 0.50):int(h * 0.63), :].mean(axis=0)
        dx = np.abs(np.diff(strip_x))
        xl = int(w * 0.34) + int(np.argmax(dx[int(w * 0.34):int(w * 0.43)]))
        xr = int(w * 0.57) + int(np.argmax(dx[int(w * 0.57):int(w * 0.66)]))
        half_w = min(abs(w // 2 - xl), abs(xr - w // 2))
        if half_w < int(w * 0.09):
            half_w = int(w * 0.12)
        lx0 = max(int(w * 0.37), w // 2 - half_w)
        lx1 = min(int(w * 0.63), w // 2 + half_w)

        # Find exact paper luminance at middle (x=0.47..0.53, y=0.56..0.60)
        mid_paper_l = float(np.median(lum[int(h * 0.55):int(h * 0.61), int(w * 0.46):int(w * 0.54)]))

        # Look specifically in x in [lx0+30 .. lx1-30] for top hairline / YK NATURALS and bottom hairline / subtitle
        inner = lum[:, lx0 + 30:lx1 - 30]
        # Pixel is ink/rule if significantly darker than local row neighbors or mid_paper_l - 22
        is_ink_frac = (inner < mid_paper_l - 22).mean(axis=1)

        # Scan top region y=[0.39..0.51] for header text & divider line
        top_region = np.where(is_ink_frac[int(h * 0.39):int(h * 0.51)] > 0.03)[0]
        # Scan bottom region y=[0.66..0.77] for bottom divider line & subtitle
        bot_region = np.where(is_ink_frac[int(h * 0.66):int(h * 0.78)] > 0.03)[0]

        safe_y0 = (int(h * 0.39) + int(top_region[-1]) + 20) / h if len(top_region) else 0.48
        safe_y1 = (int(h * 0.66) + int(bot_region[0]) - 20) / h if len(bot_region) else 0.67

        # Clamp strictly to visually clean bounds
        safe_y0 = max(0.45, min(0.52, safe_y0))
        safe_y1 = max(0.65, min(0.71, safe_y1))
        safe_x0 = round((lx0 + int((lx1 - lx0) * 0.08)) / w, 4)
        safe_x1 = round((lx1 - int((lx1 - lx0) * 0.08)) / w, 4)

        entry = {
            "width": w,
            "height": h,
            "label_x0": round(lx0 / w, 4),
            "label_x1": round(lx1 / w, 4),
            "safe_x0": safe_x0,
            "safe_x1": safe_x1,
            "safe_y0": round(safe_y0, 4),
            "safe_y1": round(safe_y1, 4),
            "center_x": round(0.5 * (safe_x0 + safe_x1), 4),
            "paper_rgb": [round(float(c), 1) for c in arr[int(h * 0.56):int(h * 0.60), int(w * 0.47):int(w * 0.53)].mean(axis=(0, 1))],
        }
        scenes[cat][f"template_{idx}"] = entry
        print(f"{cat}/template_{idx}: x=({safe_x0}..{safe_x1}) y=({entry['safe_y0']}..{entry['safe_y1']})")

        thumb = im.copy()
        tdraw = ImageDraw.Draw(thumb)
        tdraw.rectangle([int(safe_x0*w), int(entry['safe_y0']*h), int(safe_x1*w), int(entry['safe_y1']*h)], outline=(200, 40, 40), width=4)
        sheet.paste(thumb.resize((360, 360)), (c_idx * 360, r_idx * 360))

with open(base_dir / "scenes.json", "w", encoding="utf-8") as f:
    json.dump(scenes, f, indent=2)
sheet.save(r"C:\Users\prabh\.gemini\antigravity\brain\ef07c067-2ff7-449a-ad68-c8ba06dc93c5\scratch\template_boxes_preview_v2.jpg", quality=88)
print("Saved v2 scenes.json")
