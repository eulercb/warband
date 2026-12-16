import { expect, it } from 'vitest';
import { ARENA_W } from '../src/engine/core/constants';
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
  expect(world.serialize().bosses[0].telegraph?.radius).toBe(140);
  expect(world.serialize().bosses[0].abilityId).toBe('dragonLanding');
  const hp = player.hp;
  while (boss.action.kind === 'windup') world.step(0.05, new Map());
  expect(player.hp).toBeLessThan(hp);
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

it('provides tall shelter in the extra southern ground', () => {
  const world = new World({
    monsterId: 'dragon',
    seed: 34,
    players: [{ peerId: 'a', classId: 'knight', name: 'Knight' }],
  });
  expect(
    world.obstacles.some((o) => o.pos.y >= 1010 && o.radius === 64 && o.kind === 'pillar'),
  ).toBe(true);
});
