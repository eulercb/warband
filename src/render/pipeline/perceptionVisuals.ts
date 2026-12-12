import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

/** Friendly allegiance pennant stays visible even beside a much larger boss. */
export function drawBorrowedAlly(g: Graphics, pt: Vec2, scale: number): void {
  const s = Math.max(0.7, scale),
    x = pt.x,
    y = pt.y - 30 * s;
  g.circle(pt.x, pt.y, 16 * s).stroke({ color: 0x99ffcc, width: 2 * s, alpha: 0.9 });
  g.moveTo(x, y + 12 * s)
    .lineTo(x, y - 8 * s)
    .stroke({ color: 0x99ffcc, width: 2 * s });
  g.poly([x, y - 8 * s, x + 15 * s, y - 5 * s, x, y + 2 * s]).fill({ color: 0x99ffcc, alpha: 0.9 });
}
