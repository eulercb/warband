import { addCount } from '../content/scaling';
import type { Boss, Vec2 } from '../core/types';
import { dist, wrapPos } from '../core/torus';
import { coverClearance } from './coverGeometry';
import { terrainOverlaps } from './terrain';
import type { World } from './world';

export const SPLITTING_WARNING = 1.25;

/** Choose fixed, traversable entrances for this caller before showing them. */
export function queueSplitting(world: World, boss: Boss): void {
  const sites: Vec2[] = [];
  const count = addCount(world.scaling.playerCount);
  const turn = world.rng.range(0, Math.PI * 2);
  const appearance =
    boss.monsterId === 'dragon'
      ? 'hatchling'
      : boss.monsterId === 'lich' ||
          boss.monsterId === 'archlich' ||
          boss.monsterId === 'deathknight'
        ? 'skeleton'
        : undefined;
  for (let i = 0; i < 24 && sites.length < count; i++) {
    const angle = turn + i * 2.399963;
    const reach = boss.radius + 77 + Math.floor(i / 8) * 42;
    const pos = wrapPos({
      x: boss.pos.x + Math.cos(angle) * reach,
      y: boss.pos.y + Math.sin(angle) * reach,
    });
    if (sites.some((spot) => dist(pos, spot) < 90)) continue;
    if (world.players.some((hero) => hero.state === 'alive' && dist(hero.pos, pos) < 57)) continue;
    if (world.bosses.some((other) => other.hp > 0 && dist(other.pos, pos) < other.radius + 38))
      continue;
    if (world.obstacles.some((rock) => coverClearance(rock, pos) < 40)) continue;
    if (world.terrain.some((patch) => terrainOverlaps(patch, pos, 37))) continue;
    sites.push(pos);
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const contour = [
      [-43, -13],
      [-24, -31],
      [22, -26],
      [44, -7],
      [33, 24],
      [-2, 32],
      [-34, 21],
    ].map(([x, y]) => ({ x: dx * x - dy * y, y: dy * x + dx * y }));
    world.addPendingStrike({
      pos,
      radius: 47,
      fuse: SPLITTING_WARNING + (sites.length - 1) * 0.19,
      damage: 0,
      color: world.defOf(boss).color,
      splitSource: boss.id,
      arenaMark: {
        kind: 'burrow',
        contour,
        emergence: {
          count: 1,
          role: 'runner',
          appearance,
          echoOf: appearance ? undefined : boss.monsterId,
        },
      },
    });
  }
}
