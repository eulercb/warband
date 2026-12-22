import type { Graphics } from 'pixi.js';
import type { HoardProp, Vec2 } from '../../engine/core/types';

const grain = (seed: number, i: number) => {
  const n = Math.sin(seed * 0.137 + i * 71.27) * 47069.13;
  return n - Math.floor(n);
};

/** Seen from above at encounter zoom, with paths passing over the low masonry. */
export function drawDragonHoard(
  g: Graphics,
  prop: HoardProp,
  center: Vec2,
  scale: number,
  time: number,
): void {
  const dx = Math.cos(prop.angle),
    dy = Math.sin(prop.angle);
  const point = (x: number, y: number, lift = 0) => ({
    x: center.x + (x * dx - y * dy) * scale,
    y: center.y + (x * dy + y * dx - lift) * scale,
  });
  const color = (n: number[], shade: number) =>
    g
      .poly(n.flatMap((v, i) => (i % 2 ? [] : [point(v, n[i + 1]).x, point(v, n[i + 1]).y])))
      .fill(shade);

  if (prop.kind === 'wreck') {
    // Scorched supply cart. Keep it low so it reads as traversable wreckage.
    const shadow = point(0, 0);
    g.ellipse(shadow.x, shadow.y, 59 * scale, 25 * scale).fill({ color: 0x24171c, alpha: 0.52 });
    for (let i = 0; i < 17; i++) {
      const x = (grain(prop.variant, i) - 0.5) * 134;
      const y = (grain(prop.variant, i + 27) - 0.5) * 86;
      const ash = point(x, y);
      g.ellipse(ash.x, ash.y, (2 + grain(prop.variant, i + 59) * 6) * scale, 2.3 * scale).fill({
        color: 0xa78168,
        alpha: 0.28,
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = i * 10 - 30;
      const edge = grain(prop.variant, i + 36) * 14;
      color([x, -18, x + 8, -22 + edge, x + 11, 12, x + 4, 18, x - 2, 9], 0x3c2422);
      color([x + 2, -15, x + 6, -17 + edge, x + 8, 11, x + 4, 13], i % 2 ? 0x8a563b : 0x734733);
    }
    color([-37, -14, 36, -18, 35, -13, -38, -9], 0xbd7850);
    color([-34, 6, 28, 4, 26, 9, -34, 11], 0x4c2e27);
    const hub = point(42, 12);
    const wheel = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return point(42 + Math.cos(a) * 18, 12 + Math.sin(a) * 15);
    });
    g.poly(wheel)
      .fill(0x482927)
      .stroke({ color: 0xa37158, width: 3 * scale });
    for (const rim of wheel.filter((_, index) => index % 2 === 0)) {
      g.moveTo(hub.x, hub.y)
        .lineTo(rim.x, rim.y)
        .stroke({ color: 0x96715a, width: 2 * scale });
    }
    g.circle(hub.x, hub.y, 3 * scale).fill(0xcd9a70);
    const buckle = point(-42, 13);
    g.ellipse(buckle.x, buckle.y, 5 * scale, 3 * scale).fill(0xc7a168);
    return;
  }

  if (prop.kind === 'vault') {
    // Worn roost foundation and staggered inlays, with wide breaches in the masonry.
    color([-68, -32, -38, -53, 26, -52, 64, -32, 71, 17, 46, 49, -32, 47, -68, 22], 0x211921);
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const v = grain(prop.variant, 13 * row + col);
        if (v < 0.14) continue;
        const x = col * 22 + (row % 2) * 6,
          y = row * 16;
        color(
          [x - 10, y - 6, x + 9, y - 7, x + 12, y + 3, x + 7, y + 7, x - 11, y + 6],
          v > 0.66 ? 0x544048 : v > 0.4 ? 0x493740 : 0x3c2c35,
        );
      }
    }
    const inlay = [point(-57, -26), point(-25, -39), point(35, -37), point(56, -23)];
    g.moveTo(inlay[0].x, inlay[0].y)
      .lineTo(inlay[1].x, inlay[1].y)
      .lineTo(inlay[2].x, inlay[2].y)
      .lineTo(inlay[3].x, inlay[3].y)
      .stroke({ color: 0xb37c3a, width: Math.max(1, scale * 2), alpha: 0.63 });
    const sigil = [point(0, -13), point(14, -1), point(0, 13), point(-14, -1)];
    g.poly(sigil).stroke({ color: 0xba8042, width: Math.max(1, 2 * scale), alpha: 0.53 });
    return;
  }
  if (prop.kind === 'coins') {
    const { x, y } = center;
    g.ellipse(x, y, 35 * scale, 19 * scale).fill({ color: 0x2a1c26, alpha: 0.63 });
    for (let i = 0; i < 43; i++) {
      const a = i * 2.399963;
      const r = (0.25 + 0.75 * grain(prop.variant, i)) * Math.sqrt(i / 43);
      const coin = point(Math.cos(a) * r * 40, Math.sin(a) * r * 23, 4 + 4 * (1 - r));
      const size = (3.2 + grain(prop.variant, i + 87) * 2.3) * scale;
      const tone = i % 7 === 0 ? 0xffd37c : i % 3 === 0 ? 0xdc9c47 : 0xa56b30;
      g.ellipse(coin.x, coin.y + 1.8 * scale, size, size * 0.63).fill(0x624025);
      g.ellipse(coin.x, coin.y, size, size * 0.63).fill(tone);
      if (i % 4 === 0)
        g.ellipse(coin.x, coin.y, size * 0.65, size * 0.37).stroke({
          color: 0x704722,
          width: Math.max(0.7, scale),
        });
    }
    const at = point(7, 1, 11);
    g.poly([
      at.x - 8 * scale,
      at.y,
      at.x,
      at.y - 7 * scale,
      at.x + 9 * scale,
      at.y,
      at.x + 3 * scale,
      at.y + 8 * scale,
    ]).fill({ color: prop.variant % 2 ? 0x47b4b2 : 0xb44d74 });
    g.moveTo(at.x - 6 * scale, at.y)
      .lineTo(at.x, at.y - 5 * scale)
      .lineTo(at.x + 6 * scale, at.y)
      .stroke({
        color: 0xffe4ad,
        width: 1.4 * scale,
        alpha: 0.6 + 0.35 * Math.sin(time * 1.7 + prop.variant),
      });
    return;
  }

  const { x, y } = center;
  const u = (value: number) => x + value * scale;
  const v = (value: number) => y + value * scale;
  g.ellipse(x, y, 20 * scale, 9 * scale).fill({ color: 0x1d1420, alpha: 0.68 });
  if (prop.state === 'sealed') {
    g.moveTo(u(-10), v(-32))
      .quadraticCurveTo(u(-10), v(-26), u(-18), v(-23))
      .quadraticCurveTo(u(-26), v(-6), u(-13), v(3))
      .quadraticCurveTo(u(0), v(8), u(14), v(2))
      .quadraticCurveTo(u(25), v(-11), u(15), v(-24))
      .quadraticCurveTo(u(9), v(-28), u(9), v(-32))
      .closePath()
      .fill(0x773d38);
    g.moveTo(u(-13), v(-23))
      .quadraticCurveTo(u(-22), v(-11), u(-12), v(-1))
      .quadraticCurveTo(u(-3), v(4), u(2), v(2))
      .quadraticCurveTo(u(-9), v(-8), u(-4), v(-26))
      .closePath()
      .fill(0xca7456);
    g.ellipse(x, v(-33), 11 * scale, 5 * scale)
      .fill(0x4c292b)
      .stroke({ color: 0xdd9560, width: Math.max(1, 2 * scale) });
    g.moveTo(u(-16), v(-18))
      .quadraticCurveTo(x, v(-9), u(16), v(-17))
      .stroke({ color: 0xf4b76e, width: Math.max(1, scale * 2.2), alpha: 0.88 });
    return;
  }

  for (let i = 0; i < 6; i++) {
    const a = i * 2.399963;
    const piece = point(Math.cos(a) * (10 + i * 3), Math.sin(a) * (9 + i * 1.8));
    g.poly([
      piece.x - 5 * scale,
      piece.y,
      piece.x + 2 * scale,
      piece.y - 6 * scale,
      piece.x + 6 * scale,
      piece.y + 2 * scale,
    ]).fill(i % 2 ? 0xae634a : 0x713e38);
  }
  if (prop.state !== 'open') return;
  const float = Math.sin(time * 4 + prop.id) * 2;
  g.ellipse(x, v(-12 + float), 13 * scale, 15 * scale).fill({ color: 0x8bdbb4, alpha: 0.17 });
  g.roundRect(u(-5), v(-24 + float), 10 * scale, 16 * scale, 3 * scale)
    .fill(0x8bdcbb)
    .stroke({ color: 0xd0ffe0, width: Math.max(1, scale * 1.2) });
  g.roundRect(u(-3), v(-25 + float), 6 * scale, 4 * scale, scale).fill(0xa3744c);
  g.moveTo(u(-2.7), v(-19 + float))
    .lineTo(u(-2.7), v(-13 + float))
    .stroke({ color: 0xf5ffcf, width: Math.max(1, scale * 1.2) });
}
