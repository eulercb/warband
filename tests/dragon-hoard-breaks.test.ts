import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { Graphics, Texture } from 'pixi.js';
import { drawHoardLava, drawHoardFront } from '../src/render/pipeline/hoardFrontVisual';
import { expect, it } from 'vitest';
import {
  HOARD_BEAT,
  hoardFront,
  hoardFrontContour,
  hoardWarningEscape,
  startHoardBreaks,
  stepHoardBreaks,
} from '../src/engine/world/dragonLair';
import { World } from '../src/engine/world/world';
import { dist, wrapPos } from '../src/engine/core/torus';
import type { TerrainPatch } from '../src/engine/core/types';
import { terrainOverlaps } from '../src/engine/world/terrain';

function setup(seed = 34, mixed = false) {
  const world = new World({
    seed,
    monsterId: 'dragon',
    coBosses: mixed ? ['lich'] : [],
    corruption: true,
    players: [{ peerId: 'a', name: 'Knight', classId: 'knight' }],
  });
  const dragon = world.boss!;
  const player = world.players[0];
  world.elapsed = 16;
  world.corruptionTimer = 10;
  dragon.hp = dragon.maxHp * 0.55;
  Object.assign(dragon.action, { kind: 'recover', remaining: 30 });
  return { world, dragon, player };
}

it('warns before advancing, paints only live ground, then cools and warns the second channel', () => {
  const { world, player } = setup();
  world.step(0.05, new Map());
  const event = world.hoardBreaks!;
  const first = world.serialize().hoardFront!;
  expect(first.phase).toBe('warning');
  expect(
    world.pendingStrikes.some((s) => s.arenaMark?.terrainSurge?.material === 'cinderwash'),
  ).toBe(true);
  player.pos = wrapPos({
    x: first.origin.x + Math.cos(first.angle) * first.length * 0.74,
    y: first.origin.y + Math.sin(first.angle) * first.length * 0.74,
  });
  expect(hoardWarningEscape(world, player.pos, 14)).not.toBeNull();
  expect(world.events.some((e) => e.t === 'lairEvent' && e.name === 'The Hoard Breaks')).toBe(true);
  const hp = player.hp;
  world.step(2.95, new Map());
  expect(player.hp).toBe(hp);
  world.step(0.25, new Map());
  expect(hoardFront(event)?.phase).toBe('molten');
  expect(terrainOverlaps(event.patch!, player.pos, player.radius)).toBe(false);
  expect(player.hp).toBe(hp);
  for (let i = 0; i < 64; i++) world.step(0.05, new Map());
  expect(player.hp).toBeLessThan(hp);
  const patch = event.patch;
  world.step(2, new Map());
  expect(hoardFront(event)?.phase).toBe('cooling');
  expect(world.terrain).toContain(world.hoardRivers[0]?.patch ?? patch);
  world.step(4, new Map());
  expect(hoardFront(event)).toMatchObject({ phase: 'warning', index: 1 });
  expect(dist(first.origin, hoardFront(event)!.origin)).toBeGreaterThanOrEqual(275);
  world.step(12, new Map());
  expect(world.serialize().hoardFront).toBeUndefined();
  world.step(0.05, new Map());
  expect(world.hoardBreaks).toBeUndefined();
});

it('awakens a cooled destination on arrival and retains the channel through recovery', () => {
  const { world, dragon } = setup();
  const event = startHoardBreaks(world)!;
  const destination = world.terrain.find((patch) => patch.id === event.lanes[0].bank)!;
  destination.dragonBank = 'cool';
  destination.kind = 'ember';
  stepHoardBreaks(world, event, 4);
  expect(destination.kind).toBe('ember');
  expect(world.hoardRivers).toHaveLength(0);
  stepHoardBreaks(world, event, 2.5);
  expect(destination.kind).toBe('magma');
  expect(world.hoardRivers).toHaveLength(1);
  const river = world.hoardRivers[0];
  stepHoardBreaks(world, event, 2);
  expect(world.terrain).toContain(river.patch);
  dragon.hp = 0;
  expect(stepHoardBreaks(world, event, 0.1)).toBe(false);
});
it('starts only at a clear grounded recovery with space for two lanes', () => {
  const { world, dragon, player } = setup(34, true);
  dragon.hp = dragon.maxHp;
  expect(startHoardBreaks(world)).toBeUndefined();
  dragon.hp = dragon.maxHp * 0.6;
  world.elapsed = 11;
  expect(startHoardBreaks(world)).toBeUndefined();
  world.elapsed = 16;
  dragon.action.kind = 'windup';
  expect(startHoardBreaks(world)).toBeUndefined();
  dragon.action.kind = 'recover';
  dragon.dragonLandingPending = true;
  expect(startHoardBreaks(world)).toBeUndefined();
  dragon.dragonLandingPending = false;
  world.corruptionTimer = 1;
  expect(startHoardBreaks(world)).toBeUndefined();
  world.corruptionEnabled = false;
  world.addPendingStrike({ pos: player.pos, radius: 12, damage: 1, fuse: 1 });
  expect(startHoardBreaks(world)).toBeUndefined();
  world.pendingStrikes = [];
  const partner = world.bosses[1];
  partner.action.kind = 'channel';
  expect(startHoardBreaks(world)).toBeUndefined();
  partner.hp = 0;
  player.state = 'downed';
  expect(startHoardBreaks(world)).toBeUndefined();
  player.state = 'alive';
  const terrain = world.terrain;
  world.terrain = [];
  expect(startHoardBreaks(world)).toBeUndefined();
  world.terrain = terrain;
  expect(startHoardBreaks(world)).toBeDefined();
  expect(startHoardBreaks(new World({ seed: 1, monsterId: 'lich', players: [] }))).toBeUndefined();
});

it('places both fronts across seeded mixed lairs and leaves a wide walk out from each lane', () => {
  for (let seed = 1; seed <= 64; seed++) {
    const { world } = setup(seed, seed % 2 === 0);
    const event = startHoardBreaks(world);
    expect(event, `seed ${seed}`).toBeDefined();
    world.hoardBreaks = event;
    for (const age of [0, HOARD_BEAT]) {
      event!.age = age;
      const front = hoardFront(event!)!;
      const along = { x: Math.cos(front.angle), y: Math.sin(front.angle) };
      const center = wrapPos({
        x: front.origin.x + along.x * front.length * 0.55,
        y: front.origin.y + along.y * front.length * 0.55,
      });
      expect(hoardWarningEscape(world, center, 18)).not.toBeNull();
      const exits = [-1, 1].filter((side) => {
        const bypass = wrapPos({
          x: center.x - along.y * 102 * side,
          y: center.y + along.x * 102 * side,
        });
        expect(hoardWarningEscape(world, bypass, 18)).toBeNull();
        return (
          world.obstacles.every((rock) => dist(rock.pos, bypass) > rock.radius + 18) &&
          world.terrain.every((patch) => !terrainOverlaps(patch, bypass, 18))
        );
      });
      expect(exits.length, `seed ${seed} lane ${front.index}`).toBeGreaterThan(0);
    }
  }
});

it('draws textured forecasting, live lava and the cooling crust', () => {
  const { world } = setup();
  const event = startHoardBreaks(world)!;
  const g = new Graphics();
  const front = hoardFront(event)!;
  drawHoardFront(g, front, front.origin, 1, 2, Texture.WHITE, Texture.WHITE);
  expect(g.context.instructions.length).toBeGreaterThan(10);
  g.clear();
  front.phase = 'cooling';
  drawHoardFront(g, front, front.origin, 1, 2);
  expect(g.context.instructions).toHaveLength(0);
  drawHoardLava(g, front, front.contour, front.origin, 1, 2);
  for (const cooling of [undefined, 0.65]) {
    drawHoardLava(
      g,
      { ...front, cooling },
      front.contour,
      front.origin,
      1,
      2,
      Texture.WHITE,
      Texture.WHITE,
    );
  }
  expect(g.context.instructions.length).toBeGreaterThan(30);
  g.destroy();
});

it('rejects a cramped channel and keeps the Dragon grounded without suppressing its other moves', () => {
  const { world, dragon, player } = setup();
  const banks = world.terrain.filter((patch) => patch.kind === 'magma').slice(0, 2);
  world.terrain = banks;
  world.obstacles = [];
  banks[0].pos = { x: 450, y: 400 };
  banks[1].pos = { x: 1200, y: 1000 };
  banks[0].variant = undefined;
  player.pos = { x: 450, y: 400 };
  const initial = startHoardBreaks(world)!;
  const lane = initial.lanes[0];
  for (const side of [-1, 1]) {
    world.obstacles.push({
      id: -10 + side,
      kind: 'rock',
      radius: 1,
      pos: wrapPos({
        x:
          lane.origin.x +
          lane.length * 0.55 * Math.cos(lane.angle) -
          side * 115 * Math.sin(lane.angle),
        y:
          lane.origin.y +
          lane.length * 0.55 * Math.sin(lane.angle) +
          side * 115 * Math.cos(lane.angle),
      }),
    });
  }
  expect(startHoardBreaks(world)!.lanes[0].angle).not.toBe(lane.angle);

  const second = banks[1].pos;
  banks[1].pos = wrapPos({
    x: banks[0].pos.x - 190 * Math.cos(lane.angle),
    y: banks[0].pos.y - 190 * Math.sin(lane.angle),
  });
  expect(startHoardBreaks(world)).toBeUndefined();
  banks[1].pos = second;
  world.terrain = banks;
  world.hoardBreaks = initial;
  dragon.action.kind = 'idle';
  dragon.decisionTimer = 0;
  dragon.pos = { x: player.pos.x + 300, y: player.pos.y };
  world.step(0.05, new Map());
  expect(dragon.action.kind).toBe('windup');
  expect(dragon.action.abilityId).not.toBe('takeFlight');
});

it('keeps warnings independent with separated heroes and ignores temporary magma as a source', () => {
  const { world, player } = setup();
  const sample = startHoardBreaks(world)!;
  const [near, far] = sample.lanes.map(({ origin, angle }) =>
    wrapPos({ x: origin.x + Math.cos(angle) * 290, y: origin.y + Math.sin(angle) * 290 }),
  );
  player.pos = near;
  world.players.push({ ...player, id: -1, pos: far });
  const event = startHoardBreaks(world)!;
  world.hoardBreaks = event;
  const duringFirst = [near, far].map((pos) => Boolean(hoardWarningEscape(world, pos, 18)));
  event.age = HOARD_BEAT;
  const duringSecond = [near, far].map((pos) => Boolean(hoardWarningEscape(world, pos, 18)));
  expect(duringFirst).toContain(true);
  expect(duringFirst.every((value, i) => !(value && duringSecond[i]))).toBe(true);

  world.terrain = world.terrain.map((patch) => ({ ...patch, expiresAt: 30 }));
  expect(startHoardBreaks(world)).toBeUndefined();
});

it('starts another event after the cooldown and keeps the established river', () => {
  const { world, dragon } = setup();
  world.step(0.05, new Map());
  const first = world.hoardBreaks!;
  for (let i = 0; i < 231; i++) {
    if (!stepHoardBreaks(world, first, 0.1)) break;
  }
  world.hoardBreaks = undefined;
  const river = world.hoardRivers[0];
  expect(river).toBeDefined();
  world.elapsed = world.hoardReadyAt - 0.2;
  world.step(0.05, new Map());
  expect(world.hoardBreaks).toBeUndefined();
  world.pendingStrikes = [];
  world.corruptionTimer = 20;
  dragon.action.kind = 'recover';
  dragon.action.remaining = 30;
  world.elapsed = world.hoardReadyAt;
  world.step(0.05, new Map());
  expect(world.hoardBreaks).toBeDefined();
  expect(world.hoardBreaks).not.toBe(first);
  expect(world.hoardRivers).toContain(river);
});

it('applies one lava tick where a hot bank meets its stronger moving channel', () => {
  const { world, dragon, player } = setup();
  world.hoardReadyAt = Infinity;
  world.cinderwashReadyAt = Infinity;
  dragon.action.remaining = 30;
  world.obstacles = [];
  const bank = world.terrain.find((patch) => patch.dragonBank === 'hot')!;
  const origin = bank.pos;
  const shape = { id: bank.id, origin, angle: 0, length: 280 };
  const river = {
    ...bank,
    id: world.allocId(),
    dragonBank: undefined,
    radius: 337,
    damagePerTick: 19,
    dragonFlow: { angle: 0, length: 280 },
    contour: hoardFrontContour(shape, 280),
  };
  world.terrain = [
    bank,
    { ...river, id: world.allocId(), damagePerTick: 3, pos: { x: origin.x, y: origin.y + 600 } },
    { ...river, id: world.allocId(), pos: { x: origin.x, y: origin.y + 400 } },
    river,
  ];
  player.pos = origin;
  player.terrainResist = 0;
  const hp = player.hp;
  world.step(0.51, new Map());
  expect(hp - player.hp).toBe(19);
});

it('reaches a distant landmark before the transient channel becomes harmless', () => {
  const { world } = setup();
  const event = startHoardBreaks(world)!;
  const lane = event.lanes[0];
  lane.origin = { x: 1700, y: 460 };
  lane.angle = 0;
  lane.length = 760;
  lane.bank = undefined;
  world.terrain = [];
  const destination = wrapPos({ x: 2460, y: 460 });
  stepHoardBreaks(world, event, 4);
  expect(event.patch?.dragonFlow?.rising).toBe(true);
  expect(terrainOverlaps(event.patch!, destination, 0)).toBe(false);
  stepHoardBreaks(world, event, 2.5);
  expect(event.patch?.dragonFlow).toMatchObject({ rising: false, length: 760 });
  expect(terrainOverlaps(event.patch!, { ...destination, x: destination.x - 0.1 }, 1)).toBe(true);
  expect(event.patch!.damagePerTick).toBeGreaterThan(0);
  stepHoardBreaks(world, event, 1.3);
  expect(event.patch?.dragonFlow?.cooling).toBeGreaterThan(0);
  expect(event.patch?.damagePerTick).toBe(0);
});

it('keeps a fixed scale current as the head advances and freezes it into crust', () => {
  const { world } = setup();
  const event = startHoardBreaks(world)!;
  const front = hoardFront(event)!;
  const draw = (length: number, time: number, cooling?: number) => {
    const g = new Graphics();
    drawHoardLava(
      g,
      { ...front, length, cooling, rising: cooling == null, spillLength: 345 },
      hoardFrontContour(event.lanes[0], length),
      front.origin,
      1,
      time,
      Texture.WHITE,
      Texture.WHITE,
    );
    const prepared = g.context.instructions;
    g.destroy();
    return prepared;
  };
  const first = draw(135, 5);
  const longer = draw(310, 5);
  const moving = draw(135, 5.3);
  // Fixed-size texture scale is independent of the footprint; its translation changes with time.
  const matrix = (calls: typeof first) => {
    for (const call of calls) {
      if (call.action === 'fill' && call.data.style.textureSpace === 'global')
        return call.data.style.matrix;
    }
    throw new Error('Missing world-space current');
  };
  expect(matrix(first)).toEqual(matrix(longer));
  expect(matrix(first)).not.toEqual(matrix(moving));
  const rockState = (time: number) =>
    draw(310, time, 0.42).map(
      (call) => call.action === 'fill' && [call.data.style, call.data.path.instructions],
    );
  expect(rockState(5)).toEqual(rockState(7));
  expect(draw(310, 7, 0.98).length).toBeLessThan(draw(310, 7, 0.42).length);
  const g = new Graphics();
  drawHoardLava(g, { ...front, cooling: 0.1, spillLength: 345 }, front.contour, front.origin, 1, 2);
  drawHoardLava(g, { ...front, cooling: 0.9 }, front.contour, front.origin, 1, 2, Texture.WHITE);
  drawHoardFront(g, { ...front, spill: true }, front.origin, 1, 2, Texture.WHITE);
  expect(g.context.instructions.length).toBeGreaterThan(10);
  g.destroy();
});

it('carries grounded heroes and summons downstream while leaving the boss, flight and Steadfast in place', () => {
  const { world, dragon, player } = setup();
  world.cinderwashReadyAt = Infinity;
  world.hoardReadyAt = Infinity;
  world.obstacles = [];
  dragon.decisionTimer = 99;
  dragon.moveSpeed = 0;
  dragon.action.remaining = 30;
  dragon.pos = { x: 940, y: 550 };
  player.pos = { x: 635, y: 530 };
  world.spawnAddWave({ x: 775, y: 568 }, 1, { minR: 0, maxR: 0, speedMult: 0 });
  const add = world.adds[0];
  const lane = { id: -5, origin: { x: 535, y: 550 }, angle: 0, length: 550 };
  const patch: TerrainPatch = {
    ...world.terrain[0],
    id: lane.id,
    kind: 'magma',
    damagePerTick: 0,
    pos: lane.origin,
    radius: 610,
    dragonFlow: { angle: 0, length: 550 },
    contour: hoardFrontContour(lane, 550),
  };
  world.terrain = [patch];
  world.step(0.25, new Map());
  expect(player.pos.x).toBeCloseTo(641);
  expect(add.pos.x).toBeCloseTo(779.5);
  expect(dragon.pos.x).toBe(940);
  expect(player.shove).toBeFalsy();

  applyBuff(player, makeBuff('flight', 1, 2, 'test'));
  applyBuff(add, makeBuff('steadfast', 1, 2, 'test'));
  world.step(0.25, new Map());
  expect(player.pos.x).toBeCloseTo(641);
  expect(add.pos.x).toBeCloseTo(779.5);

  player.buffs = [];
  add.buffs = [];
  patch.kind = 'ember';
  world.step(0.25, new Map());
  expect(player.pos.x).toBeCloseTo(641);
  expect(add.pos.x).toBeCloseTo(779.5);
});

it('stages registered boss moves and replays them through normal execution', () => {
  const { world, dragon, player } = setup();
  world.hoardReadyAt = Infinity;
  world.cinderwashReadyAt = Infinity;
  world.terrain = [];
  dragon.decisionTimer = 99;
  expect(world.stageLabBossAbility('unknown')).toBe(false);
  expect(world.stageLabBossAbility('fireball')).toBe(true);
  const first = dragon.action.targetPos;
  expect(dragon.action.kind).toBe('windup');
  expect(world.stageLabBossAbility('wingGust')).toBe(false);
  world.step(dragon.action.remaining + 0.01, new Map());
  expect(world.pendingStrikes.some((strike) => strike.dragonFireball)).toBe(true);
  player.pos = { x: player.pos.x + 30, y: player.pos.y - 30 };
  expect(world.stageLabBossAbility('fireball')).toBe(true);
  expect(dragon.action.targetPos).not.toEqual(first);
  dragon.action.kind = 'recover';
  world.hoardBreaks = {
    age: 0,
    lanes: [
      { id: 1, origin: { x: 0, y: 0 }, angle: 0, length: 345 },
      { id: 2, origin: { x: 600, y: 500 }, angle: 0, length: 345 },
    ],
  };
  expect(world.stageLabBossAbility('takeFlight')).toBe(false);
  applyBuff(dragon, makeBuff('stun', 1, 2, 'test'));
  expect(world.stageLabBossAbility('wingGust')).toBe(false);
  dragon.buffs = [];
  player.state = 'downed';
  expect(world.stageLabBossAbility('wingGust')).toBe(false);
  player.state = 'alive';
  dragon.hp = 0;
  expect(world.stageLabBossAbility('wingGust')).toBe(false);
  world.boss = null;
  expect(world.stageLabBossAbility('wingGust')).toBe(false);
});
