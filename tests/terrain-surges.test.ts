import { Graphics, Texture } from 'pixi.js';
import { expect, it } from 'vitest';
import { TERRAIN_SURGE_INTERVAL } from '../src/engine/core/constants';
import type { TerrainSurgeKind } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import { stepCorruption } from '../src/engine/world/corruption';
import {
  makeSurgeLabPatch,
  terrainOverlaps,
  terrainSurgeContour,
} from '../src/engine/world/terrain';
import { drawArenaStrike } from '../src/render/pipeline/arenaStrikeVisual';

const kinds: TerrainSurgeKind[] = ['tide', 'bloodmire', 'brimstone', 'abyss'];

it.each(kinds)('%s uses one footprint through warning, hit testing and impact', (kind) => {
  const w = new World({
    seed: 10,
    monsterId: 'dragon',
    players: [{ peerId: 'a', classId: 'knight', name: 'Hero' }],
  });
  w.boss!.decisionTimer = 1000;
  w.boss!.moveSpeed = 0;
  const pos = { x: 600, y: 500 };
  const patch = makeSurgeLabPatch(kind, w.allocId(), pos);
  patch.surgeAccum = TERRAIN_SURGE_INTERVAL;
  patch.damagePerTick = 0;
  w.terrain = [patch];
  w.obstacles = [];
  const hero = w.players[0];
  hero.pos = { x: 350, y: 360 };
  w.step(0.05, new Map());
  const strike = w.pendingStrikes[0];
  const warning = w.serialize().telegraphs?.[0];
  expect(warning?.arenaMark).toBe(strike.arenaMark);
  expect(strike.arenaMark?.terrainSurge).toEqual({
    material: kind,
    lethalRadius: patch.lethalRadius ?? 0,
  });
  const contour = strike.arenaMark!.contour;
  expect(contour).toEqual(terrainSurgeContour(patch, kind));
  const footprint = { pos, radius: strike.radius, contour };
  const gap = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    return { x: pos.x + Math.cos(a) * strike.radius, y: pos.y + Math.sin(a) * strike.radius };
  }).find((p) => !terrainOverlaps(footprint, p, hero.radius));
  expect(gap).toBeDefined();
  hero.pos = gap!;
  const hp = hero.hp;
  w.step(1.52, new Map());
  expect(hero.hp).toBe(hp);
  const impact = w.events.find((event) => event.t === 'skillArea');
  expect(impact?.area.arenaMark).toBe(strike.arenaMark);

  const g = new Graphics();
  const art = {
    rime: Texture.WHITE,
    'death-fog': Texture.WHITE,
    'molten-crust': Texture.WHITE,
    'rift-scour': Texture.WHITE,
  };
  drawArenaStrike(g, strike.arenaMark!, pos, 0.65, 0.55, 'warning', art);
  expect(g.getLocalBounds().minX).toBeGreaterThan(400);
  g.clear();
  drawArenaStrike(g, strike.arenaMark!, pos, 0.65, 0.4, 'impact');
  expect(g.getLocalBounds().maxX).toBeGreaterThan(pos.x);
  expect(g.getLocalBounds().maxX).toBeLessThan(800);
  g.clear();
  drawArenaStrike(g, strike.arenaMark!, pos, 0.65, 0.5, 'idle', art);
  expect(g.getLocalBounds().minX).toBeGreaterThan(400);
});

it('keeps authored contours and lets a due Corruption beat run beside a surge', () => {
  const w = new World({
    seed: 17,
    monsterId: 'dragon',
    players: [{ peerId: 'a', classId: 'knight', name: 'Hero' }],
  });
  const patch = makeSurgeLabPatch('tide', w.allocId(), { x: 600, y: 500 });
  patch.contour = [
    { x: -50, y: -40 },
    { x: 75, y: -20 },
    { x: 20, y: 55 },
  ];
  patch.surgeAccum = TERRAIN_SURGE_INTERVAL;
  w.terrain = [patch];
  w.step(0.05, new Map());
  expect(w.pendingStrikes[0].arenaMark?.contour).toEqual(patch.contour);
  expect(w.pendingStrikes[0].arenaMark?.contour).not.toBe(patch.contour);
  w.corruptionTimer = 0;
  const beats = w.corruptionCount;
  stepCorruption(w, 0.05);
  expect(w.corruptionCount).toBe(beats + 1);
});

it('keeps naturally different footprint profiles and respects authored aspect', () => {
  const patch = { ...makeSurgeLabPatch('tide', 1, { x: 0, y: 0 }), contour: undefined, variant: 8 };
  const shapes = kinds.map((kind) => JSON.stringify(terrainSurgeContour(patch, kind)));
  expect(new Set(shapes).size).toBe(kinds.length);
  const aspect = terrainSurgeContour({ ...patch, aspect: 0.5 }, 'tide');
  expect(aspect[3].y).toBeCloseTo(terrainSurgeContour(patch, 'tide')[3].y * 0.5);
});
