import { ARENA_H, ARENA_W, PLAYER_SPAWN_Y } from '../core/constants';
import { Rng, shuffled } from '../core/math';
import { dist } from '../core/torus';
import type { Vec2 } from '../core/types';

export interface CryptLayout {
  frost: Vec2[];
  fog: Vec2[];
  accents: Vec2[];
  cover: Vec2[];
}

/** Masonry follows the side aisles; the ice and fog are seeded across open floor. */
export function cryptLayout(seed: number, accentCount: number): CryptLayout {
  const rng = new Rng((seed ^ 0x43b2c9a7) >>> 0);
  const cover = shuffled(
    rng,
    [295, 680].flatMap((y) => [540, 1060].map((x) => ({ x, y }))),
  ).slice(0, rng.int(2, 3));
  const occupied = [
    ...cover.map((pos) => ({ pos, radius: 55 })),
    { pos: { x: ARENA_W / 2, y: 300 }, radius: 135 },
    { pos: { x: ARENA_W / 2, y: PLAYER_SPAWN_Y }, radius: 150 },
  ];
  const place = (radius: number): Vec2 => {
    const clearance = (pos: Vec2) =>
      Math.min(...occupied.map((item) => dist(pos, item.pos) - item.radius - radius));
    const sample = () => ({
      x: rng.range(radius + 20, ARENA_W - radius - 20),
      y: rng.range(radius + 20, ARENA_H - radius - 20),
    });
    let pos = sample();
    // Keep the best pocket if a crowded roll uses up the bounded search.
    for (let i = 0; i < 96 && clearance(pos) < 12; i++) {
      const candidate = sample();
      if (clearance(candidate) > clearance(pos)) pos = candidate;
    }
    occupied.push({ pos, radius });
    return pos;
  };
  const frost = Array.from({ length: rng.int(1, 2) }, (_, i) => place(i === 0 ? 165 : 130));
  const fog = Array.from({ length: rng.int(1, 2) }, () => place(118));
  const accents = Array.from({ length: accentCount }, () => place(78));
  return { frost, fog, accents, cover };
}
