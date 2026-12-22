import { Graphics } from 'pixi.js';
import { drawHoardCatch, drawHoardFront } from '../src/render/pipeline/hoardFrontVisual';
import { expect, it } from 'vitest';
import {
  hoardFront,
  hoardWarningEscape,
  startHoardBreaks,
  stepHoardBreaks,
} from '../src/engine/world/dragonLair';
import { World } from '../src/engine/world/world';
import { dist, wrapPos } from '../src/engine/core/torus';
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
  ).toBe(false);
  player.pos = wrapPos({
    x: first.origin.x + Math.cos(first.angle) * 330,
    y: first.origin.y + Math.sin(first.angle) * 330,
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
  for (let i = 0; i < 43; i++) world.step(0.05, new Map());
  expect(player.hp).toBeLessThan(hp);
  const patch = event.patch;
  world.step(2, new Map());
  expect(hoardFront(event)?.phase).toBe('cooling');
  expect(world.terrain).not.toContain(patch);
  world.step(1, new Map());
  expect(hoardFront(event)).toMatchObject({ phase: 'warning', index: 1 });
  expect(dist(first.origin, hoardFront(event)!.origin)).toBeGreaterThan(300);
  world.step(10, new Map());
  expect(world.serialize().hoardFront).toBeUndefined();
  world.step(0.05, new Map());
  expect(world.hoardBreaks).toBeUndefined();
});

it('diverts only the first front if the party releases the sluice before the lock', () => {
  const { world, dragon } = setup(34, true);
  world.step(0.05, new Map());
  const event = world.hoardBreaks!;
  world.dragonSluice!.remaining = 0.2;
  stepHoardBreaks(world, event, 3.1);
  expect(hoardFront(event)?.phase).toBe('diverted');
  expect(event.patch).toBeUndefined();
  stepHoardBreaks(world, event, 8);
  expect(hoardFront(event)).toMatchObject({ phase: 'molten', index: 1 });
  expect(event.patch).toBeDefined();
  dragon.hp = 0;
  expect(stepHoardBreaks(world, event, 0.05)).toBe(false);
  expect(event.patch).toBeUndefined();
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
    for (const age of [0, 8]) {
      event!.age = age;
      const front = hoardFront(event!)!;
      const along = { x: Math.cos(front.angle), y: Math.sin(front.angle) };
      const center = wrapPos({
        x: front.origin.x + along.x * 275,
        y: front.origin.y + along.y * 275,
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

it('draws forecasting, the front, cooled ground and the separate catch trench', () => {
  const { world } = setup();
  const event = startHoardBreaks(world)!;
  const g = new Graphics();
  for (const age of [1, 4, 7.4]) {
    event.age = age;
    const front = hoardFront(event)!;
    drawHoardFront(g, front, front.origin, 1, 2);
    expect(g.context.instructions.length).toBeGreaterThan(10);
    g.clear();
  }
  event.diverted = true;
  const diverted = hoardFront(event)!;
  drawHoardFront(g, diverted, diverted.origin, 1, 2);
  expect(g.context.instructions).toHaveLength(0);
  const sluice = world.dragonSluice!;
  drawHoardCatch(g, sluice, sluice.pos, 1, 5);
  drawHoardCatch(g, sluice, sluice.pos, 1, 7.7);
  expect(g.context.instructions.length).toBeGreaterThan(40);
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
        x: lane.origin.x + 275 * Math.cos(lane.angle) - side * 115 * Math.sin(lane.angle),
        y: lane.origin.y + 275 * Math.sin(lane.angle) + side * 115 * Math.cos(lane.angle),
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

it('finds channels for separated heroes and ignores temporary magma as a source', () => {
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
  event.age = 8;
  const duringSecond = [near, far].map((pos) => Boolean(hoardWarningEscape(world, pos, 18)));
  expect(duringFirst).toContain(true);
  expect(duringSecond).toContain(true);
  expect(duringFirst).not.toEqual(duringSecond);

  world.terrain = world.terrain.map((patch) => ({ ...patch, expiresAt: 30 }));
  expect(startHoardBreaks(world)).toBeUndefined();
});
