import type { Graphics } from 'pixi.js';
import type { PalmSweepView, Vec2 } from '../../engine/core/types';
import { sub } from '../../engine/core/torus';
import { drawMonkBurst, drawMonkStrike } from '../overlays/monkVisual';
import { drawBarragePalm, drawPalmWave, drawShadowSwipe } from '../overlays/monkSubclassVisuals';
/** Body-bound paired arcs and travel cue, distinct from a stationary ancestor. */
export function drawPalmSweep(
  g: Graphics,
  r: PalmSweepView,
  pos: Vec2,
  screen: (p: Vec2) => Vec2,
  scale: number,
  local: boolean,
): void {
  if (!r.active && (!local || !r.casting)) return;
  const p = screen(pos),
    radius = r.radius * scale,
    color = r.blocked ? 0xacaab5 : 0xf4d19e;
  const progress = Math.max(0, Math.min(1, r.progress ?? 0));
  const alpha = r.active ? (r.monkDelivery ? 0.22 * Math.min(1, (1 - progress) * 6) : 0.85) : 0.3;
  const angle = r.angle ?? 0;
  const reach = (r.range ?? 70) * scale;
  const half = r.halfAngle ?? Math.PI / 4;
  if (r.monkDelivery === 'wavePalm' || r.monkDelivery === 'returningTide')
    drawPalmWave(
      g,
      p,
      reach,
      angle,
      half,
      progress,
      r.monkDelivery === 'returningTide',
      r.active,
      alpha,
      r.active,
    );
  else if (r.monkDelivery === 'barrage' || r.monkDelivery === 'partingBarrage')
    drawBarragePalm(
      g,
      p,
      reach,
      angle,
      half,
      r.hand ?? 0,
      Math.max(0, Math.min(1, r.beatProgress ?? 0)),
      r.active,
      alpha,
      r.active,
    );
  else if (r.monkDelivery === 'shadowStrike' || r.monkDelivery === 'unerringAmbush')
    drawShadowSwipe(
      g,
      p,
      reach,
      angle,
      half,
      progress,
      r.monkDelivery === 'unerringAmbush',
      true,
      alpha,
      r.active,
    );
  else if (r.monkDelivery) {
    if (r.shape === 'meleeCone')
      drawMonkStrike(
        g,
        p,
        reach,
        angle,
        half,
        progress,
        r.monkDelivery === 'paralyzingBlow',
        r.active,
        alpha,
        r.active,
      );
    else if (!r.casting)
      drawMonkBurst(
        g,
        p,
        radius,
        angle,
        progress,
        r.monkDelivery === 'deathTouch',
        true,
        alpha,
        true,
      );
  } else if (r.shape === 'meleeCone') {
    g.moveTo(p.x, p.y)
      .lineTo(p.x + Math.cos(angle - half) * reach, p.y + Math.sin(angle - half) * reach)
      .arc(p.x, p.y, reach, angle - half, angle + half)
      .lineTo(p.x, p.y)
      .stroke({ color, width: r.active ? 3 : 1, alpha });
  } else if (!r.shape || r.shape === 'pbaoe') {
    g.arc(p.x, p.y, radius, 0.18, Math.PI - 0.18).stroke({ color, width: r.active ? 3 : 1, alpha });
    g.arc(p.x, p.y, radius, Math.PI + 0.18, Math.PI * 2 - 0.18).stroke({
      color,
      width: r.active ? 3 : 1,
      alpha,
    });
  }
  if (r.active) {
    const travelled = sub(pos, r.origin);
    const length = Math.min(62, Math.hypot(travelled.x, travelled.y)) * scale;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const phase = (i / 6 + progress * 2.5) % 1;
        const back = phase * length;
        const spread = side * (8 + Math.sin(phase * Math.PI) * 8) * scale;
        const x = p.x - r.dir.x * back - r.dir.y * spread;
        const y = p.y - r.dir.y * back + r.dir.x * spread + 7 * scale;
        const trail = Math.min(length - back, (10 - phase * 4) * scale);
        if (trail > 0)
          g.moveTo(x, y)
            .quadraticCurveTo(
              x - r.dir.x * trail * 0.4 + r.dir.y * spread * 0.17,
              y - r.dir.y * trail * 0.4 - r.dir.x * spread * 0.17,
              x - r.dir.x * trail,
              y - r.dir.y * trail,
            )
            .stroke({
              color: i % 3 ? 0x84e8c7 : 0xfff1be,
              width: Math.max(1, (3 - phase * 1.8) * scale),
              alpha: (1 - phase) * 0.87,
              cap: 'round',
            });
      }
    }
  }
  if (local && !r.blocked && !(r.active && r.monkDelivery)) {
    const to = screen({ x: pos.x + r.dir.x * r.distance, y: pos.y + r.dir.y * r.distance });
    const dx = to.x - p.x,
      dy = to.y - p.y,
      length = Math.hypot(dx, dy);
    if (length > 1) {
      const x = dx / length,
        y = dy / length;
      for (let d = 18; d < length - 9; d += 14) {
        const mark = { x: p.x + x * d, y: p.y + y * d };
        g.moveTo(mark.x - x * 3, mark.y - y * 3)
          .lineTo(mark.x + x * 3, mark.y + y * 3)
          .stroke({ color, width: 1.7, alpha: 0.51, cap: 'round' });
      }
      g.moveTo(to.x - x * 10 - y * 6, to.y - y * 10 + x * 6)
        .lineTo(to.x, to.y)
        .lineTo(to.x - x * 10 + y * 6, to.y - y * 10 - x * 6)
        .stroke({ color, width: 2, alpha: 0.8 });
    }
  }
}
