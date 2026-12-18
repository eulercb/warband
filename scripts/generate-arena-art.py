"""Bake world-aligned crypt paving, seamless earth, and crypt field materials."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public" / "arena"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(272)


def save(name, pixels):
    image = Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8))
    if image.mode != "L":
        image = image.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    image.save(OUT / (name + ".png"), optimize=True)


def noise(shape, cells):
    """Wrap the control points across opposite sides for seamless repeats."""
    h, w = shape
    field = rng.normal(0, 1, (cells, round(cells*w/h))).astype('float32')
    field = Image.fromarray(np.pad(field, 2, mode='wrap'))
    return np.asarray(field.resize((w, h), Image.Resampling.BICUBIC,
                                   (2, 2, field.width - 2, field.height - 2)))


def stonework():
    # One whole tile spans the wrapped 1600 x 1000 world. Staggered ashlar
    # breaks at the long aisle, where paired ribbons frame a diamond mosaic.
    shape = (1000, 1600)
    y, x = np.indices(shape)
    cloud = noise(shape, 6)
    pits = noise(shape, 230)
    wear = cloud*3 + noise(shape, 36)*2 + pits*1.5 + rng.normal(0, 1.35, shape)
    sx = x + cloud*1.5 + pits*.42
    sy = y + noise(shape, 21)*1.1 + pits*.5
    row = np.floor(sy/100).astype(int)
    sx += 80*(row % 2)
    slab = rng.normal(0, 3, (10, 10))[row % 10, np.floor(sx/160).astype(int) % 10]
    seam = np.minimum(abs((sx+80) % 160 - 80), abs((sy+50) % 100 - 50))
    d = abs(x - 800)
    diagonal = np.minimum(abs((d+sy) % 100 - 50), abs((d-sy) % 100 - 50))
    seam = np.where(d < 160, diagonal*.71, seam)
    height = np.where(d < 160, 5, slab) - 12*np.exp(-(seam/1.7)**2) + 6*np.exp(-((seam-3)/1.3)**2)
    height += 5*np.cos(d*np.pi/800) + wear
    base = np.array([30, 40, 53]) + height[..., None]
    art = Image.fromarray(np.clip(base, 0, 255).astype('uint8'))
    pen = ImageDraw.Draw(art)
    lead, brass, slate = (19, 27, 38), (86, 81, 72), (54, 67, 78)

    for sign in (-1, 1):
        for offset in (174, 588):
            cx = 800 + sign*offset
            pen.rectangle((cx-14, 0, cx+14, 999), fill=lead)
            for dx in (-11, 11):
                pen.line((cx+dx, 0, cx+dx, 999), fill=brass, width=2)
            for cy in range(25, 1000, 50):
                pen.polygon([(cx, cy-23), (cx+8, cy), (cx, cy+23), (cx-8, cy)], fill=slate)
                pen.polygon([(cx, cy-10), (cx+4, cy), (cx, cy+10), (cx-4, cy)], fill=lead)

    # Winged mortuary seal inlaid in the nave and two smaller side chapels.
    for cx, cy, size in [(800, 500, 1), (800, 125, .62), (800, 875, .62),
                         (380, 500, .81), (1220, 500, .81)]:
        def carve(points, fill=slate, edge=lead):
            pen.polygon([(cx + a*size, cy + b*size) for a, b in points], fill=fill, outline=edge, width=2)

        carve([(0, -115), (63, 0), (0, 115), (-63, 0)], lead, brass)
        carve([(0, -98), (51, 0), (0, 98), (-51, 0)], (36, 47, 62), slate)
        for s in (-1, 1):
            for i in range(5):
                end = s*(142-i*19)
                carve([(s*27, -27+i*9), (end, -69+i*23), (end-s*11, -45+i*22),
                       (s*29, -14+i*9)], brass if i == 0 else slate)
            carve([(s*7, -39), (s*35, -64), (s*26, -27)], brass)
        carve([(0, -89), (12, -38), (0, -21), (-12, -38)], brass)
        carve([(-30, -23), (0, -38), (30, -23), (28, 8), (16, 16), (12, 36),
               (-12, 36), (-16, 16), (-28, 8)], (75, 82, 85))
        for s in (-1, 1):
            carve([(s*5, -4), (s*23, -12), (s*17, 5), (s*8, 6)], lead)
        carve([(0, 7), (5, 16), (-5, 16)], lead)
        carve([(0, 80), (7, 44), (-7, 44)], brass)

    # Worn inlays let the slab joints and salt bloom show through the metal.
    mask = np.clip(.68 + pits*.18 + cloud*.1, .14, .94)[..., None]
    save("flagstones", base + mask*(np.asarray(art) - base))


stonework()

shape = (512, 512)
earth = 101 + noise(shape, 4)*9 + noise(shape, 14)*6 + noise(shape, 90)*5
save("earth", earth + rng.normal(0, 4, shape))

y, x = np.indices(shape)/256 - 1
r = np.hypot(x, y)
turbulence = noise(shape, 7)*.65 + noise(shape, 19)*.25 + noise(shape, 60)*.1
fade = np.clip((1-r)*16, 0, 1)
# Fracture network between neighbouring plates of blue ice.
first = second = np.full(shape, np.inf)
for a, b in rng.uniform(-1.2, 1.2, (44, 2)):
    dist = np.hypot(x-a+turbulence*.016, y-b)
    second = np.minimum(second, np.maximum(first, dist))
    first = np.minimum(first, dist)
gap = second - first
veins = np.exp(-gap*115) + .3*np.exp(-gap*26)
frost = np.clip(.35 + veins*.72 + turbulence*.17 + .18*r, 0, 1)
save("rime", np.stack([40 + frost*165, 112 + frost*133, 168 + frost*87,
                       fade*(110 + frost*100)], axis=-1))

# Wind-sheared folds of violet smoke. A second, moving interior layer is
# composited inside the same footprint at runtime.
folds = y + .14*np.sin(x*5 + turbulence) + .09*turbulence
vapour = np.clip(.45 + .24*np.sin(21*folds + x*4) + turbulence*.29, 0, 1)
save("death-fog", np.stack([71 + vapour*158, 28 + vapour*108, 101 + vapour*154,
                            fade*(99 + vapour*119)], axis=-1))

# One open camp clearing with dirt tracks fading into low grass. Across the
# seams the paths line up with the next copy of the same clearing.
grass = np.array([39, 50, 33])
dirt = np.array([72, 54, 38])
distance = np.minimum(np.hypot(x, y) - .45, np.minimum(abs(x), abs(y)) - .12)
track = np.clip(.5 - distance*4 + noise(shape, 8)*.18 + noise(shape, 80)*.08, 0, 1)
save("expedition", grass + track[..., None]*(dirt-grass) + (earth-101)[..., None]*.56)

# Cooled plates float above a vein network; the field renderer slides a second
# layer of this material within the collision contour.
coarse = noise(shape, 9)
rough = noise(shape, 56)
first = second = np.full(shape, np.inf)
for a, b in rng.uniform(-1.36, 1.36, (58, 2)):
    d = np.hypot(x - a + coarse * .068, y - b + turbulence * .11)
    second = np.minimum(second, np.maximum(first, d))
    first = np.minimum(first, d)
heat = np.clip(.82 * np.exp(-(second - first) * 32) + .23 * coarse + .11 * rough, 0, 1)
save("molten-crust", np.stack([40 + heat * 215, 15 + heat**1.95 * 208,
                              17 + heat**4 * 104], axis=-1))

# Ash sheets alternate with cooled black stone; these are floor details only.
ash = np.clip(.46 + noise(shape, 6)*.19 + noise(shape, 24)*.11 + rough*.09, 0, 1)
save("basalt-floor", np.stack([28 + ash*54, 23 + ash*32, 26 + ash*30], axis=-1))
