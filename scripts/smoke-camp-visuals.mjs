/** Walk a real Playground recruit route and exercise the production camp renderer. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const dev = process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173';
const shots = process.env.SHOT_DIR;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
if (shots) await mkdir(shots, { recursive: true });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 700 : 800 },
      hasTouch: width === 390,
      isMobile: width === 390,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__camp-fixture', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#fixture{margin:0;width:100%;height:100%;overflow:hidden}</style><div id="fixture"></div>',
      }),
    );
    await page.goto(`${dev}/__camp-fixture`);
    const result = await page.evaluate(async () => {
      const { Playground } = await import('/src/ui/state/playground.ts');
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { ARENA_W, ARENA_H } = await import('/src/engine/core/constants.ts');
      const pg = new Playground('Scout', 'knight');
      const renderer = await Renderer.create(document.querySelector('#fixture'), {
        w: ARENA_W,
        h: ARENA_H,
      });
      let clock = 1000;
      let state = pg.frame(clock);
      renderer.render(state);
      const recruits = state.stations.length;
      const rigs = state.stations.filter((station) => renderer.rigs.nodes.has(-station.id)).length;
      const mage = state.stations.find((station) => station.refId === 'mage');
      const initial = state;
      window.captureCampOpening = () => renderer.render(initial);
      for (let seq = 1; seq <= 220; seq++) {
        const hero = state.players[0];
        const dx = mage.pos.x - hero.pos.x;
        const dy = mage.pos.y - hero.pos.y;
        const distance = Math.hypot(dx, dy);
        pg.setInput({
          seq,
          move: distance > 12 ? { x: dx / distance, y: dy / distance } : { x: 0, y: 0 },
          aim: { x: 0, y: -1 },
          buttons: { basic: false, a1: false, a2: false, a3: false, revive: false },
        });
        state = pg.frame((clock += 20));
        const selected = pg.takeStationTriggers()[0];
        if (selected) {
          if (selected.refId !== 'mage') throw new Error('Wrong recruit selected en route');
          pg.setClass(selected.refId);
          state = pg.frame(clock + 80);
          break;
        }
      }
      renderer.camera.center = state.players[0].pos;
      renderer.render(state);
      return {
        recruits,
        rigs,
        classId: state.players[0].classId,
        selection: !!state.campSelection,
        landmarks: state.totems.map((totem) => totem.kind),
        practiceDummy: state.bosses.some((boss) => boss.monsterId === 'dummy'),
      };
    });
    assert.equal(result.recruits, 12);
    assert.equal(result.rigs, 12);
    assert.equal(result.classId, 'mage');
    assert.ok(result.selection);
    assert.equal(result.landmarks.length, 4);
    assert.ok(result.practiceDummy);
    assert.deepEqual(errors, []);
    if (shots) {
      await page.screenshot({ path: join(shots, `camp-selection-${width}.png`) });
      if (width === 1280) {
        await page.evaluate(() => window.captureCampOpening());
        await page.screenshot({ path: join(shots, 'camp-opening-1280.png') });
      }
    }
    console.log(`Camp rigs and walk-up selection passed at ${width}px.`);
    await page.close();
  }
} finally {
  await browser.close();
}
