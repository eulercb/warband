import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { dist } from '../src/engine/core/torus';
import {
  advanceDragonSluice,
  placeDragonSluice,
  strikeDragonProps,
} from '../src/engine/world/dragonSluice';
import { terrainOverlaps } from '../src/engine/world/terrain';
import { World } from '../src/engine/world/world';
import {
  drawDragonSluice,
  drawSluiceBed,
  drawSluiceChannel,
} from '../src/render/pipeline/dragonSluiceVisual';

const arena = (seed: number, monsterId: 'dragon' | 'lich' = 'dragon') =>
  new World({ seed, monsterId, players: [{ peerId: 'a', name: 'Anya', classId: 'knight' }] });

it('fits one readable latch on dry ground in seeded Dragon encounters', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 80; seed++) {
    const w = arena(seed);
    const sluice = w.dragonSluice!;
    expect(w.terrain.find((bank) => bank.id === sluice.terrainId)?.kind).toBe('ember');
    expect(w.terrain.some((t) => terrainOverlaps(t, sluice.pos, 24))).toBe(false);
    expect(w.obstacles.every((o) => dist(o.pos, sluice.pos) > o.radius + 30)).toBe(true);
    seen.add(JSON.stringify(sluice.pos));
  }
  expect(seen.size).toBe(80);
  expect(arena(1, 'lich').dragonSluice).toBeUndefined();
  const w = arena(34);
  expect(placeDragonSluice(w.terrain, [{ pos: { x: 0, y: 0 }, radius: 3000 }])).toBeUndefined();
  expect(
    placeDragonSluice([{ ...w.terrain.find((t) => t.kind === 'ember')!, contour: undefined }], []),
  ).toBeUndefined();
});

it('starts from actual melee contact, shrinks the slow ground and opens one permanent passage', () => {
  const w = arena(34);
  const [hero] = w.players;
  const sluice = w.dragonSluice!;
  const bank = w.terrain.find((patch) => patch.id === sluice.terrainId)!;
  const count = w.terrain.length;
  w.boss!.decisionTimer = 99;
  hero.aim = { x: 1, y: 0 };
  hero.pos = { x: sluice.pos.x - 46, y: sluice.pos.y };
  resolvePlayerAbility(w, hero, 'basic', { x: 0, y: 0 });
  for (let i = 0; i < 6; i++) w.step(0.05, new Map());
  const snapshot = w.serialize();
  expect(snapshot.dragonSluice!.remaining).toBeGreaterThan(0);
  expect(dist(bank.pos, sluice.bed)).toBeGreaterThan(0);
  expect(bank.contour?.[0]).not.toEqual(sluice.contour[0]);

  const remaining = sluice.remaining;
  strikeDragonProps(w, hero.id, (pos) => pos === sluice.pos);
  expect(sluice.remaining).toBe(remaining);
  advanceDragonSluice(w, 1);
  advanceDragonSluice(w, 1);
  expect(snapshot.dragonSluice!.remaining).toBe(remaining);
  expect(w.serialize().dragonSluice?.remaining).toBe(0);
  expect(w.terrain).toHaveLength(count - 1);
  expect(w.terrain.some((t) => terrainOverlaps(t, sluice.bed, 12))).toBe(false);
  expect(w.events.filter((e) => e.t === 'lairEvent')).toHaveLength(1);
});

it('ignores mismatched hit geometry or a stale terrain reference', () => {
  const w = arena(34);
  strikeDragonProps(w, w.players[0].id, () => false);
  expect(w.dragonSluice?.remaining).toBeNull();
  w.terrain = [];
  strikeDragonProps(w, w.players[0].id, () => true);
  expect(w.dragonSluice?.remaining).toBeNull();
  w.dragonSluice!.remaining = 0.6;
  advanceDragonSluice(w, 0.1);
  expect(w.dragonSluice?.remaining).toBeCloseTo(0.5);
});

it('renders the latch, receding slag and the exposed causeway as distinct stages', () => {
  const sluice = arena(34).dragonSluice!;
  const g = new Graphics();
  const draw = () => {
    g.clear();
    drawSluiceChannel(g, sluice, sluice.bed, 0.75);
    drawSluiceBed(g, sluice, sluice.bed, 0.75);
    drawDragonSluice(g, sluice, sluice.pos, 0.75, 1);
    return g.context.instructions.length;
  };
  const latched = draw();
  sluice.remaining = 0.35;
  expect(draw()).toBeGreaterThan(latched);
  sluice.remaining = 0;
  expect(draw()).toBeGreaterThan(latched);
  g.destroy();
});
