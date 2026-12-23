"""Bake a seamless lava current with folds along the horizontal flow axis."""
from pathlib import Path
import math
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public" / "arena"
TAU = 2 * math.pi
PALETTE = [
    (0.0, (42, 16, 19)), (0.24, (88, 26, 19)), (0.42, (153, 42, 17)),
    (0.58, (218, 72, 14)), (0.75, (255, 137, 27)), (1.0, (255, 221, 113)),
]


def color(value):
    for (lo, a), (hi, b) in zip(PALETTE, PALETTE[1:]):
        if value <= hi:
            part = (value - lo) / (hi - lo)
            return tuple(round(x + (y - x) * part) for x, y in zip(a, b))
    return PALETTE[-1][1]


def bake():
    image = Image.new("RGB", (256, 128))
    pixels = image.load()
    for j in range(image.height):
        y = TAU * j / image.height
        for i in range(image.width):
            x = TAU * i / image.width
            fold = y + .41 * math.sin(x + y) + .21 * math.sin(2 * x - 3 * y)
            ribbons = (.5 + .5 * math.sin(5 * fold + .7 * math.sin(x - 2 * y))) ** 4
            ribs = (.5 + .5 * math.sin(9 * fold - x)) ** 6
            bulges = .53 + .47 * math.sin(x - 3 * y + math.sin(2 * x + y))
            grit = math.sin(23 * x + 29 * y) * math.cos(17 * x - 31 * y)
            value = .26 + .42 * ribbons * (0.4 + .6 * bulges) + .25 * ribs + .06 * bulges + .035 * grit
            pixels[i, j] = color(value)
    image.save(ROOT / "dragon-current.png", optimize=True)


if __name__ == "__main__":
    bake()
