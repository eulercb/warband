import type { Graphics } from 'pixi.js';
import type { DragonSluice, Vec2 } from '../../engine/core/types';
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
  const open = sluice.status === 'draining' || sluice.status === 'armed';
  const elapsed = open ? 1 : 0;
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
    sluice.status === 'ready' ? 0xdfa34c : open ? 0xff6740 : 0x56454c,
  );
  if (sluice.status === 'ready' || open) {
    const pulse = 0.5 + 0.3 * Math.sin(seconds * 5);
    g.ellipse(latch.x, latch.y, 10 * scale, 7 * scale).fill({
      color: 0xffd483,
      alpha: pulse * 0.22,
    });
    return;
  }
}
