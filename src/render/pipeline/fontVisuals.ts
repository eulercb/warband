import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';
/** A seed/cross on ready territory; a bright rooted cross surrounds the rescued body. */
export function drawFont(g: Graphics, at: Vec2, scale: number, claimed: boolean): void {
  const r = Math.max(claimed ? 22 : 16, 28 * scale),
    color = claimed ? 0xffffff : 0x9dffcf;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const x = at.x + Math.cos(angle) * r * 0.72;
    const y = at.y + Math.sin(angle) * r * 0.72;
    const size = r * 0.22;
    g.moveTo(x - size, y + size * 0.3)
      .quadraticCurveTo(x, y - size * 1.4, x + size, y - size * 0.24)
      .quadraticCurveTo(x + size * 0.3, y + size * 0.9, x - size, y + size * 0.3)
      .fill({ color, alpha: claimed ? 0.9 : 0.71 });
  }
  g.moveTo(at.x, at.y - r * 0.5)
    .lineTo(at.x, at.y + r * 0.5)
    .stroke({ color, width: 4 });
  g.moveTo(at.x - r * 0.5, at.y)
    .lineTo(at.x + r * 0.5, at.y)
    .stroke({ color, width: 4 });
  g.moveTo(at.x - r * 0.65, at.y + r * 0.35)
    .lineTo(at.x, at.y + r * 0.85)
    .lineTo(at.x + r * 0.65, at.y + r * 0.35)
    .stroke({ color: 0x9dffcf, width: 2 });
}

export function drawFontFootprint(g: Graphics, at: Vec2, radius: number, scale: number): void {
  const r = radius * scale;
  for (let i = 0; i < 4; i++) {
    const start = (i * Math.PI) / 2 - Math.PI / 12,
      end = start + Math.PI / 6;
    g.moveTo(at.x + Math.cos(start) * r, at.y + Math.sin(start) * r)
      .arc(at.x, at.y, r, start, end)
      .stroke({ color: 0x9dffcf, width: 2, alpha: 0.6 });
  }
}
