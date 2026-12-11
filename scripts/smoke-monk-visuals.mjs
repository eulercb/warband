/** Native starting specials and grands through World input and the production renderer. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const shotDir = process.env.SHOT_DIR || '/tmp/monk-visuals';
const url = process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173';
await mkdir(shotDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
const cases = [
  { slot: 'a1', style: 'monkStrike' },
  { slot: 'a1', style: 'paralyzingBlow', grand: 'mo_gk_a1_a', controlled: true },
  { slot: 'a2', style: 'monkWindDepart' },
  { slot: 'a2', style: 'monkWindDepart', grand: 'mo_gk_a2_a' },
  { slot: 'a3', style: 'monkBurst' },
  { slot: 'a3', style: 'deathTouch', grand: 'mo_gk_a3_a', ordinary: 'mo_palm' },
  { slot: 'a1', style: 'monkStrike', flowing: true },
  { slot: 'sub2', style: 'wavePalm', flowing: true },
  { slot: 'a3', style: 'deathTouch', grand: 'mo_gk_a3_a', ordinary: 'mo_palm', flowing: true },
];

try {
  for (const mobile of [true, false]) {
    if (
      process.env.MONK_VISUAL_VIEW &&
      process.env.MONK_VISUAL_VIEW !== (mobile ? 'phone' : 'desktop')
    )
      continue;
    const context = await browser.newContext({
      viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__monk-visuals', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="world" style="position:absolute;inset:0"></div><div id="ui"></div>',
      }),
    );
    await page.goto(`${url}/__monk-visuals`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(async () => {
      const refresh = (await import('/@react-refresh')).default;
      refresh.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (t) => t;
      window.__vite_plugin_react_preamble_installed__ = true;
      await import('/src/ui/styles.css');
      await import('/src/ui/hud.css');
      const { World } = await import('/src/engine/world/world.ts');
      const { Host } = await import('/src/net/session/host.ts');
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { applyBuff, makeBuff } = await import('/src/engine/combat/combat.ts');
      const { InputManager } = await import('/src/input/input.ts');
      const { pushHud } = await import('/src/ui/state/hudBridge.ts');
      const { useStore } = await import('/src/ui/state/store.ts');
      const { React, createRoot } = await import('/scripts/browser-smoke-react.mjs');
      const { default: HUD } = await import('/src/ui/game/HUD.tsx');
      const { default: TouchControls } = await import('/src/ui/game/TouchControls.tsx');
      const container = document.querySelector('#world');
      const input = new InputManager(container);
      createRoot(document.querySelector('#ui')).render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(HUD),
          React.createElement(TouchControls),
        ),
      );
      let renderer, world, monk, foe, host;
      function publish() {
        const local = host.getRenderState(performance.now());
        pushHud(local, input.activeSource);
        renderer.lastRenderMs = performance.now() - 20;
        renderer.render(local);
      }
      async function load(spec, mobile) {
        const upgrades = [spec.grand, spec.ordinary, spec.flowing && 'mo_openhand_g_b'].filter(
          Boolean,
        );
        const picks = spec.flowing
          ? ['mo_openhand_ki', ...(spec.slot === 'sub2' ? ['mo_openhand_wave'] : [])]
          : [];
        useStore.setState({
          localClass: 'monk',
          myCharUpgrades: upgrades,
          mySubSkills: picks,
          autofire: false,
        });
        world = new World({
          seed: 31,
          monsterId: 'lich',
          players: [
            {
              peerId: 'monk',
              name: 'Monk',
              classId: 'monk',
              charUpgrades: upgrades,
              subSkills: picks,
            },
            { peerId: 'ally', name: 'Ranger', classId: 'ranger' },
          ],
        });
        world.scene = null;
        world.obstacles = [];
        world.terrain = [];
        [monk] = world.players;
        monk.pos = { x: 600, y: 440 };
        monk.aim = { x: 1, y: 0 };
        monk.critChance = 0;
        const vertical = mobile && (spec.slot === 'a1' || spec.flowing);
        if (spec.slot === 'a2') monk.hp -= 45;
        world.players[1].pos = { x: 708, y: 485 };
        foe = world.boss;
        if (spec.slot === 'a2') foe.pos = { x: 500, y: 440 };
        else if (spec.flowing) {
          const distance = spec.slot === 'a3' ? 287 : spec.slot === 'sub2' ? 355 : 244;
          foe.pos = vertical ? { x: 600, y: 440 - distance } : { x: 600 + distance, y: 440 };
        } else foe.pos = vertical ? { x: 600, y: 365 } : { x: 674, y: 440 };
        foe.facing = vertical ? Math.PI / 2 : Math.PI;
        foe.hp = foe.maxHp = 10000;
        foe.moveSpeed = 0;
        foe.decisionTimer = 1000;
        world.step(0.02, new Map());
        world.step(0.02, new Map());
        if (spec.controlled) applyBuff(foe, makeBuff('stun', 1, 1.8, 'stun'));
        renderer?.dispose();
        renderer = await Renderer.create(container, world.arena);
        host = Object.create(Host.prototype);
        Object.assign(host, { world, localPlayerId: monk.id, drainEvents: () => world.events });
        for (let i = 0; i < 12; i++) publish();
      }
      function step(count = 1) {
        for (let i = 0; i < count; i++) {
          const command = input.sample(renderer.camera.worldToScreen(monk.pos));
          world.step(0.02, new Map([[monk.peerId, { ...command, seq: world.tick }]]));
          publish();
        }
        return read();
      }
      function read() {
        const p = world.serialize().players[0];
        const frozen = foe.buffs.some((b) => b.source === 'freeze');
        const bounds = frozen ? renderer.enemyConditionLayer.getLocalBounds() : null;
        const center = frozen ? renderer.camera.worldToScreen(foe.pos) : null;
        const iceTextured =
          frozen &&
          renderer.materialLayer.children.some(
            (mesh) =>
              mesh.visible &&
              String(mesh.texture.source.resource?.src ?? mesh.texture.label).includes(
                'body-frost',
              ),
          );
        return {
          hp: foe.hp,
          moved: !!foe.shove,
          pos: p.pos,
          buffs: p.buffs,
          wind: p.monkWind,
          windup: p.monkBurstWindup,
          strikePrep: p.mobileRelease === 'monkStrike',
          sweep: p.palmSweep,
          frozen,
          iceTextured,
          iceExtent:
            bounds && center
              ? Math.max(
                  center.x - bounds.minX,
                  bounds.maxX - center.x,
                  center.y - bounds.minY,
                  bounds.maxY - center.y,
                ) /
                (foe.radius * renderer.camera.scale)
              : null,
          areas: world.events.flatMap((e) => (e.t === 'skillArea' ? [e.area] : [])),
        };
      }
      window.monkFixture = {
        load,
        step,
        read,
        center: () => renderer.camera.worldToScreen(monk.pos),
      };
    });
    const touch = mobile ? await context.newCDPSession(page) : null;
    const press = async (slot) => {
      if (!mobile) {
        const key = { a1: 'q', a2: 'e', a3: 'r', sub1: 'z', sub2: 'x' }[slot];
        await page.keyboard.down(key);
        const result = await page.evaluate(() => window.monkFixture.step());
        await page.keyboard.up(key);
        return result;
      }
      const box = await page.locator(`.wb-touch-btn[data-slot="${slot}"]`).boundingBox();
      assert.ok(box);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }],
      });
      const result = await page.evaluate(() => window.monkFixture.step());
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return result;
    };
    const aim = async (spec) => {
      if (!mobile) {
        const center = await page.evaluate(() => window.monkFixture.center());
        await page.mouse.move(center.x + 130, center.y);
        await page.evaluate(() => window.monkFixture.step());
        return;
      }
      const stick = page.locator('.wb-touch-stick-right');
      const box = await stick.boundingBox();
      assert.ok(box);
      const start = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const to =
        spec.slot === 'a1' || spec.flowing
          ? { ...start, y: start.y - 45 }
          : { ...start, x: start.x + 45 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
      await page.evaluate(() => window.monkFixture.step());
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };

    for (const spec of cases) {
      if (process.env.MONK_VISUAL_SLOT && process.env.MONK_VISUAL_SLOT !== spec.slot) continue;
      if (process.env.MONK_VISUAL_FLOW && !spec.flowing) continue;
      await page.evaluate(([test, phone]) => window.monkFixture.load(test, phone), [spec, mobile]);
      await page.waitForSelector(mobile ? '.wb-touch-btn-a1' : '.hud-ability');
      await aim(spec);
      const name = `${spec.flowing ? 'flowing-' : ''}${spec.grand === 'mo_gk_a2_a' ? 'galeWalker' : spec.style}-${mobile ? 'phone' : 'desktop'}`;
      const shot = (phase) => page.screenshot({ path: join(shotDir, `${name}-${phase}.png`) });
      if (spec.flowing) {
        const prepared = await press('sub1');
        assert.ok(prepared.buffs.some((b) => b.kind === 'flow'));
        await page.evaluate(() => window.monkFixture.step(14));
      }
      await shot('rest');
      const first = await press(spec.slot);
      if (spec.flowing) {
        assert.equal(first.hp, 10000);
        assert.ok(first.sweep?.active);
        await shot('release');
        let early;
        let capturedContact;
        if (process.env.MONK_VISUAL_MOTION && spec.slot === 'sub2') {
          const motion = await page.locator('canvas').boundingBox();
          assert.ok(motion);
          const clip = {
            x: motion.x + motion.width * 0.2,
            y: motion.y + motion.height * 0.23,
            width: motion.width * 0.6,
            height: motion.height * 0.54,
          };
          let previous = first;
          for (let i = 0; i < 25; i++) {
            await page.screenshot({
              path: join(shotDir, `wave-motion-${String(i).padStart(2, '0')}.png`),
              clip,
            });
            const frame = await page.evaluate(() => window.monkFixture.step());
            if (frame.sweep?.active && previous.sweep?.active) {
              assert.ok(frame.sweep.progress > previous.sweep.progress);
              assert.notDeepEqual(frame.pos, previous.pos);
            }
            if (i === 3) early = frame;
            if (frame.hp < 10000 && !capturedContact) capturedContact = frame;
            previous = frame;
          }
        } else early = await page.evaluate(() => window.monkFixture.step(4));
        assert.ok(early.sweep.progress > first.sweep.progress);
        assert.notDeepEqual(early.pos, first.pos);
        await shot('travel');
        const contact =
          capturedContact ??
          (await page.evaluate(() => {
            let frame = window.monkFixture.read();
            for (let i = 0; i < 20 && frame.hp >= 10000; i++) frame = window.monkFixture.step();
            return frame;
          }));
        assert.ok(contact.hp < 10000);
        assert.ok(contact.sweep?.active);
        assert.ok(contact.sweep.progress >= early.sweep.progress);
        assert.ok(!contact.areas.some((a) => a.style === spec.style));
        if (spec.grand) {
          assert.ok(contact.frozen);
          assert.ok(contact.iceExtent > 0.6 && contact.iceExtent < 4);
          assert.ok(contact.iceTextured, 'The body-frost atlas must be visible during freeze');
        }
        if (!capturedContact) await shot('contact');
        await page.evaluate(() => {
          let frame = window.monkFixture.read();
          for (let i = 0; i < 20 && frame.sweep?.active; i++) frame = window.monkFixture.step();
        });
      } else if (spec.slot === 'a1') {
        assert.equal(first.hp, 10000);
        assert.ok(first.strikePrep);
        await shot('windup');
        const contact = await page.evaluate(() => {
          let frame = window.monkFixture.read();
          for (let i = 0; i < 20 && frame.strikePrep; i++) frame = window.monkFixture.step();
          return frame;
        });
        assert.ok(contact.hp < 10000);
        const area = contact.areas.find((a) => a.style === spec.style);
        assert.ok(area);
        assert.ok(Math.abs(area.angle - (mobile ? -Math.PI / 2 : 0)) < 0.2);
        if (spec.controlled)
          assert.ok(contact.areas.some((a) => a.style === 'monkControlContact' && a.amplified));
        await shot('contact');
      } else if (spec.slot === 'a2') {
        assert.ok(first.wind);
        assert.ok(first.buffs.some((b) => b.kind === 'flow'));
        assert.ok(first.areas.some((a) => a.style === spec.style));
        await page.evaluate(() => window.monkFixture.step(5));
        await shot('travel');
        const land = await page.evaluate(() => {
          let frame = window.monkFixture.read();
          for (let i = 0; i < 30 && frame.wind; i++) frame = window.monkFixture.step();
          return frame;
        });
        assert.deepEqual(land.areas.find((a) => a.style === 'monkWindLand')?.origin, land.pos);
        if (spec.grand) assert.ok(land.buffs.some((b) => b.visual === 'galeWard'));
        await shot('contact');
      } else {
        assert.equal(first.hp, 10000);
        assert.ok(first.windup);
        const charge = await page.evaluate(() => window.monkFixture.step(10));
        assert.equal(charge.hp, 10000);
        assert.ok(charge.windup);
        await shot('windup');
        const contact = await page.evaluate(() => {
          let frame = window.monkFixture.read();
          for (let i = 0; i < 30 && frame.windup; i++) frame = window.monkFixture.step();
          return frame;
        });
        assert.ok(contact.hp < 10000);
        assert.equal(
          contact.areas.find((a) => a.style === spec.style)?.radius,
          first.windup.radius,
        );
        if (spec.grand) {
          assert.ok(contact.moved);
          assert.ok(contact.areas.some((a) => a.style === 'monkControlContact'));
          assert.ok(contact.areas.some((a) => a.style === 'monkPullContact'));
        }
        await shot('contact');
      }
      await page.evaluate(() => window.monkFixture.step(9));
      await shot('recovery');
      console.log(`PASS ${name}`);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser.close();
}
