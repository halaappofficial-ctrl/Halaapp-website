"""Make the 6 to 8 ton truck cut-out for the home page stage (images/vehicles/large_box_truck.v2-*).
cutout-vehicles.py makes the other five with rembg (ISNet); this one was made without a neural model, from the
backend original (public-assets/vehicles/large_box_truck.v2.large.jpg, 1640 x 820, white studio backdrop):
  python cutout-large-box-truck.py <backend large jpg> <scratch png> 700 372,662,55 968,690,60 1262,700,55 640,690,50 images/vehicles
The backdrop is the near-white area (min channel >= 252 after a 2 px blur) in pieces larger than 3000 px; the edge
band takes its darkest neighbour so no white halo shows on the dark page; the ground shadow below the chassis (outside
the four rim circles given as cx,cy,r) becomes a black darkening at the opacity of its darkness. The jpg fallback is
the cut-out laid on the page colour #0A0A0A, as for the other five. Needs Pillow, numpy and opencv-python. Look at the
result on a dark background before committing: no gate can see a halo."""
import sys, numpy as np, cv2
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
h, w = im.shape[:2]
mn = im.min(axis=2)
g = cv2.GaussianBlur(mn, (0,0), 2.0)
bg0 = (g >= 252.0).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(bg0, connectivity=4)
bg = np.zeros((h,w), bool)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 3000: bg |= (lab == i)
fg = (~bg).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3,3),np.uint8))
# keep the vehicle: the largest component
n2, lab2, st2, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
big = max(range(1, n2), key=lambda i: st2[i, cv2.CC_STAT_AREA])
fg = (lab2 == big).astype(np.uint8)
alpha = cv2.GaussianBlur(cv2.erode(fg*255, np.ones((5,5),np.uint8)).astype(np.float32), (0,0), 0.9)
rgb = im.copy()
band = (cv2.dilate(fg, np.ones((3,3),np.uint8)) - cv2.erode(fg, np.ones((9,9),np.uint8))) > 0
for c in range(3):
    mnf = cv2.erode(im[...,c], np.ones((5,5),np.uint8))
    rgb[...,c] = np.where(band, mnf, rgb[...,c])
# ground shadow: below YS, outside the wheels, becomes a darkening (black at the opacity of its darkness)
L = 0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2]
YS = int(float(sys.argv[3])) if len(sys.argv) > 3 else 700
wheels = np.zeros((h,w), np.uint8)
for (cx, cy, r) in [tuple(map(int, s.split(','))) for s in sys.argv[4:] if s.count(',') == 2]:
    cv2.circle(wheels, (cx, cy), r, 1, -1)
yy = np.arange(h)[:,None].repeat(w, 1)
xx = np.arange(w)[None,:].repeat(h, 0)
sh = (((yy >= YS) & (xx >= 1100)) | ((yy >= 668) & (xx < 1100)) | ((yy >= 555) & (yy < 668) & (xx >= 160) & (xx <= 300))) & (wheels == 0) & (L >= 60)
sa = np.clip((255 - L) / 245.0, 0, 1) * 0.9
alpha = np.where(sh, np.minimum(alpha, sa*255), alpha)
rgb[sh] = 0
# light rows with no vehicle in them below the band fade out entirely
a8 = np.clip(alpha, 0, 255).astype(np.uint8)
res = Image.fromarray(np.dstack([rgb.astype(np.uint8), a8]), 'RGBA')
res.save(out)
import os
HERE = sys.argv[-1] if os.path.isdir(sys.argv[-1]) else None

dark = Image.new('RGBA', res.size, (10,10,10,255)); dark.alpha_composite(res)
dark.convert('RGB').save(out.replace('.png','_dark.png'))
grey = Image.new('RGBA', res.size, (90,90,90,255)); grey.alpha_composite(res)
grey.convert('RGB').save(out.replace('.png','_grey.png'))
print('ok')

if HERE:
    for wd in [480, 800, 1200, 1640]:
        v = res.resize((wd, round(res.height * wd / res.width)), Image.LANCZOS)
        v.save(os.path.join(HERE, f'large_box_truck.v2-{wd}.webp'), 'WEBP', quality=86, method=6)
        if wd in (480, 1200):
            bgi = Image.new('RGB', v.size, (10,10,10)); bgi.paste(v, (0,0), v)
            bgi.save(os.path.join(HERE, f'large_box_truck.v2-{wd}.jpg'), 'JPEG', quality=86, optimize=True, progressive=True)
    print('wrote', HERE)
