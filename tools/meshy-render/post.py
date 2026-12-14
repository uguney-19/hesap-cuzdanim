"""master/*.png -> assets/images/illustrations (1x/2x/3x) ve assets/app-icon. Repo kökünden çalıştırın:
   python3 tools/meshy-render/post.py"""
from PIL import Image, ImageDraw, ImageFilter
M = 'tools/meshy-render/master'
ILL, ICON = 'assets/images/illustrations', 'assets/app-icon'
NAMES = ['01-sikke', '02-kasa', '03-kartlar', '04-grafik', '05-cuzdan', '06-takvim', '07-kilit', '08-kupa']

def fit(src, canvas, frac):
    """Nesneyi kırp, en uzun kenarı tuvalin `frac` kadarı olacak şekilde ortala."""
    im = Image.open(src).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
    s = canvas * frac / max(im.size)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    out = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(im, ((canvas - im.width) // 2, (canvas - im.height) // 2))
    return out

def bg(size):
    """Obsidyen zemin, ortada hafif aydınlık."""
    g = Image.new('RGB', (size, size), (11, 14, 19))
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).ellipse([size * .1, size * .05, size * .9, size * .85], fill=255)
    g.paste(Image.new('RGB', (size, size), (30, 37, 50)), (0, 0), m.filter(ImageFilter.GaussianBlur(size * .18)))
    return g

for n in NAMES:
    big = fit(f'{M}/{n}.png', 1680, 0.86)
    for sfx, px in [('', 280), ('@2x', 560), ('@3x', 840)]:
        big.resize((px, px), Image.LANCZOS).save(f'{ILL}/{n}{sfx}.png', optimize=True)

bg(1024).save(f'{ICON}/adaptive-icon-background.png', optimize=True)
fit(f'{M}/sikke-ikon.png', 1024, 0.56).save(f'{ICON}/adaptive-icon-foreground.png', optimize=True)
icon = bg(1024).convert('RGBA')
icon.alpha_composite(fit(f'{M}/sikke-ikon.png', 1024, 0.70))
icon = icon.convert('RGB')
icon.save(f'{ICON}/icon.png', optimize=True)
icon.resize((512, 512), Image.LANCZOS).save(f'{ICON}/play-store-icon-512.png', optimize=True)
