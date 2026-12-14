import { Rng, shuffled } from '../core/math';
import type { Vec2 } from '../core/types';

export interface CryptLayout {
  frost: Vec2[];
  fog: Vec2;
  accent?: Vec2;
  cover: Vec2[];
}

/** Give each fixture its own bay. The central nave and both spawn approaches stay open. */
export function cryptLayout(seed: number, hasAccent: boolean): CryptLayout {
  const rng = new Rng((seed ^ 0x43b2c9a7) >>> 0);
  const bays = shuffled(
    rng,
    [245, 500, 755].flatMap((y) => [365, 1235].map((x) => ({ x, y }))),
  ).map(({ x, y }) => ({ x: x + rng.int(-24, 24), y: y + rng.int(-14, 14) }));
  const frostCount = rng.int(1, 2);
  const accentCount = Number(hasAccent);
  const coverCount = rng.int(2, 3);
  const coverStart = frostCount + 1 + accentCount;
  return {
    frost: bays.slice(0, frostCount),
    fog: bays[frostCount],
    accent: hasAccent ? bays[frostCount + 1] : undefined,
    cover: bays.slice(coverStart, coverStart + coverCount).map(({ x, y }) => ({
      x: x + (x < 800 ? 125 : -125),
      y,
    })),
  };
}
