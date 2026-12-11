import type { Graphics } from 'pixi.js';
import type { PlayerView, Vec2 } from '../../engine/core/types';

/** A departure folds inward once a positive hit earns the return. */
export function drawShadowAnchor(
  g: Graphics,
  r: NonNullable<PlayerView['shadowReprise']>,
  screen: Vec2,
  scale: number,
  local: boolean,
  ownerScreen?: Vec2,
  time = 0,
): void {
  const size = 15 * Math.max(0.8, scale);
  const color = r.armed ? (r.blocked ? 0xe3a56c : 0xbff6ff) : 0xa48bd6;
  const alpha = (local ? 0.95 : 0.5) * Math.min(1, r.remaining);
  // The departure can leave a narrow phone viewport; keep its direction beside the owner.
  if (local && ownerScreen) {
    const dx = screen.x - ownerScreen.x,
      dy = screen.y - ownerScreen.y;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      const ux = dx / length,
        uy = dy / length;
      const tip = { x: ownerScreen.x + ux * size * 2.8, y: ownerScreen.y + uy * size * 2.8 };
      const back = { x: tip.x - ux * size * 0.6, y: tip.y - uy * size * 0.6 };
      g.moveTo(back.x - uy * size * 0.35, back.y + ux * size * 0.35)
        .lineTo(tip.x, tip.y)
        .lineTo(back.x + uy * size * 0.35, back.y - ux * size * 0.35)
        .stroke({ color, width: 3, alpha });
    }
  }
  const { x, y } = screen;
  for (let i = 0; i < 8; i++) {
    const phase = (time * (r.armed ? 1.6 : 0.72) + i / 8) % 1;
    const angle = i * 2.39996 + time * (r.armed ? -1.8 : 1.15);
    const radius = size * (r.armed ? 1.34 - 0.96 * phase : 0.56 + 0.63 * phase);
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    g.ellipse(px, py, Math.max(1.2, size * (0.07 + phase * 0.1)), Math.max(1, size * 0.073)).fill({
      color,
      alpha: Math.sin(phase * Math.PI) * alpha,
    });
  }
  g.poly([x - size * 0.61, y, x, y - size * 0.69, x + size * 0.61, y, x, y + size * 0.69]).fill({
    color: 0x211834,
    alpha: alpha * 0.77,
  });
  for (const side of [-1, 1]) {
    const reach = size * (r.armed ? 0.48 + Math.sin(time * 8) * 0.11 : 0.72);
    g.moveTo(x + side * reach, y - size * 0.43)
      .lineTo(x + side * reach * 0.47, y)
      .lineTo(x + side * reach, y + size * 0.43)
      .stroke({ color, width: r.armed ? 2.6 : 1.3, alpha });
  }
}
