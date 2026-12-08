#!/usr/bin/env python3
"""A product's photographs, made ready for the store: each kept whole at the sizes the pages ask for.

    python3 tools/store-pictures.py <name> <photograph> [<photograph> ...]

    python3 tools/store-pictures.py art-return-of-the-jedi hero.webp details.webp

writes store/public/pictures/<name>-1.webp, -1-s.webp (and -1-l.webp), <name>-2…, in the order given, and
prints the line for SIZES in store/src/pictures.ts, which is how the pages know what there is. The first
photograph is the one a shelf shows.

    python3 tools/store-pictures.py --from 4 art-tesla-flying framed.jpg

adds to a product that has photographs already: the first of these is written as <name>-4, and what is printed
is what to add to the end of its line in SIZES. (An art piece's photographs are then named on its line in
PIECES, in the same file, by the stop of its page's slider that shows them.)

    python3 tools/store-pictures.py --studio --from 5 art-becoming-steve-jobs on-acrylic.jpg

is for a photograph of the thing itself standing in a studio, on a plain backdrop with room all round it (the
pieces on acrylic, a book's cover: Dom's of 8 Dec). It is cut to the thing, with a margin of the backdrop about
it, so that the thing is as large on a page as it can be whoever framed the photograph; its backdrop is evened
(a studio's light falls away toward a photograph's edges) and its edges are run into the backdrop's own color,
which is printed after the line for SIZES. The pages paint a tile with that color
and show the photograph whole on it (pictures.ts, `ground`), so the studio runs on to the tile's edges with no
seam. The thing itself, its shadow and the floor it stands on are as they were taken.

Each is kept at three sizes, by its long side: small (760: a thumbnail, a phone's tile), the one a product's
screen shows (1,800), and a large one (2,400) for big and dense screens. Nothing is made larger than it came:
a photograph smaller than 1,800 is kept at its own size, and only one of 2,200 or more has a large file.
Needs Pillow (and, for --studio, numpy). Run it with -I where the photographs came from someone else's archive.
"""
import os
import sys

from PIL import Image, ImageFilter, ImageOps

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'store', 'public', 'pictures')
SMALL, FULL, LARGE = 760, 1800, 2400


def fitted(im, long_side):
    w, h = im.size
    k = min(1.0, long_side / max(w, h))
    return im if k == 1.0 else im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)


# ---- A thing in a studio (--studio)

# How much of the backdrop is kept about the thing, as a share of its longer side; and how far in from the cut's
# edges the photograph has become wholly itself, as a share of the cut's shorter side.
MARGIN, FEATHER = 0.14, 0.09


def run_of(marks):
    """The longest run of the marked rows (or columns): a speck apart from the thing is not taken with it."""
    best, start, prev = (0, 0), None, None
    for n, on in enumerate(list(marks) + [False]):
        if on and start is None:
            start = n
        if on:
            prev = n
        elif start is not None and n - prev > 6:
            if prev - start > best[1] - best[0]:
                best = (start, prev)
            start = None
    return best


def box_of(im):
    """The box round the thing, in the photograph's own pixels: what is unlike the backdrop its edges show."""
    import numpy as np

    small = im.copy()
    small.thumbnail((480, 480))
    a = np.asarray(small.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.int16)
    h, w, _ = a.shape
    t = max(2, round(min(w, h) * 0.03))
    edge = np.concatenate([a[:t].reshape(-1, 3), a[-t:].reshape(-1, 3), a[:, :t].reshape(-1, 3), a[:, -t:].reshape(-1, 3)])
    far = np.abs(a - np.median(edge, axis=0)).max(axis=2) > 34
    (left, right), (top, foot) = run_of(far.mean(axis=0) > 0.04), run_of(far.mean(axis=1) > 0.04)
    k = im.width / w
    return round(left * k), round(top * k), round((right + 1) * k), round((foot + 1) * k)


def evened(cut, box):
    """The cut with its backdrop made one color from edge to edge, and that color. A studio's light falls away
    from the thing it is on: the backdrop is lighter beside the thing than at the photograph's edges, and a tile
    painted one color shows where the photograph ends. So the light is measured on the backdrop alone (what is
    outside the thing's box and like the cut's border), as a smooth field across the cut, and the cut is
    lightened to what that field is where the thing stands: the thing is as it was taken, and the backdrop is
    as light at the edges as beside it. The thing's own shadow is local, and stays."""
    import numpy as np

    part = np.asarray(cut, dtype=np.float32)
    k = 220 / max(cut.size)
    small = np.asarray(cut.resize((max(8, round(cut.width * k)), max(8, round(cut.height * k))), Image.BILINEAR), dtype=np.float32)
    sh, sw, _ = small.shape
    ys, xs = np.mgrid[0:sh, 0:sw]
    x, y = xs / (sw - 1) * 2 - 1, ys / (sh - 1) * 2 - 1
    t = max(2, round(min(sw, sh) * 0.04))
    border = np.concatenate([small[:t].reshape(-1, 3), small[-t:].reshape(-1, 3), small[:, :t].reshape(-1, 3), small[:, -t:].reshape(-1, 3)])
    left, top, right, foot = (v * k for v in box)
    pad = 0.03 * max(right - left, foot - top)
    outside = (xs < left - pad) | (xs > right + pad) | (ys < top - pad) | (ys > foot + pad)
    backdrop = outside & (np.abs(small - np.median(border, axis=0)).max(axis=2) < 24)
    terms = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], axis=-1)
    cx, cy = ((left + right) / 2) / (sw - 1) * 2 - 1, ((top + foot) / 2) / (sh - 1) * 2 - 1
    ground = np.empty(3, dtype=np.float32)
    for c in range(3):
        fit, *_ = np.linalg.lstsq(terms(x[backdrop], y[backdrop]), small[..., c][backdrop], rcond=None)
        field = terms(x, y) @ fit
        ground[c] = float(terms(np.float32(cx), np.float32(cy)) @ fit)
        gain = Image.fromarray(np.clip(ground[c] / np.maximum(field, 1.0), 0.9, 1.15).astype(np.float32), 'F').resize(cut.size, Image.BICUBIC)
        part[..., c] *= np.asarray(gain, dtype=np.float32)
    return np.clip(part, 0, 255), ground


def studio(im):
    """The photograph cut to the thing in it, its backdrop evened and its edges run into the backdrop's color;
    and that color."""
    import numpy as np

    left, top, right, foot = box_of(im)
    m = round(MARGIN * max(right - left, foot - top))
    x0, y0, x1, y1 = left - m, top - m, right + m, foot + m
    w, h = x1 - x0, y1 - y0
    # (what of the cut the photograph has: the cut may run past the photograph, where the thing stood near its edge)
    px0, py0, px1, py1 = max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)
    part, ground = evened(im.crop((px0, py0, px1, py1)), (left - px0, top - py0, right - px0, foot - py0))
    # How much of the photograph shows at each place: none at an edge (the cut's, or the photograph's own where
    # that is nearer), all of it a little way in
    band = max(1.0, FEATHER * min(w, h))
    ys, xs = np.arange(part.shape[0], dtype=np.float32), np.arange(part.shape[1], dtype=np.float32)
    ramp = lambda d: np.clip(d / band, 0.0, 1.0) ** 2 * (3 - 2 * np.clip(d / band, 0.0, 1.0))
    shows = np.outer(ramp(np.minimum(ys, part.shape[0] - 1 - ys)), ramp(np.minimum(xs, part.shape[1] - 1 - xs)))[..., None]
    out = np.empty((h, w, 3), dtype=np.float32)
    out[:] = ground
    out[py0 - y0 : py1 - y0, px0 - x0 : px1 - x0] = part * shows + ground * (1 - shows)
    r, g, b = (int(round(float(c))) for c in ground)
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), 'RGB'), f'#{r:02x}{g:02x}{b:02x}'


def main():
    args = sys.argv[1:]
    # (photographs of the thing in a studio: each cut to it, on its backdrop's color)
    in_studio = args[:1] == ['--studio']
    if in_studio:
        args = args[1:]
    # (the number the first of them is given, for photographs added to ones a product has already)
    first = 1
    if args[:1] == ['--from'] and len(args) > 1 and args[1].isdigit():
        first, args = max(1, int(args[1])), args[2:]
    if len(args) < 2:
        sys.exit(__doc__)
    name, files = args[0], args[1:]
    sizes, grounds = [], []
    for n, path in enumerate(files, first):
        # (as it is meant to be seen: turned the way its camera says, and in plain RGB)
        im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
        if in_studio:
            im, ground = studio(im)
            grounds.append(f"'{name}-{n}': '{ground}'")
        small, full = fitted(im, SMALL), fitted(im, FULL)
        small.save(os.path.join(OUT, f'{name}-{n}-s.webp'), 'WEBP', quality=82, method=6)
        full.save(os.path.join(OUT, f'{name}-{n}.webp'), 'WEBP', quality=86, method=6)
        entry = [small.width, full.width, full.height]
        if max(im.size) >= 2200:
            large = fitted(im, LARGE)
            large.save(os.path.join(OUT, f'{name}-{n}-l.webp'), 'WEBP', quality=86, method=6)
            entry.append(large.width)
        sizes.append(entry)
    print(f"  '{name}': {sizes},")
    if grounds:
        # (for STUDIO in store/src/pictures.ts: the color each stands on)
        print(f"  {', '.join(grounds)},")


if __name__ == '__main__':
    main()
