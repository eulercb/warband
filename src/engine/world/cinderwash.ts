import { fromAngle } from '../core/math';
import { dist, sub } from '../core/torus';
import { footprintRadius } from './affixFootprints';
import type { World } from './world';

export const CINDERWASH_INTERVAL = 13;
export const CINDERWASH_WARNING = 2;
export const CINDERWASH_DAMAGE = 14;
export const CINDERWASH_PUSH = 72;

/** A bank exhales one fan of ash toward nearby heroes, leaving its back open. */
export function tickCinderwash(world: World): void {
  if (world.elapsed < world.cinderwashReadyAt || world.hoardBreaks || (world.boss?.hp ?? 0) <= 0)
    return;

  let source;
  let bearing = 0;
  let nearest = 390;
  for (const patch of world.terrain) {
    if (patch.kind !== 'magma' || patch.expiresAt != null) continue;
    for (const player of world.players) {
      if (player.state !== 'alive') continue;
      const reach = dist(patch.pos, player.pos);
      if (reach >= nearest) continue;
      nearest = reach;
      source = patch;
      const aim = sub(player.pos, patch.pos);
      bearing = Math.atan2(aim.y, aim.x);
    }
  }
  if (!source) return;

  const heading = bearing + Math.sin((source.variant ?? source.id) + world.tick * 0.17) * 0.31;
  const reach = source.radius + 72;
  const contour = [fromAngle(heading + Math.PI, source.radius * 0.22)];
  for (let i = 0; i < 13; i++) {
    const angle = heading + (i / 12 - 0.5) * 1.54;
    const rough = 0.91 + 0.09 * Math.cos(i * 1.39 + heading);
    contour.push(fromAngle(angle, reach * rough));
  }
  world.addPendingStrike({
    pos: source.pos,
    radius: footprintRadius(contour),
    fuse: CINDERWASH_WARNING,
    damage: CINDERWASH_DAMAGE,
    color: 0xffb969,
    arenaMark: {
      kind: 'terrainSurge',
      contour,
      terrainSurge: { material: 'cinderwash', lethalRadius: 0, flowAngle: heading },
    },
  });
  world.cinderwashReadyAt = world.elapsed + CINDERWASH_INTERVAL;
}
