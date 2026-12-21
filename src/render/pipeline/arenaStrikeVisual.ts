import { getMonster } from '../../engine/content/monsters';
import { Matrix, type Graphics, type Texture } from 'pixi.js';
import type { ArenaStrikeMark, Vec2 } from '../../engine/core/types';

export type ArenaStrikeArt = Partial<
  Record<'rift-crystal' | 'rift-tear' | 'fracture-bed' | 'rift-scour' | 'molten-crust', Texture>
>;

export function drawArenaStrike(
  g: Graphics,
  mark: ArenaStrikeMark,
  at: Vec2,
  scale: number,
  progress: number,
  stage: 'warning' | 'impact' | 'rubble',
  art: ArenaStrikeArt = {},
) {
  const points = mark.contour.map((p) => ({ x: at.x + p.x * scale, y: at.y + p.y * scale }));
  if (mark.kind === 'vent' || mark.kind === 'burrow') {
    drawEmergingGround(g, mark, points, at, scale, progress, stage === 'warning', art);
    return;
  }
  const stone = mark.kind === 'collapse' || mark.kind === 'aftershock';
  const followup = mark.kind === 'aftershock' || mark.kind === 'riftwake';
  const remaining = 1 - progress;
  const rubble = stage === 'rubble';
  const warning = stage === 'warning';
  const alpha = warning ? 0.14 + progress * 0.33 : rubble ? 0.95 * remaining : 0.28 * remaining;
  const tint = stone ? 0xbd8251 : 0xbc7cff;
  g.poly(points).fill({ color: rubble ? 0x382b2e : stone ? 0x935431 : 0x6945a7, alpha });

  if (stone && art['fracture-bed']) {
    const matrix = new Matrix(0.85, 0, 0, 0.85, 0.06, 0.05);
    g.poly(points).fill({
      texture: art['fracture-bed'],
      matrix,
      alpha: rubble ? remaining * 0.96 : alpha,
    });
  }
  if (!stone && art['rift-scour']) {
    const drift = new Matrix(1.13, 0, 0, 1.16, progress * 0.09, -0.06);
    g.poly(points).fill({
      texture: art['rift-scour'],
      matrix: drift,
      alpha: warning ? 0.53 + 0.44 * progress : 0.81 * remaining,
    });
  }
  if (followup) {
    const direction = mark.kind === 'aftershock' ? progress : 1 - progress;
    if (mark.kind === 'riftwake' && art['rift-tear']) {
      const span = (122 + 60 * direction) * scale;
      g.texture(
        art['rift-tear'],
        0xccccff,
        at.x - span * 0.5,
        at.y - span * 0.17,
        span,
        span * 0.46,
      );
    }
    for (let i = 0; i < 26; i++) {
      const edge = points[i % points.length];
      const adjacent = points[(i + 1) % points.length];
      const f = (i * 0.618) % 1;
      const posX = edge.x + (adjacent.x - edge.x) * f;
      const posY = edge.y + (adjacent.y - edge.y) * f;
      const t = 0.12 + 0.86 * ((direction + i * 0.127) % 1);
      const x = at.x + (posX - at.x) * t;
      const y = at.y + (posY - at.y) * t;
      const a = (1.4 + (i % 4)) * scale;
      g.ellipse(x, y - a, a * 1.7, a).fill({
        color: stone ? 0xe2b091 : 0xd4b6ff,
        alpha: 0.66 * remaining,
      });
    }
    return;
  }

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
      g.poly(chip).fill({
        color: i % 3 ? 0x9a806e : 0x70606a,
        alpha: stoneAlpha,
        ...(art['fracture-bed'] ? { texture: art['fracture-bed'] } : {}),
      });
      g.moveTo(chip[0].x, chip[0].y)
        .lineTo(chip[1].x, chip[1].y)
        .lineTo(chip[2].x, chip[2].y)
        .stroke({ color: 0xd7ba96, width: scale * 1.2, alpha: stoneAlpha * 0.76 });
      continue;
    }
    if (warning && !stone && art['rift-scour'] && i % 4 !== 0) continue;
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
  // Each shard leaves a sky tear, accelerates, and reaches its own point within the mark.
  const open = Math.sin(Math.PI * Math.min(1, progress / 0.72));
  const fall = Math.max(0, (progress - 0.17) / 0.83) ** 2;
  const tear = art['rift-tear'];
  const crystal = art['rift-crystal'];
  if (tear && open > 0.02)
    g.texture(
      tear,
      0xffffff,
      at.x - 180 * scale,
      at.y - 235 * scale,
      164 * scale,
      (24 + 51 * open) * scale,
    );
  for (let i = 0; i < 3; i++) {
    const edge = points[(i * 2) % points.length];
    const size = (i === 0 ? 136 : 87 - i * 8) * scale;
    const x = at.x + (edge.x - at.x) * (i === 0 ? 0.15 : 0.49) - (1 - fall) * (96 + i * 12) * scale;
    const y = at.y + (edge.y - at.y) * 0.45 - (1 - fall) * (184 + i * 13) * scale;
    if (progress < 0.12 + i * 0.1) continue;
    if (tear && fall > 0.035)
      g.save()
        .translateTransform(x - size * 0.15, y - size * 0.32)
        .rotateTransform(1.02)
        .texture(tear, 0xa081ff, -size * 1.32, -size * 0.2, size * 1.43, size * 0.42)
        .restore();
    if (crystal) g.texture(crystal, 0xffffff, x - size * 0.71, y - size * 1.27, size, size * 1.43);
    else g.ellipse(x, y, 5 * scale, 9 * scale).fill({ color: 0xd2a7ff, alpha: 0.8 });
  }
}

/** Heat climbs through long fractures; swarm mouths shed dirt around a local opening. */
function drawEmergingGround(
  g: Graphics,
  mark: ArenaStrikeMark,
  points: Vec2[],
  at: Vec2,
  scale: number,
  progress: number,
  warning: boolean,
  art: ArenaStrikeArt,
): void {
  const vent = mark.kind === 'vent';
  const brute = mark.emergence?.role === 'brute';
  const brood = mark.emergence?.appearance === 'hatchling';
  const echo = mark.emergence?.echoOf;
  const color = echo
    ? getMonster(echo).color
    : vent
      ? 0xff9860
      : brute
        ? 0xefbe72
        : brood
          ? 0xe77952
          : 0xacd5a6;
  const alpha = warning ? 0.37 + 0.44 * progress : 0.84 * (1 - progress);
  g.poly(points).fill({ color: vent ? 0x62342f : 0x292927, alpha });
  const texture = vent ? art['molten-crust'] : art['fracture-bed'];
  if (texture)
    g.poly(points).fill({
      texture,
      matrix: new Matrix(1.14, 0, 0, 1.24, progress * 0.18 - 0.08, -0.12),
      color: vent ? 0xff9872 : brute ? 0xf7c496 : brood ? 0xf3a673 : 0xb8d1a3,
      alpha: alpha * (warning ? 0.48 + progress * 0.5 : 0.9),
    });
  if (!vent) {
    // A dark mouth opens inward while the rim sheds grit upward.
    const spread = warning ? 0.32 + progress * 0.36 : 0.68 * (1 - progress);
    g.poly(
      points.map(({ x, y }) => ({
        x: at.x + (x - at.x) * spread,
        y: at.y + (y - at.y) * spread,
      })),
    ).fill({ color: 0x151219, alpha: alpha * 0.97 });
  }
  for (let i = 0; i < 28; i++) {
    const edge = points[i % points.length];
    const next = points[(i + 1) % points.length];
    const fraction = (i * 0.618) % 1;
    const phase = (progress * (vent ? 1.65 : 1.15) + i * 0.381) % 1;
    const x = at.x + (edge.x + (next.x - edge.x) * fraction - at.x) * (0.38 + phase * 0.6);
    const y = at.y + (edge.y + (next.y - edge.y) * fraction - at.y) * (0.38 + phase * 0.6);
    const loft = Math.sin(Math.PI * phase) * ((warning ? 6 : 30) + (i % 5) * 3) * scale;
    const size = (1.3 + (i % 4)) * scale;
    g.ellipse(x, y - loft, size, size * 0.68).fill({
      color: i % 3 ? color : 0xffe0b5,
      alpha: alpha * (0.23 + phase * 0.68),
    });
  }
}
