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


def floodfill_exterior_white_to_alpha(pil_img: Image.Image, white_thresh: int = 242, feather: int = 18) -> Image.Image:
    """Flood-fill only exterior near-white background so interior white details stay preserved."""
    import numpy as np
    from collections import deque

    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    is_bg_candidate = (r >= white_thresh) & (g >= white_thresh) & (b >= white_thresh)
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if is_bg_candidate[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_candidate[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    new_a = a.copy()
    new_a[visited] = 0

    # Soften 1-pixel fringe bordering the exterior background
    lum = (0.299 * r.astype(np.float32) + 0.587 * g.astype(np.float32) + 0.114 * b.astype(np.float32))
    border = (
        np.roll(visited, 1, 0) | np.roll(visited, -1, 0) | np.roll(visited, 1, 1) | np.roll(visited, -1, 1)
    ) & (~visited)
    soft_zone = border & (lum >= (white_thresh - feather))
    factor = np.clip((white_thresh - lum) / float(max(1, feather)), 0.0, 1.0)
    new_a[soft_zone] = np.minimum(new_a[soft_zone], (factor[soft_zone] * 255.0).astype(np.uint8))

    arr[:, :, 3] = new_a
    return Image.fromarray(arr)


def trim_rgba(pil_img: Image.Image, padding: int = 12, alpha_threshold: int = 8) -> Image.Image:
    import numpy as np
    arr = np.array(pil_img.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > alpha_threshold)
    if ys.size == 0:
        return pil_img
    h, w = arr.shape[:2]
    l = max(0, int(xs.min()) - padding)
    t = max(0, int(ys.min()) - padding)
    r = min(w, int(xs.max()) + 1 + padding)
    b = min(h, int(ys.max()) + 1 + padding)
    return pil_img.crop((l, t, r, b))


def process_skills_and_balls() -> None:
    import numpy as np
    from collections import deque

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    balls_out = OUT_DIR / "balls"
    logos_out = OUT_DIR / "ball-logos"
    balls_out.mkdir(parents=True, exist_ok=True)
    logos_out.mkdir(parents=True, exist_ok=True)

    # 1. Trophy icon for Skills & Achievements slide (complete trophy with red orb from high-res skills-achievements.png)
    sheet_src = DOODLES_DIR / "skills-achievements" / "skills-achievements.png"
    if sheet_src.exists():
        im = Image.open(sheet_src).convert("RGBA")
        trophy_crop = im.crop((0, 0, 1460, im.height))
        trophy_clean = trim_rgba(floodfill_exterior_white_to_alpha(trophy_crop, white_thresh=244, feather=20), padding=18, alpha_threshold=8)
        if trophy_clean.height > 960:
            nw = max(1, round(trophy_clean.width * (960.0 / trophy_clean.height)))
            trophy_clean = trophy_clean.resize((nw, 960), Image.Resampling.LANCZOS)
        out_trophy = OUT_DIR / "skills-achievements.png"
        trophy_clean.save(out_trophy, optimize=True)
        print(f"Exported {'skills-achievements.png':28s} -> {trophy_clean.size[0]}x{trophy_clean.size[1]} ({out_trophy.stat().st_size // 1024} KB)")

    # 2. Extract 10 grayscale hand-drawn balls from skills-achievements.png (x >= 4400)
    sheet_src = DOODLES_DIR / "skills-achievements" / "skills-achievements.png"
    if sheet_src.exists():
        im = Image.open(sheet_src).convert("RGBA")
        # Crop the trophy + title banner for optional header use
        banner_crop = im.crop((0, 0, 4390, im.height))
        banner_clean = trim_rgba(floodfill_exterior_white_to_alpha(banner_crop, white_thresh=244, feather=20), padding=16, alpha_threshold=8)
        if banner_clean.width > 1200:
            nh = max(1, round(banner_clean.height * (1200.0 / banner_clean.width)))
            banner_clean = banner_clean.resize((1200, nh), Image.Resampling.LANCZOS)
        banner_clean.save(OUT_DIR / "skills-achievements-banner.png", optimize=True)
        print(f"Exported {'skills-achievements-banner.png':28s} -> {banner_clean.size[0]}x{banner_clean.size[1]}")

        # Detect the 10 ball components in x >= 4400
        balls_strip = im.crop((4400, 1950, im.width, 2750))
        bs_clean = floodfill_exterior_white_to_alpha(balls_strip, white_thresh=244, feather=18)
        arr = np.array(bs_clean)
        fg = arr[:, :, 3] > 20
        vis = np.zeros_like(fg, dtype=bool)
        bh, bw = fg.shape
        ball_boxes = []
        for y in range(bh):
            for x in range(bw):
                if fg[y, x] and not vis[y, x]:
                    q = deque([(y, x)])
                    vis[y, x] = True
                    area = 0
                    minx = maxx = x
                    miny = maxy = y
                    while q:
                        cy, cx = q.popleft()
                        area += 1
                        minx = min(minx, cx); maxx = max(maxx, cx)
                        miny = min(miny, cy); maxy = max(maxy, cy)
                        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                            if 0 <= ny < bh and 0 <= nx < bw and fg[ny, nx] and not vis[ny, nx]:
                                vis[ny, nx] = True
                                q.append((ny, nx))
                    if area >= 15000:
                        ball_boxes.append((minx, miny, maxx + 1, maxy + 1))
        ball_boxes.sort(key=lambda b: b[0])
        for idx, (lx, ty, rx, by) in enumerate(ball_boxes[:10], start=1):
            pad = 6
            sub = bs_clean.crop((max(0, lx - pad), max(0, ty - pad), min(bw, rx + pad), min(bh, by + pad)))
            # Normalize to pure neutral grayscale RGB + preserve outline contrast + fit square 256x256
            sarr = np.array(sub, dtype=np.uint8)
            lum = (0.299 * sarr[:, :, 0] + 0.587 * sarr[:, :, 1] + 0.114 * sarr[:, :, 2]).astype(np.float32)
            # Gently stretch highlights slightly brighter so theme tinting stays luminous
            lum = np.clip((lum - 20.0) * (255.0 / 215.0) + 18.0, 12.0, 255.0).astype(np.uint8)
            sarr[:, :, 0] = lum
            sarr[:, :, 1] = lum
            sarr[:, :, 2] = lum
            gray_sub = Image.fromarray(sarr)
            sq = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            gw, gh = gray_sub.size
            scale = 236.0 / max(gw, gh)
            nw, nh = max(1, round(gw * scale)), max(1, round(gh * scale))
            resized = gray_sub.resize((nw, nh), Image.Resampling.LANCZOS)
            sq.paste(resized, ((256 - nw) // 2, (256 - nh) // 2), resized)
            bpath = balls_out / f"ball-{idx}.png"
            sq.save(bpath, optimize=True)
            print(f"Exported balls/ball-{idx}.png -> 256x256 ({bpath.stat().st_size // 1024} KB)")

    # 3. Extract 7 hand-drawn logos from doodles/ball-logos/ball-logos.png
    logos_src = DOODLES_DIR / "ball-logos" / "ball-logos.png"
    if logos_src.exists():
        lim = Image.open(logos_src).convert("RGBA")
        # Known clean horizontal slices across the 4139px sheet
        slices = [
            ("java", 0, 620),
            ("c", 620, 1220),
            ("cpp", 1220, 1820),
            ("python", 1820, 2360),
            ("react", 2360, 2980),
            ("sql", 2980, 3540),
            ("swift", 3540, lim.width),
        ]
        for slug, x0, x1 in slices:
            patch = lim.crop((x0, 0, x1, lim.height))
            clean = trim_rgba(floodfill_exterior_white_to_alpha(patch, white_thresh=244, feather=18), padding=10, alpha_threshold=8)
            # Fit cleanly in 256x256 square
            sq = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
            iw, ih = clean.size
            scale = 216.0 / max(1, max(iw, ih))
            nw, nh = max(1, round(iw * scale)), max(1, round(ih * scale))
            resized = clean.resize((nw, nh), Image.Resampling.LANCZOS)
            sq.paste(resized, ((256 - nw) // 2, (256 - nh) // 2), resized)
            lpath = logos_out / f"{slug}.png"
            sq.save(lpath, optimize=True)
            print(f"Exported ball-logos/{slug}.png -> 256x256 ({lpath.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    if "--only-new" in sys.argv:
        process_skills_and_balls()
    else:
        process_all_doodles()
        process_skills_and_balls()
