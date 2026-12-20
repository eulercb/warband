import type { Graphics } from 'pixi.js';
import type { DragonSluice, Vec2 } from '../../engine/core/types';
import { sub } from '../../engine/core/torus';
import { SLUICE_DRAIN_TIME } from '../../engine/world/dragonSluice';

export function drawSluiceChannel(g: Graphics, sluice: DragonSluice, at: Vec2, scale: number) {
  const delta = sub(sluice.pos, sluice.bed);
  const length = Math.hypot(delta.x, delta.y);
  const dx = delta.x / length;
  const dy = delta.y / length;
  const point = (along: number, across: number) => ({
    x: at.x + (dx * along - dy * across) * scale,
    y: at.y + (dy * along + dx * across) * scale,
  });
  g.poly([point(0, -16), point(length - 6, -11), point(length - 6, 11), point(0, 16)]).fill(
    0x20181f,
  );
  for (const side of [-1, 1]) {
    for (let along = 10; along < length - 16; along += 18) {
      const taper = 15 - (along / length) * 5;
      g.poly([
        point(along - 8, side * (taper + 2)),
        point(along + 7, side * (taper + 2)),
        point(along + 6, side * (taper + 7)),
        point(along - 5, side * (taper + 8)),
      ]).fill((along - 10) % 36 === 0 ? 0x5a4246 : 0x4c373e);
    }
  }
}

export function drawSluiceBed(g: Graphics, sluice: DragonSluice, at: Vec2, scale: number) {
  if (sluice.remaining !== 0) return;
  g.poly(sluice.contour.map(({ x, y }) => ({ x: at.x + x * scale, y: at.y + y * scale }))).fill(
    0x2b2226,
  );
  // Uneven, scorched slab faces sunk into the newly exposed crossing.
  const dx = Math.cos(sluice.angle),
    dy = Math.sin(sluice.angle);
  const point = (along: number, across: number) => ({
    x: at.x + (along * dx - across * dy) * scale,
    y: at.y + (along * dy + across * dx) * scale,
  });
  for (let i = -3; i <= 3; i++) {
    const x = i * 20;
    const y = Math.sin(i * 3.3) * 4;
    const ends = [
      point(x - 10, y - 13),
      point(x + 7, y - 15),
      point(x + 10, y - 7),
      point(x + 8, y + 13),
      point(x - 9, y + 16),
    ];
    g.poly(ends).fill(i % 2 ? 0x655152 : 0x53444a);
    g.moveTo(ends[0].x, ends[0].y)
      .lineTo(ends[1].x, ends[1].y)
      .lineTo(ends[2].x, ends[2].y)
      .stroke({ width: Math.max(1, scale * 1.2), color: 0x907573, alpha: 0.68 });
  }
}

export function drawDragonSluice(
  g: Graphics,
  sluice: DragonSluice,
  at: Vec2,
  scale: number,
  seconds: number,
) {
  const dx = Math.cos(sluice.angle),
    dy = Math.sin(sluice.angle);
  const p = (along: number, across: number, lift = 0) => ({
    x: at.x + (along * dx - across * dy) * scale,
    y: at.y + (along * dy + across * dx - lift) * scale,
  });
  const elapsed = sluice.remaining === null ? 0 : 1 - sluice.remaining / SLUICE_DRAIN_TIME;
  const base = [p(-29, -21), p(25, -22), p(35, -10), p(35, 15), p(17, 24), p(-28, 21)];
  g.poly(base).fill(0x271b23);
  g.poly([
    p(-28, -19, 6),
    p(26, -20, 6),
    p(33, -8, 6),
    p(31, 13, 6),
    p(17, 22, 6),
    p(-27, 19, 6),
  ]).fill(0x625058);
  g.poly([p(-28, -8, 7), p(17, -10, 7), p(25, 0, 7), p(17, 10, 7), p(-28, 8, 7)]).fill(0x18141c);
  // The shutter lifts and stays raised, exposing the masonry throat.
  const lift = 8 + 22 * elapsed;
  for (const side of [-1, 1]) {
    const foot = p(-7, side * 14, 7);
    const top = p(-7, side * 14, 31);
    g.moveTo(foot.x, foot.y)
      .lineTo(top.x, top.y)
      .stroke({ color: 0x35242b, width: 8 * scale });
    g.moveTo(foot.x, foot.y)
      .lineTo(top.x, top.y)
      .stroke({ color: 0x89674e, width: 4 * scale });
  }
  const plate = [p(-7, -15, lift), p(-7, 15, lift), p(-7, 12, lift + 13), p(-7, -12, lift + 13)];
  g.poly(plate).fill(0x986340).stroke({ width: scale, color: 0xf2be76 });
  for (let i = 0; i < 6; i++) {
    const chain = p(13 - i * 3.7, 1, 12 + i * (3 + 2.5 * elapsed));
    g.ellipse(chain.x, chain.y, 3.2 * scale, 2 * scale).stroke({
      color: i % 2 ? 0xd9ad81 : 0xac825e,
      width: 1.4 * scale,
    });
  }
  const latch = p(14, 0, 13);
  g.roundRect(latch.x - 6 * scale, latch.y - 4 * scale, 12 * scale, 8 * scale, 2 * scale).fill(
    sluice.remaining === null ? 0xdfa34c : 0x56454c,
  );
  if (sluice.remaining === null) {
    const pulse = 0.5 + 0.3 * Math.sin(seconds * 5);
    g.ellipse(latch.x, latch.y, 10 * scale, 7 * scale).fill({
      color: 0xffd483,
      alpha: pulse * 0.22,
    });
    return;
  }
  if (sluice.remaining <= 0) return;
  // Strands of hot slag converge into the throat and disappear under the raised shutter.
  const delta = sub(sluice.bed, sluice.pos);
  const reach = Math.hypot(delta.x, delta.y);
  for (let i = 0; i < 17; i++) {
    const phase = (elapsed * 2.1 + i * 0.618) % 1;
    const behind = (1 - phase) * reach * 0.9 + 14;
    const spread = Math.sin(i * 2.4) * (6 + behind * 0.2);
    const start = p(-behind, spread, 2);
    const end = p(-Math.max(9, behind - 10 - phase * 19), spread * 0.65, 3);
    g.moveTo(start.x, start.y)
      .quadraticCurveTo((start.x + end.x) / 2, (start.y + end.y) / 2 - 4 * scale, end.x, end.y)
      .stroke({
        color: i % 3 === 0 ? 0xffdd8b : 0xff7536,
        alpha: (1 - elapsed) * (0.4 + phase * 0.5),
        width: (1.3 + phase * 3) * scale,
      });
  }
}
