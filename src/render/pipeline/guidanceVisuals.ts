import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';
/** Two light filaments indicate the live heading without covering the projectile. */
export function drawGuidance(
  g: Graphics,
  at: Vec2,
  angle: number,
  remaining: number,
  scale: number,
  radius = 18,
): void {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const r = radius * scale;
  const fade = Math.min(1, remaining / 0.35);
  for (const side of [-1, 1]) {
    const width = side * r * 0.54;
    g.moveTo(at.x - dx * r * 1.55 - dy * width, at.y - dy * r * 1.55 + dx * width)
      .quadraticCurveTo(
        at.x - dx * r * 0.68 - dy * width * 1.45,
        at.y - dy * r * 0.68 + dx * width * 1.45,
        at.x + dx * r * 0.69 - dy * width * 0.45,
        at.y + dy * r * 0.69 + dx * width * 0.45,
      )
      .stroke({
        color: side > 0 ? 0xffd6aa : 0xdcb3ff,
        width: Math.max(1.1, scale * 1.9),
        alpha: 0.79 * fade,
        cap: 'round',
      });
  }
}
/** A moving burst footprint, separate from projectile bodies and hostile telegraphs. */
export function drawGuidedBurst(
  g: Graphics,
  at: Vec2,
  radius: number,
  scale: number,
  remaining: number,
  angle: number,
  queued: boolean,
  guided: boolean,
): void {
  const color = queued ? 0xffebc7 : 0xd6b0f3;
  const r = radius * scale;
  for (let i = 0; i < 5; i++) {
    const heading = angle + i * 2.399963;
    const start = heading - 0.16;
    const end = heading + 0.13;
    g.moveTo(at.x + Math.cos(start) * r, at.y + Math.sin(start) * r)
      .arc(at.x, at.y, r, start, end)
      .stroke({ color, width: Math.max(1.3, scale * 2.2), alpha: queued ? 0.87 : 0.45 });
  }
  if (guided) drawGuidance(g, at, angle, remaining, scale, 15);
}
