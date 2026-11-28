import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

export type WingProjection = (back: number, side: number, height: number) => Vec2;

export function drawDragonWings(
  g: Graphics,
  project: WingProjection,
  radius: number,
  time: number,
) {
  const flap = time * 12;
  for (const side of [-1, 1]) {
    const lift = Math.sin(flap);
    const spread = 0.84 + Math.cos(flap) * 0.16;
    const root = project(-0.48, side * 0.28, 0.43);
    const elbow = project(-0.9, side * 1.16 * spread, 0.7 + lift * 0.32);
    const wrist = project(-1.25, side * 2.05 * spread, 0.98 + lift * 0.73);
    const tips = [
      project(-2.23, side * 2.95 * spread, 0.42 + Math.sin(flap - 0.38) * 1.11),
      project(-2.48, side * 2.15 * spread, 0.22 + Math.sin(flap - 0.52) * 0.85),
      project(-2.1, side * 1.37 * spread, 0.1 + Math.sin(flap - 0.65) * 0.62),
      project(-1.35, side * 0.71 * spread, 0.16 + lift * 0.32),
    ];
    g.moveTo(root.x, root.y)
      .quadraticCurveTo(elbow.x, elbow.y, wrist.x, wrist.y)
      .lineTo(tips[0].x, tips[0].y);
    for (let i = 1; i < tips.length; i++) {
      const a = tips[i - 1],
        b = tips[i];
      g.quadraticCurveTo((a.x + b.x + wrist.x) / 3, (a.y + b.y + wrist.y) / 3, b.x, b.y);
    }
    g.lineTo(root.x, root.y)
      .closePath()
      .fill({ color: side < 0 ? 0x71333d : 0x983b46, alpha: 0.97 })
      .stroke({ color: 0x381f2b, width: radius * 0.13 });
    for (const tip of tips.slice(0, -1)) {
      g.moveTo(wrist.x, wrist.y)
        .quadraticCurveTo(wrist.x * 0.6 + tip.x * 0.4, wrist.y * 0.4 + tip.y * 0.6, tip.x, tip.y)
        .stroke({ color: 0xe99468, width: radius * 0.085, alpha: 0.86 });
    }
    g.moveTo(root.x, root.y)
      .lineTo(elbow.x, elbow.y)
      .lineTo(wrist.x, wrist.y)
      .stroke({ color: 0xffbe87, width: radius * 0.15 });
  }
}

export function drawScaleArmor(
  g: Graphics,
  project: WingProjection,
  radius: number,
  strength: number,
) {
  if (strength <= 0) return;
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col <= 1; col++) {
      const p = project(0.04 - row * 0.18, col * 0.3 + (row % 2) * 0.13, 0.12 - row * 0.24);
      const r = radius * 0.19;
      g.poly([
        p.x - r,
        p.y - r * 0.53,
        p.x,
        p.y - r,
        p.x + r,
        p.y - r * 0.53,
        p.x + r * 0.76,
        p.y + r * 0.39,
        p.x,
        p.y + r,
        p.x - r * 0.76,
        p.y + r * 0.39,
      ])
        .fill({ color: row % 2 ? 0x923c2d : 0xbc6744, alpha: 0.68 + strength * 0.3 })
        .stroke({ color: 0xffd495, width: radius * 0.052, alpha: 0.85 });
    }
  }
}
