import type { Graphics } from 'pixi.js';
import type { BuffView, ProjectileView, SkillArea, Vec2, ZoneView } from '../../engine/core/types';
import { sub as torusSub } from '../../engine/core/torus';

const JADE = 0x6fe2ab;
const FOAM = 0xe0fff0;
const GOLD = 0xffe3a3;
const VIOLET = 0xc0a3fd;
const SHADE = 0x2a184c;
const SILVER = 0xeee1ff;
const TAU = Math.PI * 2;

function at(origin: Vec2, distance: number, angle: number, sideways = 0): Vec2 {
  return {
    x: origin.x + Math.cos(angle) * distance - Math.sin(angle) * sideways,
    y: origin.y + Math.sin(angle) * distance + Math.cos(angle) * sideways,
  };
}

function ribbon(
  g: Graphics,
  tip: Vec2,
  angle: number,
  length: number,
  width: number,
  color: number,
  alpha: number,
): void {
  // Individually sized grains leave gaps, so several wakes can overlap without
  // turning into a row of identical solid silhouettes.
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    const drift = Math.sin(t * Math.PI) * width * (0.45 + i * 0.13);
    const grain = at(tip, -length * t, angle, drift);
    g.circle(grain.x, grain.y, Math.max(0.6, Math.abs(width) * (0.21 - t * 0.12))).fill({
      color,
      alpha: alpha * (0.88 - t * 0.53),
    });
  }
}

/** Continuous wave fronts mark the resolved angle and reach even at initial contact. */
export function drawPalmWave(
  g: Graphics,
  origin: Vec2,
  reach: number,
  angle: number,
  half: number,
  age: number,
  returning: boolean,
  flow: boolean,
  opacity = 1,
  attached = false,
): void {
  const alpha = (attached ? 1 : 1 - age) * opacity;
  const palette = returning ? 0x79c9ff : JADE;
  for (let i = 0; i < 18; i++) {
    const phase = (i * 0.618 + (returning ? -age : age) * 0.81 + 2) % 1;
    const heading = angle + Math.sin(i * 12.97 + age * 2.4) * half;
    const foam = at(origin, reach * (0.42 + phase * 0.58), heading);
    const tail = at(foam, reach * (returning ? 0.045 : -0.045), heading);
    g.moveTo(tail.x, tail.y)
      .lineTo(foam.x, foam.y)
      .stroke({
        color: flow ? GOLD : FOAM,
        width: Math.max(1, reach * 0.022),
        alpha: alpha * Math.sin(phase * Math.PI),
      });
  }
  for (let i = 0; i < 7; i++) {
    const heading = angle + (i / 3 - 1) * half;
    const bead = at(origin, reach * (attached ? 1 : 1 - age * (returning ? 0.31 : -0.13)), heading);
    ribbon(
      g,
      bead,
      heading + (returning ? Math.PI : 0),
      reach * 0.14,
      reach * 0.036,
      palette,
      alpha * 0.8,
    );
  }
}

export function drawBarragePalm(
  g: Graphics,
  origin: Vec2,
  reach: number,
  angle: number,
  half: number,
  hand: number,
  age: number,
  flow: boolean,
  opacity = 1,
  attached = false,
): void {
  const alpha = (attached ? 1 - age * 0.5 : 1 - age) * opacity;
  const sign = hand === 0 ? -1 : 1;
  for (let i = 0; i < 5; i++) {
    const heading = angle + (i / 2 - 1) * half * 0.98;
    const tip = at(origin, reach * (attached ? 1 : 1 - age * 0.11), heading);
    const twist = heading + sign * 0.39;
    const length = reach * (0.7 - 0.1 * Math.abs(i - 2)) * (1 - age * 0.35);
    ribbon(g, tip, twist, length, reach * 0.21 * sign, JADE, alpha * 0.67);
    ribbon(g, tip, twist, length * 0.57, reach * 0.085 * sign, flow ? GOLD : FOAM, alpha * 0.95);
  }
}

export function drawShadowSwipe(
  g: Graphics,
  p: Vec2,
  reach: number,
  angle: number,
  half: number,
  age: number,
  grand: boolean,
  flow: boolean,
  opacity = 1,
  attached = false,
): void {
  const fade = (1 - age * (attached ? 0.54 : 1)) * opacity;
  for (let i = 0; i < 7; i++) {
    const vector = angle + (i / 3 - 1) * half;
    const tip = at(p, reach * (attached ? 1 : 1 + age * 0.05), vector);
    const length = reach * (0.58 + Math.sin(i * 1.6 + (attached ? age * 5 : 0)) * 0.16);
    const heading = vector - 0.62;
    ribbon(g, tip, heading, length, reach * 0.24, SHADE, fade * 0.94);
    ribbon(g, tip, heading, length * 0.55, reach * 0.1, flow ? GOLD : SILVER, fade * 0.86);
    if (grand) {
      const counter = at(tip, -reach * 0.23, vector, reach * 0.08);
      ribbon(g, counter, vector + 0.93, length * 0.8, -reach * 0.1, VIOLET, fade * 0.89);
    }
  }
}

export function drawShadowDart(
  g: Graphics,
  projectile: ProjectileView,
  origin: Vec2,
  scale: number,
): void {
  const angle = Math.atan2(projectile.vel.y, projectile.vel.x);
  const grand = projectile.presentation === 'splinteringDart';
  const size = Math.max(4, (grand ? 10 : 8) * scale);
  const tip = at(origin, size * 0.85, angle);
  for (const side of grand ? [-1, 0, 1] : [0]) {
    const blade = at(tip, -Math.abs(side) * size * 0.25, angle, side * size * 0.55);
    ribbon(g, blade, angle - side * 0.2, size * 3.2, size * 0.57, SHADE, 0.93);
    ribbon(g, blade, angle - side * 0.2, size * 1.8, size * 0.21, side ? VIOLET : SILVER, 1);
  }
}

export function drawShadowCloud(
  g: Graphics,
  zone: ZoneView,
  p: Vec2,
  scale: number,
  time: number,
): void {
  const presentation = zone.shadowCloud;
  if (!presentation) return;
  const radius = zone.radius * scale;
  const alpha = Math.min(1, zone.remaining * 2.5);
  const arming = (zone.armRemaining ?? 0) > 0 && !!zone.armFrom;
  const unfolding = arming ? 1 - (zone.armRemaining ?? 0) / (zone.armTotal || 1) : 1;
  const rim = presentation.flow ? 0xd3b8ff : 0xac81e6;
  for (let i = 0; i < 12; i++) {
    const angle = (TAU * i) / 12;
    const crest = at(p, radius * (0.97 + 0.03 * Math.sin(time * 4 + i)), angle);
    ribbon(
      g,
      crest,
      angle + 1.02,
      radius * 0.27,
      radius * 0.084,
      rim,
      alpha * (arming ? 0.47 : 0.74),
    );
  }
  if (arming && zone.armFrom) {
    const delta = torusSub(zone.armFrom, zone.pos);
    const seed = {
      x: p.x + delta.x * scale * (1 - unfolding),
      y: p.y + delta.y * scale * (1 - unfolding),
    };
    const size = Math.max(5, (8 + unfolding * 7) * scale);
    ribbon(g, seed, Math.atan2(-delta.y, -delta.x), size * 4, size * 0.77, SHADE, 0.95);
    g.ellipse(seed.x, seed.y, size, size * 0.56).fill({ color: SILVER, alpha: 0.82 });
    return;
  }
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.399963 + time * (zone.followsTarget ? -0.74 : 0.34);
    const extent = radius * (0.22 + (i % 6) * 0.12);
    const curl = at(p, extent, angle);
    ribbon(g, curl, angle + 0.88, radius * 0.31, radius * 0.096, SHADE, alpha * 0.45);
    ribbon(g, curl, angle + 0.88, radius * 0.18, radius * 0.051, rim, alpha * 0.44);
  }
  if (presentation.creeping) {
    for (let i = 0; i < 4; i++) {
      const a = (TAU * i) / 4 + time * (zone.followsTarget ? -2 : 0.7);
      const hook = at(p, radius * (zone.followsTarget ? 0.36 : 0.68), a);
      ribbon(g, hook, a + Math.PI, radius * 0.35, radius * 0.11, SILVER, alpha * 0.85);
    }
  }
}

export function drawMonkRecipient(
  g: Graphics,
  p: Vec2,
  r: number,
  aim: number,
  time: number,
  buffs: BuffView[],
): void {
  for (const buff of buffs) {
    if (buff.remaining <= 0 || buff.mult <= 0) continue;
    if (
      buff.visual === 'flowguard' ||
      buff.visual === 'crossingWard' ||
      buff.visual === 'shadowGuard'
    ) {
      const shadow = buff.visual === 'shadowGuard';
      for (const side of [-1, 1]) {
        const tip = at(p, r * 1.62, aim + (side * Math.PI) / 3);
        ribbon(
          g,
          tip,
          aim + side * 1.82,
          r * 1.5,
          side * r * 0.65,
          shadow ? SHADE : 0x285f58,
          0.94,
        );
        ribbon(
          g,
          tip,
          aim + side * 1.65,
          r * 1.3,
          side * r * 0.24,
          shadow ? SILVER : buff.visual === 'crossingWard' ? FOAM : GOLD,
          0.95,
        );
      }
    }
    if (buff.visual === 'shelteredCrossing' || buff.visual === 'wholeInSpirit') {
      const centered = buff.visual === 'wholeInSpirit';
      const offset = { x: p.x, y: p.y - r * 0.37 };
      for (let i = 0; i < (centered ? 5 : 3); i++) {
        const a = time * (centered ? 2.1 : -2.8) + (i * TAU) / (centered ? 5 : 3);
        const leaf = at(offset, r * 1.35, a);
        ribbon(
          g,
          leaf,
          a + 1.28,
          r * (centered ? 0.88 : 1.46),
          r * 0.44,
          centered ? GOLD : JADE,
          0.83,
        );
        ribbon(g, leaf, a + 1.28, r * 0.6, r * 0.11, FOAM, 0.93);
      }
    }
    if (
      buff.visual === 'shadowPrecision' ||
      buff.visual === 'shadowCounter' ||
      buff.visual === 'shadowRhythm'
    ) {
      const precision = buff.visual === 'shadowPrecision';
      for (const side of [-1, 1]) {
        const mark = at(
          p,
          r * (precision ? 0.8 : 1.35),
          aim,
          side * r * (1.03 + Math.sin(time * 5) * 0.1),
        );
        ribbon(g, mark, aim, r * 0.69, side * r * 0.32, SHADE, 0.99);
        ribbon(g, mark, aim, r * 0.54, side * r * 0.13, precision ? SILVER : VIOLET, 0.99);
      }
    }
  }
}

export function drawCrossingWind(
  g: Graphics,
  p: Vec2,
  r: number,
  angle: number,
  opacity: number,
  landing = false,
): void {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const offset = at(p, -r * i * 0.62, angle, r * side * (0.58 + 0.28 * i));
      const heading = angle - side * (landing ? 0.79 : 0.18 + i * 0.11);
      ribbon(
        g,
        offset,
        heading,
        r * (landing ? 1.68 : 2.35),
        side * r * 0.55,
        JADE,
        opacity * 0.72,
      );
      ribbon(g, offset, heading, r * 0.93, side * r * 0.15, FOAM, opacity * 0.91);
    }
  }
}

export function drawMonkSubclassArea(
  g: Graphics,
  p: Vec2,
  area: SkillArea,
  scale: number,
  age: number,
): boolean {
  const alpha = 1 - age;
  const size = Math.max(5, area.radius * scale);
  const { angle, style } = area;
  switch (style) {
    case 'wavePalm':
    case 'returningTide':
      drawPalmWave(
        g,
        p,
        area.range * scale,
        angle,
        area.halfAngle,
        age,
        style === 'returningTide',
        !!area.flowUsed,
      );
      return true;
    case 'monkPalm':
      if (!area.barrage) return false;
      drawBarragePalm(
        g,
        p,
        area.range * scale,
        angle,
        area.halfAngle,
        area.daggerHand ?? 0,
        age,
        !!area.flowUsed,
      );
      return true;
    case 'shadowStrike':
    case 'unerringAmbush':
      drawShadowSwipe(
        g,
        p,
        area.range * scale,
        angle,
        area.halfAngle,
        age,
        style === 'unerringAmbush',
        !!area.flowUsed,
      );
      return true;
    case 'shadowDartContact':
    case 'shadowSplinters':
    case 'shadowPrecision': {
      const count = style === 'shadowSplinters' ? 12 : 5;
      for (let i = 0; i < count; i++) {
        const direction = angle + (TAU * i) / count;
        const tip = at(
          p,
          size * (style === 'shadowSplinters' ? 1 - age * 0.05 : 0.9 + age * 0.68),
          direction,
        );
        ribbon(g, tip, direction, size * 0.59, size * 0.24, SHADE, alpha * 0.91);
        ribbon(g, tip, direction, size * 0.47, size * 0.075, i % 2 ? VIOLET : SILVER, alpha);
      }
      return true;
    }
    case 'shadowDepart':
    case 'shadowArrive':
    case 'shadowRhythm':
    case 'shadowLeech':
    case 'wholeness':
    case 'wholeInSpirit': {
      const open = style === 'wholeness' || style === 'wholeInSpirit';
      const inward = style === 'shadowArrive' || style === 'shadowLeech';
      const count = open ? 7 : 5;
      const span = inward ? 1.63 - age * 0.95 : 0.65 + age * 1.24;
      for (let i = 0; i < count; i++) {
        const a = angle + (TAU * i) / count + (inward ? -1 : 1) * age;
        const tip = at({ x: p.x, y: p.y - age * size * 0.75 }, size * span, a);
        ribbon(
          g,
          tip,
          a + (inward ? -1.55 : 1.15),
          size * 1.44,
          size * 0.61,
          open ? JADE : SHADE,
          alpha * 0.88,
        );
        ribbon(
          g,
          tip,
          a + 1.15,
          size * 0.72,
          size * 0.18,
          style === 'wholeInSpirit' ? GOLD : open ? FOAM : VIOLET,
          alpha,
        );
      }
      return true;
    }
    case 'palmPush':
    case 'palmPull':
    case 'partingBarrage':
    case 'monkGuardContact': {
      const shade = style === 'monkGuardContact' && area.amplified;
      for (const side of [-1, 0, 1]) {
        const direction = angle + side * 0.37;
        const tip = at(p, size * (0.75 + age * 1.46), direction);
        ribbon(g, tip, direction, size * 1.25, size * 0.44, shade ? SHADE : JADE, alpha * 0.89);
        ribbon(
          g,
          tip,
          direction,
          size * 0.86,
          size * 0.15,
          shade ? SILVER : style === 'partingBarrage' ? GOLD : FOAM,
          alpha,
        );
      }
      return true;
    }
    default:
      return false;
  }
}
