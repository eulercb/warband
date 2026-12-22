import { clamp, fromAngle, Rng } from '../core/math';
import { dist, sub, wrapPos } from '../core/torus';
import type { Vec2 } from '../core/types';
import { footprintRadius } from './affixFootprints';
import type { World } from './world';

export const CINDERWASH_INTERVAL = 13;
export const CINDERWASH_WARNING = 2;
export const CINDERWASH_DAMAGE = 14;
export const CINDERWASH_PUSH = 72;

interface Source {
  id: number;
  pos: Vec2;
  radius: number;
  bearing: number;
  distance: number;
}

export function tickCinderwash(world: World): void {
  if (world.elapsed < world.cinderwashReadyAt || (world.boss?.hp ?? 0) <= 0) return;

  const heroes = world.players.filter((hero) => hero.state === 'alive');
  if (!heroes.length) return;
  const sources: Source[] = [];
  const addSource = (id: number, pos: Vec2, radius: number, hero: Vec2) => {
    const aim = sub(hero, pos);
    sources.push({
      id,
      pos,
      radius,
      bearing: Math.atan2(aim.y, aim.x),
      distance: Math.hypot(aim.x, aim.y),
    });
  };
  for (const patch of world.terrain) {
    if (!patch.dragonBank) continue;
    for (const hero of heroes) addSource(patch.id, patch.pos, patch.radius, hero.pos);
  }
  for (const { lane, patch } of world.hoardRivers) {
    const axis = fromAngle(lane.angle);
    for (const hero of heroes) {
      const aim = sub(hero.pos, lane.origin);
      const along = clamp(aim.x * axis.x + aim.y * axis.y, 42, lane.length - 42);
      const pos = wrapPos({ x: lane.origin.x + along * axis.x, y: lane.origin.y + along * axis.y });
      addSource(patch.id, pos, 67, hero.pos);
    }
  }
  const random = new Rng(world.seed ^ Math.floor(world.elapsed * 10) ^ 0xc103);
  const ranked = sources
    .map((source) => ({ source, rank: source.distance + random.range(0, 70) }))
    .sort((a, b) => a.rank - b.rank);
  if (!ranked.length) return;
  const count = random.int(2, 3);
  const chosen: Source[] = [];
  for (const { source } of ranked) {
    if (chosen.some((other) => source.id === other.id || dist(source.pos, other.pos) < 185))
      continue;
    chosen.push(source);
    if (chosen.length === count) break;
  }

  world.cinderwashHit.clear();
  for (const source of chosen) {
    const heading = source.bearing + random.range(-0.24, 0.24);
    const reach = source.radius + 72;
    const contour = [fromAngle(heading + Math.PI, source.radius * 0.22)];
    for (let i = 0; i < 13; i++) {
      const angle = heading + (i / 12 - 0.5) * 1.45;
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
  }
  world.cinderwashReadyAt = world.elapsed + CINDERWASH_INTERVAL;
}
