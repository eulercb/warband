import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

const JADE = 0x5be5ad;
const WHITE = 0xe2fff3;
const AMETHYST = 0xcfa0ff;
const GOLD = 0xffe6a3;
const TAU = Math.PI * 2;

const at = (p: Vec2, angle: number, r: number): Vec2 => ({
  x: p.x + Math.cos(angle) * r,
  y: p.y + Math.sin(angle) * r,
});

/** A pressure wake made of detached, tapering air streaks. */
function wake(
  g: Graphics,
  point: Vec2,
  heading: number,
  length: number,
  width: number,
  color: number,
  alpha: number,
): void {
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    const grain = at(point, heading + Math.PI, t * length);
    const drift = at(grain, heading + Math.PI / 2, Math.sin(t * 4) * width * 0.46);
    const tail = at(drift, heading + Math.PI, length * (0.19 - t * 0.08));
    g.moveTo(tail.x, tail.y)
      .lineTo(drift.x, drift.y)
      .stroke({
        color,
        width: Math.max(0.65, width * (0.35 - t * 0.23)),
        alpha: alpha * (0.95 - t * 0.57),
        cap: 'round',
      });
  }
}

export function drawMonkStrike(
  g: Graphics,
  p: Vec2,
  reach: number,
  angle: number,
  half: number,
  age: number,
  grand: boolean,
  flow = false,
  opacity = 1,
  attached = false,
): void {
  const fade = (attached ? 1 : 1 - age) * opacity;
  const tint = grand ? AMETHYST : JADE;
  // The tips mark the authoritative cone immediately. Its interior breaks into
  // separated wakes so the trail never reads as a persistent ground warning.
  const count = half >= Math.PI ? 12 : 7;
  for (let i = 0; i < count; i++) {
    const skew = (i / (count - 1)) * 2 - 1;
    const direction = angle + skew * half * (half >= Math.PI ? (count - 1) / count : 0.95);
    const edge = at(p, direction, reach * (attached ? 1 : 1 - age * 0.12));
    const length = reach * (0.57 - Math.abs(skew) * 0.24) * (1 - age * 0.48);
    wake(g, edge, direction, length, reach * (0.14 - Math.abs(skew) * 0.045), tint, fade * 0.54);
    wake(g, edge, direction, length * 0.51, reach * 0.041, flow ? GOLD : WHITE, fade * 0.8);
    if (grand) {
      const inward = at(p, direction + skew * half * 0.05, reach * (0.65 - age * 0.17));
      wake(g, inward, direction + Math.PI, reach * 0.22, reach * 0.069, AMETHYST, fade * 0.47);
    }
  }
}

export function drawMonkBurst(
  g: Graphics,
  p: Vec2,
  radius: number,
  angle: number,
  age: number,
  pulling: boolean,
  flow = false,
  opacity = 1,
  attached = false,
): void {
  const fade = (attached ? 1 : 1 - age) * opacity;
  const tint = pulling ? AMETHYST : JADE;
  const sweep = Math.sqrt(age);
  for (let i = 0; i < 12; i++) {
    const heading = angle + (i / 12) * TAU;
    const edge = at(p, heading + 0.13 * Math.sin(i * 9), radius * (attached ? 1 : 1 - age * 0.046));
    wake(g, edge, heading + 0.4, radius * 0.17, radius * 0.051, tint, fade * 0.63);
    const wave = pulling ? 1 - sweep * 0.88 : 0.46 + sweep * 0.45;
    const a = heading + (pulling ? -1.2 : 0.32) * sweep;
    const tip = at(p, a, radius * wave);
    const turn = pulling ? a + Math.PI - 0.46 : a + 0.72;
    wake(g, tip, turn, radius * (pulling ? 0.36 : 0.26), radius * 0.11, tint, fade * 0.67);
    wake(g, tip, turn, radius * 0.16, radius * 0.032, flow ? GOLD : WHITE, fade * 0.8);
  }
}

export function drawMonkWindup(
  g: Graphics,
  p: Vec2,
  radius: number,
  reach: number,
  progress: number,
  pulling: boolean,
): void {
  const tint = pulling ? AMETHYST : JADE;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const edge = at(p, a, reach);
    wake(g, edge, a + 1.5, reach * 0.089, reach * 0.021, tint, 0.23 + progress * 0.47);
    const inward = at(p, a + progress * 1.16, radius * (2.9 - progress * 1.43));
    wake(
      g,
      inward,
      a + progress * 1.16 + 2.32,
      radius * 1.13,
      radius * 0.33,
      tint,
      0.26 + progress * 0.52,
    );
  }
}

export function drawMonkWind(
  g: Graphics,
  p: Vec2,
  r: number,
  angle: number,
  strength: number,
  gale: boolean,
  landing = false,
): void {
  for (const side of [-1, 1]) {
    const a = angle + side * (landing ? 0.85 : 0.13);
    const tip = at(p, angle + (side * Math.PI) / 2, r * 0.67);
    wake(g, tip, a, r * (landing ? 1.75 : 3.4), r * 0.61, gale ? 0x76bcff : JADE, strength * 0.62);
    wake(g, tip, a, r * (landing ? 1.18 : 2.74), r * 0.15, WHITE, strength * 0.92);
    if (gale) {
      const extra = at(tip, angle + (side * Math.PI) / 2, r * 0.66);
      wake(g, extra, a, r * 2.41, r * 0.24, AMETHYST, strength * 0.72);
    }
  }
}

export function drawMonkState(
  g: Graphics,
  p: Vec2,
  r: number,
  time: number,
  flow: boolean,
  speed: boolean,
  ward: boolean,
): void {
  for (const side of [-1, 1]) {
    const a = side < 0 ? time * 3.4 : time * 3.4 + Math.PI;
    if (speed) {
      const foot = at(p, a, r * 1.05);
      wake(g, foot, a + Math.PI / 2, r * 1.06, r * 0.31, 0x9cddff, 0.8);
    }
    if (flow) {
      const bead = at({ x: p.x, y: p.y - r * 0.64 }, a, r * 0.97);
      wake(g, bead, a + Math.PI / 2, r * 0.66, r * 0.23, JADE, 0.85);
      g.circle(bead.x, bead.y, Math.max(1.4, r * 0.16)).fill({ color: WHITE });
    }
    if (ward) {
      const shield = { x: p.x + side * r * 1.13, y: p.y - r * (0.84 + 0.14 * Math.sin(a)) };
      wake(g, shield, -Math.PI / 2 + side * 0.29, r * 1.24, r * 0.38, AMETHYST, 0.86);
    }
  }
}

export function drawMonkControl(
  g: Graphics,
  p: Vec2,
  radius: number,
  angle: number,
  age: number,
  amplified: boolean,
): void {
  const fade = 1 - age;
  for (let i = 0; i < 4; i++) {
    const a = angle + (i * TAU) / 4;
    const strike = at(p, a, radius * (0.54 + age * 0.58));
    const length = Math.max(5, radius * 0.49);
    wake(g, strike, a, length, length * 0.4, amplified ? AMETHYST : JADE, fade);
    wake(g, strike, a, length * 0.62, length * 0.13, WHITE, fade);
  }
}

export function drawMonkPull(
  g: Graphics,
  start: Vec2,
  target: Vec2,
  radius: number,
  angle: number,
  age: number,
): void {
  const fade = 1 - age;
  const length = Math.max(radius, Math.hypot(target.x - start.x, target.y - start.y));
  for (const side of [-1, 1]) {
    const tip = at(target, angle + (side * Math.PI) / 2, radius * 0.52);
    wake(g, tip, angle, length, radius * 0.38, AMETHYST, fade * 0.85);
    wake(g, tip, angle, length * 0.61, radius * 0.12, WHITE, fade * 0.9);
  }
}
