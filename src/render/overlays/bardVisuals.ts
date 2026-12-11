import type { Graphics } from 'pixi.js';
import type { BardSupportArt, SkillArea, Vec2, ZoneView } from '../../engine/core/types';

const GOLD = 0xffd58d;
const CREAM = 0xfff0cb;
const VIOLET = 0xedb9ff;
const ROSE = 0xffa4d7;
const MINT = 0xb5f5d4;
const TURN = 2 * Math.PI;

function note(g: Graphics, x: number, y: number, size: number, color: number, alpha: number): void {
  g.ellipse(x, y, size * 0.55, size * 0.35).fill({ color, alpha });
  g.moveTo(x + size * 0.37, y)
    .lineTo(x + size * 0.37, y - size * 1.52)
    .quadraticCurveTo(x + size * 1.1, y - size * 1.27, x + size * 1.05, y - size * 0.74)
    .stroke({ color, alpha, width: Math.max(1, size * 0.23), cap: 'round' });
}

function leaf(
  g: Graphics,
  x: number,
  y: number,
  size: number,
  direction: number,
  alpha: number,
): void {
  g.moveTo(x, y)
    .quadraticCurveTo(
      x - direction * size * 0.56,
      y - size,
      x + direction * size * 0.93,
      y - size * 1.21,
    )
    .quadraticCurveTo(x + direction * size, y - size * 0.36, x, y)
    .fill({ color: MINT, alpha });
}

/** Immediate staves and notes trace a successful effect. The recipient already has the result. */
export function drawBardSupport(
  g: Graphics,
  from: Vec2,
  to: Vec2,
  arts: BardSupportArt[],
  scale: number,
  t: number,
): void {
  const fade = (1 - t) ** 1.2;
  const width = Math.max(1.7, scale * 2.9);
  const size = Math.max(4.6, scale * 7);
  const healing = arts.includes('healingWord') || arts.includes('rebirth');
  const chorus = arts.includes('chorus');
  const shelter = arts.includes('shelter');
  const rally = arts.includes('rally');
  const refrain = arts.includes('refrain') || arts.includes('refrainRelay');
  const echo = arts.includes('whisperEcho');
  const tint = refrain ? MINT : echo ? VIOLET : healing ? MINT : chorus || rally ? VIOLET : GOLD;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length > 11 && !rally) {
    const count = healing || refrain || echo ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.65) / count + t * 0.52) % 1;
      const x = from.x + dx * u;
      const y = from.y + dy * u - Math.sin(Math.PI * u) * (20 + (i % 2) * 6) * scale - 13 * scale;
      note(g, x, y, size * (0.76 + (i % 2) * 0.29), i % 3 === 0 ? CREAM : tint, fade * 0.95);
    }
  }
  if (refrain || echo) {
    // A second, offset voice only on the actual relay. Echo claws close on the hit instead.
    const voices = arts.includes('refrainRelay') ? 2 : 1;
    for (let voice = 0; voice < voices; voice++) {
      const r = size * (3.1 + voice * 1.12 + (echo ? -1.7 : 1.3) * t);
      for (const side of [-1, 1]) {
        const x = to.x + side * r;
        const y = to.y - size * (0.6 + 1.4 * t);
        g.moveTo(to.x + side * r * 0.31, y + r * 0.85)
          .quadraticCurveTo(x + side * r * 0.48, y + r * 0.35, x, y - r * 0.46)
          .stroke({ color: voice ? VIOLET : tint, width, alpha: fade, cap: 'round' });
        if (!echo) note(g, x, y - r * 0.46, size, voice ? CREAM : MINT, fade);
      }
    }
  } else if (arts.includes('bolster') || arts.includes('hymn')) {
    const haste = arts.includes('bolster');
    for (const side of [-1, 1]) {
      const x = to.x + side * size * (3 + t * 1.3);
      const y = to.y + size * (0.8 - t * 3.7);
      // Ascending chevrons for haste, a fan of gold pipes for damage.
      for (let i = 0; i < (chorus ? 3 : 2); i++) {
        const py = y - i * size;
        if (haste) {
          g.moveTo(x - size * 0.78, py)
            .lineTo(x, py - size * 0.65)
            .lineTo(x + size * 0.78, py)
            .stroke({ color: i ? CREAM : GOLD, width, alpha: fade, join: 'round' });
        } else {
          const px = x + side * size * i * 0.8;
          g.moveTo(x - side * size * 0.65, y)
            .lineTo(px, py - size * 1.6)
            .stroke({ color: i ? GOLD : CREAM, width, alpha: fade, cap: 'round' });
          g.ellipse(px, py - size * 1.6, size * 0.4, size * 0.26).fill({
            color: CREAM,
            alpha: fade,
          });
        }
      }
      note(g, x - side * size, y - 2 * size, size, chorus ? VIOLET : GOLD, fade);
    }
  } else if (healing) {
    for (const side of [-1, 1]) {
      const r = (19 + t * 10) * scale;
      g.moveTo(to.x - side * r * 0.16, to.y + r * 0.35)
        .quadraticCurveTo(
          to.x + side * r * 1.46,
          to.y + r * 0.1,
          to.x + side * r * 0.51,
          to.y - r * 0.67 - t * 14,
        )
        .stroke({ color: tint, alpha: fade, width, cap: 'round' });
      const px = to.x + side * r * (0.66 + t * 0.2);
      leaf(g, px, to.y - r * (0.37 + t * 0.5), size * 1.05, side, fade);
    }
  } else if (rally) {
    const tall = (19 + 28 * t) * scale;
    for (const side of [-1, 1]) {
      const x = to.x + side * scale * (11 + t * 8);
      g.moveTo(x, to.y + tall * 0.26).lineTo(x, to.y - tall);
      g.moveTo(x - tall * 0.16, to.y - tall * 0.78)
        .lineTo(x, to.y - tall)
        .lineTo(x + tall * 0.16, to.y - tall * 0.78)
        .stroke({ color: CREAM, alpha: fade, width, cap: 'round', join: 'round' });
    }
  } else {
    const count = chorus ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const r = (18 + 6 * i + 10 * t) * scale;
      const y = to.y + (5 - i * 5) * scale;
      g.moveTo(to.x - r, y)
        .quadraticCurveTo(to.x, y + r * 0.83, to.x + r, y)
        .stroke({ color: i === 0 ? CREAM : tint, alpha: fade * 0.91, width, cap: 'round' });
      const side = i % 2 === 0 ? 1 : -1;
      note(g, to.x + side * r, y - scale * (4 + 16 * t), size, tint, fade);
    }
  }
  if (shelter) drawBardShelter(g, to, scale * (16 + 8 * t), 0, fade);
}

/** One unspent close-hit burst, carried beside the caster while armed. */
export function drawValorCourage(g: Graphics, at: Vec2, r: number, time: number): void {
  const size = Math.max(5, r * 0.48);
  const x = at.x + r * 1.95,
    y = at.y - r * 0.6 + Math.sin(time * 5) * 2;
  g.circle(x, y - size * 0.5, size * 1.25).fill({ color: 0x4f2b15, alpha: 0.94 });
  note(g, x - size * 0.28, y, size, GOLD, 1);
  for (const sign of [-1, 1]) {
    g.moveTo(x + sign * size, y - size * 0.5)
      .lineTo(x + sign * size * 1.65, y - size * 0.5)
      .stroke({ width: 2, color: CREAM, alpha: 0.9 });
  }
}

/** Three overlapping wave plates follow the actual absorption buff. */
export function drawBardShelter(
  g: Graphics,
  at: Vec2,
  r: number,
  time: number,
  alpha = 0.95,
): void {
  const pulse = 0.84 + 0.16 * Math.sin(time * 5);
  const spread = r * 1.55 + 5;
  for (const side of [-1, 1]) {
    const x = at.x + side * spread * 0.86;
    const y = at.y - r * 0.22;
    for (let band = 0; band < 3; band++) {
      const grow = 0.82 + band * 0.17;
      const reach = spread * grow;
      g.moveTo(x - side * reach * 0.35, y + reach * 0.68)
        .quadraticCurveTo(
          x + side * reach * 0.79,
          y + reach * 0.04,
          x - side * reach * 0.4,
          y - reach * 0.86,
        )
        .stroke({
          color: band === 1 ? CREAM : VIOLET,
          alpha: alpha * pulse * (band === 1 ? 1 : 0.72),
          width: Math.max(2, r * (band === 1 ? 0.19 : 0.1)),
          cap: 'round',
        });
    }
    const notePhase = (time * 0.65 + (side + 1) * 0.18) % 1;
    note(
      g,
      x + side * spread * 0.16,
      y - spread * (0.19 + notePhase * 0.65),
      Math.max(5, r * 0.36),
      CREAM,
      alpha * Math.sin(Math.PI * notePhase),
    );
  }
}

/** The broken footprint is present on the impact frame; movement follows the resolved direction. */
export function drawBardArea(
  g: Graphics,
  at: Vec2,
  area: SkillArea,
  scale: number,
  t: number,
): boolean {
  const r = area.radius * scale;
  const fade = (1 - t) ** 1.2;
  const width = Math.max(1.55, scale * 3.1);
  if (area.style === 'bardCourage') {
    g.circle(at.x, at.y, r).fill({ color: GOLD, alpha: fade * 0.14 });
    for (let i = 0; i < 10; i++) {
      const angle = (i * TURN) / 10;
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const reach = r * (0.55 + 0.45 * t);
      const x = at.x + dx * r,
        y = at.y + dy * r;
      g.moveTo(x, y)
        .lineTo(at.x + dx * reach - dy * width, at.y + dy * reach + dx * width)
        .lineTo(at.x + dx * reach + dy * width, at.y + dy * reach - dx * width)
        .fill({ color: GOLD, alpha: fade });
      if (i % 2 === 0) note(g, at.x + dx * reach, at.y + dy * reach, width * 2.3, CREAM, fade);
    }
    return true;
  }
  if (area.style === 'bardWhispers' || area.style === 'bardCrescendo') {
    const grand = area.style === 'bardCrescendo';
    const edgeFade = (1 - t) ** 4;
    const crest = grand ? 0.89 - t * 0.66 : 0.52 + t * 0.44;
    for (let i = 0; i < 8; i++) {
      const start = area.angle + (i * TURN) / 8;
      const sweep = start + 0.13;
      g.moveTo(at.x + Math.cos(start) * r, at.y + Math.sin(start) * r)
        .arc(at.x, at.y, r, start, sweep)
        .stroke({ color: grand ? CREAM : VIOLET, alpha: edgeFade * 0.64, width, cap: 'round' });
      const a = start + t * (grand ? -1.14 : 0.72);
      const reach = r * (crest + Math.sin(i * 13.72) * 0.045);
      const x = at.x + Math.cos(a) * reach;
      const y = at.y + Math.sin(a) * reach;
      g.ellipse(x, y, width * 0.9, width * 0.54).fill({
        color: i % 2 ? CREAM : VIOLET,
        alpha: fade * 0.63,
      });
    }
    return true;
  }
  if (area.style === 'bardDiscordContact' || area.style === 'bardPullContact') {
    const pulls = area.style === 'bardPullContact';
    const ux = Math.cos(area.angle),
      uy = Math.sin(area.angle);
    const radius = Math.max(11, r);
    for (const side of [-1, 1]) {
      const u = radius * (0.32 + 0.8 * t);
      const v = side * radius * (0.65 + t * 0.16);
      const x = at.x + ux * u - uy * v;
      const y = at.y + uy * u + ux * v;
      const length = radius * (pulls ? 0.68 : 0.36);
      g.moveTo(
        x - ux * length - uy * side * length * 0.42,
        y - uy * length + ux * side * length * 0.42,
      )
        .lineTo(x, y)
        .lineTo(
          x - ux * length + uy * side * length * 0.42,
          y - uy * length - ux * side * length * 0.42,
        )
        .stroke({
          color: pulls ? CREAM : ROSE,
          width: width * 1.24,
          alpha: fade,
          cap: 'round',
          join: 'round',
        });
    }
    return true;
  }
  if (area.style === 'bardLeech' || area.style === 'bardHarmony') {
    const harmony = area.style === 'bardHarmony';
    for (let i = 0; i < 5; i++) {
      const a = area.angle + (i * TURN) / 5 + t;
      const reach = r * (harmony ? 0.82 + t : 1.9 - t * 1.42);
      note(
        g,
        at.x + Math.cos(a) * reach,
        at.y + Math.sin(a) * reach * 0.62 - r * t,
        Math.max(4, 7 * scale),
        i % 2 ? MINT : harmony ? CREAM : ROSE,
        fade,
      );
    }
    return true;
  }
  return false;
}

export function drawRallyFlight(g: Graphics, at: Vec2, r: number, aim: Vec2, time: number): void {
  const flap = Math.sin(time * 13) * 0.23;
  for (const side of [-1, 1]) {
    const x = at.x - aim.x * r * 0.64 + side * r * 0.37;
    const y = at.y - aim.y * r * 0.24 - r * 0.72;
    for (let i = 0; i < 3; i++) {
      const span = r * (1.21 - i * 0.15 + flap);
      const lift = r * (0.86 - i * 0.34 + flap);
      g.moveTo(x, y + r * i * 0.15)
        .quadraticCurveTo(x + side * span * 0.56, y - lift * 0.37, x + side * span, y - lift)
        .quadraticCurveTo(x + side * span * 0.84, y + r * (0.24 + i * 0.14), x, y + r * i * 0.15)
        .fill({ color: i === 0 ? CREAM : VIOLET, alpha: 0.87 - i * 0.16 });
    }
  }
}

export function drawBardField(
  g: Graphics,
  z: ZoneView,
  at: Vec2,
  scale: number,
  time: number,
): void {
  const r = z.radius * scale;
  const fade = Math.min(1, z.remaining / 0.5);
  const rally = z.rally;
  const tint = rally ? VIOLET : MINT;
  g.circle(at.x, at.y, r).fill({ color: rally ? 0x8050b2 : 0x285b55, alpha: fade * 0.16 });
  for (let i = 0; i < (rally ? 6 : 10); i++) {
    const count = rally ? 6 : 10;
    const a = (i * TURN) / count + (rally ? 0 : 0.2);
    const x = at.x + Math.cos(a) * r * 0.87;
    const y = at.y + Math.sin(a) * r * 0.87;
    const pulse = (time * 0.92 + i / count) % 1;
    if (rally) {
      const up = r * (0.26 + pulse * 0.21);
      const span = r * 0.15;
      g.moveTo(x - span, y - up * 0.45)
        .lineTo(x, y - up)
        .lineTo(x + span, y - up * 0.45)
        .stroke({
          color: tint,
          width: Math.max(1.7, r * 0.05),
          alpha: fade * (0.88 - pulse * 0.45),
          cap: 'round',
          join: 'round',
        });
    } else {
      leaf(g, x, y, r * (0.13 + pulse * 0.06), i % 2 ? -1 : 1, fade * (0.53 + pulse * 0.35));
    }
    const arc = rally ? 0.25 : 0.16;
    g.moveTo(at.x + Math.cos(a - arc) * r, at.y + Math.sin(a - arc) * r)
      .arc(at.x, at.y, r, a - arc, a + arc)
      .stroke({ color: tint, width: Math.max(1.4, r * 0.035), alpha: fade * 0.83, cap: 'round' });
  }
  if (rally) {
    const size = r * 0.25;
    for (const side of [-1, 1]) {
      g.moveTo(at.x + side * size * 0.38, at.y + size * 0.42)
        .quadraticCurveTo(
          at.x + side * size * 1.52,
          at.y + size * 0.18,
          at.x + side * size * 1.86,
          at.y - size * 0.89,
        )
        .quadraticCurveTo(
          at.x + side * size * 0.83,
          at.y - size * 0.56,
          at.x + side * size * 0.38,
          at.y + size * 0.42,
        )
        .fill({ color: CREAM, alpha: fade * 0.88 });
    }
    return;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * TURN) / 5 + time * 0.69;
    note(
      g,
      at.x + Math.cos(a) * r * 0.38,
      at.y + Math.sin(a) * r * 0.32 - r * 0.09,
      r * 0.11,
      i % 2 ? CREAM : MINT,
      fade,
    );
  }
}
