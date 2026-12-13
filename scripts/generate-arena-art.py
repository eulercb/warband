"""Bake the arena pilot's seamless masonry and two crypt hazard textures."""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "arena"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(272)
size = 512
u, v = np.meshgrid(np.arange(size) / size, np.arange(size) / size)
x, y = (u * 2 - 1), (v * 2 - 1)
r = np.hypot(x, y)
tau = 2 * np.pi


def grains(u_coord, v_coord):
    broad = np.sin(tau * (3 * u_coord + 2 * v_coord)) + np.cos(tau * (5 * v_coord - 4 * u_coord))
    fine = np.sin(tau * (17 * u_coord - 11 * v_coord)) * np.cos(tau * (23 * v_coord + 9 * u_coord))
    return broad * .34 + fine * .32


def save(name, pixels):
    texture = Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8))
    if texture.mode == "RGBA":
        texture = texture.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    texture.save(OUT / (name + ".png"), optimize=True)


# Periodic, staggered flagstones with worn and chipped edges.
row_edge = v * 6 + .018 * np.sin(tau * (4*u+3*v)) + .012 * np.cos(tau * 17*u)
row = np.floor(row_edge).astype(int) % 6
col_edge = u * 5 + (row % 2) * .5 + .019 * np.sin(tau * (8*v+u))
col = np.floor(col_edge).astype(int) % 5
depth = np.minimum(np.abs(row_edge - np.round(row_edge)), np.abs(col_edge - np.round(col_edge)))
base = 106 + rng.normal(0, 6, (6, 5))[row, col] + grains(u, v)*10 + rng.normal(0, 2.5, x.shape)
stone = base - 32*np.exp(-(depth/.017)**2)
stone += 15*np.exp(-((depth-.023)/.013)**2)
save("flagstones", stone)

# Frost has sharp cracks and a translucent interior. Fog uses drifting filaments.
angle = np.arctan2(y, x)
surface = grains((u + .08*np.sin(8*y)), (v + .09*np.cos(9*x)))
fade = np.clip((1-r)*10, 0, 1)
for name, color, pattern, opacity in (
    ("rime", (151, 208, 235), np.exp(-((np.sin(9*x + 5*y + 2*surface))/.15)**2), 112),
    ("death-fog", (178, 130, 222), (.5+.5*np.sin(19*r-5*angle+5*surface))**3, 159),
):
    light = np.clip(.46 + pattern*.44 + surface*.21, 0, 1)
    channels = [c * (.55 + light*.45) for c in color]
    alpha = fade * opacity * np.clip(.25 + pattern*.68 + surface*.47, 0, 1)
    save(name, np.stack([*channels, alpha], axis=-1))
