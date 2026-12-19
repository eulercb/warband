import { bossOverlapsCircle } from '../src/engine/combat/bossHurtVolumes';
import { dist } from '../src/engine/core/torus';
import { coverClearance } from '../src/engine/world/coverGeometry';
import { expect, it } from 'vitest';
import { ARENA_W, DRAGON_COLLAPSE_S } from '../src/engine/core/constants';
import { World } from '../src/engine/world/world';

it('announces the Dragon landing after flight, then leaves a stationary melee opening', () => {
  const world = new World({
    monsterId: 'dragon',
    seed: 34,
    players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
  });
  const boss = world.boss!;
  const player = world.players[0];
  world.obstacles = [];
  world.terrain = [];
  player.pos = { x: boss.pos.x, y: boss.pos.y + 98 };
  for (const attack of ['fireBreath', 'fireball', 'tailSweep', 'wingGust'])
    boss.cooldowns[attack] = 30;
  let tookFlight = false;
  for (let i = 0; i < 210 && boss.action.abilityId !== 'dragonLanding'; i++) {
    world.step(0.05, new Map());
    tookFlight ||= boss.buffs.some((buff) => buff.kind === 'flight');
  }

  expect(tookFlight).toBe(true);
  expect(boss.action.kind).toBe('windup');
  expect(world.serialize().bosses[0].telegraph).toMatchObject({ dragonLandingCore: 140 });
  expect(world.serialize().bosses[0].telegraph?.radius).toBeCloseTo(290, 0);
  expect(world.serialize().bosses[0].abilityId).toBe('dragonLanding');
  expect(world.events.some((e) => e.t === 'cast' && e.ability === 'Heavy Landing')).toBe(false);
  const hp = player.hp;
  while (boss.action.kind === 'windup') world.step(0.05, new Map());
  expect(player.hp).toBeLessThan(hp);
  expect(world.events).toContainEqual(
    expect.objectContaining({ t: 'cast', ability: 'Heavy Landing', silentAnnouncement: true }),
  );
  expect(world.events.some((e) => e.t === 'skillArea' && e.area.style === 'dragonLanding')).toBe(
    true,
  );
  expect(boss.action.kind).toBe('recover');
  expect(boss.action.remaining).toBeCloseTo(1.65);
  const contact = { ...boss.pos };
  player.pos = { x: ARENA_W / 2 + 300, y: boss.pos.y };
  for (let i = 0; i < 25; i++) world.step(0.05, new Map());
  expect(boss.pos).toEqual(contact);
  expect(boss.action.kind).toBe('recover');
  expect(boss.dragonLandingPending).toBe(false);
});

it('seeds irregular basalt cover in different regions while keeping spawn lanes clear', () => {
  const build = (seed: number) =>
    new World({
      monsterId: 'dragon',
      seed,
      players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
    });
  const layouts = [];
  for (const seed of [34, 75, 101, 222, 435]) {
    const world = build(seed);
    const cover = world.obstacles.filter((o) => o.coverArt === 'basalt');
    expect(cover.length).toBeGreaterThanOrEqual(2);
    expect(cover.length).toBeLessThanOrEqual(4);
    expect(cover).toEqual(build(seed).obstacles.filter((o) => o.coverArt === 'basalt'));
    for (const rock of cover) {
      for (const actor of [...world.players, ...world.bosses]) {
        expect(dist(rock.pos, actor.pos)).toBeGreaterThan(rock.radius + actor.radius + 74);
      }
      expect(coverClearance(rock, rock.pos)).toBeLessThan(0);
    }
    layouts.push(cover);
  }
  expect(new Set(layouts.map((cover) => JSON.stringify(cover))).size).toBe(layouts.length);
  expect(layouts.flat().some((rock) => rock.pos.y < 700)).toBe(true);
  expect(layouts.flat().some((rock) => rock.pos.y > 900)).toBe(true);
});

it('walks the roster into the arena before advancing combat time', () => {
  const world = new World({
    monsterId: 'dragon',
    seed: 34,
    entrance: true,
    players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
  });
  const player = world.players[0];
  const originalY = player.pos.y;
  world.step(0.05, new Map());
  expect(world.serialize().entering).toBe(true);
  expect(world.events.map((event) => event.t)).toEqual(['fightStart']);
  expect(player.pos.y).toBeLessThan(originalY);
  while (world.serialize().entryReady === 0) world.step(0.05, new Map());
  expect(world.entering).toBe(true);
  expect(world.serialize().entryReady).toBeGreaterThan(0);
  expect(player.pos.y).toBeCloseTo(originalY - 76);
  expect(world.serialize().entryReveal).toBe(0);
  while ((world.serialize().entryGreeting ?? 0) === 0) world.step(0.05, new Map());
  const ready = world.serialize();
  expect(ready.entryReady).toBe(1);
  expect(ready.entryReveal).toBe(1);
  expect(ready.entryGreeting).toBeGreaterThan(0);
  while (world.entering) world.step(0.05, new Map());
  expect(player.pos.y).toBeCloseTo(originalY - 76);
  expect(world.elapsed).toBe(0);
  expect(world.serialize().entering).toBeUndefined();
  world.step(0.05, new Map());
  expect(world.elapsed).toBeCloseTo(0.05);
});

it('resolves the Dragon core lengthwise instead of hitting the empty sides', () => {
  const world = new World({
    monsterId: 'dragon',
    seed: 34,
    players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
  });
  const dragon = world.boss!;
  dragon.pos = { x: 1790, y: 500 };
  dragon.facing = 0;
  expect(bossOverlapsCircle(dragon, { x: 105, y: 500 }, 2)).toBe(true);
  expect(bossOverlapsCircle(dragon, { x: 1790, y: 567 }, 2)).toBe(false);
  dragon.facing = Math.PI / 2;
  expect(bossOverlapsCircle(dragon, { x: 1790, y: 615 }, 2)).toBe(true);
  expect(bossOverlapsCircle(dragon, { x: 105, y: 500 }, 2)).toBe(false);
});

it('holds only the presentation after the last Dragon dies', () => {
  const world = new World({
    monsterId: 'dragon',
    seed: 34,
    players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
  });
  world.boss!.hp = 0;
  world.step(0.05, new Map());
  expect(world.finished).toBe(true);
  expect(world.victoryDelay).toBe(DRAGON_COLLAPSE_S);
  expect(world.events).toContainEqual(expect.objectContaining({ t: 'death', dragon: true }));
  expect(world.events).toContainEqual(
    expect.objectContaining({ t: 'victory', delay: DRAGON_COLLAPSE_S }),
  );
  const elapsed = world.elapsed;
  world.step(0.05, new Map());
  expect(world.elapsed).toBe(elapsed);
});
