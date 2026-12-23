import { Matrix, type Graphics, type Texture } from 'pixi.js';
import type { HoardFrontView, TerrainView, Vec2 } from '../../engine/core/types';

type Flow = NonNullable<TerrainView['dragonFlow']>;

function currentMatrix(texture: Texture, at: Vec2, angle: number, scale: number, shift: number) {
  return new Matrix()
    .scale((174 * scale) / texture.source.width, (93 * scale) / texture.source.height)
    .rotate(angle)
    .translate(at.x + Math.cos(angle) * shift * scale, at.y + Math.sin(angle) * shift * scale);
}

export function drawHoardLava(
  g: Graphics,
  flow: Flow,
  contour: Vec2[],
  at: Vec2,
  scale: number,
  time: number,
  crust?: Texture,
  current?: Texture,
  warning = 0,
) {
  const dx = Math.cos(flow.angle);
  const dy = Math.sin(flow.angle);
  const point = (along: number, side: number, lift = 0) => ({
    x: at.x + (dx * along - dy * side) * scale,
    y: at.y + (dy * along + dx * side - lift) * scale,
  });
  const polygon = contour.map(({ x, y }) => ({ x: at.x + x * scale, y: at.y + y * scale }));
  const width = Math.hypot(contour[0].x, contour[0].y) / 0.61;
  const cool = flow.cooling ?? 0;
  const erosion = Math.max(0, (cool - 0.28) / 0.72);
  const liquid = flow.cooling == null && !warning;
  if (flow.spillLength != null) {
    const end = point(flow.spillLength, 0);
    g.ellipse(end.x, end.y, 25 * scale, 14 * scale).fill({
      color: 0x352120,
      alpha: 0.8 * (1 - erosion),
    });
    if (crust)
      g.ellipse(end.x, end.y, 24 * scale, 13 * scale).fill({
        texture: crust,
        color: 0xca714c,
        alpha: 0.8 * (1 - erosion),
      });
  }

  if (warning || liquid) {
    g.poly(polygon).fill({
      color: warning ? 0x381f1c : 0x9e361d,
      alpha: warning ? 0.24 + 0.25 * warning : 0.96,
    });
    if (current)
      g.poly(polygon).fill({
        texture: current,
        textureSpace: 'global',
        matrix: currentMatrix(current, at, flow.angle, scale, (time * (warning ? 34 : 152)) % 174),
        color: warning ? 0x7d4f47 : 0xffffff,
        alpha: warning ? 0.32 + warning * 0.18 : 1,
      });

    // Crosswise rolls appear just behind the advancing head; the settled
    // channel keeps moving internally but has no wave crest.
    if (flow.rising) {
      const tip = point(flow.length - 4, 0);
      const prior = point(Math.max(0, flow.length - 24), 0);
      const size = width * scale * Math.min(1, flow.length / 38);
      g.save().setTransform(dx, dy, -dy, dx, tip.x, tip.y);
      g.ellipse(-7 * scale, 0, 10 * scale, size * 0.55).fill({ color: 0xffad3a, alpha: 0.84 });
      g.ellipse(-4 * scale, 0, 4 * scale, size * 0.41).fill({ color: 0xffe2a2, alpha: 0.95 });
      g.restore();
      g.ellipse(prior.x, prior.y - 6 * scale, 13 * scale, 5 * scale).fill({
        color: 0xffd575,
        alpha: 0.38,
      });
      const rise = Math.min(1, flow.length / 50);
      const mouth = point(9, 0);
      g.ellipse(mouth.x, mouth.y - 9 * scale * rise, 13 * scale, (4 + 7 * rise) * scale).fill({
        color: 0xff9f47,
        alpha: 0.66 * rise,
      });
    }
  }

  if (!warning && !liquid && cool < 0.72) {
    const bedAlpha = 0.8 * (1 - cool / 0.72) ** 2;
    g.poly(polygon).fill({ color: 0x482529, alpha: bedAlpha });
    if (current)
      g.poly(polygon).fill({
        texture: current,
        textureSpace: 'global',
        matrix: currentMatrix(current, at, flow.angle, scale, 0),
        color: 0xa15d50,
        alpha: bedAlpha,
      });
  }

  const pieces = Math.min(31, 2 + Math.floor(flow.length / 22));
  for (let i = 0; i < pieces; i++) {
    const variant = (i * 0.618034) % 1;
    const fraction = (i + 0.5) / pieces;
    const motion = (fraction + (time * 110) / Math.max(38, flow.length)) % 1;
    const part = liquid ? motion : fraction;
    const footing = point(flow.length * part, Math.sin(i * 4.1) * width * (liquid ? 0.46 : 0.68));
    if (!warning && !liquid) {
      const integrity = Math.max(0, 1 - erosion / (0.2 + 0.79 * variant));
      if (integrity <= 0) continue;
      const r =
        Math.min(32, flow.length / 5) * scale * (0.65 + 0.36 * variant) * (0.48 + integrity * 0.52);
      const { x, y } = footing;
      const rock = [
        { x: x - r, y: y + 2 * scale },
        { x: x - r * 0.55, y: y - r * 0.47 },
        { x: x + r * 0.48, y: y - r * 0.54 },
        { x: x + r, y: y + r * 0.21 },
        { x: x + r * 0.42, y: y + r * 0.57 },
        { x: x - r * 0.64, y: y + r * 0.48 },
      ];
      const ember = Math.max(0, 1 - cool * 1.46 - variant * 0.18);
      g.poly(rock).fill({ color: 0x71524e, alpha: integrity * 0.97 });
      if (crust)
        g.poly(rock).fill({
          texture: crust,
          color: ember > 0.34 ? 0xffa071 : 0x997a78,
          alpha: integrity * 0.94,
        });
      g.ellipse(x - r * 0.1, y + r * 0.18, r * 0.56, Math.max(0.8, r * 0.09)).fill({
        color: 0xf88234,
        alpha: ember * integrity * 0.9,
      });
      const ash = point(
        flow.length * part + erosion * 12,
        Math.sin(i * 4.1) * width * 0.46,
        erosion * 18,
      );
      g.ellipse(ash.x, ash.y, 3 * scale * integrity, 1.6 * scale).fill({
        color: 0x9f8378,
        alpha: erosion * integrity * 0.8,
      });
      continue;
    }

    const pulse = (time * (warning ? 0.68 : 1.23) + variant) % 1;
    const lift = (4 + pulse * (warning ? 15 : 34)) * scale;
    const opacity = Math.sin(pulse * Math.PI) ** 2 * (liquid ? Math.sin(motion * Math.PI) : 0.65);
    g.ellipse(
      footing.x,
      footing.y - lift,
      (1.6 + variant * 1.7) * scale,
      (1 + variant) * scale,
    ).fill({ color: warning ? 0xe6b18d : 0xffc572, alpha: opacity });
  }
}

export function drawHoardFront(
  g: Graphics,
  front: HoardFrontView,
  at: Vec2,
  scale: number,
  time: number,
  crust?: Texture,
  current?: Texture,
) {
  if (front.phase !== 'warning') return;
  drawHoardLava(
    g,
    {
      ...front,
      spillLength: front.spill ? front.length : undefined,
    },
    front.contour,
    at,
    scale,
    time,
    crust,
    current,
    0.05 + front.age / 3,
  );
}
