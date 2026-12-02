#!/usr/bin/env python3
"""Workspace's Notable Owners, made ready for Preview: each page of the PDF as a picture, at the sizes the window asks for.

    python3 -I tools/notable-owners.py <Notable Owners.pdf>

writes public/workspace/notable-owners/NN.webp, NN-m.webp and NN-s.webp for each page (NN is the page's number
in the PDF, from 01), and src/data/notable-owners.json, which is how the site knows what there is: each page's
number, its size in points, and its words, which are what a screen reader is given for it.

The PDF is a deck of photographs, seventy pages of them, and 19 MB (Dom, 1 Dec: "Notable owners button in WS
opens the Notable owners PDF in a preview style app"). It is not kept in the site: Preview shows these
pictures of its pages, and fetches each as it comes into view. Each page is kept at three widths: 1,600 (Preview's window
at its largest shows a page some 780 wide, so this is sharp there on a dense screen, and no more than that),
800 (the same on a plain screen) and 200 (the sidebar's thumbnail, 98 wide). A page is drawn at twice the
largest and brought down, so that its letters and the rounded corners of its photographs are smooth.

A page can be left out of what is shown: its number goes in "leftOut" in src/data/notable-owners.json, and
that is all (src/data/notable-owners.ts says what follows from it). This script keeps that list as it finds
it, and still makes every page's pictures, so that a page left out can be put back by taking its number out.

Needs Pillow, and poppler's pdftoppm and pdftotext. The PDF is somebody's file: keep it in a folder of its
own outside the repo, and run this with -I.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'workspace', 'notable-owners')
DATA = os.path.join(HERE, '..', 'src', 'data', 'notable-owners.json')
FULL, MIDDLE, SMALL = 1600, 800, 200
QUALITY = 80


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


def sizes_of(pdf):
    """Each page's size in points, as the PDF has it: [(1920.0, 1080.0), ...]."""
    said = run('pdfinfo', '-l', '100000', pdf).decode('utf-8', 'replace')
    found = re.findall(r'^Page\s+(\d+) size:\s+([\d.]+) x ([\d.]+) pts', said, re.M)
    return [(float(w), float(h)) for _, w, h in sorted(found, key=lambda page: int(page[0]))]


def words_of(pdf, n):
    """What a page says, as one line: its words in the order they are read, with nothing of how they are set."""
    said = run('pdftotext', '-f', str(n), '-l', str(n), pdf, '-').decode('utf-8', 'replace')
    return re.sub(r'\s+', ' ', said.replace('\f', ' ')).strip()


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    pdf = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    left_out = []
    if os.path.exists(DATA):
        with open(DATA, encoding='utf-8') as kept:
            left_out = json.load(kept).get('leftOut', [])
    pages, total = [], 0
    with tempfile.TemporaryDirectory() as work:
        for n, (w, h) in enumerate(sizes_of(pdf), 1):
            at = os.path.join(work, 'page')
            # (twice the largest width, whatever the page's own size is)
            run('pdftoppm', '-f', str(n), '-l', str(n), '-singlefile', '-scale-to-x', str(FULL * 2), '-scale-to-y', '-1', pdf, at)
            page = Image.open(at + '.ppm').convert('RGB')
            for width, tail in ((FULL, ''), (MIDDLE, '-m'), (SMALL, '-s')):
                made = page.resize((width, round(width * page.height / page.width)), Image.LANCZOS)
                name = os.path.join(OUT, '%02d%s.webp' % (n, tail))
                made.save(name, 'WEBP', quality=QUALITY, method=6)
                total += os.path.getsize(name)
            pages.append({'n': n, 'w': round(w), 'h': round(h), 'says': words_of(pdf, n)})
            print('%02d' % n, end=' ', flush=True)
    with open(DATA, 'w', encoding='utf-8') as out:
        # (a page to a line, so that a change to one page is a change to one line)
        lines = ',\n'.join('    ' + json.dumps(page, ensure_ascii=False) for page in pages)
        out.write('{\n  "leftOut": %s,\n  "pages": [\n%s\n  ]\n}\n' % (json.dumps(left_out), lines))
    print('\n%d pages, %.1f MB of pictures in public/workspace/notable-owners; %d left out' % (len(pages), total / 1e6, len(left_out)))


if __name__ == '__main__':
    main()
