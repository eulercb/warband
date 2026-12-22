import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import {
  breakHoardUrns,
  collectHoardDraughts,
  generateDragonHoard,
} from '../src/engine/world/dragonHoard';
import { World } from '../src/engine/world/world';
import { dist } from '../src/engine/core/torus';
import { drawDragonHoard } from '../src/render/pipeline/dragonHoardVisual';

const arena = (seed: number) =>
  new World({
    seed,
    monsterId: 'dragon',
    players: [
      { peerId: 'a', name: 'A', classId: 'knight' },
      { peerId: 'b', name: 'B', classId: 'mage' },
    ],
  });

it('seeds several dry hoard pockets and serializes their independent prop states', () => {
  const signatures = new Set<string>();
  for (let seed = 1; seed <= 50; seed++) {
    const w = arena(seed);
    const vaults = w.dragonHoard.filter((prop) => prop.kind === 'vault');
    expect(vaults.length).toBeGreaterThanOrEqual(3);
    signatures.add(JSON.stringify(vaults.map((v) => v.pos)));
  }
  expect(signatures.size).toBe(50);
  expect(arena(34).serialize().dragonHoard).toEqual(arena(34).dragonHoard);
});

it('reveals one collectible per urn and favors the nearest wounded ally', () => {
  const w = arena(34);
  const urn = w.dragonHoard.find((prop) => prop.kind === 'urn')!;
  const [a, b] = w.players;
  a.pos = { ...urn.pos };
  b.pos = { x: urn.pos.x + 15, y: urn.pos.y };
  b.hp = b.maxHp / 2;
  breakHoardUrns(w, a.id, () => false);
  expect(urn.state).toBe('sealed');
  for (let i = 0; i < 2; i++) breakHoardUrns(w, a.id, (pos) => pos === urn.pos);
  expect(w.events.filter((e) => e.t === 'skillArea' && e.area.style === 'hoardBreak')).toHaveLength(
    1,
  );
  expect(w.serialize().dragonHoard?.find((p) => p.id === urn.id)?.state).toBe('open');
  collectHoardDraughts(w);
  expect(b.hp).toBeCloseTo(b.maxHp * 0.62);
  a.hp = a.maxHp / 2;
  collectHoardDraughts(w);
  expect(a.hp).toBe(a.maxHp / 2);
  expect(urn.state).toBe('spent');
});

it('draws seeded treasure and a distinct revealed draught', () => {
  const g = new Graphics();
  const w = arena(34);
  for (const prop of w.dragonHoard) {
    drawDragonHoard(g, prop, prop.pos, 0.75, 1);
    if (prop.kind !== 'urn') continue;
    const revealed = new Graphics();
    const spent = new Graphics();
    drawDragonHoard(revealed, { ...prop, state: 'open' }, prop.pos, 1, 1);
    drawDragonHoard(spent, { ...prop, state: 'spent' }, prop.pos, 1, 1);
    expect(revealed.context.instructions.length).toBeGreaterThan(spent.context.instructions.length);
  }
  expect(g.context.instructions.length).toBeGreaterThan(50);
});

it('lets a live melee strike and a projectile open different urns', () => {
  const w = arena(34);
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  w.boss!.decisionTimer = 100;
  const [knight, mage] = w.players;
  const [near, far] = w.dragonHoard.filter((p) => p.kind === 'urn');
  const aim = { x: 1, y: 0 };
  knight.aim = aim;
  knight.pos = { x: near.pos.x - 47, y: near.pos.y };
  mage.aim = aim;
  mage.pos = { x: far.pos.x - 140, y: far.pos.y };
  resolvePlayerAbility(w, knight, 'basic', { x: 0, y: 0 });
  resolvePlayerAbility(w, mage, 'basic', { x: 0, y: 0 });
  for (let i = 0; i < 12; i++) w.step(0.05, new Map());
  expect(near.state).toBe('open');
  expect(far.state).toBe('open');
});

it('uses walkable wreckage to break up gaps without adding healing urns or collision', () => {
  const w = arena(34);
  const wrecks = w.dragonHoard.filter((prop) => prop.kind === 'wreck');
  expect(wrecks).toHaveLength(6);
  for (const prop of wrecks) {
    expect(
      w.obstacles.some((obstacle) => dist(obstacle.pos, prop.pos) < obstacle.radius + 76),
    ).toBe(false);
    expect(w.terrain.some((patch) => dist(patch.pos, prop.pos) < patch.radius + 76)).toBe(false);
  }
  breakHoardUrns(w, w.players[0].id, () => true);
  expect(wrecks.every((prop) => prop.state === 'sealed')).toBe(true);
  const g = new Graphics();
  drawDragonHoard(g, wrecks[0], { x: 100, y: 100 }, 1, 0);
  expect(g.getLocalBounds().maxX - g.getLocalBounds().minX).toBeGreaterThan(75);
});

it('leaves dressing out where every candidate is reserved', () => {
  const center = { x: 0, y: 0 };
  expect(generateDragonHoard(34, [{ pos: center, radius: 1800 }], () => 1)).toHaveLength(0);
});
