import { dist, sub, wrapPos } from '../core/torus';
import type { DragonSluice, TerrainPatch, Vec2 } from '../core/types';
import type { KeepClear } from './obstacles';
import type { World } from './world';
import { breakHoardUrns } from './dragonHoard';

export const SLUICE_DRAIN_TIME = 0.85;
export const SLUICE_LATCH_RADIUS = 23;

/** Fit the latch just outside a seeded ember bank, with room to approach from dry ground. */
export function placeDragonSluice(
  terrain: readonly TerrainPatch[],
  avoid: readonly KeepClear[],
): DragonSluice | undefined {
  for (const patch of terrain) {
    if (patch.kind !== 'ember' || !patch.contour) continue;
    for (const edge of patch.contour) {
      const angle = Math.atan2(edge.y, edge.x);
      const reach = patch.radius + 58;
      const pos = wrapPos({
        x: patch.pos.x + Math.cos(angle) * reach,
        y: patch.pos.y + Math.sin(angle) * reach,
      });
      if (avoid.some((item) => dist(pos, item.pos) < item.radius + 33)) continue;
      return {
        terrainId: patch.id,
        pos,
        angle,
        bed: { ...patch.pos },
        contour: patch.contour,
        remaining: null,
      };
    }
  }
  return undefined;
}

export function strikeDragonProps(
  world: World,
  sourceId: number,
  contact: (pos: Vec2, radius: number) => boolean,
): void {
  breakHoardUrns(world, sourceId, contact);
  const sluice = world.dragonSluice;
  if (
    !sluice ||
    sluice.remaining !== null ||
    !contact(sluice.pos, SLUICE_LATCH_RADIUS) ||
    !world.terrain.some((patch) => patch.id === sluice.terrainId)
  )
    return;
  sluice.remaining = SLUICE_DRAIN_TIME;
}

export function advanceDragonSluice(world: World, dt: number): void {
  const sluice = world.dragonSluice;
  if (!sluice || sluice.remaining === null || sluice.remaining <= 0) return;
  sluice.remaining = Math.max(0, sluice.remaining - dt);
  if (sluice.remaining > 0) {
    const bank = world.terrain.find((patch) => patch.id === sluice.terrainId);
    if (!bank) return;
    const scale = sluice.remaining / SLUICE_DRAIN_TIME;
    const shift = sub(sluice.pos, sluice.bed);
    const inward = 0.64 * (1 - scale);
    bank.pos = wrapPos({ x: sluice.bed.x + shift.x * inward, y: sluice.bed.y + shift.y * inward });
    bank.contour = sluice.contour.map(({ x, y }) => ({ x: x * scale, y: y * scale }));
    return;
  }
  world.terrain = world.terrain.filter((patch) => patch.id !== sluice.terrainId);
  world.events.push({ t: 'lairEvent', name: 'Ember crossing drained', pos: { ...sluice.bed } });
}
