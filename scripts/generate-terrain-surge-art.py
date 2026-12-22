"""Bake feathered, reusable material stamps for the four signature surges."""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public/arena"
SIZE = 160
Y, X = np.mgrid[-1:1:complex(SIZE), -1:1:complex(SIZE)]
RNG = np.random.default_rng(29431)


def noise():
    result = np.zeros_like(X)
    for width, weight in [(5, .46), (11, .27), (29, .18), (63, .09)]:
        field = Image.fromarray(np.uint8(RNG.uniform(0, 255, (width, width))))
        result += np.array(field.resize((SIZE, SIZE), Image.Resampling.BICUBIC)) / 255 * weight
    return result


def paint(name, palette, light, alpha):
    light = np.clip(light, 0, 1)[:, :, None]
    mask = np.clip((1 - np.hypot(X, Y)) * 4.5, 0, 1)
    base, bright = [np.array(color) for color in palette]
    rgb = base + (bright - base) * light
    a = np.clip(alpha, 0, 1) * mask * 255
    Image.fromarray(np.uint8(np.dstack([rgb, a]))).save(OUT / f"surge-{name}.png", optimize=True)


def tidal_foam():
    n = noise()
    warped = Y + .33 * X**2 + .24 * (n - .5) + .075 * np.sin(X * 15 + n * 5)
    aeration = (.5 + .5 * np.cos(warped * 32 + 4 * n)) ** 4
    froth = np.exp(-((warped + .16) / .34) ** 2) * aeration
    fine = np.clip((n - .35) * 3.5, 0, 1)
    paint("tide", ((18, 84, 120), (219, 253, 248)), froth * .95 + fine * .28,
          np.exp(-np.abs(warped) * 2.6) * (.37 + froth * .75) + froth * .3)


def blood_mud():
    n = noise()
    warped = Y + .17 * np.sin(X * 9 + n * 5)
    seams = (.5 + .5 * np.sin(warped * 18 + 9 * n)) ** 2
    bubbles = np.zeros_like(X)
    for x, y, radius in RNG.uniform([-.8, -.7, .015], [.8, .7, .13], (28, 3)):
        d = np.hypot(X - x, Y - y)
        bubbles = np.maximum(bubbles, np.exp(-((d - radius) / (.013 + radius * .1)) ** 2))
    film = np.exp(-np.abs(warped) * 2.1) * (.3 + seams * .6)
    paint("bloodmire", ((43, 5, 22), (253, 124, 143)),
          .17 + n * .27 + seams * .36 + bubbles * .69, film + bubbles * .35)


def cinder_bloom():
    n = noise()
    warped = X + .23 * np.sin(Y * 8 + n * 6)
    heat = np.exp(-np.abs(warped) * (2 + 2 * Y)) * np.exp(-((Y - .23) / .76) ** 2)
    wisps = (.5 + .5 * np.cos(warped * 22 + n * 7 + 2 * Y)) ** 2
    cinders = RNG.random(X.shape) > .988
    light = heat * (.32 + n * 1.05) + wisps * heat * .45 + cinders * heat * 2
    paint("brimstone", ((105, 29, 18), (255, 233, 148)), light,
          heat * (.40 + wisps * .45) + cinders * heat)


def windblown_ash():
    n = noise()
    band = Y + .24 * np.sin(X * 5 + n * 7) + X * .26
    cloud = np.exp(-np.abs(band) * (1.6 + n)) * (.38 + n * .65)
    grains = RNG.random(X.shape) > .986
    cinders = grains * cloud * (1 + n)
    paint("cinderwash", ((57, 23, 21), (255, 205, 130)),
          cloud * (.35 + n * .42) + cinders, cloud * .89 + cinders)


def void_silt():
    n = noise()
    r = np.hypot(X, Y)
    theta = np.arctan2(Y, X)
    spiral = (.5 + .5 * np.sin(5 * theta + 15 * r + n * 8)) ** 4
    shadow = np.clip((r + n * .22) * 1.7 - .47, 0, 1)
    stars = (RNG.random(X.shape) > .994) * shadow
    paint("abyss", ((11, 4, 29), (180, 141, 255)), (.19 + .55 * spiral + stars) * shadow,
          .82 - .32 * r + spiral * .3)


tidal_foam()
blood_mud()
cinder_bloom()
void_silt()
windblown_ash()
