/** Actual World/renderer perception fixtures, desktop and phone. No production debug API. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
try {
  for (const width of [1280, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 800 },
      isMobile: width === 320,
      hasTouch: width === 320,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/__whispers-fixture', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#fixture{width:100%;height:100%}</style><div id="fixture"></div>',
      }),
    );
    await page.goto(`${process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173'}/__whispers-fixture`);
    await page.evaluate(async () => {
      const { World } = await import('/src/engine/world/world.ts');
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { resolvePlayerAbility } = await import('/src/engine/combat/abilities.ts');
      const { damageBoss } = await import('/src/engine/combat/combat.ts');
      const { tickWhispers, stepFear, stepCharmedAdd } =
        await import('/src/engine/combat/whispers.ts');
      let world;
      const renderer = await Renderer.create(document.querySelector('#fixture'), {
        w: 1600,
        h: 1400,
      });
      const frame = () => {
        if (world)
          renderer.render({
            ...world.serialize(),
            localPlayerId: world.players[0].id,
            arena: world.arena,
          });
        if (world) world.events = [];
        requestAnimationFrame(frame);
      };
      frame();
      window.whispersFixture = (mode) => {
        const lures = mode === 'quarry' || mode === 'shared';
        const history =
          mode === 'directed'
            ? ['ba_whispers_g_a']
            : lures
              ? ['ba_whispers_g_b']
              : mode === 'charm'
                ? ['ba_whispers_words_g']
                : [];
        world = new World({
          monsterId: 'troll',
          seed: 31,
          players: [
            {
              peerId: 'a',
              name: 'Whispers',
              classId: 'bard',
              subSkills: [
                mode === 'charm'
                  ? 'ba_whispers_words'
                  : lures
                    ? 'ba_whispers_mantle'
                    : 'ba_whispers_song',
              ],
              charUpgrades: history,
            },
          ],
        });
        world.scene = null;
        world.terrain = [];
        world.obstacles = [];
        const p = world.players[0],
          boss = world.boss;
        p.pos = { x: 800, y: 700 };
        p.aim = { x: 1, y: 0 };
        boss.pos = { x: 880, y: 700 };
        boss.hp = boss.maxHp = 10000;
        boss.action.kind = 'idle';
        if (mode === 'charm') {
          boss.pos = { x: 1260, y: 700 };
          world.spawnAddWave({ x: 1240, y: 700 }, 1, { minR: 0, maxR: 0 });
          resolvePlayerAbility(world, p, 'sub1', { x: 0, y: 0 });
          const z = world.groundZones.at(-1);
          z.armRemaining = 0;
          world.applyZoneTick(z);
          const add = world.adds[0];
          // A small step proves the converted actor actually attacks its old side.
          add.pos = { x: boss.pos.x - boss.radius - add.radius - 1, y: boss.pos.y };
          add.attackCd = 0;
          const hp = boss.hp;
          stepCharmedAdd(world, add, 0.05);
          tickWhispers(world, 0);
          return {
            converted: !!add.charm,
            attacked: boss.hp < hp,
            apparitions: world.serialize().apparitions,
          };
        }
        if (mode === 'shared') {
          p.hp -= 45;
          resolvePlayerAbility(world, p, 'a2', { x: 0, y: 0 });
          resolvePlayerAbility(world, p, 'a3', { x: 0, y: 0 });
        }
        if (mode === 'fear' || lures)
          world.spawnAddWave({ x: 980, y: 785 }, 1, { minR: 0, maxR: 0 });
        damageBoss(world, p, boss, 1, { direct: true });
        resolvePlayerAbility(world, p, 'sub1', { x: 0, y: 0 });
        const before = boss.pos.x;
        const add = world.adds[0];
        const summonX = add?.pos.x ?? 0;
        if (!lures) stepFear(world, boss, 0.05);
        if (lures) world.updateAdds(0.05);
        else if (add) stepFear(world, add, 0.05);
        tickWhispers(world, 0);
        return {
          mode: boss.perception?.mode,
          movement: boss.pos.x - before,
          summonMovement: add ? add.pos.x - summonX : 0,
          origin: boss.perception?.pos,
          apparitions: world.serialize().apparitions,
        };
      };
      window.illusionRigs = (kind) =>
        [...renderer.rigs.illusions.values()].filter(
          (rig) => rig.kind === kind && rig.rig.view.visible,
        ).length;
    });
    for (const mode of ['fear', 'directed', 'quarry', 'shared', 'charm']) {
      const state = await page.evaluate((mode) => window.whispersFixture(mode), mode);
      if (mode === 'fear') {
        assert.ok(state.movement > 0);
        assert.ok(state.summonMovement > 0);
        assert.equal(state.apparitions.length, 2);
        assert.ok(state.apparitions.every((a) => a.mode === 'fear' && a.remaining > 2.2));
      }
      if (mode === 'directed') {
        assert.ok(state.movement < 0);
        assert.equal(state.apparitions[0]?.directed, true);
      }
      if (mode === 'quarry' || mode === 'shared') {
        assert.equal(state.mode, 'lure');
        assert.deepEqual(state.origin, { x: 800, y: 700 });
        assert.equal(state.apparitions.length, 2);
        assert.ok(state.summonMovement < 0);
        assert.deepEqual(state.apparitions[1].pos, state.origin);
      }
      if (mode === 'charm') {
        assert.ok(state.converted);
        assert.ok(state.attacked);
      }
      await page.waitForTimeout(900);
      if (mode === 'quarry')
        assert.equal(await page.evaluate(() => window.illusionRigs('quarry')), 1);
      if (mode === 'shared')
        assert.deepEqual(
          await page.evaluate(() => [window.illusionRigs('quarry'), window.illusionRigs('mantle')]),
          [0, 1],
        );
      if (process.env.SHOT_DIR)
        await page.screenshot({ path: `${process.env.SHOT_DIR}/whispers-${width}-${mode}.png` });
      assert.deepEqual(errors, []);
    }
    await page.close();
  }
  console.log('Whispers: fear, directed retreat, quarry and conversion pass at 1280px and 320px.');
} finally {
  await browser.close();
}
