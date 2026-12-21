import { fromAngle } from '../core/math';
import type { Vec2 } from '../core/types';

const TAU = Math.PI * 2;

/** An asymmetric bed with a tapered wake and a broad, torn leading edge. */
export function moltenFootprint(radius: number, heading: number, seed: number): Vec2[] {
  return Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * TAU;
    const jag = 0.89 + 0.11 * Math.sin(seed + i * 7.39);
    const x = Math.cos(angle) * radius * jag;
    const y = Math.sin(angle) * radius * (0.73 + 0.17 * Math.cos(angle)) * jag;
    const f = x * (1.09 - 0.27 * Math.cos(angle));
    return {
      x: f * Math.cos(heading) - y * Math.sin(heading),
      y: f * Math.sin(heading) + y * Math.cos(heading),
    };
  });
}

/** Broad impact lobes with short, jagged breaks in the fractured lip. */
export function volatileFootprint(radius: number, heading: number, seed: number): Vec2[] {
  return Array.from({ length: 22 }, (_, i) => {
    const angle = (i / 22) * TAU;
    const reach =
      0.86 +
      0.16 * Math.cos(2 * angle + 0.24) +
      0.11 * Math.sin(3 * angle + seed) +
      0.08 * Math.sin(i * 3.1 + seed);
    return fromAngle(heading + angle, radius * reach);
  });
}

/** Conservative broad-phase radius for the actual contour coordinates. */
export function footprintRadius(contour: Vec2[]): number {
  return Math.max(...contour.map(({ x, y }) => Math.hypot(x, y)));
}
