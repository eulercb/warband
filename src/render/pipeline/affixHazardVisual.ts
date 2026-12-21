import { Matrix, type Graphics } from 'pixi.js';
import type { Vec2, ZoneView } from '../../engine/core/types';
import type { ArenaStrikeArt } from './arenaStrikeVisual';

export function drawAffixHazard(
  g: Graphics,
  zone: ZoneView,
  at: Vec2,
  scale: number,
  time: number,
  art: ArenaStrikeArt,
): void {
  const molten = zone.affixHazard === 'molten';
  const arming = (zone.armRemaining ?? 0) > 0;
  const age = zone.duration - zone.remaining;
  const fade = Math.min(1, 0.55 + zone.remaining / 0.85);
  const charge = arming ? 1 - zone.armRemaining! / zone.armTotal! : 1;
  const radius = zone.radius * scale;
  const heat = molten ? 0xff7b24 : 0xffcf70;
  const { x, y } = at;

  const edge = zone.contour!.map((p) => ({ x: x + p.x * scale, y: y + p.y * scale }));
  const inset = (factor: number) =>
    edge.map((p) => ({ x: x + (p.x - x) * factor, y: y + (p.y - y) * factor }));
  const bed = art[molten ? 'molten-crust' : 'fracture-bed'];
  g.poly(edge).fill({ color: molten ? 0x8b3714 : 0x563a2f, alpha: fade * 0.88 });
  if (!molten) g.poly(inset(0.84)).fill({ color: 0x2c1916, alpha: fade * 0.86 });
  if (bed) {
    g.poly(edge).fill({
      texture: bed,
      color: molten ? 0xffffff : 0x9b735a,
      matrix: new Matrix(1.05, 0, 0, 1.05, Math.sin(time * 0.8 + zone.id) * 0.035, 0),
      alpha: fade * (arming ? 0.35 + charge * 0.36 : 0.9),
    });
  }
  if (!molten) {
    // Broken, sunlit shelves on the lip with a dark floor below them.
    for (let i = 0; i < edge.length; i += 2) {
      const p = edge[i];
      const next = edge[(i + 1) % edge.length];
      const width = 0.68 + 0.24 * Math.sin(i * 3.17 + zone.id) ** 2;
      g.poly([
        p,
        next,
        { x: x + (next.x - x) * (width + 0.06), y: y + (next.y - y) * (width + 0.06) },
        { x: x + (p.x - x) * width, y: y + (p.y - y) * width },
      ]).fill({ color: i % 4 ? 0x996848 : 0xc58c65, alpha: fade * 0.42 });
    }
  }
  g.poly(edge).fill({
    color: heat,
    alpha: fade * (arming ? 0.08 + charge * 0.13 : 0.08),
  });

  for (let i = 0; i < (molten ? 14 : 9); i++) {
    const p = edge[(i * 7) % edge.length];
    const direction = Math.atan2(p.y - y, p.x - x);
    const spread = 0.23 + ((i * 37) % 55) / 100;
    const ventX = x + (p.x - x) * spread;
    const ventY = y + (p.y - y) * spread;
    const phase = (time * (molten ? 0.82 : 0.63) + i * 0.381) % 1;
    const pulse = fade * (1 - phase);
    if (arming) {
      const reach = Math.hypot(p.x - ventX, p.y - ventY) * (0.32 + charge * 0.62);
      g.moveTo(ventX, ventY)
        .lineTo(
          ventX + Math.cos(direction + 0.24) * reach * 0.45,
          ventY + Math.sin(direction + 0.24) * reach * 0.45,
        )
        .lineTo(ventX + Math.cos(direction) * reach, ventY + Math.sin(direction) * reach)
        .stroke({ color: heat, width: Math.max(1, 2.6 * scale), alpha: 0.28 + charge * 0.6 });
      continue;
    }

    const eruption = molten ? 0.16 : 0.33 + Math.max(0, 1 - age / 0.4) * 0.45;
    const rise = phase * radius * eruption;
    const drift = Math.cos(direction) * rise * 0.32;
    g.circle(ventX + drift, ventY - rise, Math.max(0.9, scale * (2.6 - phase))).fill({
      color: i % 3 === 0 ? 0xfff1bb : heat,
      alpha: pulse * 0.92,
    });
  }
}
