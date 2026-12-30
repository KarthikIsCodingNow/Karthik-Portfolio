from __future__ import annotations

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent
DOODLES_DIR = ROOT / "doodles"
OUT_DOODLES = ROOT / "public" / "doodles"
OUT_BOSS = ROOT / "public" / "bossfight"


def floodfill_exterior_white(pil_img: Image.Image, thresh: int = 238, feather: int = 22) -> Image.Image:
    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    is_bg = (r >= thresh) & (g >= thresh) & (b >= thresh)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    new_a = arr[:, :, 3].copy()
    new_a[visited] = 0
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    border = (
        np.roll(visited, 1, 0) | np.roll(visited, -1, 0) | np.roll(visited, 1, 1) | np.roll(visited, -1, 1)
    ) & (~visited)
    soft = border & (lum >= (thresh - feather))
    fac = np.clip((thresh - lum) / float(max(1, feather)), 0.0, 1.0)
    new_a[soft] = np.minimum(new_a[soft], (fac[soft] * 255.0).astype(np.uint8))
    arr[:, :, 3] = new_a
    return Image.fromarray(arr)


def trim_rgba(pil_img: Image.Image, pad: int = 12, alpha_min: int = 10) -> Image.Image:
    arr = np.array(pil_img.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > alpha_min)
    if ys.size == 0:
        return pil_img
    h, w = arr.shape[:2]
    return pil_img.crop((
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(w, int(xs.max()) + 1 + pad),
        min(h, int(ys.max()) + 1 + pad),
    ))


def process_name_doodles() -> None:
    src_dir = DOODLES_DIR / "name-doodles"
    for n in range(3, 9):
        src = src_dir / f"name{n}.jpg"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGBA")
        w, h = im.size
        if n == 8:
            # name8.jpg is a tablet screenshot with top toolbar and bottom 299% label + light gray stroke
            im = im.crop((int(w * 0.01), int(h * 0.12), int(w * 0.99), int(h * 0.91)))
            arr = np.array(im, dtype=np.float32)
            # Deepen light gray brush stroke into rich charcoal while preserving textured alpha
            lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
            alpha = np.clip((242.0 - lum) / 145.0, 0.0, 1.0)
            arr[:, :, 0] = 28.0
            arr[:, :, 1] = 28.0
            arr[:, :, 2] = 30.0
            arr[:, :, 3] = (alpha * 255.0).clip(0, 255)
            out = trim_rgba(Image.fromarray(arr.astype(np.uint8)), pad=10)
        else:
            # White paper + pure black ink
            arr = np.array(im, dtype=np.float32)
            lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
            alpha = np.clip((240.0 - lum) / 140.0, 0.0, 1.0)
            arr[:, :, 0] = 16.0
            arr[:, :, 1] = 16.0
            arr[:, :, 2] = 16.0
            arr[:, :, 3] = (alpha * 255.0).clip(0, 255)
            out = trim_rgba(Image.fromarray(arr.astype(np.uint8)), pad=10)

        tw = min(920, out.width)
        th = max(1, int(round(out.height * (tw / out.width))))
        if tw != out.width:
            out = out.resize((tw, th), Image.Resampling.LANCZOS)
        dst = OUT_DOODLES / f"name-{n}.png"
        out.save(dst, optimize=True)
        print(f"Exported name-{n}.png -> {out.size[0]}x{out.size[1]} ({dst.stat().st_size // 1024} KB)")


def process_logo_2_0() -> None:
    src = DOODLES_DIR / "logo-animation" / "animation-2.0" / "logo-smooth-2.0.png"
    if not src.exists():
        print("Missing logo-smooth-2.0.png")
        return
    im = Image.open(src)
    raw_frames: list[Image.Image] = []
    durations: list[int] = []
    union_box: list[int] | None = None

    for fr in ImageSequence.Iterator(im):
        rgba = fr.convert("RGBA")
        # Convert pure/near-white background to alpha cleanly if needed
        arr = np.array(rgba, dtype=np.uint8)
        bg = (arr[:, :, 0] >= 242) & (arr[:, :, 1] >= 242) & (arr[:, :, 2] >= 242) & (arr[:, :, 3] > 0)
        # Check if edges are opaque white vs transparent
        if arr[0, 0, 3] > 200 and arr[0, 0, 0] > 240:
            arr[bg, 3] = 0
            rgba = Image.fromarray(arr)
        raw_frames.append(rgba)
        durations.append(max(24, int(round(fr.info.get("duration", 33)))))
        ys, xs = np.where(arr[:, :, 3] > 18)
        if ys.size > 0:
            l, t, r, b = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
            if union_box is None:
                union_box = [l, t, r, b]
            else:
                union_box = [min(union_box[0], l), min(union_box[1], t), max(union_box[2], r), max(union_box[3], b)]

    if union_box:
        l, t, r, b = union_box
        cx, cy = (l + r) * 0.5, (t + b) * 0.5
        side = max(r - l, b - t) + 60
        iw, ih = raw_frames[0].size
        side = min(max(side, 128), min(iw, ih))
        cl = max(0, min(iw - int(side), int(round(cx - side * 0.5))))
        ct = max(0, min(ih - int(side), int(round(cy - side * 0.5))))
        box = (cl, ct, cl + int(side), ct + int(side))
    else:
        box = (0, 0, raw_frames[0].width, raw_frames[0].height)

    out_frames = [f.crop(box).resize((512, 512), Image.Resampling.LANCZOS) for f in raw_frames]
    main_out = OUT_DOODLES / "logo-animation.png"
    v2_out = OUT_DOODLES / "logo-smooth-2.0.png"
    static_out = OUT_DOODLES / "logo-static.png"
    out_frames[0].save(
        main_out, save_all=True, append_images=out_frames[1:], duration=durations, loop=0, optimize=True
    )
    out_frames[0].save(
        v2_out, save_all=True, append_images=out_frames[1:], duration=durations, loop=0, optimize=True
    )
    out_frames[0].save(static_out, optimize=True)
    print(f"Exported logo-animation.png (2.0) -> 512x512x{len(out_frames)}f ({main_out.stat().st_size // 1024} KB)")


def process_quote_animations() -> None:
    # 1. Split last-slide-quote.png cleanly into crisp transparent prefix overlays
    # ("first make it" & "then make it")
    q_img = Image.open(OUT_DOODLES / "last-slide-quote.png").convert("RGBA")
    qw, qh = q_img.size
    first_prefix = trim_rgba(q_img.crop((0, 0, int(qw * 0.50), int(qh * 0.50))), pad=8)
    then_prefix = trim_rgba(q_img.crop((0, int(qh * 0.50), int(qw * 0.515), qh)), pad=8)
    first_prefix.save(OUT_DOODLES / "quote-first-make-it.png", optimize=True)
    then_prefix.save(OUT_DOODLES / "quote-then-make-it.png", optimize=True)
    print(f"Exported quote prefixes: first={first_prefix.size}, then={then_prefix.size}")

    # 2. Trim & export work-animation.png APNG
    work_src = DOODLES_DIR / "quote-animation" / "work-animation.png"
    if work_src.exists():
        wim = Image.open(work_src)
        wframes = []
        wdurs = []
        ubox = None
        for fr in ImageSequence.Iterator(wim):
            rgba = fr.convert("RGBA")
            wframes.append(rgba)
            wdurs.append(max(24, int(round(fr.info.get("duration", 33)))))
            arr = np.array(rgba)
            ys, xs = np.where(arr[:, :, 3] > 20)
            if ys.size:
                b = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
                ubox = b if ubox is None else [min(ubox[0], b[0]), min(ubox[1], b[1]), max(ubox[2], b[2]), max(ubox[3], b[3])]
        if ubox:
            l, t, r, b = ubox
            pad = 12
            box = (max(0, l - pad), max(0, t - pad), min(wframes[0].width, r + pad), min(wframes[0].height, b + pad))
            wframes = [f.crop(box) for f in wframes]
        w_out = OUT_DOODLES / "quote-work.png"
        wframes[0].save(w_out, save_all=True, append_images=wframes[1:], duration=wdurs, loop=0, optimize=True)
        print(f"Exported quote-work.png -> {wframes[0].size}x{len(wframes)}f ({w_out.stat().st_size // 1024} KB)")

    # 3. Export twinkling beautiful APNG from beautiful-2k (or clean twinkle over beautiful.png)
    b_src = DOODLES_DIR / "quote-animation" / "beautiful-2k"
    if b_src.exists():
        bim = Image.open(b_src)
        bframes = []
        bdurs = []
        for fr in ImageSequence.Iterator(bim):
            rgba = fr.convert("RGBA")
            nw = 960
            nh = max(1, int(round(rgba.height * (nw / rgba.width))))
            bframes.append(rgba.resize((nw, nh), Image.Resampling.LANCZOS))
            bdurs.append(max(40, int(round(fr.info.get("duration", 83)))))
        b_out = OUT_DOODLES / "quote-beautiful.png"
        bframes[0].save(b_out, save_all=True, append_images=bframes[1:], duration=bdurs, loop=0, optimize=True)
        print(f"Exported quote-beautiful.png -> {bframes[0].size}x{len(bframes)}f ({b_out.stat().st_size // 1024} KB)")


def reprocess_oni_ear_aligned() -> None:
    """
    Scale and align all 4 Oni boss stills so ear-to-ear head width & ear vertical anchor
    match pixel-for-pixel inside a uniform 640x640 transparent canvas.
    """
    src_dir = DOODLES_DIR / "bossfight"
    specs = [
        ("oni-idle.jpg", "01_default.png", None),
        ("oni-shooting.jpg", "02_shooting.png", None),
        ("oni-damage-taken.jpg", "03_damaged.png", None),
        # Exclude detached broken horn on far right when measuring head ear width
        ("oni-dead.jpg", "04_death.png", 0.68),
    ]

    extracted: list[tuple[str, Image.Image, int, float, float]] = []
    for raw_name, dst_name, head_x_frac in specs:
        img = Image.open(src_dir / raw_name).convert("RGBA")
        w, h = img.size
        work = img.crop((int(w * 0.02), int(h * 0.095), int(w * 0.95), int(h * 0.94)))
        clean = floodfill_exterior_white(work, thresh=238, feather=22)
        trimmed = trim_rgba(clean, pad=8, alpha_min=16)

        arr = np.array(trimmed)
        th, tw = arr.shape[:2]
        max_x = int(tw * head_x_frac) if head_x_frac else tw

        # Measure widest continuous head span (ear tips) across middle facial band y=[24%..68%]
        best_span = 0
        best_y = int(th * 0.45)
        best_x0 = 0
        best_x1 = tw
        for y in range(int(th * 0.24), int(th * 0.68)):
            xs = np.where(arr[y, :max_x, 3] > 35)[0]
            if xs.size > 0:
                span = int(xs.max() - xs.min())
                if span > best_span:
                    best_span = span
                    best_y = y
                    best_x0 = int(xs.min())
                    best_x1 = int(xs.max())

        ear_cx = 0.5 * (best_x0 + best_x1)
        ear_cy = float(best_y)
        extracted.append((dst_name, trimmed, best_span, ear_cx, ear_cy))

    TARGET_EAR_WIDTH = 348.0
    CANVAS_SIZE = 640
    ANCHOR_X = 292.0  # slightly left of center to give 04_death's broken horn room on the right
    ANCHOR_Y = 276.0  # room above for 03_damaged tall horns & room below for 02_shooting dropped jaw

    # First pass checks whether any frame exceeds 640x640; if needed shrink TARGET_EAR_WIDTH safely
    max_scale_fit = 1.0
    for dst_name, img, ear_w, ecx, ecy in extracted:
        s = TARGET_EAR_WIDTH / float(max(1, ear_w))
        l = ANCHOR_X - ecx * s
        t = ANCHOR_Y - ecy * s
        r = l + img.width * s
        b = t + img.height * s
        if l < 6 or t < 6 or r > CANVAS_SIZE - 6 or b > CANVAS_SIZE - 6:
            avail_w = min(ANCHOR_X - 8, CANVAS_SIZE - 8 - ANCHOR_X)
            need_ratio = min(
                (ANCHOR_X - 8) / max(1.0, ecx * s),
                (CANVAS_SIZE - 8 - ANCHOR_X) / max(1.0, (img.width - ecx) * s),
                (ANCHOR_Y - 8) / max(1.0, ecy * s),
                (CANVAS_SIZE - 8 - ANCHOR_Y) / max(1.0, (img.height - ecy) * s),
            )
            max_scale_fit = min(max_scale_fit, need_ratio)

    effective_ear_w = TARGET_EAR_WIDTH * max_scale_fit
    for dst_name, img, ear_w, ecx, ecy in extracted:
        s = effective_ear_w / float(max(1, ear_w))
        nw = max(1, int(round(img.width * s)))
        nh = max(1, int(round(img.height * s)))
        resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
        px = int(round(ANCHOR_X - ecx * s))
        py = int(round(ANCHOR_Y - ecy * s))
        canvas.paste(resized, (px, py), resized)
        out_path = OUT_BOSS / dst_name
        canvas.save(out_path, optimize=True)
        print(f"Aligned {dst_name:15s} -> earW={effective_ear_w:.1f}px rawEar={ear_w}px offset=({px},{py}) -> {out_path.stat().st_size // 1024} KB")


def main() -> None:
    OUT_DOODLES.mkdir(parents=True, exist_ok=True)
    OUT_BOSS.mkdir(parents=True, exist_ok=True)
    process_name_doodles()
    process_logo_2_0()
    process_quote_animations()
    reprocess_oni_ear_aligned()


if __name__ == "__main__":
    main()
