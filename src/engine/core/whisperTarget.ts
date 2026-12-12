import { distSq } from './torus';
import type { EntityId, Vec2 } from './types';

/** Mantle previews and echoes use the same stable ordering among eligible foes. */
export function nearestWhisperTarget<T extends { id: EntityId; pos: Vec2 }>(
  anchor: Vec2,
  radius: number,
  eligible: readonly T[],
): T | undefined {
  let chosen: T | undefined;
  let nearest = radius ** 2;
  for (const foe of eligible) {
    const distance = distSq(foe.pos, anchor);
    if (distance > nearest || (distance === nearest && chosen && foe.id > chosen.id)) continue;
    chosen = foe;
    nearest = distance;
  }
  return chosen;
}
