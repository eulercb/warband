import type { Graphics } from 'pixi.js';
import type { PlayerView, Vec2 } from '../../engine/core/types';
/** Authoritative timed states, shared by geometry, sprite and rig overlays. */
export function drawDefenseState(
  g: Graphics,
  p: PlayerView,
  x: number,
  y: number,
  r: number,
): void {
  if (p.waveCover?.length) {
    // Only shown for an actual currently threatened, occluded recipient.
    g.circle(x, y, r + 6)
      .fill({ color: 0x80e4ff, alpha: 0.22 })
      .stroke({ color: 0xb9f1ff, width: 2, alpha: 1 });
    g.poly([
      x - 5,
      y - r - 12,
      x + 5,
      y - r - 12,
      x + 5,
      y - r - 6,
      x,
      y - r - 2,
      x - 5,
      y - r - 6,
    ]).fill(0xb9f1ff);
  }
  if (p.state === 'alive' && p.buffs.some((b) => b.kind === 'silence' && b.remaining > 0)) {
    g.circle(x, y, r + 13).stroke({ color: 0xf3b2ff, width: 3, alpha: 0.9 });
  }
  if (p.buffs.some((b) => b.visual === 'phaseShift' && b.remaining > 0)) {
    for (const side of [-1, 1]) {
      g.moveTo(x + side * r * 0.58, y - r * 1.46)
        .lineTo(x + side * r * 1.14, y - r * 0.64)
        .lineTo(x + side * r * 0.91, y + r * 0.43)
        .lineTo(x + side * r * 0.5, y + r * 0.76)
        .stroke({ color: 0xe4bfff, alpha: 0.91, width: 2.5 });
    }
  }
  if (p.buffs.some((b) => b.kind === 'fortune' && b.remaining > 0)) {
    const size = Math.max(5, r * 0.38);
    const px = x - r * 0.87,
      py = y + r * 0.69;
    g.poly([px, py - size, px + size, py, px, py + size, px - size, py])
      .fill({ color: 0x724176, alpha: 0.89 })
      .stroke({ color: 0xffd79b, width: 1.6 });
    g.circle(px, py, 2).fill(0xffead0);
  }
  if (p.buffs.some((b) => b.visual === 'fieldProtection' && b.remaining > 0)) {
    const cx = x + r * 1.04,
      cy = y + r * 0.72;
    const size = Math.max(6, r * 0.48);
    g.poly([
      cx - size,
      cy - size * 0.7,
      cx,
      cy - size,
      cx + size,
      cy - size * 0.7,
      cx + size * 0.74,
      cy + size * 0.45,
      cx,
      cy + size,
      cx - size * 0.74,
      cy + size * 0.45,
    ])
      .fill({ color: 0x173c43, alpha: 0.96 })
      .stroke({ color: 0xaff4ec, width: 1.7, alpha: 0.94 });
    g.moveTo(cx, cy - size * 0.55)
      .lineTo(cx, cy + size * 0.5)
      .stroke({ color: 0xffebbe, width: 1.5 });
  }
  const guard = p.buffs.find((b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0);
  const angle = Math.atan2(p.aim.y, p.aim.x);
  if (guard && !guard.projectedGuard) {
    const radius = r + 8;
    g.moveTo(x + Math.cos(angle - Math.PI / 3) * radius, y + Math.sin(angle - Math.PI / 3) * radius)
      .arc(x, y, radius, angle - Math.PI / 3, angle + Math.PI / 3)
      .stroke({ color: 0x80e4ff, width: 3, alpha: 0.65 });
    const count = Math.min(4, Math.ceil(guard.mult));
    for (let i = 0; i < count; i++) {
      const a = angle + (i - (count - 1) / 2) * 0.55;
      const nx = Math.cos(a),
        ny = Math.sin(a);
      const cx = x + nx * radius,
        cy = y + ny * radius;
      const point = (u: number, v: number) => [cx - ny * u + nx * v, cy + nx * u + ny * v];
      const outline = [
        [-6, 5],
        [6, 5],
        [6, -2],
        [0, -8],
        [-6, -2],
      ].flatMap(([u, v]) => point(u, v));
      g.poly(outline)
        .fill({ color: 0x18364a, alpha: 0.95 })
        .stroke({ color: 0xc7f5ff, width: 2, alpha: 1 });
      const [ax, ay] = point(-3, 1),
        [bx, by] = point(3, 1);
      g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0xffffff, width: 2, alpha: 1 });
    }
  }
  if (p.buffs.some((b) => b.kind === 'invuln' && b.visual === 'divineShield' && b.remaining > 0)) {
    const radius = r + 9;
    const points = Array.from({ length: 6 }, (_, i) => [
      x + Math.cos((i * Math.PI) / 3 - Math.PI / 6) * radius,
      y + Math.sin((i * Math.PI) / 3 - Math.PI / 6) * radius,
    ]).flat();
    g.circle(x, y, radius + 3).fill({ color: 0xffe6a3, alpha: 0.12 });
    g.poly(points)
      .fill({ color: 0xffe6a3, alpha: 0.12 })
      .stroke({ color: 0xffdf79, width: 4, alpha: 0.95 });
    g.circle(x, y, radius - 3).stroke({ color: 0xfffcdf, width: 2, alpha: 0.95 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.moveTo(x + Math.cos(a) * (radius + 5), y + Math.sin(a) * (radius + 5))
        .lineTo(x + Math.cos(a) * (radius + 11), y + Math.sin(a) * (radius + 11))
        .stroke({ color: 0xfffcdf, width: 3, alpha: 0.95 });
    }
  }
  const parry = p.buffs.find((buff) => buff.kind === 'parryReady');
  if (parry) {
    const h = Math.max(6, r * 0.65);
    const px = x - r - h * 1.1;
    const py = y + h * 0.85;
    g.poly([
      px - h,
      py - h,
      px + h,
      py - h,
      px + h * 0.8,
      py + h * 0.4,
      px,
      py + h,
      px - h * 0.8,
      py + h * 0.4,
    ])
      .fill({ color: 0x68471e, alpha: 0.96 })
      .stroke({ color: 0xffe3a0, width: Math.max(1.35, h * 0.21) });
    g.circle(px, py - h * 0.16, h * 0.33).fill({ color: 0xffcb69 });
    g.moveTo(px - h, py + h * 1.45)
      .lineTo(px - h + 2 * h * Math.min(1, parry.remaining / 2), py + h * 1.45)
      .stroke({ color: 0xffe3a0, width: Math.max(1.2, h * 0.21) });
  }
  const images = p.buffs.find((b) => b.kind === 'mirrorImages' && b.remaining > 0 && b.mult > 0);
  if (images) {
    const count = Math.min(5, Math.ceil(images.mult));
    for (let i = 0; i < count; i++) {
      const a = angle + Math.PI + (i - (count - 1) / 2) * 0.65;
      const cx = x + Math.cos(a) * (r + 16),
        cy = y + Math.sin(a) * (r + 16);
      const size = Math.max(7, r * 0.73);
      g.poly([
        cx,
        cy - size,
        cx + size * 0.54,
        cy - size * 0.16,
        cx + size * 0.62,
        cy + size * 0.76,
        cx,
        cy + size * 0.41,
        cx - size * 0.62,
        cy + size * 0.76,
        cx - size * 0.54,
        cy - size * 0.16,
      ])
        .fill({ color: 0x996ecb, alpha: 0.52 })
        .stroke({ color: 0xded3ff, width: 1.5, alpha: 0.85 });
      g.moveTo(cx - size * 0.29, cy + size * 0.06)
        .lineTo(cx + size * 0.26, cy - size * 0.19)
        .stroke({ color: 0xf6e9ff, width: 1.25, alpha: 0.94 });
    }
  }
  if (p.buffs.some((b) => b.kind === 'steadfast' && b.remaining > 0)) {
    for (const dx of [-8, 8])
      g.moveTo(x + dx, y + r)
        .lineTo(x + dx, y + r + 5)
        .lineTo(x + dx + Math.sign(dx) * 5, y + r + 5)
        .stroke({ color: 0xffce70, width: 3, alpha: 0.95 });
  }
}
/** A compact foreground challenge marker; its arrow points toward the taunter. */
export function drawTauntState(
  g: Graphics,
  at: Vec2,
  target: Vec2,
  radius: number,
  own: boolean,
  view: Vec2,
): void {
  const x = Math.max(20, Math.min(view.x - 20, at.x - radius * 0.7));
  const y = Math.max(20, Math.min(view.y - 20, at.y - radius * 0.7));
  const color = own ? 0xffd36b : 0x80e4ff;
  g.circle(x, y, 10).fill({ color: 0x101724, alpha: 0.9 }).stroke({ color, width: 2, alpha: 1 });
  g.circle(x, y, 5).stroke({ color, width: 2, alpha: 1 });
  g.circle(x, y, 1.8).fill(color);
  const a = Math.atan2(target.y - at.y, target.x - at.x);
  const cx = x + Math.cos(a) * 14,
    cy = y + Math.sin(a) * 14;
  g.poly([
    cx + Math.cos(a) * 4,
    cy + Math.sin(a) * 4,
    cx + Math.cos(a + 2.4) * 4,
    cy + Math.sin(a + 2.4) * 4,
    cx + Math.cos(a - 2.4) * 4,
    cy + Math.sin(a - 2.4) * 4,
  ]).fill(color);
}

/** Draw the same finite shield segment the host intersects, above character bodies. */
export function drawProjectedShield(g: Graphics, p: PlayerView, center: Vec2, scale: number): void {
  if (p.state !== 'alive' || p.hp <= 0) return;
  const guard = p.buffs.find(
    (b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0 && b.projectedGuard,
  );
  const shape = guard?.projectedGuard;
  const length = Math.hypot(p.aim.x, p.aim.y);
  if (!guard || !shape || length < 1e-6) return;
  const nx = p.aim.x / length,
    ny = p.aim.y / length;
  const x = center.x + nx * shape.reach * scale,
    y = center.y + ny * shape.reach * scale;
  const tx = -ny * shape.halfWidth * scale,
    ty = nx * shape.halfWidth * scale;
  g.poly([
    x + tx - nx * 3,
    y + ty - ny * 3,
    x - tx - nx * 3,
    y - ty - ny * 3,
    x - tx + nx * 3,
    y - ty + ny * 3,
    x + tx + nx * 3,
    y + ty + ny * 3,
  ])
    .fill({ color: 0x174b69, alpha: 0.8 })
    .stroke({ color: 0xb9f1ff, width: 3, alpha: 1 });
  for (let i = 0; i < Math.min(4, Math.ceil(guard.mult)); i++) {
    const d = (i - (Math.min(4, Math.ceil(guard.mult)) - 1) / 2) * 13;
    const px = x - ny * d,
      py = y + nx * d;
    g.circle(px, py, 3).fill(0xffffff);
  }
}

/** Screen-space lane beside/below the body, away from name, buff rows and HP. */
export function silenceAnchor(center: Vec2, radius: number, view: Vec2): Vec2 {
  const side = center.x > view.x / 2 ? -1 : 1;
  return {
    x: Math.max(17, Math.min(view.x - 17, center.x + side * (radius + 25))),
    y: Math.max(17, Math.min(view.y - 17, center.y + radius + 12)),
  };
}
/** Dedicated foreground mute badge: never buried under body/name/status glyphs. */
export function drawSilenceMarker(
  g: Graphics,
  p: PlayerView,
  center: Vec2,
  radius: number,
  view: Vec2,
): void {
  if (
    p.state !== 'alive' ||
    p.hp <= 0 ||
    !p.buffs.some((b) => b.kind === 'silence' && b.remaining > 0)
  )
    return;
  // Off-screen teammates must not project a clamped badge/connector across the arena.
  if (center.x < 0 || center.y < 0 || center.x > view.x || center.y > view.y) return;
  const { x, y } = silenceAnchor(center, radius, view);
  // Short connector keeps association clear when teammates gather together.
  const dx = x - center.x,
    dy = y - center.y,
    length = Math.hypot(dx, dy);
  g.moveTo(center.x + (dx / length) * (radius + 3), center.y + (dy / length) * (radius + 3))
    .lineTo(x, y)
    .stroke({ color: 0xf3b2ff, width: 2, alpha: 0.85 });
  g.roundRect(x - 15, y - 15, 30, 30, 7)
    .fill({ color: 0x180d24, alpha: 1 })
    .stroke({ color: 0xf3b2ff, width: 2 });
  g.roundRect(x - 8, y - 8, 16, 12, 3)
    .fill({ color: 0x32153c, alpha: 1 })
    .stroke({ color: 0xf3b2ff, width: 2 });
  g.poly([x - 4, y + 4, x - 4, y + 8, x + 1, y + 4]).fill(0xf3b2ff);
  g.moveTo(x - 10, y + 10)
    .lineTo(x + 10, y - 10)
    .stroke({ color: 0x180d24, width: 6 });
  g.moveTo(x - 10, y + 10)
    .lineTo(x + 10, y - 10)
    .stroke({ color: 0xffffff, width: 3 });
}
