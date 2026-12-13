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
    const result = await page.evaluate(async () => {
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
      mage.pos = { x: 800, y: 760 };
      world.boss.pos = { x: 820, y: 550 };
      const state = {
        ...world.serialize(),
        arena: world.arena,
        localPlayerId: mage.id,
        terrain: [
          { kind: 'ice', id: 51, pos: { x: 687, y: 657 }, radius: 88 },
          { kind: 'deathfog', id: 53, pos: { x: 914, y: 717 }, radius: 91 },
        ],
        obstacles: [
          { kind: 'pillar', id: 54, pos: { x: 901, y: 576 }, radius: 34 },
          { kind: 'rock', id: 55, pos: { x: 704, y: 788 }, radius: 30 },
        ],
      };
      renderer.render(state);
      const scale = renderer.camera.scale;
      const hazardSprites = renderer.terrainSprites.filter((sprite) => sprite.visible);
      const footprint = hazardSprites.map((sprite) => sprite.width / scale);
      const floor = renderer.arenaFloor;
      const periods = [
        (world.arena.w * scale) / (floor.tileScale.x * floor.texture.width),
        (world.arena.h * scale) / (floor.tileScale.y * floor.texture.height),
      ];
      const { width, height } = renderer.app.screen;
      renderer.camera.scale = width / (world.arena.w * 2.5);
      renderer.camera.center = { x: world.arena.w - 5, y: height };
      const copies = [];
      renderer.drawTiled({ x: 5, y: height }, 10, (screen) => copies.push(screen.x));
      renderer.camera.scale = scale;
      renderer.camera.center = { x: 810, y: 655 };
      const lich = world.boss;
      const def = world.defOf(lich);
      const drain = def.abilities.find((ability) => ability.id === 'lifeDrain');
      world.startBossAbility(lich, def, drain, mage);
      const { bosses } = world.serialize();
      renderer.render({ ...state, bosses });
      return {
        liveTell: !!bosses[0].telegraph && renderer.telegraphLayer.context.instructions.length > 0,
        floorVisible: floor.visible,
        footprint,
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
    });
    assert.ok(result.floorVisible);
    assert.ok(result.liveTell);
    assert.deepEqual(result.footprint.map(Math.round), [176, 182]);
    assert.ok(result.periods.every((period) => Math.abs(period - Math.round(period)) < 1e-6));
    assert.ok(result.hasSecondNeighbor);
    assert.deepEqual(errors, []);
    if (shots) await page.screenshot({ path: join(shots, `crypt-${width}.png`) });
    console.log(`Arena floor, ice, fog, cover and seam pass at ${width}px.`);
    await page.close();
  }
} finally {
  await browser.close();
}
