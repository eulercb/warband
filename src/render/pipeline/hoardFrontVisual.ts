import type { Graphics } from 'pixi.js';
import type { DragonSluice, HoardFrontView, Vec2 } from '../../engine/core/types';

export function drawHoardFront(
  g: Graphics,
  front: HoardFrontView,
  at: Vec2,
  scale: number,
  time: number,
) {
  if (front.phase === 'diverted') return;
  const shade = front.phase === 'warning' ? 0x9c452a : 0x3c292d;
  const polygon = front.contour.map(({ x, y }) => ({ x: at.x + x * scale, y: at.y + y * scale }));
  if (front.phase !== 'molten') {
    const alpha = front.phase === 'warning' ? 0.25 + 0.24 * (front.age / 3) : 0.78;
    g.poly(polygon).fill({ color: shade, alpha });
  }
  const dx = Math.cos(front.angle);
  const dy = Math.sin(front.angle);
  const point = (along: number, across: number, lift = 0) => ({
    x: at.x + (along * dx - across * dy) * scale,
    y: at.y + (along * dy + across * dx - lift) * scale,
  });
  for (let i = 0; i < 38; i++) {
    const phase = (i * 0.618 + time * (front.phase === 'cooling' ? 0 : 0.92)) % 1;
    const along = phase * (front.length - 6);
    const across = Math.sin(i * 3.13 + Math.floor(i / 3)) * Math.min(35, front.length * 0.68);
    const from = point(Math.max(0, along - 14 - (i % 5)), across);
    const bend = point(along * 0.45 + Math.max(0, along - 12) * 0.55, across + 3);
    const to = point(along, across - 2);
    g.moveTo(from.x, from.y)
      .quadraticCurveTo(bend.x, bend.y, to.x, to.y)
      .stroke({
        width: Math.max(1, scale * ((i % 4) + 1.1)),
        color: front.phase === 'cooling' ? 0xb17a5b : i % 3 ? 0xef8535 : 0xffdf87,
        alpha: front.phase === 'warning' ? 0.45 + 0.44 * phase : 0.62,
        cap: 'round',
      });
  }
  if (front.phase === 'warning') {
    // Sparks trace the irregular ground edge. The molten patch uses these same vertices.
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      for (let j = 0; j < 4; j++) {
        const w = (j + ((time * 1.6 + i * 0.13) % 1)) / 4;
        g.ellipse(a.x + (b.x - a.x) * w, a.y + (b.y - a.y) * w, 3 * scale, 1.8 * scale).fill({
          color: 0xffba72,
          alpha: 0.4 + w * 0.45,
        });
      }
    }
    return;
  }
  for (let i = 0; i < 16; i++) {
    const phase = (time * (front.phase === 'cooling' ? 0.14 : 1.1) + i * 0.618) % 1;
    const position = point(
      Math.max(0, front.length - 34 * phase - i * 3),
      Math.sin(i * 8.37) * Math.min(43, front.length * 0.5),
      Math.sin(phase * Math.PI) * (front.phase === 'cooling' ? 14 : 29),
    );
    const size = (2.3 + (i % 5)) * scale;
    g.poly([
      { x: position.x - size, y: position.y + size * 0.3 },
      { x: position.x + size * 0.14, y: position.y - size },
      { x: position.x + size, y: position.y - size * 0.22 },
      { x: position.x + size * 0.4, y: position.y + size * 0.68 },
    ]).fill({
      color: i % 3 ? 0x916053 : 0xffca74,
      alpha: 0.74 * (1 - phase),
    });
  }
}

/** The first surge runs into a masonry catch trough below the open gate. */
export function drawHoardCatch(
  g: Graphics,
  sluice: DragonSluice,
  at: Vec2,
  scale: number,
  age: number,
) {
  const dx = Math.cos(sluice.angle);
  const dy = Math.sin(sluice.angle);
  const p = (along: number, across: number) => ({
    x: at.x + (along * dx - across * dy) * scale,
    y: at.y + (along * dy + across * dx) * scale,
  });
  const trough = [
    p(8, -13),
    p(48, -17),
    p(84, -25),
    p(101, -13),
    p(105, 13),
    p(84, 24),
    p(41, 19),
    p(8, 11),
  ];
  g.poly(trough)
    .fill(0x36282e)
    .stroke({ color: 0x77606a, width: 5 * scale });
  g.poly([
    p(12, -8),
    p(47, -10),
    p(86, -17),
    p(95, -8),
    p(96, 10),
    p(85, 17),
    p(44, 11),
    p(12, 6),
  ]).fill(age < 7.2 ? 0x9f4b31 : 0x71462d);
  for (let i = 0; i < 24; i++) {
    const phase = (i * 0.618 + age * 0.78) % 1;
    const from = p(10 + phase * 80, Math.sin(i * 1.36) * 10);
    const to = p(Math.min(96, 17 + phase * 89), Math.sin(i * 1.36) * 11);
    g.moveTo(from.x, from.y)
      .lineTo(to.x, to.y)
      .stroke({
        width: (1 + (i % 3)) * scale,
        color: i % 2 ? 0xffc36d : 0xe27538,
        alpha: (0.83 - phase * 0.38) * (age < 7.2 ? 1 : 0.44),
      });
  }
}
