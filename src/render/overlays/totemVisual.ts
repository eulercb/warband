import type { Graphics } from 'pixi.js';
import { ZONE_TICK_INTERVAL } from '../../engine/core/constants';
import { clamp } from '../../engine/core/math';
import { sub } from '../../engine/core/torus';
import type {
  AbsorptionVisual,
  BuffView,
  SkillArea,
  Vec2,
  ZoneView,
} from '../../engine/core/types';
import { drawSupportSymbol } from '../pipeline/supportVisuals';

const AMBER = 0xffd49a;
const JADE = 0xaaf2d1;
const ICE = 0xc1eafe;

function bearMask(g: Graphics, at: Vec2, r: number, alpha: number): void {
  const { x, y } = at;
  g.circle(x - r * 0.69, y - r * 0.62, r * 0.37)
    .circle(x + r * 0.69, y - r * 0.62, r * 0.37)
    .fill({ color: AMBER, alpha: alpha * 0.83 });
  g.moveTo(x - r * 0.99, y - r * 0.44)
    .quadraticCurveTo(x, y - r * 1.18, x + r * 0.99, y - r * 0.44)
    .lineTo(x + r * 0.87, y + r * 0.29)
    .lineTo(x + r * 0.45, y + r * 0.67)
    .quadraticCurveTo(x, y + r * 0.95, x - r * 0.45, y + r * 0.67)
    .lineTo(x - r * 0.87, y + r * 0.29)
    .closePath()
    .fill({ color: 0x765047, alpha: alpha * 0.83 })
    .stroke({ color: AMBER, alpha, width: Math.max(1.2, r * 0.1) });
  g.ellipse(x, y + r * 0.44, r * 0.48, r * 0.29).fill({ color: AMBER, alpha });
  g.circle(x - r * 0.46, y - r * 0.12, r * 0.1)
    .circle(x + r * 0.46, y - r * 0.12, r * 0.1)
    .fill({ color: 0xfff5d8, alpha });
  g.ellipse(x, y + r * 0.34, r * 0.16, r * 0.09).fill({ color: 0x4f3334, alpha });
}

function wolfMask(g: Graphics, at: Vec2, r: number, alpha: number): void {
  const { x, y } = at;
  g.poly([
    x - r * 0.99,
    y - r * 0.15,
    x - r * 0.83,
    y - r * 1.08,
    x - r * 0.37,
    y - r * 0.62,
    x,
    y - r * 0.69,
    x + r * 0.37,
    y - r * 0.62,
    x + r * 0.83,
    y - r * 1.08,
    x + r * 0.99,
    y - r * 0.15,
    x + r * 0.63,
    y + r * 0.42,
    x,
    y + r * 0.92,
    x - r * 0.63,
    y + r * 0.42,
  ])
    .fill({ color: 0x406579, alpha: alpha * 0.84 })
    .stroke({
      color: ICE,
      alpha,
      width: Math.max(1.2, r * 0.1),
    });
  for (const side of [-1, 1]) {
    g.moveTo(x + side * r * 0.62, y)
      .lineTo(x + side * r * 0.22, y + r * 0.14)
      .stroke({ color: 0xf5fcff, alpha, width: Math.max(1.3, r * 0.11) });
  }
  g.ellipse(x, y + r * 0.59, r * 0.18, r * 0.13).fill({ color: ICE, alpha });
}

/** Return true when the event has an authored Totem effect. */
export function drawTotemRelease(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  t: number,
  style: SkillArea['style'],
): boolean {
  const fade = 1 - t;
  if (style === 'totemBear' || style === 'totemWolf') {
    const atHead = {
      x: at.x + Math.cos(angle) * radius * (0.47 + t * 0.19),
      y: at.y - radius * (0.84 + t * 0.78),
    };
    const r = radius * (0.46 + t * 0.14);
    const alpha = fade ** 0.82;
    if (style === 'totemBear') bearMask(g, atHead, r, alpha);
    else wolfMask(g, atHead, r, alpha);
    return true;
  }
  if (style === 'totemMend') {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399963 + t * 2.6;
      const x = at.x + Math.cos(a) * radius * (0.42 + t * 0.27);
      const y = at.y + Math.sin(a) * radius * 0.22 - radius * (0.3 + t * 1.26);
      const size = radius * (0.105 + (i % 3) * 0.022);
      g.moveTo(x - size, y + size)
        .quadraticCurveTo(x - size, y - size * 0.72, x + size, y - size)
        .quadraticCurveTo(x + size * 0.93, y + size, x - size, y + size)
        .fill({ color: JADE, alpha: fade * 0.87 });
    }
    return true;
  }
  if (style === 'totemGuardContact') {
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    for (let i = -2; i <= 2; i++) {
      const front = radius * (0.42 + t * 0.76 + Math.abs(i) * 0.045);
      const span = radius * i * (0.15 + t * 0.2);
      const x = at.x + dir.x * front - dir.y * span;
      const y = at.y + dir.y * front + dir.x * span;
      g.moveTo(x - dir.x * radius * 0.26, y - dir.y * radius * 0.26)
        .lineTo(x, y)
        .stroke({
          color: AMBER,
          alpha: fade ** 2,
          width: Math.max(1.7, radius * 0.08),
          cap: 'round',
        });
    }
    return true;
  }
  if (style === 'spiritShelter') {
    for (let i = 0; i < 12; i++) {
      const a = angle + (i * Math.PI) / 6;
      const r = radius * (0.46 + t * 0.54);
      const x = at.x + Math.cos(a) * r;
      const y = at.y + Math.sin(a) * r;
      const size = Math.max(2, radius * 0.033);
      g.poly([x, y - size, x + size, y, x, y + size, x - size, y]).fill({
        color: AMBER,
        alpha: fade * 0.82,
      });
    }
    return true;
  }
  return false;
}

export function drawTotemGuard(g: Graphics, at: Vec2, r: number, aim: Vec2, charges: number): void {
  const angle = Math.atan2(aim.y, aim.x);
  const d = r + 6;
  for (let i = 0; i < charges; i++) {
    const a = angle + (i - (charges - 1) * 0.5) * Math.min(0.48, 1.8 / Math.max(1, charges - 1));
    const x = at.x + Math.cos(a) * d;
    const y = at.y + Math.sin(a) * d;
    const s = Math.max(3.5, r * 0.35);
    // Each amber claw is a live frontal charge, including the last charge.
    g.moveTo(x - Math.sin(a) * s, y + Math.cos(a) * s)
      .quadraticCurveTo(
        x + Math.cos(a) * s * 1.85,
        y + Math.sin(a) * s * 1.85,
        x + Math.sin(a) * s,
        y - Math.cos(a) * s,
      )
      .quadraticCurveTo(
        x - Math.cos(a) * s * 0.5,
        y - Math.sin(a) * s * 0.5,
        x - Math.sin(a) * s,
        y + Math.cos(a) * s,
      )
      .fill({ color: AMBER, alpha: 0.92 })
      .stroke({ color: 0x6a4b3b, width: 1.2, alpha: 0.96 });
  }
}

export function drawTotemSpiritState(
  g: Graphics,
  at: Vec2,
  r: number,
  buff: BuffView,
  time: number,
): void {
  const bear = buff.visual === 'totemBear';
  const wolf = buff.visual === 'totemWolf';
  const fade = Math.min(1, buff.remaining * 3);
  const color = bear ? AMBER : wolf ? ICE : JADE;
  if (bear || wolf) {
    const beat = 0.5 + 0.5 * Math.sin(time * (wolf ? 5.2 : 2.95));
    const echo = { x: at.x + r * (wolf ? 0.92 : -0.96), y: at.y - r * (1.51 + beat * 0.15) };
    const alpha = fade * (0.56 + beat * 0.22);
    if (bear) bearMask(g, echo, r * 0.63, alpha);
    else wolfMask(g, echo, r * 0.64, alpha);
  }
  for (const side of [-1, 1]) {
    const phase = (time * (wolf ? 2.6 : 1.1) + (side > 0 ? 0.5 : 0)) % 1;
    const distance = wolf ? 0.6 + phase * 0.36 : bear ? 1.1 : 0.75 + phase * 0.24;
    const x = at.x + side * r * distance;
    const y = at.y + r * (wolf ? 0.71 + phase * 0.35 : 0.81 - phase * 0.56);
    const s = Math.max(2, r * (bear ? 0.26 : 0.19));
    g.moveTo(x - s, y + s * 0.4)
      .quadraticCurveTo(x + side * s * 0.48, y + s * 0.84, x + side * s * 1.05, y - s)
      .stroke({
        color,
        width: Math.max(1.6, s * 0.62),
        alpha: fade * (0.9 - 0.36 * phase),
        cap: 'round',
      });
  }
}

export function drawTotemAbsorption(
  g: Graphics,
  at: Vec2,
  radius: number,
  time: number,
  style: AbsorptionVisual,
): void {
  const color = style === 'spiritReserve' ? JADE : AMBER;
  const r = radius + 7;
  for (const side of [-1, 1]) {
    const lift = r * (0.88 + 0.1 * Math.sin(time * 3));
    const x = at.x + side * r * 0.67;
    const y = at.y - radius * 0.28;
    g.moveTo(x, y - lift)
      .quadraticCurveTo(x + side * r * 0.85, y - lift * 0.19, x + side * r * 0.26, y + lift * 0.68)
      .quadraticCurveTo(x + side * r * 0.04, y + lift * 0.91, x - side * r * 0.44, y + lift * 0.88)
      .quadraticCurveTo(x + side * r * 0.18, y + lift * 0.17, x, y - lift)
      .fill({ color, alpha: 0.23 })
      .stroke({ color, alpha: 0.82, width: Math.max(1.45, r * 0.083) });
    if (style === 'bearReserve')
      g.moveTo(x + side * r * 0.24, y - lift * 0.49)
        .lineTo(x + side * r * 0.4, y + lift * 0.27)
        .stroke({ color, alpha: 0.73, width: 1.5 });
  }
  drawSupportSymbol(g, 'absorb', at.x, at.y - r * 1.43, 4.5, 0.88);
}

function earthStone(g: Graphics, at: Vec2, r: number, alpha: number, ward: boolean): void {
  const { x, y } = at;
  g.ellipse(x, y + r * 0.45, r * 0.92, r * 0.26).fill({ color: 0x241914, alpha: alpha * 0.75 });
  g.poly([
    x - r * 0.84,
    y + r * 0.43,
    x - r * 0.68,
    y - r * 0.35,
    x - r * 0.32,
    y - r * 0.75,
    x + r * 0.44,
    y - r * 0.82,
    x + r * 0.71,
    y - r * 0.32,
    x + r * 0.78,
    y + r * 0.37,
    x + r * 0.06,
    y + r * 0.62,
  ])
    .fill({ color: 0x684f45, alpha })
    .stroke({ color: 0xd0a47e, width: Math.max(1, r * 0.084), alpha });
  g.poly([
    x - r * 0.68,
    y - r * 0.35,
    x - r * 0.32,
    y - r * 0.75,
    x + r * 0.44,
    y - r * 0.82,
    x + r * 0.37,
    y - r * 0.32,
    x - r * 0.1,
    y - r * 0.1,
  ]).fill({ color: 0xb78b6c, alpha });
  const color = ward ? JADE : AMBER;
  g.moveTo(x - r * 0.42, y - r * 0.12)
    .lineTo(x - r * 0.12, y + r * 0.17)
    .lineTo(x + r * 0.22, y - r * 0.16)
    .moveTo(x - r * 0.12, y + r * 0.17)
    .lineTo(x - r * 0.08, y + r * 0.43)
    .stroke({ color, width: Math.max(1.15, r * 0.11), alpha: alpha * 0.95 });
}

/** A travelling stone, the full landed field, and its half-second pulse. */
export function drawEarthTotem(
  g: Graphics,
  z: ZoneView,
  at: Vec2,
  scale: number,
  time: number,
): void {
  const radius = z.radius * scale;
  const armRemaining = z.armRemaining ?? 0;
  const arming = armRemaining > 0;
  const ward = !!z.supportKinds?.includes('protect');
  const age = z.duration - z.remaining;
  const alpha = arming ? 0.55 : Math.min(1, z.remaining / 0.34);
  const phase = ((age + 1e-5) % ZONE_TICK_INTERVAL) / 0.27;
  const pulse = age >= ZONE_TICK_INTERVAL - 1e-5 ? Math.max(0, 1 - phase) : 0;
  const stoneSize = Math.max(4, radius * 0.12);
  if (!arming)
    g.circle(at.x, at.y, radius).fill({ color: 0x956343, alpha: alpha * (0.11 + pulse * 0.06) });
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const size = stoneSize * (0.48 + (i % 3) * 0.1);
    const edge = radius - size;
    const x = at.x + dx * edge;
    const y = at.y + dy * edge;
    earthStone(g, { x, y }, size, alpha, ward);
    if (arming) continue;
    const seam = radius * (0.34 + (i % 3) * 0.075 - pulse * 0.16);
    g.moveTo(at.x + dx * seam, at.y + dy * seam)
      .lineTo(at.x + dx * radius * 0.65 - dy * size, at.y + dy * radius * 0.65 + dx * size)
      .lineTo(x, y)
      .stroke({
        color: AMBER,
        width: Math.max(1, stoneSize * 0.16),
        alpha: alpha * (0.22 + pulse * 0.72),
      });
    if (ward && i % 2 === 0) {
      const flutter = Math.sin(time * 7 + i) * size;
      g.moveTo(x, y)
        .quadraticCurveTo(x - size * 0.35, y - size * 1.57, x + flutter, y - size * 2.6)
        .quadraticCurveTo(x + size * 0.99, y - size * 1.47, x, y)
        .fill({ color: JADE, alpha: alpha * 0.83 });
    }
  }
  if (arming) {
    const progress = clamp(1 - armRemaining / (z.armTotal ?? 1), 0, 1);
    const offset = sub(z.armFrom ?? z.pos, z.pos);
    earthStone(
      g,
      {
        x: at.x + offset.x * scale * (1 - progress),
        y: at.y + offset.y * scale * (1 - progress) - Math.sin(progress * Math.PI) * radius * 0.31,
      },
      stoneSize * (0.73 + progress * 0.43),
      0.97,
      ward,
    );
    return;
  }
  const rise = 1 - Math.max(0, 1 - age / 0.28) * 0.43 + pulse * 0.13;
  earthStone(g, { x: at.x, y: at.y - stoneSize * 0.55 }, stoneSize * 1.97 * rise, alpha, ward);
  const marks = z.supportKinds ?? [];
  marks.forEach((kind, i) =>
    drawSupportSymbol(
      g,
      kind,
      at.x + (i - (marks.length - 1) * 0.5) * 14,
      at.y + stoneSize * 1.66,
      5,
      alpha,
    ),
  );
}
