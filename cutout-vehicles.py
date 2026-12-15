"""Make the homepage vehicle cut-outs (images/vehicles/<name>.v2-*): each vehicle out of its white studio backdrop.
Run once with rembg installed (pip install "rembg[cpu]"); ISNet runs on a CPU with about 1 GB free. BiRefNet gives
sharper edges but needs about 2 GB free.
  python cutout-vehicles.py <backend public-assets/vehicles dir>
Main pictures come from this site's own v1-1640 webp; the strip pictures from the backend's <name>.v2.large.jpg.
The jpg fallback is the cut-out laid on the page colour #0A0A0A."""
import sys, os
from PIL import Image, ImageFilter
from rembg import remove, new_session

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'images', 'vehicles')
BACKEND = sys.argv[1]
MAIN = ['half_ton', 'one_ton', 'panel_van', 'dropside', 'box_truck']
VARS = ['half_ton_canopy', 'half_ton_trailer', 'one_ton_canopy', 'double_cab_trailer', 'dropside_box', 'dropside_trailer']
PAGE = (10, 10, 10)
sess = new_session('isnet-general-use')

def save(cut, name, widths, jpg_widths):
    for w in widths:
        v = cut.resize((w, round(cut.height * w / cut.width)), Image.LANCZOS)
        v.save(os.path.join(HERE, f'{name}.v2-{w}.webp'), 'WEBP', quality=86, method=6)
        if w in jpg_widths:
            bg = Image.new('RGB', v.size, PAGE); bg.paste(v, (0, 0), v)
            bg.save(os.path.join(HERE, f'{name}.v2-{w}.jpg'), 'JPEG', quality=86, optimize=True, progressive=True)

for name in MAIN:
    im = Image.open(os.path.join(HERE, name + '.v1-1640.webp')).convert('RGB')
    cut = remove(im, session=sess, post_process_mask=True)
    a = cut.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))  # no white halo on a dark page
    cut.putalpha(a)
    save(cut, name, [480, 800, 1200, 1640], [480, 1200])
    print('main', name)

for name in VARS:
    im = Image.open(os.path.join(BACKEND, name + '.v2.large.jpg')).convert('RGB')
    cut = remove(im, session=sess, post_process_mask=True)
    a = cut.getchannel('A')
    if 'trailer' in name:   # the studio white seen through the trailer cage goes clear (the trailer is the left of the frame)
        px, ap = im.load(), a.load()
        for x in range(int(im.width * 0.42)):
            for y in range(im.height):
                if min(px[x, y]) >= 251: ap[x, y] = 0
    cut.putalpha(a.filter(ImageFilter.GaussianBlur(0.5)))
    save(cut, name, [480], [480])
    print('strip', name)
