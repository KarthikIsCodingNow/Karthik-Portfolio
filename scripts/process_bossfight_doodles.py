from __future__ import annotations

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "doodles" / "bossfight"
OUT_DIR = ROOT / "public" / "bossfight"


def floodfill_exterior_bg(pil_img: Image.Image, mode: str = "white") -> Image.Image:
    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w = arr.shape[:2]
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)

    if mode == "cream_grid":
        # Cream paper (~254,249,238) + dashed gray grid lines (~150,150,150), stopping at black outline or warm red fill
        mx = np.maximum(np.maximum(r, g), b)
        mn = np.minimum(np.minimum(r, g), b)
        chroma = mx - mn
        is_bg = (mn >= 115) & (chroma <= 45)
        white_thresh = 232
        feather = 24
    else:
        is_bg = (r >= 238) & (g >= 238) & (b >= 238)
        white_thresh = 238
        feather = 22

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

    # Smooth 2px anti-aliased fringe into transparency
    lum = 0.299 * r.astype(np.float32) + 0.587 * g.astype(np.float32) + 0.114 * b.astype(np.float32)
    border1 = (
        np.roll(visited, 1, 0) | np.roll(visited, -1, 0) | np.roll(visited, 1, 1) | np.roll(visited, -1, 1)
    ) & (~visited)
    soft_zone = border1 & (lum >= (white_thresh - feather))
    factor = np.clip((white_thresh - lum) / float(max(1, feather)), 0.0, 1.0)
    new_a[soft_zone] = np.minimum(new_a[soft_zone], (factor[soft_zone] * 255.0).astype(np.uint8))

    arr[:, :, 3] = new_a
    return Image.fromarray(arr)


def trim_and_fit(pil_img: Image.Image, max_dim: int, square_pad: bool = False, padding: int = 16) -> Image.Image:
    arr = np.array(pil_img.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 10)
    if ys.size == 0:
        return pil_img
    h, w = arr.shape[:2]
    l = max(0, int(xs.min()) - padding)
    t = max(0, int(ys.min()) - padding)
    r = min(w, int(xs.max()) + 1 + padding)
    b = min(h, int(ys.max()) + 1 + padding)
    cropped = pil_img.crop((l, t, r, b))

    cw, ch = cropped.size
    if square_pad:
        side = max(cw, ch)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2))
        return canvas.resize((max_dim, max_dim), Image.Resampling.LANCZOS)

    scale = min(max_dim / float(max(1, cw)), max_dim / float(max(1, ch)))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    return cropped.resize((nw, nh), Image.Resampling.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("oni-idle.jpg", "01_default.png", "white", 560, False),
        ("oni-shooting.jpg", "02_shooting.png", "white", 560, False),
        ("oni-damage-taken.jpg", "03_damaged.png", "white", 560, False),
        ("oni-dead.jpg", "04_death.png", "white", 560, False),
        ("oni-orb.jpg", "orb_16bit.png", "white", 240, True),
        ("deflected-orb.jpg", "orb_16bit_deflected.png", "white", 240, True),
        ("full-heart.jpg", "heart_full.png", "cream_grid", 160, True),
        ("damaged-heart.jpg", "heart_empty.png", "white", 160, True),
    ]

    for src_name, dst_name, mode, max_dim, sq in specs:
        src_path = SRC_DIR / src_name
        img = Image.open(src_path).convert("RGBA")
        w, h = img.size
        # Crop away tablet top toolbar (y < 9.5%), bottom zoom label (y > 94%), and far-right scratch (x > 95%)
        work = img.crop((int(w * 0.02), int(h * 0.095), int(w * 0.95), int(h * 0.94)))
        clean = floodfill_exterior_bg(work, mode=mode)
        out = trim_and_fit(clean, max_dim=max_dim, square_pad=sq, padding=14)
        out_path = OUT_DIR / dst_name
        out.save(out_path, optimize=True)
        print(f"Exported {dst_name:24s} -> {out.size[0]}x{out.size[1]} ({out_path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
