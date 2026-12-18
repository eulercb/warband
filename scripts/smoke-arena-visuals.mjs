/** Arena pilot through the production renderer at desktop and touch scale. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const shots = process.env.SHOT_DIR;
const dev = process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
if (shots) await mkdir(shots, { recursive: true });
try {
  for (const width of [1280, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 800 },
      hasTouch: width === 320,
      isMobile: width === 320,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__arena-fixture', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#fixture{width:100%;height:100%}</style><div id="fixture"></div>',
      }),
    );
    await page.goto(`${dev}/__arena-fixture`);
    const result = await page.evaluate(async (width) => {
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { World } = await import('/src/engine/world/world.ts');
      const world = new World({
        monsterId: 'lich',
        seed: 272,
        players: [{ peerId: 'mage', name: 'Mage', classId: 'mage' }],
      });
      world.scene = null;
      const renderer = await Renderer.create(document.querySelector('#fixture'), world.arena);
      const [mage] = world.players;
      const { wrapPos } = await import('/src/engine/core/torus.ts');
      const shelf = world.terrain.find((patch) => patch.kind === 'ice').pos;
      // Frame a seeded shelf at both viewport sizes instead of a fixed world coordinate.
      mage.pos = wrapPos({ x: shelf.x - 88, y: shelf.y + 79 });
      world.boss.pos = wrapPos({ x: shelf.x + 95, y: shelf.y - 107 });
      const state = {
        ...world.serialize(),
        arena: world.arena,
        localPlayerId: mage.id,
      };
      renderer.render(state);
      const scale = renderer.camera.scale;
      const footprint = state.terrain.filter((patch) => patch.contour?.length > 8);
      const renderedTerrain = renderer.terrainLayer.context.instructions.length > 0;
      const before = state.terrain.find((patch) => patch.kind === 'deathfog');
      world.boss.decisionTimer = 999;
      for (let i = 0; i < 45; i++) world.step(0.02, new Map());
      const advanced = world.serialize().terrain;
      const after = advanced.find((patch) => patch.kind === 'deathfog');
      const fogMorphed =
        (before.pos.x !== after.pos.x || before.pos.y !== after.pos.y) &&
        JSON.stringify(before.contour) !== JSON.stringify(after.contour);
      const floor = renderer.arenaFloor;
      const cryptTexture = floor.texture;
      const cryptTint = floor.tint;
      const periods = [
        (world.arena.w * scale) / (floor.tileScale.x * floor.texture.width),
        (world.arena.h * scale) / (floor.tileScale.y * floor.texture.height),
      ];
      renderer.render({ ...state, seed: state.seed + 1 });
      const variedFloor = floor.tint !== cryptTint && floor.texture === cryptTexture;
      const campState = { ...state, bosses: [], terrain: [], obstacles: [] };
      renderer.render(campState);
      const campTexture = floor.texture;
      renderer.render({ ...state, bosses: [{ ...state.bosses[0], monsterId: 'dragon' }] });
      const dragonTexture = floor.texture;
      renderer.render(state);
      const { height } = renderer.app.screen;
      renderer.camera.scale = width / (world.arena.w * 2.5);
      renderer.camera.center = { x: world.arena.w - 5, y: height };
      const copies = [];
      renderer.drawTiled({ x: 5, y: height }, 10, (screen) => copies.push(screen.x));
      renderer.camera.scale = scale;
      renderer.camera.center = {
        x: (mage.pos.x + world.boss.pos.x) / 2,
        y: (mage.pos.y + world.boss.pos.y) / 2,
      };
      const lich = world.boss;
      const def = world.defOf(lich);
      const drain = def.abilities.find((ability) => ability.id === 'lifeDrain');
      world.startBossAbility(lich, def, drain, mage);
      const { bosses } = world.serialize();
      renderer.render({ ...state, bosses, terrain: advanced });
      window.drawExpedition = () => renderer.render(campState);
      return {
        liveTell: !!bosses[0].telegraph && renderer.telegraphLayer.context.instructions.length > 0,
        floorVisible: floor.visible,
        variedFloor,
        separateCamp: cryptTexture !== campTexture && dragonTexture !== campTexture,
        placedCover: state.obstacles.filter((cover) => cover.coverArt).length,
        contouredTerrain: footprint.length,
        renderedTerrain,
        fogMorphed,
        periods,
        hasSecondNeighbor: copies.some(
          (x) =>
            Math.abs(
              x -
                renderer.camera.screenCenter.x -
                ((world.arena.w + 10) * width) / (world.arena.w * 2.5),
            ) < 0.01,
        ),
      };
    }, width);
    assert.ok(result.floorVisible);
    assert.ok(result.variedFloor);
    assert.ok(result.liveTell);
    assert.ok(result.separateCamp);
    assert.ok(result.placedCover >= 2 && result.placedCover <= 3);
    assert.ok(result.contouredTerrain >= 2 && result.contouredTerrain <= 4);
    assert.ok(result.renderedTerrain);
    assert.ok(result.fogMorphed);
    assert.ok(result.periods.every((period) => Math.abs(period - Math.round(period)) < 1e-6));
    assert.ok(result.hasSecondNeighbor);
    assert.deepEqual(errors, []);
    if (shots) {
      await page.screenshot({ path: join(shots, `crypt-${width}.png`) });
      if (width === 1280) {
        await page.evaluate(() => window.drawExpedition());
        await page.screenshot({ path: join(shots, 'expedition-1280.png') });
      }
    }
    console.log(`Arena floor, ice, fog, cover and seam pass at ${width}px.`);
    await page.close();
  }
} finally {
  await browser.close();
}
