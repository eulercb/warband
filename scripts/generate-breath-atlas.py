"""Generate a polar 4×4 dragon-fire flipbook with advected, seeded turbulence."""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 128
rng = np.random.default_rng(8718)
noise = rng.random((128, 128))
v, u = np.mgrid[0:1:complex(SIZE), 0:1:complex(SIZE)]


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def field(x, y):
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = smooth(x - i), smooth(y - j)
    return (
        noise[i % 128, j % 128] * (1 - a) * (1 - b)
        + noise[(i + 1) % 128, j % 128] * a * (1 - b)
        + noise[i % 128, (j + 1) % 128] * (1 - a) * b
        + noise[(i + 1) % 128, (j + 1) % 128] * a * b
    )


atlas = np.zeros((SIZE * 4, SIZE * 4, 4), dtype=np.uint8)
for frame in range(16):
    age = frame / 15
    flow = u - age * 1.12
    curl = field(flow * 5, v * 8)
    large = field(flow * 6, v * 13 + curl * 2.8)
    wisps = field(flow * 17, v * 34 + large * 3)
    detail = field(flow * 45, v * 65)
    edge = smooth((1 - np.abs(v * 2 - 1)) * 4)
    front = smooth((1.00 - u + (large - .5) * .25) * 11) * smooth((1 - u) * 16)
    swept = smooth((u - age * .72 + .20 + curl * .13) * 14)
    density = smooth((large * .55 + wisps * .3 + detail * .15 - .27) * 2.9)
    heat = np.clip(.22 + density * .77 - u * .26 - age * .36, 0, 1)
    palette = np.array([[49, 30, 37], [108, 45, 42], [218, 63, 29],
                        [255, 141, 51], [255, 226, 131], [255, 251, 220]])
    rgb = np.stack([np.interp(heat, np.linspace(0, 1, 6), palette[:, c])
                    for c in range(3)], axis=-1)
    alpha = edge * front * swept * smooth(u * 29) * density * (1 - age ** 2.6) * 255
    col, row = frame % 4, frame // 4
    atlas[row*SIZE:(row+1)*SIZE, col*SIZE:(col+1)*SIZE] = np.dstack((rgb, alpha))
Image.fromarray(atlas).save(Path(__file__).resolve().parents[1] / 'public/fx/dragon-breath.png')
