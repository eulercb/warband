import type { Graphics } from 'pixi.js';
import type { ShadowCommitView, Vec2 } from '../../engine/core/types';

/** A tightening footprint and crouched silhouette show where the detached strike will land. */
export function drawShadowCommit(
  g: Graphics,
  c: ShadowCommitView,
  screen: (p: Vec2) => Vec2,
  scale: number,
  local: boolean,
): void {
  const p = screen(c.origin);
  const alpha = local ? 0.9 : 0.58;
  const progress = Math.max(0, Math.min(1, 1 - c.remaining / c.duration));
  const cone = c.kind === 'meleeCone';
  const reach = (cone ? c.range : c.radius) * scale;
  const half = cone ? c.halfAngle : Math.PI;
  const count = cone ? 8 : 12;
  for (let i = 0; i < count; i++) {
    const a = c.angle - half + (2 * half * i) / (cone ? count - 1 : count);
    const edge = { x: p.x + Math.cos(a) * reach, y: p.y + Math.sin(a) * reach };
    const inset = reach * (0.12 + progress * 0.08);
    g.moveTo(edge.x - Math.cos(a - 0.24) * inset, edge.y - Math.sin(a - 0.24) * inset)
      .quadraticCurveTo(
        edge.x,
        edge.y,
        edge.x - Math.cos(a + 0.24) * inset,
        edge.y - Math.sin(a + 0.24) * inset,
      )
      .stroke({
        color: 0xe3cffa,
        alpha: alpha * (0.45 + progress * 0.5),
        width: Math.max(1.3, scale * 2.7),
        cap: 'round',
      });
  }
  const point = (forward: number, across: number): Vec2 => ({
    x: p.x + (forward * Math.cos(c.angle) - across * Math.sin(c.angle)) * scale,
    y: p.y + (forward * Math.sin(c.angle) + across * Math.cos(c.angle)) * scale,
  });
  const shoulders = point(-3 + progress * 2, 0);
  const hips = point(-7, 0);
  const head = point(0, 0);
  head.y -= (12 - progress * 5) * scale;
  shoulders.y -= (5 - progress * 2) * scale;
  for (const side of [-1, 1]) {
    const elbow = point(side === 1 ? -13 + progress * 6 : -6, side * (13 - progress * 5));
    const hand = point(side === 1 && cone ? 9 * progress : 9, side * (10 - progress * 7));
    const foot = point(side === 1 ? -14 : 9, side * (8 + progress * 2));
    g.moveTo(hips.x, hips.y)
      .lineTo(foot.x, foot.y)
      .stroke({ color: 0x452a68, width: 5 * scale, alpha, cap: 'round' });
    g.moveTo(shoulders.x, shoulders.y)
      .lineTo(elbow.x, elbow.y)
      .lineTo(hand.x, hand.y)
      .stroke({ color: 0x7955aa, width: 4.4 * scale, alpha, cap: 'round', join: 'round' });
    g.circle(hand.x, hand.y, Math.max(1.6, 2.7 * scale)).fill({
      color: 0xe3cffa,
      alpha: alpha * (0.7 + progress * 0.3),
    });
  }
  g.ellipse(shoulders.x, shoulders.y + 5 * scale, 8 * scale, (11 - progress * 2) * scale).fill({
    color: 0x271b43,
    alpha,
  });
  g.circle(head.x, head.y, 6.4 * scale)
    .fill({ color: 0x271b43, alpha })
    .stroke({ color: 0xb097e0, width: Math.max(1.1, scale * 1.6), alpha });

  // The pair of hand-glows converges as the existing host commitment counts down.
  const charge = point(11, 0);
  const r = Math.max(2, (2.1 + progress * 4.7) * scale);
  g.circle(charge.x, charge.y, r * 1.4).fill({ color: 0xa07bea, alpha: alpha * 0.38 });
  g.circle(charge.x, charge.y, r * 0.62).fill({ color: 0xe9d5ff, alpha });
}
