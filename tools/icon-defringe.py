"""Takes the pale rim off a picture that was cut out of a white ground.

    python3 tools/icon-defringe.py public/icons/quicktime.webp [out.webp]

A picture cut from white keeps some of that white in the pixels along its edge: nothing shows on a light
ground, and on a dark one it is a pale line round the whole shape (Dom, 1 Dec, of QuickTime Player in the
Bench: "Fix this outline on dark mode"). Two things are done, and nothing else in the picture is touched:

  1. A pixel that is part see-through was the picture over white: the white is taken back out of its colour.
  2. A pixel within a few of the edge that is paler than the picture just inside it takes that colour. One
     that is darker, or the same, is the picture's own edge and is left. So is a pale part that is pale all
     the way in (the white end of QuickTime's hand).

Needs Pillow and numpy.
"""

import sys

import numpy as np
from PIL import Image

RIM = 3  # how far in from the edge a pixel can still be rim, in pixels of the picture
PALER = 14  # how much lighter than the inside it has to be to be taken for the ground showing through


def shifted(a: np.ndarray, dy: int, dx: int, fill: float) -> np.ndarray:
    out = np.full_like(a, fill)
    h, w = a.shape[:2]
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = a[ys, xs]
    return out


NEAR = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]


def defringe(im: Image.Image) -> Image.Image:
    px = np.asarray(im.convert('RGBA')).astype(np.float64)
    rgb, alpha = px[..., :3], px[..., 3] / 255.0

    # 1. the white taken back out of what is part see-through
    part = (alpha > 0.02) & (alpha < 0.98)
    a = np.where(part, alpha, 1.0)[..., None]
    rgb = np.where(part[..., None], np.clip((rgb - (1.0 - a) * 255.0) / a, 0, 255), rgb)

    # 2. how far each pixel of the picture is from its edge, as far as RIM + 1
    solid = alpha >= 0.98
    depth = np.zeros(alpha.shape, dtype=np.int32)
    inside = solid.copy()
    for n in range(1, RIM + 2):
        depth[inside] = n
        eroded = inside.copy()
        for dy, dx in NEAR:
            eroded &= shifted(inside, dy, dx, False)
        inside = eroded
    deep = depth > RIM
    # the colour just inside, carried out to the rim a ring at a time
    known = deep.copy()
    carried = np.where(known[..., None], rgb, 0.0)
    for _ in range(RIM + 3):
        total = np.zeros_like(carried)
        count = np.zeros(alpha.shape)
        for dy, dx in NEAR:
            k = shifted(known, dy, dx, False)
            total += shifted(carried, dy, dx, 0.0) * k[..., None]
            count += k
        reach = ~known & (count > 0)
        carried[reach] = total[reach] / count[reach][..., None]
        known |= reach
    rim = (alpha > 0.02) & ~deep & known
    light = lambda c: c @ np.array([0.299, 0.587, 0.114])
    pale = rim & (light(rgb) > light(carried) + PALER)
    rgb = np.where(pale[..., None], carried, rgb)

    out = np.dstack([rgb, alpha * 255.0]).round().clip(0, 255).astype(np.uint8)
    print(f'{int(part.sum())} part see-through pixels had white taken out; {int(pale.sum())} rim pixels paler than the picture inside them took its colour')
    return Image.fromarray(out, 'RGBA')


if __name__ == '__main__':
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else src
    # (the colour under what is see-through is kept exactly: it is what shows at the edge when the picture is drawn small)
    defringe(Image.open(src)).save(dst, quality=90, method=6, alpha_quality=100, exact=True)
