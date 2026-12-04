import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';
import { whirlwindRotation } from '../rig/math/barbarianMotion';

export function drawRageEmbers(
  g: Graphics,
  at: Vec2,
  radius: number,
  time: number,
  blood: boolean,
  alpha: number,
): void {
  for (let i = 0; i < (blood ? 12 : 8); i++) {
    const drift = (time + i * 0.312) % 1;
    const side = i % 2 ? -1 : 1;
    const x = at.x + side * radius * (0.55 + drift * 0.49 + Math.sin(i * 2.1 + drift * 5) * 0.27);
    const y = at.y + radius * (0.35 - drift * 2.52);
    const size = Math.max(1.5, radius * (0.15 + (i % 3) * 0.035) * (1 - drift * 0.55));
    const color = blood ? (i % 3 ? 0xf44552 : 0xffb581) : i % 3 ? 0xffa357 : 0xffe5a3;
    g.moveTo(x - size, y + size * 0.45)
      .quadraticCurveTo(x - size * 0.7, y - size * 0.9, x + size, y - size * 1.5)
      .quadraticCurveTo(x + size * 0.55, y + size * 0.8, x - size, y + size * 0.45)
      .fill({ color, alpha: alpha * (1 - drift * 0.82) });
  }
}

function arcStrip(
  g: Graphics,
  at: Vec2,
  radius: number,
  from: number,
  to: number,
  width: number,
  color: number,
  alpha: number,
): void {
  const edge: number[] = [];
  const taper: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const heading = from + (to - from) * u;
    const x = Math.cos(heading);
    const y = Math.sin(heading);
    const thickness = width * Math.sin(Math.PI * u) ** 0.7;
    edge.push(at.x + x * radius, at.y + y * radius);
    taper.unshift(at.x + x * (radius - thickness), at.y + y * (radius - thickness));
  }
  g.poly([...edge, ...taper]).fill({ color, alpha });
}

export function drawWhirlwindWindup(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  progress: number,
  pulling: boolean,
): void {
  // Broken dust ridges at the real edge remain visible while the nearby wake coils.
  for (let i = 0; i < 7; i++) {
    const heading = angle + i * ((Math.PI * 2) / 7);
    arcStrip(
      g,
      at,
      radius,
      heading,
      heading + 0.5,
      Math.max(2, radius * 0.066),
      pulling ? 0xa5d5d0 : 0xe2a773,
      0.44 + progress * 0.38,
    );
  }
}

export function drawWhirlwindCut(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  age: number,
  t: number,
  pulling: boolean,
): void {
  const head = angle + whirlwindRotation(age);
  const edge = pulling ? 0xdbf8ee : 0xffead0;
  const blade = pulling ? 0x8ebbd0 : 0xc5a394;
  const flash = Math.max(0, 1 - age / 0.19);
  for (let i = 0; i < 4 && flash > 0; i++) {
    const start = angle + i * Math.PI * 0.5;
    arcStrip(g, at, radius, start, start + 1.29, radius * 0.086, edge, flash * 0.58);
  }
  const drift = pulling ? 1 - 0.54 * t : 1 - 0.18 * t;
  arcStrip(
    g,
    at,
    radius * drift,
    head - 1.93,
    head + 0.08,
    radius * 0.22 * (1 - t),
    blade,
    (1 - t) * 0.85,
  );
  arcStrip(g, at, radius * drift, head - 1.45, head, radius * 0.075, edge, (1 - t) * 0.94);
  if (pulling) {
    for (let i = 1; i <= 2; i++) {
      const start = head + i * ((Math.PI * 2) / 3);
      arcStrip(
        g,
        at,
        radius * (0.94 - 0.71 * t),
        start - 1.45,
        start,
        radius * 0.13,
        edge,
        (1 - t) * 0.64,
      );
    }
  }
}

export function drawLeapContact(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  t: number,
  thunder: boolean,
): void {
  const fade = 1 - t;
  for (let i = 0; i < 12; i++) {
    const heading = angle + i * ((Math.PI * 2) / 12) + Math.sin(i * 5.9) * 0.18;
    const x = Math.cos(heading);
    const y = Math.sin(heading);
    const start = radius * (0.91 + (i % 4) * 0.026);
    arcStrip(
      g,
      at,
      start,
      heading - 0.12,
      heading + 0.16,
      radius * 0.085,
      thunder ? 0xb4efff : 0xf1bc7b,
      fade * fade * 0.8,
    );
    const tail = radius * (0.32 + (i % 4) * 0.06);
    const reach = radius * (0.45 + (i % 5) * 0.098);
    const bend = radius * 0.038 * (i % 2 ? -1 : 1);
    g.moveTo(at.x + x * tail, at.y + y * tail)
      .lineTo(at.x + x * reach * 0.79 - y * bend, at.y + y * reach * 0.79 + x * bend)
      .lineTo(at.x + x * reach, at.y + y * reach)
      .stroke({
        color: thunder ? 0xd7f8ff : 0x573934,
        width: Math.max(1.2, radius * 0.019),
        alpha: fade ** 2 * 0.87,
      });
    const size = radius * (0.022 + (i % 3) * 0.011) * (1 - t * 0.68);
    const chip = radius * (0.37 + (i % 5) * 0.093 + 0.17 * t);
    const cx = at.x + x * chip;
    const cy = at.y + y * chip - Math.sin(t * Math.PI) * radius * (0.12 + (i % 4) * 0.03);
    g.poly([
      cx - size,
      cy,
      cx + size * 0.24,
      cy - size,
      cx + size,
      cy + size * 0.15,
      cx,
      cy + size * 0.72,
    ]).fill({ color: i % 2 ? 0xc99057 : 0xf3c382, alpha: fade });
  }
}

export function drawForceWake(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  t: number,
  pulling: boolean,
): void {
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  const color = pulling ? 0xc4f7e6 : 0xe1faff;
  for (let i = -1; i <= 1; i++) {
    const ahead = radius * (0.33 + t * 2.8 + Math.abs(i) * 0.12);
    const across = radius * i * 0.51 * (1 - (pulling ? 0.5 : -0.25) * t);
    const endX = at.x + x * ahead - y * across;
    const endY = at.y + y * ahead + x * across;
    g.moveTo(endX, endY)
      .quadraticCurveTo(
        endX - x * radius * 0.77 + y * across * 0.24,
        endY - y * radius * 0.77 - x * across * 0.24,
        endX - x * radius * 1.29,
        endY - y * radius * 1.29,
      )
      .stroke({ color, width: Math.max(1.5, radius * 0.13), alpha: (1 - t) ** 2, cap: 'round' });
  }
}
