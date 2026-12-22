import { Graphics, Texture } from 'pixi.js';
import { expect, it } from 'vitest';
import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { sub } from '../src/engine/core/torus';
import { CINDERWASH_INTERVAL, CINDERWASH_WARNING } from '../src/engine/world/cinderwash';
import { makeSurgeLabPatch, terrainOverlaps } from '../src/engine/world/terrain';
import { World } from '../src/engine/world/world';
import { drawArenaStrike } from '../src/render/pipeline/arenaStrikeVisual';

function setup() {
  const w = new World({
    seed: 43,
    monsterId: 'dragon',
    players: [
      { peerId: 'front', classId: 'knight', name: 'Front' },
      { peerId: 'back', classId: 'knight', name: 'Back' },
    ],
  });
  const at = { x: 600, y: 500 };
  const patch = {
    ...makeSurgeLabPatch('cinderwash', w.allocId(), at),
    damagePerTick: 0,
  };
  w.terrain = [patch];
  w.obstacles = [];
  w.boss!.decisionTimer = 100;
  w.boss!.moveSpeed = 0;
  const [front, back] = w.players;
  front.pos = { x: 725, y: 500 };
  back.pos = { x: 440, y: 500 };
  return { w, at, front, back };
}

it('warns a bank fan, pushes a caught hero outward, and spares the dry back', () => {
  const { w, at, front, back } = setup();
  w.elapsed = CINDERWASH_INTERVAL;
  w.step(0.05, new Map());
  const [strike] = w.pendingStrikes;
  expect(strike.fuse).toBe(CINDERWASH_WARNING);
  expect(strike.arenaMark?.terrainSurge?.material).toBe('cinderwash');
  expect(w.serialize().telegraphs?.[0].arenaMark).toEqual(strike.arenaMark);
  const footprint = { pos: at, radius: strike.radius, contour: strike.arenaMark!.contour };
  expect(terrainOverlaps(footprint, front.pos, front.radius)).toBe(true);
  expect(terrainOverlaps(footprint, back.pos, back.radius)).toBe(false);
  const hp = front.hp;
  w.step(CINDERWASH_WARNING - 0.1, new Map());
  expect(front.hp).toBe(hp);
  w.step(0.15, new Map());
  expect(front.hp).toBeLessThan(hp);
  expect(front.shove?.vx).toBeGreaterThan(0);
  expect(sub(front.pos, at).x).toBeGreaterThanOrEqual(125);
  expect(back.hp).toBe(back.maxHp);
  expect(w.terrain).toHaveLength(1);

  const graphics = new Graphics();
  drawArenaStrike(graphics, strike.arenaMark!, at, 0.75, 0.5, 'warning', {
    'surge-cinderwash': Texture.WHITE,
  });
  expect(graphics.getLocalBounds().maxX).toBeGreaterThan(700);
  graphics.clear();
  drawArenaStrike(graphics, strike.arenaMark!, at, 0.75, 0.4, 'impact', {
    'surge-cinderwash': Texture.WHITE,
  });
  expect(graphics.getLocalBounds().minX).toBeGreaterThan(450);
});

it('waits for a nearby hero and ignores a temporary lava spill', () => {
  const { w, front, back } = setup();
  w.elapsed = CINDERWASH_INTERVAL;
  const bank = w.terrain[0];
  w.terrain = [{ ...bank, expiresAt: w.elapsed + 4 }];
  w.step(0.05, new Map());
  expect(w.pendingStrikes).toHaveLength(0);
  w.terrain = [bank];
  front.pos = { x: 99, y: 100 };
  back.pos = { x: 1450, y: 600 };
  w.step(0.05, new Map());
  expect(w.pendingStrikes).toHaveLength(0);
  expect(w.cinderwashReadyAt).toBe(CINDERWASH_INTERVAL);
});

it('lets airborne heroes cross Cinderwash', () => {
  const { w, front } = setup();
  w.elapsed = CINDERWASH_INTERVAL;
  w.step(0.05, new Map());
  const hp = front.hp;
  applyBuff(front, makeBuff('flight', 0, 4, 'test'));
  w.step(CINDERWASH_WARNING + 0.05, new Map());
  expect(front.hp).toBe(hp);
  expect(front.shove).toBeFalsy();
});
