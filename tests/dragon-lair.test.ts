import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../src/engine/core/types';
import { dist, wrapPos } from '../src/engine/core/torus';
import { blockBossPulse } from '../src/engine/combat/projectedGuard';
import { coverClearance, segmentHitsCover } from '../src/engine/world/coverGeometry';
import { generateDragonTerrain, terrainOverlaps } from '../src/engine/world/terrain';
import { World } from '../src/engine/world/world';

const heroes = ['knight', 'mage', 'cleric', 'ranger'] as const;
function lair(seed: number, mixed: boolean): World {
  return new World({
    monsterId: 'dragon',
    coBosses: mixed ? ['lich', 'kraken'] : [],
    seed,
    entrance: seed % 3 === 0,
    players: heroes.map((classId) => ({ classId, peerId: classId, name: classId })),
  });
}

function dryRoutes(world: World): Set<string> {
  const step = 40;
  const snap = (p: Vec2) =>
    wrapPos({ x: Math.round(p.x / step) * step, y: Math.round(p.y / step) * step });
  const key = (p: Vec2) => `${p.x}:${p.y}`;
  const queue = [snap(world.players[0].pos)];
  const visited = new Set(queue.map(key));
  const dry = (p: Vec2) =>
    world.terrain.every((patch) => !terrainOverlaps(patch, p, 42)) &&
    world.obstacles.every((cover) => coverClearance(cover, p) > 42);
  expect(dry(queue[0])).toBe(true);
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const pos of [
      { x: x + step, y },
      { x: x - step, y },
      { x, y: y + step },
      { x, y: y - step },
    ].map((pos) => wrapPos(pos))) {
      const id = key(pos);
      if (visited.has(id) || !dry(pos)) continue;
      visited.add(id);
      queue.push(pos);
    }
  }
  for (const actor of [...world.players, ...world.bosses]) {
    expect(visited.has(key(snap(actor.pos)))).toBe(true);
  }
  return visited;
}

describe('seeded volcanic lair', () => {
  it('keeps a dry route to the bosses across solo-boss and mixed layouts', () => {
    const counts = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      const mixed = seed % 2 === 0;
      const world = lair(seed, mixed);
      const pools = world.terrain.filter((patch) => patch.kind === 'magma');
      const ash = world.terrain.filter((patch) => patch.kind === 'ember');
      const tall = world.obstacles.filter((cover) => cover.coverArt === 'basalt');
      const slabs = world.obstacles.filter((cover) => cover.coverArt === 'basaltSlab');
      expect(pools.length).toBeGreaterThanOrEqual(2);
      expect(ash.length).toBeGreaterThanOrEqual(1);
      expect(tall.length).toBeGreaterThanOrEqual(2);
      expect(slabs.length).toBeGreaterThanOrEqual(2);
      expect(world.obstacles).toHaveLength(slabs.length + tall.length);
      counts.add([pools.length, ash.length, tall.length, slabs.length].join('/'));
      if (mixed) {
        expect(world.terrain.map((patch) => patch.kind)).toEqual(
          expect.arrayContaining(['ice', 'tide']),
        );
      }
      expect(dryRoutes(world).size).toBeGreaterThan(1100);
    }
    expect(counts.size).toBeGreaterThan(8);
  });

  it('skips exhausted placement sites and keeps a mixed abyss core circular', () => {
    const clear = { pos: { x: 900, y: 800 }, radius: 1800 };
    expect(generateDragonTerrain(['dragon'], 3, [clear], () => 0)).toEqual([]);
    const terrain = generateDragonTerrain(['dragon', 'archlich'], 3, [], () => 0);
    const abyss = terrain.find((patch) => patch.kind === 'abyss');
    expect(abyss?.lethalRadius).toBeGreaterThan(0);
    expect(abyss?.contour).toBeUndefined();
  });

  it('replays the contours and gives cliffs and fallen slabs separate cover roles', () => {
    const world = lair(37, false);
    const replay = lair(37, false).serialize();
    expect(world.serialize().terrain).toEqual(replay.terrain);
    expect(world.serialize().obstacles).toEqual(replay.obstacles);
    const pool = world.terrain.find((patch) => patch.kind === 'magma')!;
    expect(terrainOverlaps(pool, pool.pos, 0)).toBe(true);
    const banks = pool.contour!.map((p) => Math.hypot(p.x, p.y));
    expect(Math.max(...banks) - Math.min(...banks)).toBeGreaterThan(20);
    for (const cover of [
      world.obstacles.find((cover) => cover.coverArt === 'basalt')!,
      world.obstacles.find((cover) => cover.coverArt === 'basaltSlab')!,
    ]) {
      const source = { x: cover.pos.x - 100, y: cover.pos.y };
      const player = world.players[0];
      player.pos = { x: cover.pos.x + 100, y: cover.pos.y };
      world.obstacles = [cover];
      expect(dist(source, player.pos)).toBeCloseTo(200);
      expect(segmentHitsCover(cover, source, player.pos)).toBe(true);
      expect(blockBossPulse(world, source, [player]).has(player)).toBe(cover.kind === 'pillar');
    }
  });
});
