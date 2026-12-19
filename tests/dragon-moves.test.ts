import { expect, it } from 'vitest';
import { dist } from '../src/engine/core/torus';
import { World } from '../src/engine/world/world';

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
  ['tailSweep', 'dragonTailSweep'],
  ['wingGust', 'dragonWingGust'],
])('keeps %s animation in recovery and emits its effect on damage', (id, style) => {
  const { w, b, a } = arena();
  a.pos = { x: b.pos.x + 105, y: b.pos.y };
  const hp = a.hp;
  Object.assign(b.action, { kind: 'windup', abilityId: id, total: 1, remaining: 0.1, aimAngle: 0 });
  expect(w.serialize().bosses[0].actionProgress).toBeCloseTo(0.9);
  w.step(0.11, new Map());
  expect(a.hp).toBeLessThan(hp);
  expect(w.serialize().bosses[0]).toMatchObject({ action: 'recover', abilityId: id });
  expect(w.events.find((event) => event.t === 'skillArea')).toMatchObject({ area: { style } });
});
