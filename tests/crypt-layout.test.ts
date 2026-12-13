import { describe, expect, it } from 'vitest';
import { Graphics, Texture } from 'pixi.js';
import { computeBotInput } from '../src/engine/ai/bot';
import type { MonsterId, TerrainPatch } from '../src/engine/core/types';
import { ARENA_H, ARENA_W } from '../src/engine/core/constants';
import { World } from '../src/engine/world/world';
import { terrainOverlaps } from '../src/engine/world/terrain';
import { firstObstacleStop } from '../src/engine/combat/abilities';
import { drawTerrain } from '../src/render/pipeline/entityView';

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
    world.boss = null;
    const [frost, tongue, fogPatch] = world.terrain;
    expect(frost.contour!.length).not.toBe(tongue.contour!.length);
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
    const after = fog();
    expect(after.pos.y).not.toBeCloseTo(before.pos.y);
    expect(after.pos.y).toBeGreaterThanOrEqual(295);
    expect(after.pos.y).toBeLessThanOrEqual(515);
    expect(after.contour).toEqual(fogPatch.contour);
    expect(after.contour).not.toBe(fogPatch.contour);
    expect(after.contour).toHaveLength(before.contour!.length);
    expect(after.contour).not.toEqual(before.contour);
    expect(fogPatch.contour!.some((p, i) => Math.abs(p.y - before.contour![i].y) > 5)).toBe(true);
    const hp = player.hp;
    player.pos = { x: after.pos.x, y: after.pos.y + 169 };
    for (let n = 0; n < 35; n++) world.step(0.02, new Map());
    expect(player.hp).toBe(hp);
    expect(player.buffs.some((buff) => buff.source === 'terrain')).toBe(false);
    player.pos = { ...fog().pos };
    for (let n = 0; n < 26; n++) world.step(0.02, new Map());
    expect(player.hp).toBeLessThan(hp);
  });

  it('uses the nearest contour edge for body contact and bot escape, across a seam', () => {
    const world = fight();
    world.boss = null;
    world.terrain = [];
    const patch: TerrainPatch = {
      id: 43,
      kind: 'deathfog',
      pos: { x: 5, y: 400 },
      radius: 90,
      damagePerTick: 6,
      slowMult: 0.85,
      slowDuration: 1,
      tickAccum: 0,
      contour: [
        { x: -80, y: -36 },
        { x: 80, y: -36 },
        { x: 80, y: -12 },
        { x: 0, y: -12 },
        { x: 0, y: 12 },
        { x: 80, y: 12 },
        { x: 80, y: 36 },
        { x: -80, y: 36 },
      ],
    };
    const gap = { x: 61, y: 400 };
    expect(terrainOverlaps(patch, gap, 11)).toBe(false);
    expect(terrainOverlaps(patch, gap, 12)).toBe(true);
    expect(terrainOverlaps(patch, { x: ARENA_W - 45, y: 400 }, 0)).toBe(true);
    expect(terrainOverlaps(patch, { x: ARENA_W - 85, y: 400 }, 9)).toBe(false);
    world.terrain = [patch];
    const bot = world.players[0];
    for (const y of [384, 388, 392]) {
      bot.pos = { x: 75, y };
      const { move } = computeBotInput(world, bot, 0);
      expect(move.x).toBeCloseTo(0);
      expect(move.y).toBeCloseTo(1);
    }
    bot.pos = { x: 75, y: 216 };
    expect(computeBotInput(world, bot, 0).move).toEqual({ x: 0, y: 0 });
    patch.pos.y = 4;
    expect(terrainOverlaps(patch, { x: ARENA_W - 45, y: ARENA_H - 20 }, 0)).toBe(true);
  });

  it('clips each terrain material layer to the projected host contour', () => {
    const graphics = new Graphics();
    const screen = { x: 240, y: 185 };
    const scale = 0.55;
    for (const patch of fight().serialize().terrain) {
      const expected = patch.contour!.map(({ x, y }) => ({
        x: screen.x + x * scale,
        y: screen.y + y * scale,
      }));
      const layers = patch.kind === 'deathfog' ? 3 : 2;
      graphics.clear();
      drawTerrain(graphics, patch, screen, scale, 1.2, Texture.EMPTY);
      const fills = graphics.context.instructions.flatMap((i) =>
        i.action === 'fill' ? [i.data] : [],
      );
      for (const data of fills.slice(0, layers)) {
        expect(data.path.instructions.find((i) => i.action === 'poly')?.data[0]).toEqual(expected);
      }
      expect(fills.filter(({ style }) => style.texture === Texture.EMPTY)).toHaveLength(layers - 1);
      graphics.clear();
      drawTerrain(graphics, patch, screen, scale, 1.2);
      expect(graphics.context.instructions.length).toBeLessThan(fills.length);
      expect(graphics.getLocalBounds().width).toBeCloseTo(
        Math.max(...expected.map((p) => p.x)) - Math.min(...expected.map((p) => p.x)),
      );
    }
  });
});
