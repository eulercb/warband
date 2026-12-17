import { arenaTextScale } from './arenaTextSize';
import type { Graphics } from 'pixi.js';
import type { PlayerView, Vec2 } from '../../engine/core/types';
import { drawTotemGuard, drawTotemSpiritState } from '../overlays/totemVisual';
import { drawMonkRecipient } from '../overlays/monkSubclassVisuals';
import { drawRogueGuard } from '../overlays/rogueVisuals';
import { drawValorCourage } from '../overlays/bardVisuals';
/** Authoritative timed states, shared by geometry, sprite and rig overlays. */
export function drawDefenseState(
  g: Graphics,
  p: PlayerView,
  x: number,
  y: number,
  r: number,
  time = 0,
): void {
  if (p.buffs.some((b) => b.visual === 'valorCourage' && b.remaining > 0))
    drawValorCourage(g, { x, y }, r, time);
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
  const guards = p.buffs.filter(
    (b) =>
      b.kind === 'frontGuard' &&
      b.remaining > 0 &&
      b.mult > 0 &&
      !b.projectedGuard &&
      b.visual !== 'flowguard' &&
      b.visual !== 'crossingWard' &&
      b.visual !== 'shadowGuard',
  );
  const totemCharges = guards.reduce(
    (count, b) => count + (b.visual === 'totemGuard' ? b.mult : 0),
    0,
  );
  if (totemCharges) drawTotemGuard(g, { x, y }, r, p.aim, totemCharges);
  const isRogueGuard = (b: (typeof guards)[number]) =>
    b.visual === 'rogueSpellShield' || b.visual === 'rogueSleight';
  const spellGuards = guards.filter(isRogueGuard);
  const otherGuards = guards.filter((b) => b.visual !== 'totemGuard' && !isRogueGuard(b));
  const guard = otherGuards[0];
  const angle = Math.atan2(p.aim.y, p.aim.x);
  if (p.state === 'alive') drawRogueGuard(g, { x, y }, r, angle, time, spellGuards);
  if (p.state === 'alive') drawMonkRecipient(g, { x, y }, r, angle, time, p.buffs);
  if (guard) {
    const palette =
      guard.visual === 'lightFlareguard' || guard.visual === 'lifeVigil'
        ? { rim: 0xffd294, face: 0x56412e, edge: 0xffecc5 }
        : { rim: 0x80e4ff, face: 0x18364a, edge: 0xc7f5ff };
    const radius = r + 8;
    g.moveTo(x + Math.cos(angle - Math.PI / 3) * radius, y + Math.sin(angle - Math.PI / 3) * radius)
      .arc(x, y, radius, angle - Math.PI / 3, angle + Math.PI / 3)
      .stroke({ color: palette.rim, width: 3, alpha: 0.65 });
    const count = otherGuards.reduce((total, b) => total + b.mult, 0);
    for (let i = 0; i < count; i++) {
      const a = angle + (i - (count - 1) / 2) * Math.min(0.55, 1.8 / Math.max(1, count - 1));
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
        .fill({ color: palette.face, alpha: 0.95 })
        .stroke({ color: palette.edge, width: 2, alpha: 1 });
      const [ax, ay] = point(-3, 1),
        [bx, by] = point(3, 1);
      g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0xffffff, width: 2, alpha: 1 });
    }
  }
  if (p.buffs.some((b) => b.kind === 'invuln' && b.visual === 'divineShield' && b.remaining > 0)) {
    const radius = r + 11;
    // The bright leading plate follows aim. Other plates flow around it in depth.
    const facing = Math.atan2(p.aim.y, p.aim.x);
    for (let i = 0; i < 6; i++) {
      const phase = i === 0 ? facing : facing + (i * Math.PI) / 3 + Math.sin(time * 6 + i) * 0.24;
      const pulse = 0.88 + 0.12 * Math.sin(time * 9 + i);
      const cx = x + Math.cos(phase) * radius * 0.93;
      const cy = y + Math.sin(phase) * radius * 0.66 - r * 0.25;
      const wide = radius * (i === 0 ? 0.41 : 0.29) * pulse;
      const high = radius * (0.33 + pulse * 0.29);
      g.moveTo(cx, cy - high)
        .quadraticCurveTo(cx + wide * 0.57, cy - high * 0.4, cx + wide, cy - high * 0.3)
        .quadraticCurveTo(cx + wide * 0.92, cy + high * 0.46, cx, cy + high)
        .quadraticCurveTo(cx - wide * 0.92, cy + high * 0.46, cx - wide, cy - high * 0.3)
        .quadraticCurveTo(cx - wide * 0.57, cy - high * 0.4, cx, cy - high)
        .fill({ color: i === 0 ? 0xffc66f : 0xfff2c2, alpha: i === 0 ? 0.41 : 0.11 })
        .stroke({ color: 0xffe9a7, width: i === 0 ? 2.5 : 1.3, alpha: i === 0 ? 0.94 : 0.53 });
      g.moveTo(cx, cy - high * 0.63)
        .lineTo(cx, cy + high * 0.56)
        .stroke({ color: 0xfff2c2, width: 1.25, alpha: pulse * 0.55 });
    }
  }
  const parry = p.buffs.find((buff) => buff.kind === 'parryReady');
  if (parry && !parry.visual) {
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
  for (const buff of p.buffs)
    if (
      buff.remaining > 0 &&
      (buff.visual === 'totemBear' || buff.visual === 'totemWolf' || buff.visual === 'totemMend')
    )
      drawTotemSpiritState(g, { x, y }, r, buff, time);
  if (
    p.buffs.some(
      (b) =>
        b.kind === 'steadfast' &&
        b.remaining > 0 &&
        b.visual !== 'totemBear' &&
        b.visual !== 'totemMend',
    )
  ) {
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
  const guards = p.buffs
    .filter((b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0 && b.projectedGuard)
    .sort((a, b) => a.remaining - b.remaining);
  const shape = guards[0]?.projectedGuard;
  const length = Math.hypot(p.aim.x, p.aim.y);
  if (!shape || length < 1e-6) return;
  const nx = p.aim.x / length;
  const ny = p.aim.y / length;
  const x = center.x + nx * shape.reach * scale;
  const y = center.y + ny * shape.reach * scale;
  const w = shape.halfWidth * scale;
  const h = Math.min(33 * scale, w * 0.7);
  const at = (across: number, forward: number) => [
    x - ny * w * across + nx * h * forward,
    y + nx * w * across + ny * h * forward,
  ];
  const shield = (size: number) =>
    [
      [-1, 0],
      [-0.91, 0.6],
      [-0.58, 0.86],
      [0, 0.92],
      [0.58, 0.86],
      [0.91, 0.6],
      [1, 0],
      [0.76, -0.49],
      [0, -1.15],
      [-0.76, -0.49],
    ].flatMap(([u, v]) => at(u * size, v * size));
  g.poly(shield(1))
    .fill({ color: 0x102b46, alpha: 0.92 })
    .stroke({ color: 0xd6f7ff, width: 2.5, alpha: 0.98 });
  g.poly(shield(0.82))
    .fill({ color: 0x266d8d, alpha: 0.82 })
    .stroke({ color: 0x72c9e2, width: 1.3, alpha: 0.92 });
  g.poly(
    [
      [-0.36, 0.37],
      [0, 0.57],
      [0.36, 0.37],
      [0, -0.27],
    ].flatMap(([u, v]) => at(u, v)),
  ).fill({ color: 0x9cdbeb, alpha: 0.92 });
  for (const u of [-0.83, 0.83]) {
    const [px, py] = at(u, 0.05);
    g.circle(px, py, 2.3).fill(0xffdeb0);
  }
  const count = guards.reduce((total, b) => total + b.mult, 0);
  for (let i = 0; i < count; i++) {
    const [px, py] = at((i - (count - 1) / 2) * 0.22, -0.42);
    g.circle(px, py, 2.6).fill(0xffffff);
  }
}

/** Screen-space lane beside/below the body, away from name, buff rows and HP. */
export function silenceAnchor(center: Vec2, radius: number, view: Vec2): Vec2 {
  const size = arenaTextScale();
  const side = center.x > view.x / 2 ? -1 : 1;
  return {
    x: Math.max(17 * size, Math.min(view.x - 17 * size, center.x + side * (radius + 25 * size))),
    y: Math.max(17 * size, Math.min(view.y - 17 * size, center.y + radius + 12 * size)),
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
  const size = arenaTextScale();
  g.roundRect(x - 15 * size, y - 15 * size, 30 * size, 30 * size, 7 * size)
    .fill({ color: 0x180d24, alpha: 1 })
    .stroke({ color: 0xf3b2ff, width: 2 });
  g.roundRect(x - 8 * size, y - 8 * size, 16 * size, 12 * size, 3 * size)
    .fill({ color: 0x32153c, alpha: 1 })
    .stroke({ color: 0xf3b2ff, width: 2 });
  g.poly([x - 4 * size, y + 4 * size, x - 4 * size, y + 8 * size, x + size, y + 4 * size]).fill(
    0xf3b2ff,
  );
  g.moveTo(x - 10 * size, y + 10 * size)
    .lineTo(x + 10 * size, y - 10 * size)
    .stroke({ color: 0x180d24, width: 6 });
  g.moveTo(x - 10 * size, y + 10 * size)
    .lineTo(x + 10 * size, y - 10 * size)
    .stroke({ color: 0xffffff, width: 3 });
}
