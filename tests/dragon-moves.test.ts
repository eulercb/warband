import { expect, it, vi } from 'vitest';
import { dragonBreathOrigin } from '../src/engine/content/dragonAttacks';
import { dist } from '../src/engine/core/torus';
import { computeBotInput, defaultPersonality } from '../src/engine/ai/bot';
import { World } from '../src/engine/world/world';

import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { grantFrontGuard } from '../src/engine/combat/defense';
import { dragonWaveDanger, startDragonWaves } from '../src/engine/world/dragonWaves';
import { INTERP_DELAY_MS } from '../src/engine/core/constants';
import { SnapshotInterpolator } from '../src/render/pipeline/interpolate';
function arena(coBosses = false) {
  const w = new World({
    seed: 34,
    monsterId: 'dragon',
    coBosses: coBosses ? ['lich'] : [],
    players: [
      { peerId: 'a', name: 'Anya', classId: 'knight' },
      { peerId: 'b', name: 'Bram', classId: 'mage' },
    ],
  });
  const b = w.boss!;
  w.terrain = [];
  w.obstacles = [];
  b.pos = { x: 200, y: 500 };
  b.decisionTimer = 99;
  for (const other of w.bosses.slice(1)) other.decisionTimer = 99;
  return { w, b, a: w.players[0], ally: w.players[1] };
}

it('commits Fireball to the marked ground and delivers damage only on landing', () => {
  const { w, b, a, ally } = arena();
  const target = { x: 780, y: 500 };
  a.pos = { ...target };
  ally.pos = { x: 780, y: 570 };
  Object.assign(b.action, {
    kind: 'windup',
    total: 1,
    remaining: 0.01,
    abilityId: 'fireball',
    targetId: a.id,
    targetPos: { ...target },
    aimAngle: 0,
  });
  const before = [a.hp, ally.hp];
  w.step(0.05, new Map());
  const release = w.serialize();
  const shot = release.projectiles[0];
  expect(shot.kind).toBe('fireball');
  expect(release.telegraphs?.[0].target).toEqual(target);
  expect([a.hp, ally.hp]).toEqual(before);
  a.pos = { x: 1030, y: 500 };
  w.step(0.2, new Map());
  const frame = w.serialize().projectiles[0];
  expect(frame.id).toBe(shot.id);
  expect(frame.loft).toBeGreaterThan(shot.loft!);
  expect(dist(frame.pos, target)).toBeLessThan(dist(shot.pos, target));
  expect(ally.hp).toBe(before[1]);
  w.step(0.5, new Map());
  expect(a.hp).toBe(before[0]);
  expect(ally.hp).toBeLessThan(before[1]);
  expect(w.serialize().projectiles).toHaveLength(0);
  expect(w.events.find((event) => event.t === 'skillArea')).toMatchObject({
    area: { style: 'fireball', origin: target },
  });
});

it('does not resolve a queued Fireball from a fallen Dragon in a mixed encounter', () => {
  const { w, a, b } = arena(true);
  a.pos = { x: 650, y: 500 };
  Object.assign(b.action, {
    kind: 'windup',
    total: 1,
    remaining: 0.01,
    abilityId: 'fireball',
    targetPos: { ...a.pos },
    aimAngle: 0,
  });
  w.step(0.05, new Map());
  b.hp = 0;
  const hp = a.hp;
  w.step(1, new Map());
  expect(a.hp).toBe(hp);
  expect(w.serialize().projectiles).toHaveLength(0);
});

it.each([
  ['tailSweep', 'tail', -1],
  ['wingGust', 'gust', 1],
] as const)('delivers %s damage when the moving effect reaches the player', (id, kind, side) => {
  const { w, b, a } = arena();
  b.pos.x = 800;
  a.pos = { x: b.pos.x + side * 166, y: b.pos.y };
  const hp = a.hp;
  Object.assign(b.action, { kind: 'windup', abilityId: id, total: 1, remaining: 0.1, aimAngle: 0 });
  expect(w.serialize().bosses[0].actionProgress).toBeCloseTo(0.9);
  w.step(0.11, new Map());
  expect(a.hp).toBe(hp);
  expect(w.serialize().bosses[0]).toMatchObject({ action: 'recover', abilityId: id });
  expect(w.serialize().dragonWaves?.[0].kind).toBe(kind);
  w.step(0.32, new Map());
  expect(a.hp).toBeLessThan(hp);
});

function release(w: World, id: string) {
  const boss = w.boss!;
  Object.assign(boss.action, {
    kind: 'windup',
    abilityId: id,
    total: 1,
    remaining: 0.01,
    aimAngle: 0,
  });
  w.step(0.05, new Map());
}

it('advances Fire Breath through a seam, hits near before far, and keeps the same front on a delayed peer', () => {
  const { w, b, a, ally } = arena();
  b.pos = { x: 1740, y: 500 };
  a.pos = { x: 210, y: 500 };
  ally.pos = { x: 430, y: 500 };
  const hp = [a.hp, ally.hp];
  release(w, 'fireBreath');
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    const peer = new SnapshotInterpolator();
    const launch = w.serialize();
    const first = launch.dragonWaves![0];
    expect(first.radius).toBe(0);
    expect(first.angle).toBeLessThan(0);
    expect(dragonWaveDanger(w, w.dragonWaves[0], a)).not.toBeNull();
    peer.push(launch);
    expect(
      peer.sample(INTERP_DELAY_MS, { localPlayerId: a.id, arena: w.arena })?.dragonWaves,
    ).toEqual(launch.dragonWaves);
    expect([a.hp, ally.hp]).toEqual(hp);
    w.step(0.2, new Map());
    const advanced = w.serialize();
    clock.mockReturnValue(80);
    peer.push(advanced);
    const between = peer.sample(INTERP_DELAY_MS + 40, { localPlayerId: a.id, arena: w.arena })!;
    expect(between.dragonWaves![0].radius).toBeCloseTo(advanced.dragonWaves![0].radius / 2);
    expect(between.dragonWaves![0].origin).toEqual(dragonBreathOrigin(b.pos, 0, b.radius));
    expect(a.hp).toBeLessThan(hp[0]);
    expect(ally.hp).toBe(hp[1]);
    const near = a.hp;
    w.step(0.35, new Map());
    expect(a.hp).toBe(near);
    expect(ally.hp).toBeLessThan(hp[1]);
    expect(w.serialize().dragonWaves![0].angle).toBeGreaterThan(0);
  } finally {
    clock.mockRestore();
  }
});

it('keeps the last projected guard’s fire shadow for allies reached later', () => {
  const { w, b, a, ally } = arena();
  a.pos = { x: b.pos.x + 250, y: b.pos.y };
  ally.pos = { x: b.pos.x + 440, y: b.pos.y };
  a.aim = { x: -1, y: 0 };
  grantFrontGuard(a, 1, 5, undefined, { reach: 56, halfWidth: 62 });
  const hp = [a.hp, ally.hp];
  release(w, 'fireBreath');
  w.step(
    0.27,
    new Map([
      [
        a.peerId,
        {
          seq: 1,
          move: { x: 0, y: 0 },
          aim: { x: -1, y: 0 },
          buttons: { basic: false, a1: false, a2: false, a3: false, revive: false },
        },
      ],
    ]),
  );
  expect(a.buffs.some((buff) => buff.kind === 'frontGuard')).toBe(false);
  expect(w.dragonWaves[0].shields).toHaveLength(1);
  expect(dragonWaveDanger(w, w.dragonWaves[0], ally)).toBeNull();
  a.pos = { x: a.pos.x, y: a.pos.y + 140 };
  w.step(0.33, new Map());
  const wave = w.serialize().dragonWaves![0];
  expect(wave.reach[18]).toBeLessThan(135);
  expect([a.hp, ally.hp]).toEqual(hp);
});

it('reaches beyond Heavy Landing’s core in two paced ripples while airborne heroes clear them', () => {
  const { w, b, a, ally } = arena();
  a.pos = { x: b.pos.x + 229, y: b.pos.y };
  ally.pos = { x: b.pos.x - 229, y: b.pos.y };
  applyBuff(ally, makeBuff('flight', 1, 5, 'test'));
  const hp = [a.hp, ally.hp];
  release(w, 'dragonLanding');
  expect(w.dragonWaves).toHaveLength(2);
  expect([a.hp, ally.hp]).toEqual(hp);
  w.step(0.34, new Map());
  expect(a.hp).toBeLessThan(hp[0]);
  const first = a.hp;
  w.step(0.37, new Map());
  expect(a.hp).toBeLessThan(first);
  expect(ally.hp).toBe(hp[1]);
});

it('leaves the Dragon’s front clear during the tail lash and ends a wave when the boss dies', () => {
  const { w, b, a, ally } = arena(true);
  b.pos.x = 600;
  a.pos = { x: 380, y: 500 };
  ally.pos = { x: 770, y: 500 };
  const hp = [a.hp, ally.hp];
  release(w, 'tailSweep');
  w.step(0.22, new Map());
  expect(a.hp).toBeLessThan(hp[0]);
  expect(ally.hp).toBe(hp[1]);
  b.hp = 0;
  w.step(0.05, new Map());
  expect(w.serialize().dragonWaves).toHaveLength(0);
});

it('bots flee a live wind crest, use its cover, and stop reacting after contact or defeat', () => {
  const { w, b, a } = arena(true);
  a.pos = { x: b.pos.x + 96, y: b.pos.y };
  release(w, 'wingGust');
  const wave = w.dragonWaves[0];
  expect(dragonWaveDanger(w, wave, a)).toEqual({ x: 96, y: 0 });
  const personality = { ...defaultPersonality(), smart: 1 };
  expect(computeBotInput(w, a, 1, personality).move.x).toBeGreaterThan(0);
  w.obstacles = [{ id: -10, kind: 'pillar', pos: { x: b.pos.x + 53, y: b.pos.y }, radius: 19 }];
  expect(dragonWaveDanger(w, wave, a)).toBeNull();
  w.obstacles = [];
  w.step(0.18, new Map());
  expect(dragonWaveDanger(w, wave, a)).toBeNull();
  wave.contacts.delete(a.id);
  b.hp = 0;
  expect(dragonWaveDanger(w, wave, a)).toBeNull();
  b.hp = 1;
  wave.age = wave.duration;
  expect(dragonWaveDanger(w, wave, a)).toBeNull();
});

it('leaves heroes behind the jaw safe and reaches targets beyond the old footprint', () => {
  const { w, b, a, ally } = arena();
  a.pos = { x: b.pos.x + 125, y: b.pos.y };
  ally.pos = { x: b.pos.x + 510, y: b.pos.y };
  const hp = [a.hp, ally.hp];
  release(w, 'fireBreath');
  for (let i = 0; i < 16; i++) w.step(0.05, new Map());
  expect(a.hp).toBe(hp[0]);
  expect(ally.hp).toBeLessThan(hp[1]);
});

it('gives a bot on the centerline a deterministic sideways escape', () => {
  const { w, b, a } = arena();
  const [wave] = startDragonWaves(w, b, 'breath', 0, 390, Math.PI / 8, 55);
  wave.age = wave.duration / 2 - 0.19;
  a.pos = { x: wave.origin.x + 100, y: wave.origin.y };
  expect(dragonWaveDanger(w, wave, a)).toEqual({ x: -0, y: 1 });
});

it('keeps the jaw origin and clipped footprint when Fire Breath is foreseen', () => {
  const { w, b } = arena();
  Object.assign(b.action, {
    kind: 'windup',
    abilityId: 'fireBreath',
    aimAngle: 0,
    total: 1,
    remaining: 0.7,
    forethought: true,
  });
  w.obstacles = [{ id: 90, pos: { x: 440, y: 500 }, radius: 33, kind: 'pillar' }];
  const warning = w.serialize().bosses[0].telegraph!;
  expect(warning.origin).toEqual(dragonBreathOrigin(b.pos, 0, b.radius));
  expect(warning.waveReach![18]).toBeLessThan(0.25);
});
