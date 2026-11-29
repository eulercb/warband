import type { Graphics } from 'pixi.js';
import type { PlayerView, Vec2 } from '../../engine/core/types';
/** Directed lava seams and a low basalt barricade. */
export function drawInfernalAperture(
  g: Graphics,
  a: NonNullable<PlayerView['infernalAperture']>,
  entry: Vec2,
  exit: Vec2,
  scale: number,
  local: boolean,
  bulwarkScreen?: Vec2,
): void {
  if (a.conduitReady === false) return;
  const color = a.blocked ? 0xd7a081 : 0xffa85b,
    alpha = (local ? 0.85 : 0.4) * Math.min(1, a.remaining);
  if (a.bulwark && bulwarkScreen) {
    const r = a.bulwark.radius * scale,
      { x, y } = bulwarkScreen;
    // Honest circular footprint, a low infernal barricade rather than a damage field.
    g.circle(x, y, r)
      .fill({ color: 0x342238, alpha: alpha * 0.8 })
      .stroke({ color, width: 3, alpha });
    g.circle(x, y, r * 0.82).fill({ color: 0x422735, alpha: alpha * 0.85 });
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const px = x + Math.cos(a) * r * 0.68;
      const py = y + Math.sin(a) * r * 0.63;
      g.moveTo(px - r * 0.26, py)
        .lineTo(px - r * 0.05, py - r * 0.39)
        .lineTo(px + r * 0.19, py - r * 0.21)
        .lineTo(px + r * 0.29, py)
        .lineTo(px - r * 0.26, py)
        .fill({ color: i % 2 ? 0x503342 : 0x322430, alpha })
        .stroke({ color, width: 1.15, alpha: alpha * 0.65 });
    }
  }
  const u = a.direction,
    r = a.radius * scale;
  for (const [mouth, p] of [entry, exit].entries()) {
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const width = (t * 2 - 1) * r;
      const jag = (i % 2 ? 0.23 : -0.18) * r;
      const streak = Math.sin(Math.PI * t) * r * (mouth ? 0.94 : 0.53);
      const x = p.x - u.y * width + u.x * jag;
      const y = p.y + u.x * width + u.y * jag;
      g.moveTo(x - u.x * streak * 0.23, y - u.y * streak * 0.23)
        .lineTo(x, y)
        .lineTo(x + u.x * streak, y + u.y * streak)
        .stroke({ color: i % 2 ? color : 0xffe0a2, width: Math.max(1.4, r * 0.15), alpha });
    }
    // An unmistakable transverse seam marks the actual opening.
    g.moveTo(p.x - u.y * r, p.y + u.x * r)
      .lineTo(p.x + u.y * r, p.y - u.x * r)
      .stroke({ color, width: Math.max(2, r * 0.12), alpha: alpha * 0.72 });
  }
}
