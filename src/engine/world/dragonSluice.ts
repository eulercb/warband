import { dist, wrapPos } from '../core/torus';
import type { DragonSluice, TerrainPatch, Vec2 } from '../core/types';
import type { KeepClear } from './obstacles';
import type { World } from './world';
import { breakHoardUrns } from './dragonHoard';
import { activateRiverSluice } from './dragonLair';

export const SLUICE_LATCH_RADIUS = 23;

export function placeDragonSluices(
  terrain: readonly TerrainPatch[],
  avoid: readonly KeepClear[],
): DragonSluice[] {
  const sluices: DragonSluice[] = [];
  for (const patch of terrain) {
    if (!patch.dragonBank || !patch.contour) continue;
    for (const edge of patch.contour) {
      const angle = Math.atan2(edge.y, edge.x);
      const reach = patch.radius + 58;
      const pos = wrapPos({
        x: patch.pos.x + Math.cos(angle) * reach,
        y: patch.pos.y + Math.sin(angle) * reach,
      });
      if (avoid.some((item) => dist(pos, item.pos) < item.radius + 33)) continue;
      if (sluices.some((sluice) => dist(pos, sluice.pos) < 330)) continue;
      sluices.push({ pos, angle, status: 'ready', remaining: 0 });
      break;
    }
    if (sluices.length === 2) break;
  }
  return sluices;
}

export function strikeDragonProps(
  world: World,
  sourceId: number,
  contact: (pos: Vec2, radius: number) => boolean,
): void {
  breakHoardUrns(world, sourceId, contact);
  for (const sluice of world.dragonSluices) {
    if (
      sluice.status === 'ready' &&
      contact(sluice.pos, SLUICE_LATCH_RADIUS) &&
      activateRiverSluice(world, sluice)
    )
      break;
  }
}
