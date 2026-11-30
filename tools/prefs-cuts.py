# Cuts the toolbar pictures of System Preferences out of a picture of its Desktop pane (512 Pixels' Aqua
# Screenshot Library, Mac OS X 10.2), onto a clear ground: as tools/mail-cuts.py does for Mail's.
#   python3 -I tools/prefs-cuts.py <System-Preferences-Desktop.png> <outdir>
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
BOXES = { 'prefs-show-all': (36, 56, 110, 128), 'prefs-displays': (184, 56, 262, 128), 'prefs-sound': (292, 56, 366, 128), 'prefs-network': (394, 56, 474, 128), 'prefs-startup-disk': (532, 56, 610, 128) }
def cut(name, box):
  l, t, r, b = box
  w, h = r - l, b - t
  res = Image.new('RGBA', (w, h))
  for y in range(h):
    xs = list(range(l - 10, l - 4)) + list(range(r + 4, r + 10))
    samples = [im.getpixel((x, t + y)) for x in xs]
    bg = tuple(sorted(s[c] for s in samples)[len(samples) // 2] for c in range(3))
    for x in range(w):
      p = im.getpixel((l + x, t + y))
      d = max(abs(p[c] - bg[c]) for c in range(3))
      a = min(1.0, max(0.0, (d - 3) / 26.0))
      if a <= 0:
        res.putpixel((x, y), (0, 0, 0, 0)); continue
      col = tuple(max(0, min(255, round(bg[c] + (p[c] - bg[c]) / a))) for c in range(3))
      res.putpixel((x, y), col + (round(a * 255),))
  res.save(f'{out}/{name}.png')
  return res
made = {name: cut(name, box) for name, box in BOXES.items()}
sheet = Image.new('RGB', (sum(i.width + 12 for i in made.values()) + 12, 200), (255, 255, 255))
for y in range(0, 100):
  c = 255 if (y % 8) < 5 else 240
  for x in range(sheet.width): sheet.putpixel((x, y), (c, c, c))
x = 12
for name, i in made.items():
  sheet.paste(i, (x, 14), i); sheet.paste(i, (x, 114), i); x += i.width + 12
sheet.save(f'{out}/sheet.png')
print({n: i.size for n, i in made.items()})
