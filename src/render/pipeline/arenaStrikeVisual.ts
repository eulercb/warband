import type { Graphics } from 'pixi.js';
import type { ArenaStrikeMark, Vec2 } from '../../engine/core/types';

export function drawArenaStrike(
  g: Graphics,
  mark: ArenaStrikeMark,
  at: Vec2,
  scale: number,
  progress: number,
  stage: 'warning' | 'impact' | 'rubble',
) {
  const points = mark.contour.map((p) => ({ x: at.x + p.x * scale, y: at.y + p.y * scale }));
  const stone = mark.kind === 'collapse';
  const remaining = 1 - progress;
  const rubble = stage === 'rubble';
  const warning = stage === 'warning';
  const alpha = warning ? 0.14 + progress * 0.33 : rubble ? 0.95 * remaining : 0.28 * remaining;
  const tint = stone ? 0xbd8251 : 0xbc7cff;
  g.poly(points).fill({ color: rubble ? 0x382b2e : stone ? 0x935431 : 0x6945a7, alpha });

  for (let i = 0; i < 34; i++) {
    const edge = points[i % points.length];
    const edgeNext = points[(i + 1) % points.length];
    const along = (i * 0.61803) % 1;
    const inset = 0.2 + 0.76 * ((i * 0.8291) % 1);
    const x = at.x + (edge.x + (edgeNext.x - edge.x) * along - at.x) * inset;
    const y = at.y + (edge.y + (edgeNext.y - edge.y) * along - at.y) * inset;
    const grain = (i * 0.3827) % 1;
    if (stone && (rubble || !warning)) {
      const loft = rubble ? 0 : Math.sin(Math.PI * progress) * (9 + (i % 5) * 8) * scale;
      const size = (4 + (i % 7) * 2.1) * scale;
      const stoneAlpha = rubble ? remaining : remaining * 0.94;
      g.ellipse(x + size * 0.2, y + 2 * scale, size, size * 0.48).fill({
        color: 0x221b23,
        alpha: stoneAlpha * 0.68,
      });
      const chip = [
        { x: x - size, y: y - loft },
        { x: x - size * 0.55, y: y - loft - size * 0.63 },
        { x: x + size * 0.4, y: y - loft - size * 0.57 },
        { x: x + size, y: y - loft + size * 0.12 },
        { x: x + size * 0.28, y: y - loft + size * 0.49 },
      ];
      g.poly(chip).fill({ color: i % 3 ? 0x9a806e : 0x70606a, alpha: stoneAlpha });
      g.moveTo(chip[0].x, chip[0].y)
        .lineTo(chip[1].x, chip[1].y)
        .lineTo(chip[2].x, chip[2].y)
        .stroke({ color: 0xd7ba96, width: scale * 1.2, alpha: stoneAlpha * 0.76 });
      continue;
    }
    if (stone || warning) {
      const next = points[(i + 4) % points.length];
      const tipX = x + (next.x - x) * 0.32;
      const tipY = y + (next.y - y) * 0.32;
      const heat = 0.2 + progress * (0.42 + grain * 0.25);
      const a = (3 + 4 * grain) * scale;
      g.moveTo(x, y)
        .lineTo((x + tipX) / 2 + a, (y + tipY) / 2 - a)
        .lineTo(tipX, tipY)
        .stroke({
          color: stone ? 0x30202a : 0xb57afa,
          width: (stone ? 2.8 : 1.5) * scale,
          alpha: heat,
        });
    } else {
      const loft = Math.sin(Math.PI * progress) * (10 + 37 * grain) * scale;
      g.moveTo(x, y)
        .lineTo(x + (i % 2 ? 9 : -9) * scale, y - loft)
        .stroke({
          color: tint,
          width: 2 + scale * grain * 2.8,
          alpha: remaining * 0.72,
          cap: 'round',
        });
    }
  }
  if (stone || !warning) return;
  // Shards start high and accelerate into the marked ground at the host's impact time.
  const fall = progress * progress;
  for (let i = 0; i < 5; i++) {
    const edge = points[i % points.length];
    const size = (8 + (i % 3) * 3) * scale;
    const x = at.x + (edge.x - at.x) * 0.52 - (1 - fall) * (49 + i * 8) * scale;
    const y = at.y + (edge.y - at.y) * 0.52 - (1 - fall) * (165 + i * 13) * scale;
    g.moveTo(x - size * 2, y - size * 4)
      .lineTo(x, y)
      .stroke({ color: 0x8d55ff, width: size * 0.86, alpha: 0.44, cap: 'round' });
    g.poly([
      x - size,
      y - size,
      x + size * 0.25,
      y - size * 0.95,
      x + size * 0.38,
      y + size * 0.93,
      x - size * 0.47,
      y + size * 0.25,
    ]).fill(0xa06ceb);
    g.poly([
      x - size,
      y - size,
      x + size * 0.25,
      y - size * 0.95,
      x + size * 0.38,
      y + size * 0.93,
    ]).fill(0xe9baff);
  }
}
