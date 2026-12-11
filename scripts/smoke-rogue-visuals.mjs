/** Capture native Rogue deliveries through production input, World and Pixi. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const output = process.env.SHOT_DIR || '/tmp/rogue-visuals';
const url = process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
const cases = [
  { label: 'backstab', slot: 'a1', area: 'rogueBackstab', close: true },
  {
    label: 'assassinate',
    slot: 'a1',
    area: 'rogueAssassinate',
    close: true,
    upgrades: ['ro_gk_a1_a'],
  },
  {
    label: 'death-strike',
    picks: ['ro_assassin_strike'],
    area: 'rogueDeathStrike',
    prep: 'a2',
    close: true,
  },
  {
    label: 'perfect-opening',
    picks: ['ro_assassin_strike'],
    area: 'rogueDeathStrike',
    prep: 'a2',
    close: true,
    upgrades: ['ro_assassin_strike_g', 'ro_assassin_g_a'],
    state: 'grandOpening',
    low: true,
  },
  {
    label: 'deadly-throw',
    picks: ['ro_assassin_throw'],
    projectile: 'rogueDeadlyThrow',
    contact: 'rogueBladeContact',
  },
  {
    label: 'seeking-blade',
    picks: ['ro_assassin_throw'],
    projectile: 'rogueSeekingBlade',
    contact: 'rogueBladeContact',
    upgrades: ['ro_assassin_throw_g'],
  },
  {
    label: 'coated-blade',
    picks: ['ro_assassin_poison'],
    buff: 'venomReady',
    follow: 'a1',
    contact: 'rogueCoatContact',
    close: true,
  },
  {
    label: 'lasting-venom',
    picks: ['ro_assassin_poison'],
    buff: 'venomReady',
    follow: 'a1',
    contact: 'rogueCoatContact',
    close: true,
    upgrades: ['ro_assassin_poison_g'],
  },
  {
    label: 'smoke-bomb',
    picks: ['ro_assassin_smoke'],
    field: 'smoke',
    state: 'rogueSmokeSpeed',
    close: true,
  },
  {
    label: 'cover-of-night',
    picks: ['ro_assassin_smoke'],
    field: 'cover',
    state: 'rogueSmokeSpeed',
    close: true,
    upgrades: ['ro_assassin_smoke_g'],
  },
  {
    label: 'mage-hand',
    picks: ['ro_trickster_bolt'],
    projectile: 'rogueMageHand',
    contact: 'rogueBoltContact',
  },
  {
    label: 'threading-bolt',
    picks: ['ro_trickster_bolt'],
    projectile: 'rogueThreadingBolt',
    contact: 'rogueBoltContact',
    upgrades: ['ro_trickster_bolt_g'],
  },
  {
    label: 'ensnaring-strike',
    picks: ['ro_trickster_snare'],
    field: 'snare',
    state: 'rogueWeb',
    distant: true,
  },
  {
    label: 'living-snare',
    picks: ['ro_trickster_snare'],
    field: 'livingSnare',
    state: 'rogueWeb',
    close: true,
    upgrades: ['ro_trickster_snare_g'],
  },
  {
    label: 'stacked-poisons',
    picks: ['ro_assassin_poison'],
    prep: 'a2',
    close: true,
    upgrades: ['ro_assassin_g_b'],
    poisonStack: true,
  },
  {
    label: 'mirror-cut',
    picks: ['ro_trickster_step', 'ro_trickster_shield'],
    prep: 'sub2',
    area: 'rogueMirrorCut',
    state: 'rogueMirrorPhase',
    close: true,
  },
  {
    label: 'echoing-cut',
    picks: ['ro_trickster_step', 'ro_trickster_shield'],
    prep: 'sub2',
    area: 'rogueEchoingCut',
    contact: 'rogueEchoContact',
    state: 'rogueMirrorPhase',
    close: true,
    upgrades: ['ro_trickster_step_g'],
  },
  { label: 'shield-spell', picks: ['ro_trickster_shield'], charges: 1, close: true },
  {
    label: 'double-deception',
    picks: ['ro_trickster_shield'],
    charges: 2,
    close: true,
    upgrades: ['ro_trickster_shield_g'],
  },
  {
    label: 'cunning',
    picks: ['ro_trickster_bolt'],
    projectile: 'rogueMageHand',
    contact: 'rogueSpellbladeContact',
    state: 'rogueCunning',
    upgrades: ['ro_trickster_g_a'],
  },
  {
    label: 'sleight',
    picks: ['ro_trickster_shield'],
    prep: 'sub1',
    slot: 'a1',
    area: 'rogueBackstab',
    state: 'rogueSleightSpeed',
    close: true,
    upgrades: ['ro_trickster_g_b'],
  },
  {
    label: 'one-with-shadow',
    picks: ['ro_assassin_poison'],
    slot: 'a2',
    buff: 'venomReady',
    follow: 'a1',
    contact: 'rogueCoatContact',
    close: true,
    upgrades: ['ro_assassin_g_b'],
  },
  {
    label: 'shadow-reprise',
    picks: ['ro_assassin_strike'],
    slot: 'a2',
    follow: 'sub1',
    close: true,
    reprise: true,
    upgrades: ['ro_assassin_g_a'],
  },
];

await mkdir(output, { recursive: true });
try {
  for (const mobile of [true, false]) {
    if (process.env.ROGUE_VIEW && process.env.ROGUE_VIEW !== (mobile ? 'phone' : 'desktop'))
      continue;
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__rogue-visuals', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="world" style="position:absolute;inset:0"></div><div id="ui"></div>',
      }),
    );
    await page.goto(`${url}/__rogue-visuals`);
    await page.evaluate(async () => {
      const refresh = (await import('/@react-refresh')).default;
      refresh.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      await import('/src/ui/styles.css');
      await import('/src/ui/hud.css');
      const { World } = await import('/src/engine/world/world.ts');
      const { Host } = await import('/src/net/session/host.ts');
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { damagePlayer } = await import('/src/engine/combat/combat.ts');
      const { applyFieldPoison, tickVenoms } = await import('/src/engine/combat/skillRetouches.ts');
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
      let renderer, world, hero, foe, host, origin, aim, clock;
      function publish() {
        clock += 20;
        const state = host.getRenderState(clock);
        pushHud(state, input.activeSource);
        const realTime = performance.now;
        performance.now = () => clock;
        try {
          renderer.render(state);
        } finally {
          performance.now = realTime;
        }
      }
      async function load(spec, mobile) {
        const upgrades = spec.upgrades ?? [];
        const picks = spec.picks ?? [];
        useStore.setState({
          localClass: 'rogue',
          myCharUpgrades: upgrades,
          mySubSkills: picks,
          autofire: false,
        });
        world = new World({
          seed: 31,
          monsterId: 'lich',
          players: [
            {
              peerId: 'rogue',
              name: 'Shadow',
              classId: 'rogue',
              subSkills: picks,
              charUpgrades: upgrades,
            },
            { peerId: 'ally', name: 'Ranger', classId: 'ranger' },
          ],
        });
        world.scene = null;
        world.obstacles = [];
        world.terrain = [];
        [hero] = world.players;
        origin = { x: 800, y: 720 };
        hero.pos = { ...origin };
        hero.critChance = 0;
        const up = mobile && (spec.close || spec.distant);
        aim = up ? { x: 0, y: -1 } : { x: 1, y: 0 };
        hero.aim = aim;
        world.players[1].pos = { x: origin.x + 30, y: origin.y + 42 };
        foe = world.boss;
        foe.facing = up ? Math.PI / 2 : Math.PI;
        foe.maxHp = 10000;
        foe.hp = spec.low ? 4050 : 10000;
        foe.moveSpeed = 0;
        foe.decisionTimer = 1000;
        placeTarget(spec.distant ? 460 : spec.close ? 94 : 172);
        world.step(0.02, new Map());
        world.events = [];
        renderer?.dispose();
        renderer = await Renderer.create(container, world.arena);
        host = Object.create(Host.prototype);
        Object.assign(host, { world, localPlayerId: hero.id, drainEvents: () => world.events });
        clock = performance.now() + 20;
        renderer.lastRenderMs = clock;
        for (let i = 0; i < 16; i++) publish();
      }
      function placeTarget(distance) {
        foe.pos = { x: hero.pos.x + aim.x * distance, y: hero.pos.y + aim.y * distance };
      }
      function step(count = 1) {
        for (let i = 0; i < count; i++) {
          const command = input.sample(renderer.camera.worldToScreen(hero.pos));
          world.step(0.02, new Map([[hero.peerId, { ...command, seq: world.tick }]]));
          publish();
        }
        return read();
      }
      function read() {
        const state = world.serialize();
        return {
          hp: foe.hp,
          pos: state.players[0].pos,
          buffs: state.players[0].buffs,
          states: [
            ...state.players.flatMap((p) => p.buffs),
            ...state.bosses.flatMap((b) => b.buffs),
          ],
          reprise: state.players[0].shadowReprise,
          zones: state.groundZones,
          projectiles: state.projectiles,
          areas: world.events.flatMap((e) => (e.t === 'skillArea' ? [e.area] : [])),
          echoingCut: world.events.some((e) => e.t === 'hit' && e.echoingCut),
          damageNumbers: renderer.fxTextLayer.children
            .filter((text) => text.visible && /^\d+!?$/.test(text.text))
            .map((text) => ({ x: text.x, text: text.text, fill: text.style.fill })),
          blinks: world.events.filter((e) => e.t === 'blink'),
        };
      }
      function incoming() {
        // Exercise the real frontal block rule with a deterministic contact from the frozen boss.
        world.events = [];
        const damage = damagePlayer(world, hero, 25, foe.pos);
        publish();
        return { ...read(), damage };
      }
      window.rogueFixture = {
        load,
        step,
        read,
        placeTarget,
        incoming,
        layeredPoisonTick() {
          world.events = [];
          applyFieldPoison(world, hero, foe, 11);
          tickVenoms(world, 1);
          publish();
          return read();
        },
        center: () => renderer.camera.worldToScreen(hero.pos),
      };
    });
    const touch = mobile ? await context.newCDPSession(page) : null;
    const touchEvent = (type, touchPoints) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    const press = async (slot) => {
      if (!mobile) {
        const key = { a1: 'q', a2: 'e', a3: 'r', sub1: 'z', sub2: 'x' }[slot];
        await page.keyboard.down(key);
        const frame = await page.evaluate(() => window.rogueFixture.step());
        await page.keyboard.up(key);
        return frame;
      }
      const box = await page.locator(`.wb-touch-btn[data-slot="${slot}"]`).boundingBox();
      assert.ok(box, `missing ${slot} touch button`);
      await touchEvent('touchStart', [
        { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 },
      ]);
      const frame = await page.evaluate(() => window.rogueFixture.step());
      await touchEvent('touchEnd', []);
      return frame;
    };
    const point = async (spec) => {
      if (!mobile) {
        const pos = await page.evaluate(() => window.rogueFixture.center());
        await page.mouse.move(pos.x + 118, pos.y);
      } else {
        const box = await page.locator('.wb-touch-stick-right').boundingBox();
        assert.ok(box);
        const start = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const up = spec.close || spec.distant;
        await touchEvent('touchStart', [start]);
        await touchEvent('touchMove', [
          up ? { ...start, y: start.y - 39 } : { ...start, x: start.x + 39 },
        ]);
      }
      await page.evaluate(() => window.rogueFixture.step());
      if (mobile) await touchEvent('touchEnd', []);
    };
    const step = (count = 1) => page.evaluate((n) => window.rogueFixture.step(n), count);
    const until = async (condition, frame, max = 55) => {
      for (let i = 0; i < max && !condition(frame); i++) frame = await step();
      return frame;
    };

    for (const spec of cases) {
      if (process.env.ROGUE_CASE && !new RegExp(process.env.ROGUE_CASE).test(spec.label)) continue;
      await page.evaluate(
        ([fixture, phone]) => window.rogueFixture.load(fixture, phone),
        [spec, mobile],
      );
      const slot = spec.slot ?? 'sub1';
      await page.waitForSelector(mobile ? `.wb-touch-btn[data-slot="${slot}"]` : '.hud-ability');
      await point(spec);
      const name = `${spec.label}-${mobile ? 'phone' : 'desktop'}`;
      const shot = (phase) =>
        !process.env.ROGUE_CAPTURE || new RegExp(process.env.ROGUE_CAPTURE).test(name)
          ? page.screenshot({ path: join(output, `${name}-${phase}.png`) })
          : undefined;
      const toMelee = () => page.evaluate(() => window.rogueFixture.placeTarget(94));
      if (spec.prep) {
        await press(spec.prep);
        if (spec.prep === 'a2') await toMelee();
        await point(spec);
        await step(9);
      }
      if (spec.area || spec.reprise) await shot('ready');
      let first = await press(slot);
      if (spec.poisonStack) {
        assert.ok(first.buffs.filter((buff) => buff.kind === 'venomReady').length === 2);
        await press('a1');
        const layered = await page.evaluate(() => window.rogueFixture.layeredPoisonTick());
        assert.equal(
          layered.states.filter((buff) => buff.kind === 'venom' && buff.remaining > 0).length,
          3,
        );
        const numbers = layered.damageNumbers.filter((number) => number.fill === 0xcbe87b);
        assert.equal(numbers.length, 3);
        const positions = numbers.map((number) => number.x).sort((a, b) => a - b);
        assert.ok(positions.slice(1).every((x, i) => x - positions[i] >= 32));
        await shot('three-ticks');
      }
      if (spec.projectile) {
        assert.ok(
          first.projectiles.some((p) => p.presentation === spec.projectile),
          name,
        );
        await step(3);
        await shot('travel');
      }
      if (spec.field) {
        const zone = first.zones.find((z) => z.rogueField === spec.field);
        assert.ok(zone, name);
        if (zone.armRemaining > 0) {
          await step(6);
          await shot('travel');
        }
        first = await until((f) => f.states.some((b) => b.visual === spec.state), first, 70);
        await shot('field');
        await step(12);
        await shot('field-moving');
      }
      if (spec.buff) {
        assert.ok(
          first.buffs.some((b) => b.kind === spec.buff),
          name,
        );
        if (slot === 'a2') await toMelee();
        await point(spec);
        await step(8);
        await shot('ready');
      }
      if (spec.reprise) {
        assert.equal(first.reprise?.armed, false, name);
        await toMelee();
        await point(spec);
        await step(6);
        await shot('pending');
      }
      if (spec.charges) {
        assert.equal(
          first.buffs.find((b) => b.visual === 'rogueSpellShield')?.mult,
          spec.charges,
          name,
        );
        await step(5);
        await shot('guard');
        for (let i = 0; i < spec.charges; i++) {
          const contact = await page.evaluate(() => window.rogueFixture.incoming());
          assert.equal(contact.damage, 0, name);
          assert.ok(
            contact.areas.some((a) => a.style === 'rogueShieldContact'),
            name,
          );
          assert.equal(
            contact.buffs.find((b) => b.visual === 'rogueSpellShield')?.mult ?? 0,
            spec.charges - i - 1,
            name,
          );
          await shot(`block-${i + 1}`);
          await step(5);
        }
      }
      if (spec.follow) first = await press(spec.follow);
      if (spec.area) {
        assert.ok(
          first.areas.some((a) => a.style === spec.area),
          name,
        );
        assert.ok(first.hp < (spec.low ? 4050 : 10000), name);
      }
      if (spec.contact) {
        const contact = await until((f) => f.areas.some((a) => a.style === spec.contact), first);
        assert.ok(
          contact.areas.some((a) => a.style === spec.contact),
          name,
        );
        first = contact;
      }
      if (spec.label === 'echoing-cut') {
        assert.ok(first.echoingCut, name);
        assert.equal(first.damageNumbers.length, 2, name);
        assert.ok(Math.abs(first.damageNumbers[0].x - first.damageNumbers[1].x) > 25, name);
      }
      if (spec.state)
        assert.ok(
          first.states.some((b) => b.visual === spec.state || b.kind === spec.state),
          name,
        );
      if (spec.area || spec.contact) {
        await shot('contact');
        await step(10);
        await shot('recover');
      }
      if (spec.reprise) {
        assert.equal(first.reprise?.armed, true, name);
        await step(3);
        await shot('armed');
        const returned = await press('a2');
        assert.equal(returned.reprise, undefined, name);
        assert.ok(
          returned.blinks.some((b) => b.presentation === 'rogueShadow'),
          name,
        );
        await shot('returned');
      }
      console.log(name);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser.close();
}
