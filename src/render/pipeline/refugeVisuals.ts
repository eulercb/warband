import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';
/** Outward leaves distinguish a bodily boundary from a solid projectile shield. */
export function drawRefuge(g: Graphics, at: Vec2, radius: number, scale: number): void {
  const r = radius * scale;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      b = a + Math.PI / 12;
    const x = at.x + Math.cos(a) * r;
    const y = at.y + Math.sin(a) * r;
    const tipX = at.x + Math.cos(b) * (r + 5);
    const tipY = at.y + Math.sin(b) * (r + 5);
    const rootX = at.x + Math.cos(b) * (r - 6);
    const rootY = at.y + Math.sin(b) * (r - 6);
    g.moveTo(x, y)
      .quadraticCurveTo(rootX, rootY, tipX, tipY)
      .quadraticCurveTo(tipX + (x - tipX) * 0.51, tipY + (y - tipY) * 0.09, x, y)
      .fill({ color: 0x90dfad, alpha: 0.76 })
      .stroke({ color: 0xe1ffdf, width: 1.35, alpha: 0.86 });
  }
}
