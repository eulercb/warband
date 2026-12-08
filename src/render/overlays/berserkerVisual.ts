import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

/** Broken strata stay on the footprint. The bright inner seams fade into cold rock. */
export function drawBerserkerFault(
  g: Graphics,
  origin: Vec2,
  radius: number,
  angle: number,
  life: number,
  greater: boolean,
): void {
  for (let i = 0; i < 8; i++) {
    const heading = angle + (i * Math.PI) / 4 + Math.sin(i * 2.68) * 0.13;
    const dx = Math.cos(heading);
    const dy = Math.sin(heading);
    const reach = radius * (0.78 + (i % 3) * 0.105);
    const point = (along: number, side: number) => ({
      x: origin.x + dx * reach * along - dy * radius * side,
      y: origin.y + dy * reach * along + dx * radius * side,
    });
    const root = point(0.11, 0);
    const steep = point(0.43, 0.071);
    const shelf = point(0.64, -0.047);
    const tip = point(1, 0.012);
    const facet = point(0.67, 0.075);
    const lower = point(0.43, 0.14);
    g.poly([root, steep, shelf, tip, facet, lower].flatMap(({ x, y }) => [x, y])).fill({
      color: 0x392421,
      alpha: life * 0.88,
    });
    g.moveTo(root.x, root.y)
      .lineTo(steep.x, steep.y)
      .lineTo(shelf.x, shelf.y)
      .lineTo(tip.x, tip.y)
      .stroke({
        color: greater ? 0xffa969 : 0xc78052,
        alpha: life * 0.81,
        width: Math.max(1, radius * 0.017),
      });
    const fork = point(0.86, -0.136);
    g.moveTo(shelf.x, shelf.y)
      .lineTo(fork.x, fork.y)
      .stroke({ color: 0xaa6546, alpha: life * 0.76, width: Math.max(1, radius * 0.009) });
  }
}

/** Individual iron links change foreshortening down the chain as it recoils. */
export function drawBerserkerChain(
  g: Graphics,
  from: Vec2,
  to: Vec2,
  scale: number,
  phase: number,
  bound: boolean,
): void {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < scale * 2) return;
  const headings = Math.atan2(to.y - from.y, to.x - from.x);
  const sideways = { x: -Math.sin(headings), y: Math.cos(headings) };
  const links = Math.max(3, Math.ceil(length / (scale * 12)));
  const bow = Math.sin(phase * Math.PI) * Math.min(scale * 23, length * 0.14);
  const alpha = (1 - phase) ** 0.76;
  const position = (f: number) => ({
    x: from.x + (to.x - from.x) * f + sideways.x * Math.sin(f * Math.PI) * bow,
    y: from.y + (to.y - from.y) * f + sideways.y * Math.sin(f * Math.PI) * bow,
  });
  for (let i = 1; i <= links; i++) {
    const f = i / links;
    const at = position(f);
    const previous = position((i - 1) / links);
    const angle = Math.atan2(at.y - previous.y, at.x - previous.x);
    const half = Math.min((length / links) * 0.68, scale * 7);
    const width = scale * (i % 2 ? 0.97 : 2.55);
    const points: number[] = [];
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const u = Math.cos(a) * half;
      const v = Math.sin(a) * width;
      points.push(
        at.x + u * Math.cos(angle) - v * Math.sin(angle),
        at.y + u * Math.sin(angle) + v * Math.cos(angle),
      );
    }
    g.poly(points).stroke({ color: 0x27232b, alpha, width: Math.max(1.3, scale * 3.3) });
    g.poly(points).stroke({
      color: bound ? 0xffbd84 : 0xf0d8bb,
      alpha,
      width: Math.max(1, scale * 1.48),
    });
  }
  const hook = scale * 10;
  const tip = position(1);
  const last = position(0.9);
  const dx = Math.cos(headings);
  const dy = Math.sin(headings);
  g.moveTo(last.x, last.y)
    .lineTo(tip.x + dx * hook * 0.4, tip.y + dy * hook * 0.4)
    .quadraticCurveTo(
      tip.x + sideways.x * hook,
      tip.y + sideways.y * hook,
      tip.x - dx * hook + sideways.x * hook * 0.4,
      tip.y - dy * hook + sideways.y * hook * 0.4,
    )
    .stroke({ color: bound ? 0xff9d62 : 0xd1c2ab, alpha, width: Math.max(1.5, scale * 3) });
}

/** Broad, ragged steel ribbon and hot filings from the heavy two-handed cut. */
export function drawBerserkerCleave(
  g: Graphics,
  at: Vec2,
  radius: number,
  angle: number,
  halfAngle: number,
  advance: number,
  fade: number,
): void {
  const start = halfAngle >= Math.PI ? angle : angle - halfAngle;
  const lead = start + advance * halfAngle * 2;
  const arc = Math.min(1.25, 0.27 + advance * halfAngle * 2);
  const outside: number[] = [];
  const inside: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const step = i / 14;
    const a = lead - arc * step;
    const thickness = Math.sin(Math.PI * (0.08 + step * 0.88));
    const rim = radius * (0.97 - 0.065 * step + Math.sin(i * 2.4) * 0.022 * step);
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    outside.push(at.x + ox * rim, at.y + oy * rim);
    const inner = rim - radius * thickness * (0.3 - step * 0.08);
    inside.unshift(at.x + ox * inner, at.y + oy * inner);
  }
  g.poly([...outside, ...inside]).fill({ color: 0xd15834, alpha: fade * 0.67 });
  g.poly(outside, false).stroke({
    color: 0xffe7bc,
    alpha: fade * 0.87,
    width: Math.max(1.6, radius * 0.036),
  });
  for (let i = 0; i < 8; i++) {
    const a = lead - (arc * (i + 0.5)) / 8;
    const length = radius * (0.11 + (i % 3) * 0.043);
    const x = at.x + Math.cos(a) * radius * 0.92;
    const y = at.y + Math.sin(a) * radius * 0.92;
    g.moveTo(x, y)
      .lineTo(
        x + (Math.cos(a) + Math.sin(a) * 0.7) * length,
        y + (Math.sin(a) - Math.cos(a) * 0.7) * length,
      )
      .stroke({
        color: i % 2 ? 0xff9a54 : 0xffdfa5,
        alpha: fade * 0.93,
        width: Math.max(1, radius * 0.018),
      });
  }
}
