import type { Graphics } from 'pixi.js';
import type { BuffView, ProjectileView, SkillArea, Vec2, ZoneView } from '../../engine/core/types';
import { sub as torusSub } from '../../engine/core/torus';

const SILVER = 0xd6eeff;
const INK = 0x292144;
const GLASS = 0xaeb4fa;
const CYAN = 0xa1f0f4;
const GOLD = 0xfed29a;
const VENOM = 0xc6e767;
const TAU = Math.PI * 2;

function axes(p: Vec2, heading: number) {
  const ux = Math.cos(heading);
  const uy = Math.sin(heading);
  return (along: number, across = 0) =>
    [p.x + ux * along - uy * across, p.y + uy * along + ux * across] as const;
}

function facets(
  g: Graphics,
  p: Vec2,
  angle: number,
  len: number,
  width: number,
  color: number,
  alpha: number,
): void {
  const at = axes(p, angle);
  g.poly([...at(-len * 0.68), ...at(-len * 0.14, width), ...at(len), ...at(0, -width)]).fill({
    color,
    alpha: alpha * 0.52,
  });
  g.poly([...at(-len * 0.45), ...at(-len * 0.14, width), ...at(len), ...at(len * 0.13)]).fill({
    color: SILVER,
    alpha,
  });
}

export function drawRogueProjectile(
  g: Graphics,
  projectile: ProjectileView,
  pos: Vec2,
  scale: number,
  time: number,
): boolean {
  const art = projectile.presentation;
  const blade = art === 'rogueDeadlyThrow' || art === 'rogueSeekingBlade';
  const hand = art === 'rogueMageHand' || art === 'rogueThreadingBolt';
  if (!blade && !hand) return false;
  const grand = art === 'rogueSeekingBlade' || art === 'rogueThreadingBolt';
  const heading = Math.atan2(projectile.vel.y, projectile.vel.x);
  const at = axes(pos, heading);
  const spin = time * (blade ? 26 : 11) + projectile.id * 0.71;
  if (blade) {
    const width = (2 + Math.abs(Math.cos(spin)) * 4) * scale;
    const len = (grand ? 19 : 15) * scale;
    g.poly([
      ...at(-len * 1.15),
      ...at(-len * 0.41, -width),
      ...at(len * 0.25, -width),
      ...at(len),
      ...at(-len * 0.23, width),
    ]).fill({ color: 0x2e2e3d, alpha: 0.98 });
    facets(g, pos, heading, len, width, grand ? GOLD : 0x9faec5, 0.98);
    g.moveTo(...at(-len * 0.45, -width * 1.15))
      .lineTo(...at(-len * 0.5, width * 1.25))
      .stroke({ color: 0xbca08b, width: Math.max(1.1, 2.4 * scale), cap: 'round' });
    for (let i = 0; i < (grand ? 8 : 4); i++) {
      const phase = (time * 2.8 + i * 0.618) % 1;
      const side = (i % 2 === 0 ? -1 : 1) * (1 + phase * 5) * scale;
      const back = (-19 - phase * 29) * scale;
      g.moveTo(...at(back, side))
        .lineTo(...at(back - (5 + (i % 3) * 2) * scale, side))
        .stroke({
          color: grand ? GOLD : SILVER,
          width: Math.max(0.75, scale * 1.6),
          alpha: (1 - phase) * 0.82,
        });
    }
    return true;
  }
  // The spectral palm is drawn around the dart. Its fingers open and close across
  // the flight axis, while Threading Bolt draws two strands through the same hand.
  for (let strand = 0; strand < (grand ? 2 : 1); strand++) {
    const wing = grand ? (strand ? -1 : 1) : 1;
    for (let i = 0; i < 11; i++) {
      const phase = (time * 2.1 + i / 11) % 1;
      const width = Math.sin(phase * Math.PI) * (grand ? 8 : 4);
      const offset = Math.sin(phase * TAU + spin) * width * wing * scale;
      const [x, y] = at((-11 - phase * 41) * scale, offset);
      g.ellipse(x, y, Math.max(0.8, scale * 2.4), Math.max(0.65, scale * 1.35)).fill({
        color: grand && strand ? CYAN : GLASS,
        alpha: (1 - phase) * 0.8,
      });
    }
  }
  g.poly([
    ...at(-17 * scale),
    ...at(-9 * scale, -7 * scale),
    ...at(1 * scale, -6 * scale),
    ...at(5 * scale),
    ...at(1 * scale, 6 * scale),
    ...at(-9 * scale, 7 * scale),
  ]).fill({ color: INK, alpha: 0.78 });
  for (let finger = 0; finger < 4; finger++) {
    const side = (finger - 1.5) * scale;
    const open = Math.sin(spin + finger * 0.64);
    g.moveTo(...at(-8 * scale, side * 3.4))
      .quadraticCurveTo(
        ...at(2 * scale, side * (4.8 + open * 1.5)),
        ...at((6 + open * 3 - Math.abs(finger - 1) * 1.4) * scale, side * 2.05),
      )
      .stroke({
        color: finger === 1 ? SILVER : GLASS,
        width: Math.max(1.05, scale * 2.5),
        alpha: 0.95,
        cap: 'round',
      });
  }
  facets(g, pos, heading, 13 * scale, 2.9 * scale, grand ? CYAN : GLASS, 0.97);
  return true;
}

export function drawRogueField(
  g: Graphics,
  zone: ZoneView,
  pos: Vec2,
  scale: number,
  time: number,
): void {
  const r = zone.radius * scale;
  const age = zone.duration - zone.remaining;
  const fade = Math.min(1, zone.remaining * 3);
  const smoke = zone.rogueField === 'smoke' || zone.rogueField === 'cover';
  if (smoke) {
    const cover = zone.rogueField === 'cover';
    const lift = Math.min(1, age * 4);
    for (let i = 0; i < (cover ? 20 : 13); i++) {
      const drift = (i * 0.618 + time * (cover ? 0.46 : 0.32)) % 1;
      const angle = i * 2.39996 + time * (cover ? 1.37 : 0.53);
      const at = axes(pos, angle);
      const px = r * (0.29 + drift * 0.65) * (0.65 + lift * 0.35);
      const opacity = Math.sin(drift * Math.PI) * fade;
      const [x, y] = at(px, Math.sin(time * 1.24 + i) * r * 0.085);
      g.ellipse(x, y - 5 * scale * drift, r * 0.049, Math.max(0.7, r * 0.012)).fill({
        color: cover ? 0xe3e0f5 : 0xa8b8cd,
        alpha: opacity * 0.36,
      });
    }
    if (age < 0.29) {
      const size = Math.max(2, 5 * scale * (1 - age));
      g.circle(pos.x, pos.y, size).fill({ color: 0x332a41, alpha: 1 - age * 3 });
      for (let i = 0; i < 5; i++) {
        const at = axes(pos, i * 2.39996);
        const [x, y] = at(r * age * 2.1);
        facets(g, { x, y }, i * 1.2 + time * 7, size * 0.54, size * 0.22, GOLD, 1 - age * 3);
      }
    }
    return;
  }

  const living = zone.rogueField === 'livingSnare';
  const arming = (zone.armRemaining ?? 0) > 0;
  const progress = arming ? 1 - zone.armRemaining! / (zone.armTotal || 1) : 1;
  const grow = arming ? 0.22 + progress * 0.25 : 0.58 + Math.min(1, age * 4) * 0.42;
  const rotation = zone.id * 0.62;
  const strands = living ? 11 : 8;
  const node = (index: number, reach: number): readonly [number, number] => {
    const theta = rotation + (index * TAU) / strands;
    const radius = r * reach;
    const twist = Math.sin(time * 3.4 + index * 1.1 - reach * 4) * (1 - reach) * 0.1;
    return [pos.x + Math.cos(theta + twist) * radius, pos.y + Math.sin(theta + twist) * radius];
  };
  // Tension changes between fixed anchors. Moving specular glints run down the
  // threads, so the whole field remains legible even during the fade.
  for (let i = 0; i < strands; i++) {
    const end = node(i, 0.97);
    g.moveTo(pos.x, pos.y)
      .lineTo(...end)
      .stroke({
        color: INK,
        width: Math.max(1.1, r * 0.023),
        alpha: (arming ? 0.32 : 0.6) * fade,
      });
    g.moveTo(pos.x, pos.y)
      .lineTo(...end)
      .stroke({
        color: living ? CYAN : GLASS,
        width: Math.max(0.85, r * 0.008),
        alpha: (arming ? 0.32 : 0.62) * fade,
      });
    const phase = (time * (living ? 0.79 : 0.46) + i * 0.618) % 1;
    for (let tier = 1; tier <= (living ? 4 : 3); tier++) {
      const reach = grow * (0.17 + tier * (living ? 0.18 : 0.23));
      const left = node(i, reach);
      const right = node(i + 1, reach);
      const mid = node(i + 0.5, reach * (0.88 + Math.sin(time * 4 + i + tier) * 0.038));
      g.moveTo(...left)
        .quadraticCurveTo(...mid, ...right)
        .stroke({
          color: (tier + i) % 3 ? GLASS : SILVER,
          width: Math.max(0.85, r * 0.012),
          alpha: (arming ? 0.32 : 0.63) * fade,
        });
    }
    const [x, y] = node(i, 0.19 + phase * 0.75);
    g.circle(x, y, Math.max(0.95, r * 0.021)).fill({
      color: SILVER,
      alpha: Math.sin(phase * Math.PI) * fade * (arming ? 0.48 : 0.92),
    });
  }
  if (arming && zone.armFrom) {
    const delta = torusSub(zone.armFrom, zone.pos);
    const knot = {
      x: pos.x + delta.x * (1 - progress) * scale,
      y: pos.y + delta.y * (1 - progress) * scale - Math.sin(progress * Math.PI) * 25 * scale,
    };
    const size = Math.max(5, scale * 11);
    for (let i = 0; i < 3; i++)
      facets(g, knot, time * 13 + (i * TAU) / 3, size, size * 0.25, GLASS, 0.96);
  }
}

export function drawRogueArea(
  g: Graphics,
  p: Vec2,
  area: SkillArea,
  scale: number,
  age: number,
): boolean {
  const r = area.radius * scale;
  const fade = 1 - age;
  const at = axes(p, area.angle);
  switch (area.style) {
    case 'rogueDeathStrike':
    case 'rogueMirrorCut': {
      const mirror = area.style === 'rogueMirrorCut';
      const reach = area.range * scale;
      for (let i = 0; i < (mirror ? 9 : 5); i++) {
        const angle = area.angle + (i / (mirror ? 4 : 2) - 1) * area.halfAngle;
        const offset = axes(p, angle);
        const [x, y] = offset(reach * (0.91 - age * 0.26));
        const len = reach * (mirror ? 0.22 : 0.29) * fade;
        facets(
          g,
          { x, y },
          angle + (mirror ? 0.96 - i * 0.14 : 0),
          len,
          Math.max(0.7, len * 0.15),
          mirror ? CYAN : GOLD,
          fade * 0.87,
        );
      }
      return true;
    }
    case 'rogueEchoingCut':
    case 'rogueEchoContact': {
      const contact = area.style === 'rogueEchoContact';
      const reach = contact ? Math.max(10, r * 0.93) : area.range * scale;
      for (let i = 0; i < 2; i++) {
        const phase = Math.max(0, Math.min(1, (age - i * 0.18) / (1 - i * 0.18)));
        if (i && age < 0.18) continue;
        const direction = area.angle + (i ? 1 : -1) * (contact ? 0.65 : area.halfAngle * 0.68);
        const cut = axes(p, direction);
        const start = contact ? -reach * 0.73 : reach * 0.21;
        const tip = reach * (0.88 + phase * (contact ? 0.51 : 0.12));
        const bend = reach * (i ? -0.48 : 0.41);
        const alpha = (1 - phase) * (i ? 0.82 : 0.94);
        g.moveTo(...cut(start))
          .quadraticCurveTo(...cut(reach * 0.46, bend), ...cut(tip))
          .quadraticCurveTo(...cut(reach * 0.56, bend * 0.38), ...cut(start))
          .fill({ color: i ? 0x755bac : 0x997dcd, alpha: alpha * 0.63 });
        g.moveTo(...cut(start))
          .quadraticCurveTo(...cut(reach * 0.46, bend), ...cut(tip))
          .stroke({
            color: i ? 0xd9aaff : 0xf9edff,
            width: Math.max(1.25, reach * 0.057 * (1 - phase * 0.34)),
            alpha,
            cap: 'round',
          });
        for (let shard = 0; shard < 4; shard++) {
          const [x, y] = cut(tip * (0.66 + shard * 0.11), bend * (0.35 + phase * 0.71));
          facets(
            g,
            { x, y },
            direction + phase * 1.4,
            Math.max(2, reach * 0.12),
            reach * 0.028,
            0xc99af7,
            alpha,
          );
        }
      }
      return true;
    }
    case 'rogueShieldContact': {
      const tint = area.amplified ? GOLD : CYAN;
      const impactR = Math.max(8, r);
      const rebound = impactR * (1.18 + age * 0.93);
      g.moveTo(...at(rebound, -impactR * 1.08))
        .quadraticCurveTo(...at(rebound + impactR * 0.83, 0), ...at(rebound, impactR * 1.08))
        .stroke({ color: tint, width: Math.max(1.4, impactR * 0.2) * fade, alpha: fade });
      for (let i = 0; i < 8; i++) {
        const side = (i - 3.5) * impactR * 0.32;
        const [x, y] = at(rebound + Math.sin(i * 6) * impactR * age, side * (1 + age * 0.8));
        const size = Math.max(2.4, impactR * (0.22 + (i % 3) * 0.08)) * fade;
        facets(g, { x, y }, area.angle + i * 0.83 + age * 4, size, size * 0.5, tint, fade);
      }
      return true;
    }
    case 'rogueBladeContact':
    case 'rogueBoltContact':
    case 'rogueCoatContact':
    case 'rogueSpellbladeContact':
    case 'rogueExecution': {
      const execution = area.style === 'rogueExecution';
      const poison = area.style === 'rogueCoatContact';
      const steel = area.style === 'rogueBladeContact';
      const color = poison ? VENOM : steel || execution ? GOLD : CYAN;
      const impactR = Math.max(8, r * (steel ? 0.57 : 0.82));
      for (let i = 0; i < (area.amplified ? 12 : 7); i++) {
        const direction = area.angle + (i - 3) * (execution ? TAU / 7 : 0.42);
        const move = axes(p, direction);
        const extension = impactR * (0.31 + age * (0.95 + (i % 3) * 0.27));
        const [x, y] = move(extension, Math.sin(i * 7.1) * age * impactR * 0.3);
        const size = impactR * (0.25 + (i % 3) * 0.1) * fade;
        if (poison)
          g.ellipse(
            x,
            y - age * impactR * 0.55,
            Math.max(0.75, size * 0.37),
            Math.max(0.8, size * 0.65),
          ).fill({ color, alpha: fade * 0.9 });
        else
          facets(
            g,
            { x, y },
            direction + age * i * 0.16,
            size,
            Math.max(0.75, size * 0.28),
            color,
            fade,
          );
      }
      return true;
    }
    default:
      return false;
  }
}

export function drawRogueGuard(
  g: Graphics,
  p: Vec2,
  r: number,
  angle: number,
  time: number,
  guards: readonly BuffView[],
): void {
  const plates = guards.flatMap((guard) => Array.from({ length: guard.mult }, () => guard));
  for (const [i, plate] of plates.entries()) {
    const sleight = plate.visual === 'rogueSleight';
    const color = sleight ? GOLD : CYAN;
    const bearing = angle + (i - (plates.length - 1) / 2) * 0.49;
    const ripple = Math.sin(time * 4.7 + i * 1.8);
    const at = axes(p, bearing);
    const depth = (1.57 + (plates.length > 1 ? (i % 2) * 0.37 : 0) + ripple * 0.06) * r;
    const [x, y] = at(depth);
    const width = r * (0.61 + Math.abs(Math.sin(bearing)) * 0.39);
    const point = (u: number, v: number) =>
      [x + width * u, y + r * (v - 0.46 + u * Math.cos(bearing) * 0.35)] as const;
    const bright = Math.min(1, plate.remaining * 4);
    const top = point(sleight ? 0.14 : 0, -1.22);
    const left = point(-0.91, -0.62);
    const right = point(0.91, -0.62);
    const tip = point(sleight ? -0.12 : 0, 1.02);
    const center = point(ripple * 0.13, -0.23);
    g.moveTo(...top)
      .quadraticCurveTo(...point(-0.49, -0.84), ...left)
      .quadraticCurveTo(...point(-0.96, 0.34), ...tip)
      .quadraticCurveTo(...point(0.96, 0.34), ...right)
      .quadraticCurveTo(...point(0.49, -0.84), ...top)
      .fill({ color: sleight ? 0x685086 : 0x4965a0, alpha: bright * 0.6 })
      .stroke({ color: INK, alpha: bright * 0.93, width: Math.max(1.8, r * 0.19) });
    g.poly([...top, ...left, ...center]).fill({ color: 0xe3d7ff, alpha: bright * 0.5 });
    g.poly([...right, ...center, ...tip]).fill({ color, alpha: bright * 0.32 });
    g.moveTo(...top)
      .quadraticCurveTo(...point(-0.49, -0.84), ...left)
      .quadraticCurveTo(...point(-0.96, 0.34), ...tip)
      .quadraticCurveTo(...point(0.96, 0.34), ...right)
      .quadraticCurveTo(...point(0.49, -0.84), ...top)
      .stroke({ color, alpha: bright, width: Math.max(1.35, r * 0.12), cap: 'round' });
    g.moveTo(...top)
      .lineTo(...center)
      .lineTo(...tip)
      .stroke({
        color: SILVER,
        width: Math.max(0.85, r * 0.065),
        alpha: bright * 0.69,
      });
    for (let strand = 0; strand < 2; strand++) {
      const phase = (time * 1.24 + i * 0.41 + strand * 0.5) % 1;
      const u = phase * 1.36 - 0.68;
      g.moveTo(...point(u, -0.75 + Math.abs(u) * 0.45))
        .lineTo(...point(u - 0.12, 0.62 - Math.abs(u) * 0.72))
        .stroke({
          color: strand ? SILVER : 0xffffff,
          width: Math.max(1.2, r * 0.14),
          alpha: bright * Math.sin(phase * Math.PI) * 0.81,
          cap: 'round',
        });
    }
    const [cx, cy] = center;
    facets(g, { x: cx, y: cy }, -Math.PI / 2 + ripple * 0.13, r * 0.26, r * 0.13, color, bright);
  }
}

/** Front threads wrap the rooted body. The moving light shows tension in the mesh. */
export function drawRogueBindingWeb(
  g: Graphics,
  p: Vec2,
  r: number,
  time: number,
  remaining: number,
): void {
  const fade = Math.min(1, remaining * 4);
  const sway = Math.sin(time * 4.8) * r * 0.07;
  const anchor = (side: number, height: number): [number, number] => [
    p.x + side * r * (0.94 + Math.cos(height * Math.PI) * 0.22) + sway * height,
    p.y + r * (0.78 - height * 2.03),
  ];
  for (let i = 0; i < 5; i++) {
    const level = i * 0.2;
    const left = anchor(-1, level + (i % 2) * 0.09);
    const right = anchor(1, level + ((i + 1) % 2) * 0.08);
    const sag = r * (0.2 + Math.sin(time * 5.4 + i * 0.9) * 0.072);
    const centerY = (left[1] + right[1]) / 2 + sag;
    g.moveTo(...left)
      .quadraticCurveTo(p.x, centerY, ...right)
      .stroke({ color: INK, width: Math.max(1.85, r * 0.11), alpha: fade * 0.84 });
    g.moveTo(...left)
      .quadraticCurveTo(p.x, centerY, ...right)
      .stroke({ color: i % 2 ? SILVER : GLASS, width: Math.max(1, r * 0.05), alpha: fade * 0.89 });
    const t = (i * 0.618 + time * 0.86) % 1;
    const glintX = left[0] * (1 - t) ** 2 + p.x * 2 * t * (1 - t) + right[0] * t ** 2;
    const glintY = left[1] * (1 - t) ** 2 + centerY * 2 * t * (1 - t) + right[1] * t ** 2;
    g.circle(glintX, glintY, Math.max(1, r * 0.071)).fill({ color: CYAN, alpha: fade * 0.96 });
  }
  for (const side of [-1, 1]) {
    const foot = anchor(side, 0);
    g.moveTo(...foot)
      .quadraticCurveTo(p.x + side * r * 0.35, p.y + r * 0.45, ...anchor(-side, 0.98))
      .stroke({ color: SILVER, width: Math.max(1.2, r * 0.075), alpha: fade * 0.91 });
    g.moveTo(p.x + side * r * 0.32, p.y + r * 0.83)
      .quadraticCurveTo(p.x + side * r * 0.57, p.y - r * 0.29, ...anchor(side, 0.98))
      .stroke({ color: GLASS, width: Math.max(0.9, r * 0.046), alpha: fade * 0.8 });
    g.circle(...foot, Math.max(1.4, r * 0.09)).fill({ color: SILVER, alpha: fade });
  }
}

export function drawRogueBuff(
  g: Graphics,
  p: Vec2,
  r: number,
  buff: BuffView,
  time: number,
): boolean {
  const fade = Math.min(1, buff.remaining * 4);
  switch (buff.visual) {
    case 'rogueMirrorPhase':
    case 'rogueCunning':
    case 'rogueSleightSpeed':
    case 'rogueSmokeSpeed':
    case 'rogueWebSpeed': {
      const mirror = buff.visual === 'rogueMirrorPhase';
      const snared = buff.visual === 'rogueCunning';
      const warm = buff.visual === 'rogueSleightSpeed';
      const smoke = buff.visual === 'rogueSmokeSpeed';
      const color = mirror ? SILVER : warm ? GOLD : smoke ? 0xc4c1d7 : CYAN;
      for (let i = 0; i < (mirror ? 8 : 5); i++) {
        const phase = (time * (mirror ? 2.5 : 1.45) + i * 0.618) % 1;
        const angle = i * 2.39996 + (snared ? 0 : time * 1.7);
        const x = p.x + Math.cos(angle) * r * (0.69 + phase * 0.49);
        const y = p.y + Math.sin(angle) * r * (mirror ? 0.57 : 0.37) + r * (mirror ? -0.51 : 0.52);
        const size = r * (0.13 + (1 - phase) * 0.19);
        facets(
          g,
          { x, y },
          angle + phase,
          size,
          Math.max(0.7, size * 0.27),
          color,
          Math.sin(phase * Math.PI) * fade,
        );
        if (snared)
          g.moveTo(x - size, y + r * 0.19)
            .quadraticCurveTo(x, y - size, x + size, y + r * 0.21)
            .stroke({ color, alpha: fade * 0.69, width: Math.max(1.0, size * 0.31) });
      }
      return true;
    }
    default:
      if (buff.kind !== 'grandOpening') return false;
      for (let i = 0; i < 3; i++) {
        const angle = (i * TAU) / 3 + Math.sin(time * 4) * 0.18;
        const at = axes({ x: p.x + r * 0.7, y: p.y + r * 0.62 }, angle);
        const [x, y] = at(r * (0.29 + Math.sin(time * 7) * 0.055));
        facets(g, { x, y }, angle + Math.PI, Math.max(3.5, r * 0.19), r * 0.077, GOLD, fade);
      }
      return true;
  }
}
