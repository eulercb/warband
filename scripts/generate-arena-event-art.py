"""Bake the translucent shards, torn sky and fractured rock for shared arena events."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "public/arena"
RNG = np.random.default_rng(18321)


def grain(w, h):
    fine = RNG.random((h, w))
    coarse = Image.fromarray(np.uint8(RNG.random((h // 8, w // 8)) * 255))
    soft = np.array(coarse.resize((w, h), Image.Resampling.BICUBIC)) / 255
    return fine * .26 + soft * .74


def bake_crystal():
    w, h = 128, 192
    sprite = Image.new("RGBA", (w, h))
    points = [(44, 59), (74, 67), (96, 128), (92, 168), (71, 152), (43, 103)]
    glow = Image.new("RGBA", (w, h))
    ImageDraw.Draw(glow).polygon(points, fill=(143, 86, 218, 175))
    sprite.alpha_composite(glow.filter(ImageFilter.GaussianBlur(12)))
    facets = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(facets)
    d.polygon(points, fill=(42, 23, 74, 255))
    d.polygon([(44, 59), (74, 67), (86, 131), (63, 104)], fill=(170, 119, 225, 255))
    d.polygon([(63, 104), (86, 131), (92, 168), (71, 152)], fill=(84, 52, 135, 255))
    d.polygon([(74, 67), (96, 128), (92, 168), (86, 131)], fill=(235, 190, 255, 255))
    d.polygon([(44, 59), (63, 104), (54, 110), (43, 103)], fill=(104, 70, 169, 255))
    d.line([(47, 69), (67, 92), (71, 118), (83, 136), (89, 152)], fill=(247, 234, 255, 255), width=3)
    d.line([(70, 113), (80, 104), (86, 104)], fill=(210, 181, 255, 255), width=2)
    raw = np.array(facets).astype(float)
    raw[:, :, :3] *= (.79 + grain(w, h) * .42)[:, :, None]
    sprite.alpha_composite(Image.fromarray(np.uint8(np.clip(raw, 0, 255))))
    sprite.save(OUT / "rift-crystal.png", optimize=True)


def bake_tear():
    w, h = 168, 112
    yy, xx = np.mgrid[-1:1:complex(h), -1:1:complex(w)]
    rough = grain(w, h)
    center = .24 * xx + .1 * np.sin(xx * 12) + .048 * np.sin(xx * 34)
    delta = np.abs(yy - center)
    taper = np.clip(1 - np.abs(xx) ** 1.45, 0, 1)
    rim = np.exp(-((delta - .082 * taper) / (.028 + rough * .022)) ** 2) * taper
    mist = np.exp(-delta * (8 + rough * 14)) * taper * (.25 + rough * .68)
    feather = np.clip((.96 - np.abs(xx)) * 13, 0, 1)
    a = np.clip((.93 * rim + .53 * mist) * feather, 0, 1)
    rgba = np.zeros((h, w, 4))
    rgba[:, :, 0] = 74 + 169 * rim
    rgba[:, :, 1] = 36 + 172 * rim
    rgba[:, :, 2] = 142 + 110 * rim
    rgba[:, :, 3] = 255 * a
    Image.fromarray(np.uint8(rgba)).save(OUT / "rift-tear.png", optimize=True)


def bake_bed():
    w, h = 192, 168
    yy, xx = np.mgrid[0:h, 0:w]
    coarse = grain(w, h)
    sites = RNG.uniform([0, 0], [w, h], (23, 2))
    distance = np.stack([(xx - x) ** 2 + (yy - y) ** 2 for x, y in sites])
    order = distance.argsort(axis=0)
    edge = np.sqrt(np.take_along_axis(distance, order[1:2], axis=0)[0]) - np.sqrt(distance.min(axis=0))
    rock = RNG.uniform(.64, 1.18, len(sites))[order[0]]
    cleft = np.clip(edge / (1.4 + coarse * 3.1), 0, 1)
    lit = .19 * np.exp(-((edge - 5.1) / 2.6) ** 2)
    tone = rock * (.49 + .47 * coarse) * (.29 + .71 * cleft) + lit
    rgb = np.stack([126 * tone, 103 * tone, 109 * tone], axis=-1)
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255))).save(OUT / "fracture-bed.png", optimize=True)


def bake_scour():
    w, h = 192, 176
    yy, xx = np.mgrid[-1:1:complex(h), -1:1:complex(w)]
    noise = grain(w, h)
    radius = np.hypot(xx * .92, yy)
    curl = np.arctan2(yy, xx) + radius * 4.3
    fog = np.exp(-radius * 1.9) * (.25 + noise * .75)
    filament = (.5 + .5 * np.cos(7 * curl + noise * 5 - radius * 13)) ** 7
    veil = fog + filament * (.15 + noise * .54)
    light = np.clip(.24 + noise * .36 + filament * .37, 0, 1)
    rgb = np.stack([43 + 142 * light, 26 + 100 * light, 85 + 142 * light], axis=-1)
    rgba = np.concatenate([rgb, (np.clip(veil, 0, 1) * 244)[:, :, None]], axis=-1)
    Image.fromarray(np.uint8(rgba)).save(OUT / "rift-scour.png", optimize=True)


bake_crystal()
bake_tear()
bake_bed()
bake_scour()
