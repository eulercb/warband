import { expect, it } from 'vitest';
import { queueFaultVents } from '../src/engine/world/dragonLair';
import { World } from '../src/engine/world/world';
import { dist } from '../src/engine/core/torus';

function setup(mixed = false) {
  const world = new World({
    seed: 34,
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
  Object.assign(dragon.action, { kind: 'recover', remaining: 10 });
  return { world, dragon, player };
}

it('arms once during recovery and applies the eruption after the advertised warning', () => {
  const { world, player } = setup();
  world.step(0.05, new Map());
  expect(world.events.some((event) => event.t === 'lairEvent')).toBe(true);
  const vents = world.serialize().telegraphs!.filter((tell) => tell.faultVent);
  expect(vents.map((tell) => tell.totalWindup)).toEqual([2, 2.55]);
  expect(dist(vents[0].target, vents[1].target)).toBeGreaterThan(vents[0].radius * 2);
  player.pos = { ...vents[0].target };
  // Isolate the eruption from the persistent lava tick.
  world.terrain = [];
  const health = player.hp;
  world.step(1.94, new Map());
  expect(player.hp).toBe(health);
  world.step(0.08, new Map());
  expect(player.hp).toBeLessThan(health);
  expect(
    world.events.find((event) => event.t === 'skillArea' && event.area.style === 'faultVent'),
  ).toMatchObject({ area: { origin: vents[0].target, radius: vents[0].radius } });
  expect(world.serialize().telegraphs?.filter((tell) => tell.faultVent)).toHaveLength(1);
  world.step(0.57, new Map());
  expect(world.serialize().telegraphs).toBeUndefined();
  world.step(0.05, new Map());
  expect(world.events.some((event) => event.t === 'lairEvent')).toBe(false);
});

it('waits for the phase, a recovery window, and space in the encounter schedule', () => {
  const { world, dragon, player } = setup(true);
  const partner = world.bosses[1];
  dragon.hp = dragon.maxHp;
  expect(queueFaultVents(world)).toBe(false);
  dragon.hp = dragon.maxHp * 0.6;
  world.elapsed = 11;
  expect(queueFaultVents(world)).toBe(false);
  world.elapsed = 16;
  dragon.action.kind = 'windup';
  expect(queueFaultVents(world)).toBe(false);
  dragon.action.kind = 'recover';
  world.corruptionTimer = 1;
  expect(queueFaultVents(world)).toBe(false);
  world.corruptionEnabled = false;
  world.addPendingStrike({ pos: { ...player.pos }, radius: 12, damage: 1, fuse: 1 });
  expect(queueFaultVents(world)).toBe(false);
  world.pendingStrikes = [];
  partner.action.kind = 'channel';
  expect(queueFaultVents(world)).toBe(false);
  partner.hp = 0;
  player.state = 'downed';
  expect(queueFaultVents(world)).toBe(false);
  player.state = 'alive';
  const terrain = world.terrain;
  world.terrain = [];
  expect(queueFaultVents(world)).toBe(false);
  world.terrain = terrain.filter((patch) => patch === terrain[0]);
  expect(queueFaultVents(world)).toBe(false);
  world.terrain = terrain;
  const cover = world.obstacles;
  world.obstacles = [{ id: -1, pos: { ...player.pos }, radius: 1800 }];
  expect(queueFaultVents(world)).toBe(false);
  world.obstacles = cover;
  expect(queueFaultVents(world)).toBe(true);
});

it('cancels remaining vents when the Dragon falls during a mixed fight', () => {
  const { world, dragon, player } = setup(true);
  world.bosses[1].decisionTimer = 100;
  expect(queueFaultVents(world)).toBe(true);
  player.pos = { ...world.pendingStrikes[0].pos };
  world.terrain = [];
  const hp = player.hp;
  dragon.hp = 0;
  expect(queueFaultVents(world)).toBe(false);
  world.step(0.05, new Map());
  expect(world.pendingStrikes).toHaveLength(0);
  expect(player.hp).toBe(hp);
  const lich = new World({ seed: 1, monsterId: 'lich', players: [] });
  expect(queueFaultVents(lich)).toBe(false);
});
