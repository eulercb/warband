import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

const polar = (p: Vec2, angle: number, reach: number): Vec2 => ({
  x: p.x + Math.cos(angle) * reach,
  y: p.y + Math.sin(angle) * reach,
});

/** Held sparks orbit the belt. On spend the same sparks tear away from the body. */
export function drawMomentumSparks(
  g: Graphics,
  center: Vec2,
  radius: number,
  stacks: number,
  phase: number,
  release: number,
  alpha: number,
): void {
  for (let i = 0; i < stacks; i++) {
    const angle = phase + (i * Math.PI * 2) / stacks;
    const spread = radius * (1.46 + 3.1 * release);
    const head = polar(center, angle, spread);
    const tail = polar(center, angle - 0.65 - release * 0.28, spread * 0.9);
    const tip = polar(center, angle + 0.3, spread * 1.06);
    const size = Math.max(2.2, radius * (0.26 + release * 0.14));
    g.moveTo(tail.x, tail.y)
      .quadraticCurveTo(head.x - size, head.y - size * 2.7, tip.x, tip.y)
      .quadraticCurveTo(head.x + size, head.y + size, tail.x, tail.y)
      .fill({ color: 0xf4813e, alpha: alpha * 0.77 });
    g.moveTo(head.x - size * 0.52, head.y + size * 0.31)
      .lineTo(tip.x, tip.y)
      .stroke({ color: 0xffe4a4, alpha, width: Math.max(1.4, size * 0.64), cap: 'round' });
  }
}

/** Flow follows the folded stance as two jade ribbons instead of a ground ring. */
export function drawFlowMantle(
  g: Graphics,
  center: Vec2,
  radius: number,
  angle: number,
  time: number,
  alpha: number,
): void {
  for (const side of [-1, 1]) {
    const shoulder = polar(center, angle + side * 1.38, radius * 0.92);
    const elbow = polar(center, angle + side * 2.1, radius * 1.29);
    const drift = Math.sin(time * 5.1 + side) * radius * 0.2;
    const tip = polar(center, angle + side * 2.76, radius * 1.63);
    g.moveTo(shoulder.x, shoulder.y - radius * 0.88)
      .quadraticCurveTo(elbow.x, elbow.y + drift, tip.x, tip.y + radius * 0.24)
      .quadraticCurveTo(
        elbow.x + drift,
        elbow.y - radius * 0.42,
        shoulder.x,
        shoulder.y - radius * 0.88,
      )
      .fill({ color: 0x66e7c2, alpha: alpha * 0.76 });
    g.moveTo(shoulder.x, shoulder.y - radius * 0.86)
      .quadraticCurveTo(elbow.x, elbow.y + drift, tip.x, tip.y + radius * 0.24)
      .stroke({ color: 0xd8fff1, alpha: alpha * 0.82, width: Math.max(1, radius * 0.13) });
  }
}

/** A single alternating punch sends pressure forward from its striking side. */
export function drawFlurryContact(
  g: Graphics,
  center: Vec2,
  reach: number,
  angle: number,
  hand: number,
  time: number,
  alpha: number,
): void {
  const start = polar(center, angle + (hand * Math.PI) / 2, reach * 0.16);
  const distance = reach * (0.53 + 0.47 * time);
  const nose = polar(center, angle, distance);
  for (let i = 0; i < 3; i++) {
    const spread = reach * (0.055 + i * 0.045);
    const tail = polar(start, angle, i * reach * 0.11);
    const rib = polar(nose, angle + Math.PI, i * reach * 0.11);
    g.moveTo(tail.x, tail.y)
      .quadraticCurveTo(
        rib.x - Math.sin(angle) * spread,
        rib.y + Math.cos(angle) * spread,
        nose.x,
        nose.y,
      )
      .quadraticCurveTo(
        rib.x + Math.sin(angle) * spread,
        rib.y - Math.cos(angle) * spread,
        tail.x,
        tail.y,
      )
      .fill({ color: 0xabf4db, alpha: alpha * (0.37 - i * 0.08) });
  }
}
