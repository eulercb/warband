import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import {
  SLUICE_RECHARGE,
  advanceDragonSluices,
  hoardFrontContour,
  hoardWarningEscape,
  activateRiverSluice,
  startHoardBreaks,
  stepHoardBreaks,
} from '../src/engine/world/dragonLair';
import { placeDragonSluices, strikeDragonProps } from '../src/engine/world/dragonSluice';
import { drawDragonSluice } from '../src/render/pipeline/dragonSluiceVisual';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { World } from '../src/engine/world/world';
import { dist, wrapPos } from '../src/engine/core/torus';

const arena = (seed: number) =>
  new World({
    seed,
    monsterId: 'dragon',
    players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
  });

it('keeps two separate seeded latches clear of cover and terrain and serializes both', () => {
  for (let seed = 1; seed <= 64; seed++) {
    const w = arena(seed);
    const [a, b] = w.dragonSluices;
    expect(b, `seed ${seed}`).toBeDefined();
    expect(dist(a.pos, b.pos)).toBeGreaterThanOrEqual(330);
    expect(w.serialize().dragonSluices).toEqual(w.dragonSluices);
    for (const gate of [a, b]) {
      expect(w.obstacles.every((rock) => dist(gate.pos, rock.pos) >= rock.radius + 33)).toBe(true);
      expect(w.terrain.every((patch) => dist(gate.pos, patch.pos) >= patch.radius + 33)).toBe(true);
    }
  }
});

it('does not put two latches in one narrow area or use unmarked terrain as a bank', () => {
  const w = arena(34);
  const bank = w.terrain.find((patch) => patch.dragonBank)!;
  expect(placeDragonSluices([{ ...bank, dragonBank: undefined }], [])).toEqual([]);
  expect(
    placeDragonSluices(
      [
        { ...bank, radius: 75 },
        { ...bank, id: -1, radius: 75 },
      ],
      [],
    ),
  ).toHaveLength(1);
});

it('drains one of two established rivers per latch, recharges, then arms for the next front', () => {
  let w: World | undefined;
  for (let seed = 1; seed <= 64; seed++) {
    const world = arena(seed);
    world.elapsed = 40;
    world.boss!.hp = world.boss!.maxHp * 0.55;
    world.boss!.action.kind = 'recover';
    const event = startHoardBreaks(world);
    if (!event) continue;
    for (let i = 0; i < 180; i++) stepHoardBreaks(world, event, 0.1);
    if (world.hoardRivers.length < 2) continue;
    strikeDragonProps(world, world.players[0].id, () => true);
    if (world.hoardDrain) {
      w = world;
      break;
    }
  }
  expect(w).toBeDefined();
  const world = w!;
  const gate = world.dragonSluices.find((sluice) => sluice.status === 'draining')!;
  const old = world.serialize().dragonSluices;
  expect(world.hoardRivers).toHaveLength(2);
  const next = startHoardBreaks(world)!;
  expect(next.lanes.every((lane) => lane.bank == null)).toBe(true);
  expect(world.dragonSluices.filter((s) => s.status === 'draining')).toHaveLength(1);
  advanceDragonSluices(world, 1);
  expect(world.hoardDrain?.patch.damagePerTick).toBe(0);
  const lane = world.hoardDrain!.lane;
  const center = wrapPos({
    x: lane.origin.x + (Math.cos(lane.angle) * lane.length) / 2,
    y: lane.origin.y + (Math.sin(lane.angle) * lane.length) / 2,
  });
  expect(hoardWarningEscape(world, center, 10)).not.toBeNull();
  advanceDragonSluices(world, 3);
  expect(world.hoardDrain?.patch.damagePerTick).toBeGreaterThan(0);
  advanceDragonSluices(world, 4);
  expect(world.hoardRivers).toHaveLength(1);
  expect(world.hoardDrain).toBeUndefined();
  const crust = world.terrain.find((patch) => patch.dragonFlow && patch.expiresAt)!;
  expect(crust.damagePerTick).toBe(0);
  world.elapsed += 1;
  expect(
    world.serialize().terrain.find((patch) => patch.id === crust.id)?.dragonFlow?.cooling,
  ).toBeGreaterThan(0);
  expect(gate.status).toBe('recharging');
  expect(old?.find((item) => item.pos.x === gate.pos.x)?.status).toBe('draining');
  advanceDragonSluices(world, SLUICE_RECHARGE);
  expect(gate.status).toBe('ready');
  strikeDragonProps(world, world.players[0].id, (pos) => dist(pos, gate.pos) < 1);
  expect(gate.status).toBe('armed');
  expect(world.hoardRivers).toHaveLength(1);
  advanceDragonSluices(world, 36);
  expect(gate.status).toBe('ready');
  const g = new Graphics();
  drawDragonSluice(g, gate, gate.pos, 1, 1);
  drawDragonSluice(g, { ...gate, status: 'armed' }, gate.pos, 1, 1);
  drawDragonSluice(g, { ...gate, status: 'recharging' }, gate.pos, 1, 1);
  expect(g.context.instructions.length).toBeGreaterThan(30);
  g.destroy();
});

it('locks a clear diversion to a reserved gate while preserving the last river', () => {
  const w = arena(35);
  const initial = w.dragonSluices[0];
  expect(activateRiverSluice(w, initial)).toBe(false);
  w.obstacles = [];
  w.dragonHoard = [];
  const points = [
    { x: 300, y: 400 },
    { x: 800, y: 400 },
    { x: 1250, y: 900 },
    { x: 350, y: 1100 },
  ];
  w.terrain = points.map((pos, i) => ({
    ...w.terrain[0],
    id: i + 101,
    pos,
    radius: 70,
    dragonBank: 'hot',
  }));
  const lane = { id: 101, bank: 102, origin: points[0], angle: 0, length: 500 };
  const patch = {
    ...w.terrain[0],
    dragonBank: undefined,
    id: 110,
    radius: 560,
    dragonFlow: { angle: 0, length: 500 },
    contour: hoardFrontContour(lane, 500),
  };
  w.terrain.push(patch);
  w.hoardRivers = [{ lane, patch }];
  const gate = w.dragonSluices[0];
  gate.pos = { x: 1400, y: 925 };
  w.boss!.hp *= 0.55;
  w.boss!.action.kind = 'recover';
  w.elapsed = 42;
  w.hoardReadyAt = Infinity;
  w.boss!.action.remaining = 30;
  w.boss!.decisionTimer = 99;
  w.cinderwashReadyAt = Infinity;
  const hero = w.players[0];
  hero.pos = wrapPos({ x: gate.pos.x - 46, y: gate.pos.y });
  hero.aim = { x: 1, y: 0 };
  resolvePlayerAbility(w, hero, 'basic', { x: 0, y: 0 });
  for (let i = 0; i < 6; i++) w.step(0.05, new Map());
  expect(gate.status).toBe('armed');
  expect(activateRiverSluice(w, w.dragonSluices[1])).toBe(false);
  const event = startHoardBreaks(w)!;
  expect(event.lanes[0].drain).toBe(gate);
  expect(gate.status).toBe('draining');
  for (let i = 0; i < 80; i++) stepHoardBreaks(w, event, 0.1);
  expect(w.hoardRivers).toEqual([{ lane, patch }]);
  expect(w.terrain).toContain(patch);
  w.boss!.hp = 0;
  expect(activateRiverSluice(w, gate)).toBe(false);
});

it('tries the other river endpoint and leaves an unreachable gate ready', () => {
  const w = arena(42);
  w.obstacles = [];
  const gate = w.dragonSluices[0];
  gate.pos = { x: 800, y: 570 };
  const origins = [
    { x: 300, y: 400 },
    { x: 800, y: 400 },
    { x: 300, y: 1020 },
    { x: 800, y: 1020 },
  ];
  w.terrain = origins.map((pos, i) => ({ ...w.terrain[0], id: 40 + i, pos, radius: 55 }));
  for (const [i, origin] of [origins[0], origins[2]].entries()) {
    const lane = { id: 40 + i * 2, bank: 41 + i * 2, origin, angle: 0, length: 500 };
    const patch = {
      ...w.terrain[0],
      id: 70 + i,
      dragonBank: undefined,
      pos: origin,
      radius: 557,
      contour: hoardFrontContour(lane, 500),
      dragonFlow: { angle: 0, length: 500 },
    };
    w.terrain.push(patch);
    w.hoardRivers.push({ lane, patch });
  }
  w.obstacles = [{ id: 100, kind: 'rock', pos: { x: 700, y: 490 }, radius: 46 }];
  expect(activateRiverSluice(w, gate)).toBe(true);
  expect(w.hoardDrain!.lane.id).toBe(41);
  w.boss!.hp = 0;
  advanceDragonSluices(w, 0.1);
  expect(w.hoardRivers).toHaveLength(2);
  expect(w.hoardDrain).toBeUndefined();

  w.boss!.hp = w.boss!.maxHp;
  advanceDragonSluices(w, 100);
  advanceDragonSluices(w, 100);
  w.obstacles = [{ id: 101, kind: 'rock', pos: gate.pos, radius: 75 }];
  expect(activateRiverSluice(w, gate)).toBe(false);
  expect(gate.status).toBe('ready');
});
