from __future__ import annotations

import shutil
import sys
from pathlib import Path
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
DOODLES_DIR = ROOT / "doodles"
OUT_DIR = ROOT / "public" / "doodles"
sys.path.insert(0, str(DOODLES_DIR))

from image_editor import ImageEditor  # noqa: E402


def process_all_doodles() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # (source_filename, output_filename, (left_pct, top_pct, right_pct, bottom_pct), strip_rules)
    specs = [
        ("logo.jpg", "logo-box.png", (0, 10, 100, 92), False),
        ("me.jpg", "me.png", (25, 25, 75, 75), False),
        ("arrow.jpg", "arrow.png", (30, 20, 75, 75), False),
        ("name+name+signature.jpg", "name-signature.png", (10, 10, 90, 92), False),
        ("name+name+signature.jpg", "name-neat.png", (15, 11, 85, 31), False),
        ("name+name+signature.jpg", "name-bold.png", (15, 32, 85, 56), False),
        ("name+name+signature.jpg", "signature.png", (15, 57, 85, 92), False),
        ("projects.jpg", "projects.png", (20, 11, 90, 80), False),
        ("academics.jpg", "academics.png", (5, 16, 94, 82), False),
        ("credentials.jpg", "credentials.png", (12, 16, 86, 82), False),
        ("resume.jpg", "resume.png", (10, 11, 94, 92), False),
        ("beautiful.jpg", "beautiful.png", (1, 14, 99, 86), True),
        ("last-slide-quote.jpg", "last-slide-quote.png", (1, 14, 99, 80), True),
        ("clicke-here.jpg", "click-here.png", (10, 11, 86, 95), False),
        ("github.jpg", "github.png", (18, 16, 66, 82), False),
        ("instagram.jpg", "instagram.png", (20, 16, 74, 84), False),
        ("kaggle.jpg", "kaggle.png", (20, 16, 78, 68), False),
        ("leetcode.jpg", "leetcode.png", (16, 12, 74, 88), False),
        ("linkedin.jpg", "linkedin.png", (16, 18, 66, 80), False),
        ("mail.jpg", "mail.png", (15, 22, 68, 76), False),
        ("phone.jpg", "phone.png", (12, 12, 66, 86), False),
        ("sound-on+ button.jpg", "sound-on-button.png", (16, 11, 66, 90), False),
        ("sound-on.jpg", "sound-on-icon.png", (33, 12, 82, 76), False),
        ("sound-off-button.jpg", "sound-off-button.png", (2, 12, 52, 80), False),
        ("sound-off-button.jpg", "sound-off-icon.png", (52, 12, 92, 78), False),
        ("hammer.jpg", "hammer.png", (18, 16, 72, 90), False),
    ]

    for src_name, out_name, (lp, tp, rp, bp), has_rules in specs:
        src = DOODLES_DIR / src_name
        if not src.exists():
            print(f"SKIP missing {src}")
            continue
        ed = (
            ImageEditor(src)
            .strip_notes_chrome(top_toolbar_px=155, bottom_badge_w=460, bottom_badge_h=115)
        )
        # Apply crop percentages relative to full original coordinates (clamp top >= 0 on post-strip canvas)
        w, h = ed.image.size
        full_h = h + 155
        top_px = max(0, round(full_h * tp / 100.0) - 155)
        bot_px = max(top_px + 20, round(full_h * bp / 100.0) - 155)
        ed.crop(round(w * lp / 100.0), top_px, round(w * rp / 100.0), bot_px)
        ed.remove_notes_paper_background(
            white_cutoff=242,
            strip_horizontal_rules=has_rules,
            strip_grid_dots=True,
            min_component_area=320,
            preserve_glow=True,
        )
        ed.trim_transparent(padding=14, alpha_threshold=6)
        # Constrain huge doodles so slides load super briskly while staying crystal sharp on Retina
        if max(ed.image.size) > 1200:
            if ed.image.size[0] >= ed.image.size[1]:
                ed.resize(width=1200)
            else:
                ed.resize(height=1200)
        out_path = OUT_DIR / out_name
        ed.save(out_path)
        print(f"Exported {out_name:24s} -> {ed.image.size[0]}x{ed.image.size[1]} ({out_path.stat().st_size // 1024} KB)")

    # Optimize high-res 72-frame APNG (cropped union bounding box -> 768x768 crisp RGBA, 15% slower ~48ms/frame) + exact matching frame-0 static
    anim_src = DOODLES_DIR / "logo-animation" / "logo-animation-1k.png"
    if anim_src.exists():
        import numpy as np
        im = Image.open(anim_src)
        raw_frames = []
        durations = []
        union_box = None
        for frame in ImageSequence.Iterator(im):
            dur = int(round(float(frame.info.get("duration", 42)) * 1.15))
            durations.append(max(24, dur))
            rgba = frame.convert("RGBA")
            raw_frames.append(rgba)
            arr = np.array(rgba)
            ys, xs = np.where(arr[:, :, 3] > 10)
            if ys.size > 0:
                b = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
                if union_box is None:
                    union_box = b
                else:
                    union_box = (
                        min(union_box[0], b[0]),
                        min(union_box[1], b[1]),
                        max(union_box[2], b[2]),
                        max(union_box[3], b[3]),
                    )
        # Expand union bounding box symmetrically into a square with comfortable 18px breathing padding
        if union_box is not None:
            l, t, r, b = union_box
            cx = (l + r) * 0.5
            cy = (t + b) * 0.5
            side = max(r - l, b - t) + 40
            iw, ih = raw_frames[0].size
            side = min(max(side, 64), min(iw, ih))
            cl = max(0, min(iw - side, int(round(cx - side * 0.5))))
            ct = max(0, min(ih - side, int(round(cy - side * 0.5))))
            crop_box = (cl, ct, int(round(cl + side)), int(round(ct + side)))
        else:
            crop_box = (0, 0, raw_frames[0].size[0], raw_frames[0].size[1])

        frames = [
            f.crop(crop_box).resize((768, 768), Image.Resampling.LANCZOS)
            for f in raw_frames
        ]
        apng_out = OUT_DIR / "logo-animation.png"
        frames[0].save(
            apng_out,
            save_all=True,
            append_images=frames[1:],
            duration=durations,
            loop=0,
            optimize=True,
        )
        static_out = OUT_DIR / "logo-static.png"
        frames[0].save(static_out, optimize=True)
        print(f"Exported {'logo-animation.png':24s} -> 768x768x{len(frames)}f @ ~{durations[0]}ms ({apng_out.stat().st_size // 1024} KB)")
        print(f"Exported {'logo-static.png':24s} -> 768x768 ({static_out.stat().st_size // 1024} KB)")

    webm_src = DOODLES_DIR / "logo-animation" / "logo-animation.webm"
    if webm_src.exists():
        shutil.copy2(webm_src, OUT_DIR / "logo-animation.webm")
        print(f"Copied   {'logo-animation.webm':24s} -> {(OUT_DIR / 'logo-animation.webm').stat().st_size // 1024} KB")


if __name__ == "__main__":
    process_all_doodles()
