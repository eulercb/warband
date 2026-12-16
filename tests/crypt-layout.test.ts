import { describe, expect, it } from 'vitest';
import { Graphics, Texture } from 'pixi.js';
import { computeBotInput } from '../src/engine/ai/bot';
import type { MonsterId, TerrainPatch } from '../src/engine/core/types';
import { ARENA_H, ARENA_W } from '../src/engine/core/constants';
import { World } from '../src/engine/world/world';
import { moveCryptFog, terrainEscape, terrainOverlaps } from '../src/engine/world/terrain';
import { tickManeuvers } from '../src/engine/combat/battleManeuvers';
import { blockBossPulse } from '../src/engine/combat/projectedGuard';
import {
  coverClearance,
  ejectCover,
  masonryEntry,
  segmentHitsCover,
} from '../src/engine/world/coverGeometry';
import { firstObstacleStop } from '../src/engine/combat/abilities';
import { drawObstacle, drawTerrain } from '../src/render/pipeline/entityView';

function fight(monsterId: MonsterId = 'lich', coBosses: MonsterId[] = [], seed = 128) {
  return new World({
    monsterId,
    coBosses,
    seed,
    players: [{ peerId: 'p', classId: 'mage', name: 'Mage' }],
  });
}

describe('Lich crypt', () => {
  it('keeps masonry in the aisles and disperses seeded hazards across open floor', () => {
    const variants = new Set<string>();
    const counts = new Set<string>();
    for (let seed = 1; seed <= 48; seed++) {
      const world = fight('lich', [], seed);
      expect(world.obstacles.length).toBeGreaterThanOrEqual(2);
      expect(world.obstacles.length).toBeLessThanOrEqual(3);
      expect(world.terrain.length).toBeGreaterThanOrEqual(2);
      expect(world.terrain.length).toBeLessThanOrEqual(4);
      expect(world.obstacles.every((obstacle) => !!obstacle.coverArt)).toBe(true);
      const { pos } = world.obstacles[0];
      expect(firstObstacleStop(world, { x: 800, y: 90 }, { x: 800, y: 925 }, 22, false)).toBeNull();
      expect(
        firstObstacleStop(
          world,
          { x: pos.x - 80, y: pos.y },
          { x: pos.x + 80, y: pos.y },
          18,
          false,
        ),
      ).not.toBeNull();
      for (const obstacle of world.obstacles)
        expect(
          world.terrain.some((patch) => terrainOverlaps(patch, obstacle.pos, obstacle.radius)),
        ).toBe(false);
      for (const pos of [
        { x: 800, y: 300 },
        { x: 800, y: 780 },
      ])
        expect(world.terrain.some((patch) => terrainOverlaps(patch, pos, 75))).toBe(false);
      expect(world.serialize().obstacles[0].coverArt).toBe('pier');
      variants.add(JSON.stringify({ obstacles: world.obstacles, terrain: world.terrain }));
      counts.add(
        `${world.obstacles.length}/${world.terrain.filter((t) => t.kind === 'deathfog').length}`,
      );
    }
    expect(variants.size).toBe(48);
    expect(counts.size).toBe(4);
    expect(fight().terrain).toEqual(fight().terrain);
    expect(fight().obstacles).toEqual(fight().obstacles);
  });

  it('uses a secondary accent only when the Lich leads', () => {
    const crypt = fight('lich', ['dragon']);
    expect(crypt.terrain.map((patch) => patch.kind)).toContain('ice');
    expect(crypt.terrain.at(-1)?.kind).toBe('magma');
    expect(crypt.terrain.slice(0, -1).map((t) => t.pos)).toEqual(fight().terrain.map((t) => t.pos));
    expect(
      fight('lich', ['dragon', 'archlich'])
        .terrain.slice(-2)
        .map((t) => t.kind),
    ).toEqual(['magma', 'abyss']);
    const abyss = fight('lich', ['archlich']).serialize().terrain.at(-1)!;
    expect(abyss.kind).toBe('abyss');
    expect(abyss.lethalRadius).toBeGreaterThan(0);
    expect(abyss.aspect).toBe(1);
    const dragon = fight('dragon', ['lich']);
    expect(dragon.obstacles.some((obstacle) => obstacle.coverArt === 'basalt')).toBe(true);
    expect(dragon.obstacles.some((obstacle) => obstacle.coverArt === 'sarcophagus')).toBe(false);
    expect(dragon.terrain.every((patch) => !patch.aspect)).toBe(true);
  });

  it('uses shaped contact for frost and advances the synchronized fog footprint', () => {
    const world = fight();
    world.boss = null;
    const frost = world.terrain[0];
    const fogPatch = world.terrain.find((patch) => patch.kind === 'deathfog')!;
    const player = world.players[0];
    player.pos = { x: frost.pos.x, y: frost.pos.y + 125 };
    world.step(0.02, new Map());
    expect(player.buffs.some((buff) => buff.source === 'terrain')).toBe(false);
    player.pos = { x: frost.pos.x + 136, y: frost.pos.y };
    world.step(0.02, new Map());
    expect(player.buffs.some((buff) => buff.source === 'terrain')).toBe(true);
    const fog = () => world.serialize().terrain.find((patch) => patch.kind === 'deathfog')!;
    const before = fog();
    for (let n = 0; n < 100; n++) world.step(0.02, new Map());
    const after = fog();
    expect(after.pos).not.toEqual(before.pos);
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

  it('routes a roaming bank around a pier and keeps it inside the arena', () => {
    const world = fight();
    const fog = world.terrain.find((t) => t.roam)!;
    const pier = world.obstacles[0];
    pier.pos = { x: 800, y: 500 };
    fog.pos = { x: 500, y: 500 };
    fog.roam!.target = { x: 1100, y: 500 };
    fog.roam!.retargetAt = 60;
    for (let i = 0; i < 750; i++) {
      moveCryptFog(fog, i * 0.04, 0.04, [pier]);
      expect(coverClearance(pier, fog.pos)).toBeGreaterThanOrEqual(fog.radius);
      expect(fog.pos.x).toBeGreaterThan(fog.radius);
      expect(fog.pos.x).toBeLessThan(ARENA_W - fog.radius);
      expect(fog.pos.y).toBeGreaterThan(fog.radius);
      expect(fog.pos.y).toBeLessThan(ARENA_H - fog.radius);
    }
    expect(fog.pos.x).toBeGreaterThan(900);
    fog.pos = { x: 2, y: 2 };
    const previous = fog.roam!.target;
    moveCryptFog(fog, 30, 0.02, [pier]);
    expect(fog.roam!.target).not.toEqual(previous);
  });

  it('uses the masonry base for movement, cover shadows and the rendered footprint', () => {
    const world = fight();
    const tomb = world.obstacles.find((o) => o.coverArt === 'sarcophagus')!;
    tomb.pos = { x: 800, y: 500 };
    world.obstacles = [tomb];
    const from = { x: 700, y: 500 };
    const to = { x: 900, y: 500 };
    expect(segmentHitsCover(tomb, from, to)).toBe(true);
    expect(firstObstacleStop(world, from, to, 0, false)?.x).toBeCloseTo(800 - 0.92 * tomb.radius);
    expect(segmentHitsCover(tomb, { x: 700, y: 534 }, { x: 900, y: 534 })).toBe(false);
    expect(segmentHitsCover(tomb, { x: 700, y: 534 }, { x: 900, y: 534 }, 15)).toBe(true);
    expect(masonryEntry(tomb, tomb.pos, to)).toBe(0);
    expect(masonryEntry(tomb, tomb.pos, to, 0, true)).toBeNull();
    const player = world.players[0];
    player.pos = to;
    expect(blockBossPulse(world, from, [player]).has(player)).toBe(true);
    player.pos = { ...tomb.pos };
    ejectCover(tomb, player, () => {});
    expect(coverClearance(tomb, player.pos)).toBeCloseTo(player.radius);
    const graphics = new Graphics();
    drawObstacle(graphics, tomb, tomb.pos, 1);
    expect(graphics.getLocalBounds().width).toBeCloseTo(1.85 * tomb.radius);
    tomb.pos = { x: 10, y: 500 };
    expect(segmentHitsCover(tomb, { x: ARENA_W - 50, y: 500 }, { x: ARENA_W + 20, y: 500 })).toBe(
      true,
    );
    expect(
      masonryEntry(tomb, { x: ARENA_W / 2 - 50, y: 500 }, { x: ARENA_W + 30, y: 500 }),
    ).not.toBeNull();
    expect(masonryEntry(tomb, { x: 10, y: 1 }, { x: 10, y: 560 })).not.toBeNull();
  });

  it('lets a displaced boss leave masonry but stops a maneuver that pushes it deeper', () => {
    const world = fight();
    const tomb = world.obstacles.find((o) => o.coverArt === 'sarcophagus')!;
    tomb.pos = { x: 800, y: 500 };
    world.obstacles = [tomb];
    const boss = world.boss!;
    const player = world.players[0];
    const travel = (x: number) => ({
      phase: 'travel' as const,
      ownerId: player.id,
      ownerClass: player.classId,
      ownerEpoch: 0,
      dir: { x, y: 0 },
      remaining: 40,
    });
    boss.pos = { x: 740, y: 500 };
    boss.maneuverMotion = travel(1);
    tickManeuvers(world, 0.02);
    expect(boss.pos.x).toBe(740);
    expect(boss.maneuverMotion).toBeUndefined();
    boss.maneuverMotion = travel(-1);
    tickManeuvers(world, 0.02);
    expect(boss.pos.x).toBeLessThan(740);
    boss.pos = { x: 690, y: 500 };
    boss.maneuverMotion = travel(1);
    tickManeuvers(world, 0.02);
    expect(boss.pos.x).toBeGreaterThan(690);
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
    expect(terrainEscape(patch, gap, 11)).toBeNull();
    expect(terrainEscape({ ...patch, contour: undefined }, patch.pos, 0)).toEqual({ x: 0, y: 0 });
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
