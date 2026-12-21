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

  // The material breaks up near the edge; the full footprint remains legible.
  const edge: Vec2[] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const scallop = 0.94 + 0.06 * Math.sin(i * 9.478 + zone.id);
    edge.push({ x: x + Math.cos(a) * radius * scallop, y: y + Math.sin(a) * radius * scallop });
  }
  const bed = art[molten ? 'molten-crust' : 'fracture-bed'];
  g.poly(edge).fill({ color: molten ? 0x8b3714 : 0x513a2e, alpha: fade * 0.88 });
  if (bed) {
    g.poly(edge).fill({
      texture: bed,
      color: molten ? 0xffffff : 0x90745e,
      matrix: new Matrix(1.05, 0, 0, 1.05, Math.sin(time * 0.8 + zone.id) * 0.035, 0),
      alpha: fade * (arming ? 0.35 + charge * 0.36 : 0.9),
    });
  }
  g.circle(x, y, radius).fill({
    color: heat,
    alpha: fade * (arming ? 0.08 + charge * 0.13 : 0.08),
  });

  for (let i = 0; i < (molten ? 14 : 9); i++) {
    const direction = i * 2.39996 + zone.id * 0.83;
    const spread = 0.27 + ((i * 37) % 61) / 100;
    const ventX = x + Math.cos(direction) * radius * spread;
    const ventY = y + Math.sin(direction) * radius * spread;
    const phase = (time * (molten ? 0.82 : 0.63) + i * 0.381) % 1;
    const pulse = fade * (1 - phase);
    if (arming) {
      const reach = radius * (0.07 + charge * 0.16);
      g.moveTo(ventX, ventY)
        .lineTo(ventX - Math.sin(direction) * reach * 0.45, ventY + reach * 0.5)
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
