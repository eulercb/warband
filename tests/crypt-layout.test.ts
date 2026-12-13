import { describe, expect, it } from 'vitest';
import type { MonsterId } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import { terrainOverlaps } from '../src/engine/world/terrain';
import { firstObstacleStop } from '../src/engine/combat/abilities';

function fight(monsterId: MonsterId = 'lich', coBosses: MonsterId[] = [], seed = 128) {
  return new World({
    monsterId,
    coBosses,
    seed,
    players: [{ peerId: 'p', classId: 'mage', name: 'Mage' }],
  });
}

describe('Lich crypt', () => {
  it('reserves a traversable nave and puts dependable cover in the side aisles', () => {
    for (const seed of [1, 128, 22508]) {
      const world = fight('lich', [], seed);
      expect(world.obstacles).toHaveLength(6);
      expect(world.obstacles.every((obstacle) => !!obstacle.coverArt)).toBe(true);
      expect(firstObstacleStop(world, { x: 800, y: 90 }, { x: 800, y: 925 }, 22, false)).toBeNull();
      expect(
        firstObstacleStop(world, { x: 500, y: 394 }, { x: 640, y: 394 }, 18, false),
      ).not.toBeNull();
      for (const y of [150, 300, 450, 600, 750, 900])
        expect(world.terrain.some((patch) => terrainOverlaps(patch, { x: 800, y }, 22))).toBe(
          false,
        );
      expect(world.serialize().obstacles[0].coverArt).toBe('pier');
    }
  });

  it('uses a secondary accent only when the Lich leads', () => {
    const crypt = fight('lich', ['dragon']);
    expect(crypt.terrain.map((patch) => patch.kind)).toEqual(['ice', 'ice', 'deathfog', 'magma']);
    const abyss = fight('lich', ['archlich']).serialize().terrain.at(-1)!;
    expect(abyss.kind).toBe('abyss');
    expect(abyss.lethalRadius).toBeGreaterThan(0);
    expect(abyss.aspect).toBe(1);
    const dragon = fight('dragon', ['lich']);
    expect(dragon.obstacles.every((obstacle) => !obstacle.coverArt)).toBe(true);
    expect(dragon.terrain.every((patch) => !patch.aspect)).toBe(true);
  });

  it('uses shaped contact for frost and advances the synchronized fog footprint', () => {
    const world = fight();
    const frost = world.terrain[0];
    const player = world.players[0];
    player.pos = { x: frost.pos.x, y: frost.pos.y + 135 };
    world.step(0.02, new Map());
    expect(player.buffs.some((buff) => buff.source === 'terrain')).toBe(false);
    player.pos = { x: frost.pos.x + 175, y: frost.pos.y };
    world.step(0.02, new Map());
    expect(player.buffs.some((buff) => buff.source === 'terrain')).toBe(true);
    const fog = () => world.serialize().terrain.find((patch) => patch.kind === 'deathfog')!;
    const before = fog();
    for (let n = 0; n < 100; n++) world.step(0.02, new Map());
    expect(fog().pos.y).not.toBeCloseTo(before.pos.y);
    expect(fog().aspect).toBeCloseTo(0.47);
    expect(fog().pos.y).toBeGreaterThanOrEqual(295);
    expect(fog().pos.y).toBeLessThanOrEqual(515);
    const hp = player.hp;
    player.pos = { ...fog().pos };
    for (let n = 0; n < 26; n++) world.step(0.02, new Map());
    expect(player.hp).toBeLessThan(hp);
  });
});
