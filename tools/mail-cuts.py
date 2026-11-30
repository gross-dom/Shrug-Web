# Cuts Mail's toolbar and drawer pictures out of a picture of that system's Mail window (512 Pixels' Aqua
# Screenshot Library, Mac OS X 10.2), onto a clear ground. The ground behind each is the window's stripes (or
# the drawer's white): it is read row by row from the clear columns either side of the picture and taken away,
# and what is left is given back its own colour.
#   python3 -I cutmail.py <Mail.png> <outdir>
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
W, H = im.size
# name: (left, top, right, bottom) in the picture, the picture being at twice its size
BOXES = {
  'mail-delete': (74, 72, 148, 142), 'mail-reply': (178, 72, 252, 142), 'mail-reply-all': (276, 66, 356, 142), 'mail-forward': (396, 72, 470, 142),
  'mail-compose': (520, 66, 594, 142), 'mail-mailboxes': (650, 66, 730, 142), 'mail-get-mail': (776, 68, 856, 142), 'mail-junk': (894, 68, 970, 142),
}
DRAWER = { 'mailbox-in': (1350, 90, 1412, 152), 'mailbox-out': (1350, 162, 1412, 224), 'mailbox-drafts': (1350, 232, 1412, 296), 'mailbox-sent': (1346, 304, 1416, 366), 'mailbox-trash': (1350, 376, 1412, 438) }

def cut(name, box, clear):
  l, t, r, b = box
  w, h = r - l, b - t
  res = Image.new('RGBA', (w, h))
  for y in range(h):
    # the ground of this row: read where there is nothing but ground
    xs = clear(l, r)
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

made = {}
for name, box in BOXES.items():
  made[name] = cut(name, box, lambda l, r: list(range(l - 14, l - 8)) + list(range(r + 8, r + 14)))
for name, box in DRAWER.items():
  made[name] = cut(name, box, lambda l, r: list(range(1640, 1660)))
# a sheet to look at: each on stripes and on white
sheet = Image.new('RGB', (sum(i.width + 12 for i in made.values()) + 12, 200), (255, 255, 255))
for y in range(0, 100):
  c = 255 if (y % 8) < 5 else 240
  for x in range(sheet.width): sheet.putpixel((x, y), (c, c, c))
x = 12
for name, i in made.items():
  sheet.paste(i, (x, 14), i); sheet.paste(i, (x, 114), i); x += i.width + 12
sheet.save(f'{out}/sheet.png')
print(len(made), sheet.size)
