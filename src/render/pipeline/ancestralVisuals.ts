import type { Graphics } from 'pixi.js';
import type { PlayerView, Vec2 } from '../../engine/core/types';
/** Hollow ancestor, attack footprint and captured next station. */
export function drawAncestralRelay(
  g: Graphics,
  r: NonNullable<PlayerView['ancestralRelay']>,
  screen: (p: Vec2) => Vec2,
  scale: number,
  local: boolean,
  owner: Vec2,
  time = 0,
): void {
  const color = r.casting ? 0xffe4a6 : r.remote ? 0x94e6d3 : 0x8c9cac;
  const alpha = local ? 0.8 : 0.3;
  const origin = screen(r.origin);
  // Only the owner needs the persistent attack planning footprint.
  if (local && !r.authoredWindup) {
    const radius = r.radius * scale;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const x = origin.x + dx * radius;
      const y = origin.y + dy * radius;
      const size = Math.max(2, 4.5 * scale);
      g.poly([
        x,
        y,
        x - dx * size - dy * size,
        y - dy * size + dx * size,
        x - dx * size * 2,
        y - dy * size * 2,
        x - dx * size + dy * size,
        y - dy * size - dx * size,
      ]).fill({ color, alpha: r.casting ? 0.86 : 0.44 });
    }
  }
  if (r.station) {
    const p = screen(r.station),
      size = 15 * Math.max(0.8, scale);
    const bob = Math.sin(time * 4) * size * 0.13;
    const y = p.y - size * 1.38 + bob;
    const toward = Math.atan2(owner.y - p.y, owner.x - p.x);
    g.ellipse(p.x, p.y, size * 0.76, size * 0.22).fill({ color, alpha: alpha * 0.22 });
    const fx = p.x + Math.cos(toward) * size * 0.67;
    const fy = p.y + Math.sin(toward) * size * 0.35;
    g.circle(fx, fy, Math.max(2, size * 0.13)).fill({ color, alpha: alpha * 0.86 });
    g.moveTo(p.x - size, y + size * 0.18)
      .quadraticCurveTo(p.x - size * 0.58, y - size * 0.7, p.x, y - size * 0.73)
      .quadraticCurveTo(p.x + size * 0.65, y - size * 0.57, p.x + size, y + size * 0.18)
      .lineTo(p.x + size * 0.53, y + size * 0.06)
      .lineTo(p.x + size * 0.31, y + size * 0.79)
      .lineTo(p.x, y + size * 1.14)
      .lineTo(p.x - size * 0.31, y + size * 0.79)
      .lineTo(p.x - size * 0.53, y + size * 0.06)
      .closePath()
      .fill({ color: 0x193e45, alpha: alpha * 0.62 })
      .stroke({ color, width: 1.8, alpha });
    for (const side of [-1, 1]) {
      g.moveTo(p.x + side * size * 0.37, y + size * 0.07)
        .lineTo(p.x + side * size * 0.12, y + size * 0.15)
        .stroke({ color, width: 1.8, alpha });
      g.moveTo(p.x + side * size * 0.35, y + size * 0.65)
        .quadraticCurveTo(
          p.x + side * size * 0.9,
          y + size,
          p.x + side * size * 0.49,
          y + size * 1.41,
        )
        .stroke({ color, width: 1.3, alpha: alpha * 0.66 });
    }
  }
  if (r.casting && r.next) {
    const p = screen(r.next),
      size = 9 * Math.max(0.8, scale);
    g.poly([p.x, p.y - size, p.x + size, p.y, p.x, p.y + size, p.x - size, p.y]).stroke({
      color: 0xffe4a6,
      width: 2,
      alpha,
    });
  }
}
