/** Matched Bard casts through the production input, World, HUD and Pixi renderer. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const directory = process.env.SHOT_DIR || '/tmp/bard-visuals';
const url = process.env.SMOKE_DEV_URL || 'http://127.0.0.1:5173';
const cases = [
  ...[
    {
      skill: 'ba_valor_blade',
      area: 'bardFlourish',
      grandArea: 'bardSweepingFlourish',
      melee: true,
    },
    { skill: 'ba_valor_shatter', area: 'bardShatter' },
    { skill: 'ba_whispers_words', field: 'terror', grandField: 'pursuingDread' },
    { skill: 'ba_whispers_wound', bolt: 'bardPsychicBlade', grandBolt: 'bardShatteringSecret' },
  ].flatMap((spec) =>
    [false, true].map((grand) => ({
      ...spec,
      name: spec.skill + (grand ? '_g' : ''),
      slot: 'sub1',
      upgrade: grand ? spec.skill + '_g' : undefined,
      area: grand ? (spec.grandArea ?? spec.area) : spec.area,
      field: grand ? spec.grandField : spec.field,
      bolt: grand ? spec.grandBolt : spec.bolt,
    })),
  ),
  ...['ba_valor_bolster', 'ba_valor_inspire', 'ba_whispers_song', 'ba_whispers_mantle'].flatMap(
    (skill) =>
      [false, true].map((grand) => ({
        name: skill + (grand ? '_g' : ''),
        slot: 'sub1',
        skill,
        upgrade: grand ? skill + '_g' : undefined,
        wound: true,
        verses: skill !== 'ba_whispers_song',
      })),
  ),
  { name: 'soul-rending-insult', slot: 'basic', upgrade: 'ba_gk_basic_b', insult: true },
  {
    name: 'song-of-rebirth-rescue',
    slot: 'a2',
    receipt: 'rebirth',
    upgrade: 'ba_gk_a2_a',
    rescue: true,
  },
  { name: 'inspiration', slot: 'a1', receipt: 'inspiration', wound: true },
  {
    name: 'sheltering-cadence',
    slot: 'a1',
    receipt: 'shelter',
    wound: true,
    upgrade: 'ba_gk_a1_b',
  },
  { name: 'healing-word', slot: 'a2', receipt: 'healingWord', wound: true },
  { name: 'song-of-rebirth', slot: 'a2', receipt: 'rebirth', wound: true, upgrade: 'ba_gk_a2_a' },
  { name: 'dissonant-whispers', slot: 'a3', area: 'bardWhispers' },
  { name: 'thunderous-crescendo', slot: 'a3', area: 'bardCrescendo', upgrade: 'ba_gk_a3_a' },
  { name: 'heros-ballad', slot: 'a3', area: 'bardLeech', upgrade: 'ba_valor_g_a', wound: true },
  { name: 'battle-rhapsody', slot: 'a1', receipt: 'chorus', upgrade: 'ba_valor_g_b' },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
await mkdir(directory, { recursive: true });
try {
  for (const phone of [true, false]) {
    const view = phone ? 'phone' : 'desktop';
    if (process.env.BARD_VIEW && process.env.BARD_VIEW !== view) continue;
    const context = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: phone,
      isMobile: phone,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/__bard-visuals', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="world" style="position:absolute;inset:0"></div><div id="ui"></div>',
      }),
    );
    await page.goto(`${url}/__bard-visuals`);
    await page.evaluate(async () => {
      const refresh = (await import('/@react-refresh')).default;
      refresh.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (value) => value;
      window.__vite_plugin_react_preamble_installed__ = true;
      await import('/src/ui/styles.css');
      await import('/src/ui/hud.css');
      const { World } = await import('/src/engine/world/world.ts');
      const { Host } = await import('/src/net/session/host.ts');
      const { Renderer } = await import('/src/render/pipeline/renderer.ts');
      const { InputManager } = await import('/src/input/input.ts');
      const { damagePlayer } = await import('/src/engine/combat/combat.ts');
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
      let world, host, renderer, bard, ally, boss, clock;
      function render() {
        clock += 20;
        const state = host.getRenderState(clock);
        pushHud(state, input.activeSource);
        const now = performance.now;
        performance.now = () => clock;
        try {
          renderer.render(state);
        } finally {
          performance.now = now;
        }
      }
      function material(name) {
        const fx = renderer.fx;
        const texture = fx.materialTextures[name];
        const mesh = Object.values(fx.materialMeshes)
          .flat()
          .find((item) => item.visible && item.texture === texture);
        return mesh && Array.from(mesh.geometry.getBuffer('aUV').data);
      }
      function step(frames = 1) {
        for (let i = 0; i < frames; i++) {
          const command = input.sample(renderer.worldToScreen(bard.pos));
          world.step(0.02, new Map([[bard.peerId, { ...command, seq: world.tick }]]));
          render();
        }
        return {
          shelter: material('bard-shelter'),
          rally: material('bard-rally'),
          mist: material('whisper-mist'),
          resonance: material('valor-resonance'),
          flourish: material('bard-flourish'),
          sweepingFlourish: material('bard-sweeping-flourish'),
          courage: material('bard-courage'),
          terror: material('terror-veil'),
          mantleFacing: renderer.rigs.illusions.get(`${bard.id}:mantle`)?.angle,
          rallyLabels: renderer.labels.filter(
            (label) => label.visible && label.text === 'Next special ↻',
          ).length,
          mantle: renderer.rigs.illusions.get(`${bard.id}:mantle`)?.pos,
          mantlePose: renderer.rigs.illusions.get(`${bard.id}:mantle`)?.rig.rangedSlot,
          playerPose: renderer.rigs.nodes.get(bard.id).rig.rangedSlot,
          bossHp: boss.hp,
          bossPos: boss.pos,
          bardHp: bard.hp,
          bardPos: bard.pos,
          allyHp: ally.hp,
          allyState: ally.state,
          stock: world.reviveBudget,
          rescues: world.fontRescues.length,
          projectiles: world.serialize().projectiles,
          bardId: bard.id,
          allyId: ally.id,
          allyBuffs: ally.buffs,
          bardBuffs: bard.buffs,
          areas: world.events.filter((event) => event.t === 'skillArea').map((event) => event.area),
          receipts: world.events.filter((event) => event.t === 'support' && event.bardArt),
          zones: world.serialize().groundZones,
        };
      }
      async function load(spec, phone) {
        const subSkills = spec.skill
          ? [spec.skill]
          : spec.upgrade?.startsWith('ba_valor')
            ? ['ba_valor_blade']
            : [];
        const charUpgrades = spec.upgrade ? [spec.upgrade] : [];
        useStore.setState({
          localClass: 'bard',
          myCharUpgrades: charUpgrades,
          mySubSkills: subSkills,
          autofire: false,
        });
        world = new World({
          seed: 31,
          monsterId: 'lich',
          players: [
            { peerId: 'bard', classId: 'bard', name: 'Bard', subSkills, charUpgrades },
            { peerId: 'ally', classId: 'knight', name: 'Knight' },
            { peerId: 'side', classId: 'ranger', name: 'Ranger' },
          ],
        });
        world.scene = null;
        world.obstacles = [];
        world.terrain = [];
        [bard, ally] = world.players;
        bard.pos = { x: 800, y: 720 };
        bard.aim = phone ? { x: 0, y: -1 } : { x: 1, y: 0 };
        ally.pos = phone ? { x: 895, y: 754 } : { x: 702, y: 780 };
        world.players[2].pos = { x: 730, y: 790 };
        bard.critChance = 0;
        boss = world.boss;
        boss.pos = phone ? { x: 808, y: 605 } : { x: 915, y: 712 };
        if (spec.receipt === 'chorus') boss.pos = phone ? { x: 895, y: 605 } : { x: 915, y: 605 };
        if (spec.melee) boss.pos = phone ? { x: 800, y: 656 } : { x: 864, y: 720 };
        if (spec.insult) boss.pos = phone ? { x: 800, y: 440 } : { x: 1115, y: 720 };
        boss.moveSpeed = 0;
        boss.decisionTimer = 1000;
        boss.hp = boss.maxHp = 10000;
        world.step(0.02, new Map());
        if (spec.wound) damagePlayer(world, spec.area === 'bardLeech' ? bard : ally, 100, boss.pos);
        if (spec.skill === 'ba_whispers_song') damagePlayer(world, bard, 25, boss.pos);
        if (spec.rescue) {
          ally.pos = phone ? { x: 800, y: 626 } : { x: 899, y: 720 };
          ally.hp = 0;
          ally.state = 'downed';
          ally.downedTimer = 10;
          world.reviveBudget = 0;
        }
        world.events = [];
        renderer?.dispose();
        renderer = await Renderer.create(container, world.arena);
        host = Object.create(Host.prototype);
        Object.assign(host, { world, localPlayerId: bard.id, drainEvents: () => world.events });
        clock = performance.now() + 20;
        renderer.lastRenderMs = clock;
        for (let i = 0; i < 16; i++) render();
      }
      window.bardFixture = { load, step, center: () => renderer.worldToScreen(bard.pos) };
    });
    const cdp = phone ? await context.newCDPSession(page) : null;
    const touch = (type, touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const step = (frames = 1) => page.evaluate((count) => window.bardFixture.step(count), frames);
    const press = async (slot) => {
      if (!phone) {
        const key = { a1: 'q', a2: 'e', a3: 'r', sub1: 'z', basic: 'Space' }[slot];
        await page.keyboard.down(key);
        const result = await step();
        await page.keyboard.up(key);
        return result;
      }
      const box = await page.locator(`.wb-touch-btn[data-slot="${slot}"]`).boundingBox();
      assert.ok(box);
      await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }]);
      const result = await step();
      await touch('touchEnd', []);
      return result;
    };

    for (const spec of cases) {
      if (process.env.BARD_CASE && !new RegExp(process.env.BARD_CASE).test(spec.name)) continue;
      await page.evaluate(
        ([item, isPhone]) => window.bardFixture.load(item, isPhone),
        [spec, phone],
      );
      await page.waitForSelector(
        phone ? `.wb-touch-btn[data-slot="${spec.slot}"]` : '.hud-ability',
      );
      if (phone) {
        const box = await page.locator('.wb-touch-stick-right').boundingBox();
        assert.ok(box);
        const start = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
        await touch('touchStart', [start]);
        await touch('touchMove', [{ ...start, y: start.y - 34 }]);
        await step();
        await touch('touchEnd', []);
      } else {
        const pos = await page.evaluate(() => window.bardFixture.center());
        await page.mouse.move(pos.x + 104, pos.y);
        await step();
      }
      const shot = (phase) =>
        page.screenshot({ path: join(directory, `${spec.name}-${view}-${phase}.png`) });
      if (spec.receipt === 'chorus' || spec.verses) {
        await press('a3');
        await step(35);
        const harmony = await press('a2');
        if (!spec.verses) assert.ok(harmony.areas.some((area) => area.style === 'bardHarmony'));
        await step(25);
      }
      const before = await step();
      await shot('ready');
      let contact = await press(spec.slot);
      if (spec.melee)
        for (let i = 0; i < 12 && !contact.areas.some((area) => area.style === spec.area); i++)
          contact = await step();
      if (spec.field) assert.equal(contact.zones[0]?.bardField, spec.field);
      if (spec.bolt) assert.ok(contact.projectiles.some((shot) => shot.presentation === spec.bolt));
      if (spec.skill === 'ba_valor_shatter' && spec.upgrade)
        assert.ok(contact.bardBuffs.some((buff) => buff.retaliation?.bard));

      if (spec.skill === 'ba_whispers_song') {
        assert.ok(contact.allyHp > before.allyHp);
        assert.equal(contact.bardHp > before.bardHp, !!spec.upgrade);
        assert.ok(
          contact.receipts.some((e) => e.bardArt === 'refrain' && e.targetId === contact.allyId),
        );
        assert.equal(
          contact.receipts.some(
            (e) => e.bardArt === 'refrainRelay' && e.targetId === contact.bardId,
          ),
          !!spec.upgrade,
        );
      }
      if (spec.skill === 'ba_whispers_mantle') {
        const image = contact.bardBuffs.find((b) => b.kind === 'whisperRefrain');
        assert.deepEqual(image?.whisperRefrainState.anchor, before.bardPos);
        assert.equal(image.mult, spec.upgrade ? 4 : 3);
      }
      if (spec.skill === 'ba_valor_inspire' || spec.skill === 'ba_valor_bolster') {
        const hymn = spec.skill === 'ba_valor_inspire';
        const art = hymn ? 'hymn' : 'bolster';
        assert.ok(
          contact.receipts.some((e) => e.bardArt === art && e.targetId === contact.allyId),
          spec.name,
        );
        assert.ok(contact.allyBuffs.some((b) => b.source === 'chorusMove'));
        assert.equal(
          contact.bardBuffs.some((b) => b.kind === (hymn ? 'steadfast' : 'brambleReady')),
          !!spec.upgrade,
        );
      }
      if (spec.area) {
        assert.ok(
          contact.areas.some((area) => area.style === spec.area),
          spec.name,
        );
        assert.ok(contact.bossHp < before.bossHp, spec.name);
      }
      if (spec.receipt)
        assert.ok(
          contact.receipts.some(
            (receipt) => receipt.bardArt === spec.receipt && receipt.targetId === contact.allyId,
          ),
          spec.name,
        );
      if (spec.insult)
        assert.ok(contact.projectiles.some((shot) => shot.presentation === 'soulRendingInsult'));
      if (spec.slot === 'a2' && !spec.rescue) assert.ok(contact.allyHp > before.allyHp, spec.name);
      if (spec.receipt === 'shelter')
        assert.ok(contact.allyBuffs.some((buff) => buff.absorptionVisual === 'bardShelter'));
      if (spec.receipt === 'rebirth') assert.equal(contact.zones[0]?.bardField, 'rebirth');
      if (spec.receipt === 'chorus') {
        assert.equal(contact.zones[0]?.rally, true);
        assert.equal(contact.rallyLabels, 3);
      }

      if (spec.area === 'bardLeech') assert.ok(contact.bardHp > before.bardHp);
      await shot('contact');
      const motion = await step(spec.melee ? 5 : 8);
      const material =
        spec.skill === 'ba_whispers_mantle'
          ? 'mist'
          : spec.field
            ? 'terror'
            : spec.area === 'bardShatter'
              ? 'resonance'
              : spec.area === 'bardFlourish'
                ? 'flourish'
                : spec.area === 'bardSweepingFlourish'
                  ? 'sweepingFlourish'
                  : spec.receipt === 'shelter'
                    ? 'shelter'
                    : spec.receipt === 'chorus'
                      ? 'rally'
                      : undefined;
      if (material) {
        assert.ok(contact[material] && motion[material], `${material} texture missing`);
        assert.notDeepEqual(contact[material], motion[material], `${material} did not animate`);
      }
      if (spec.rescue) {
        assert.equal(motion.rescues, 1);
        await shot('channel');
        const recovered = await step(153);
        assert.equal(recovered.allyState, 'alive');
        assert.equal(recovered.stock, 0);
        await shot('revived');
      }
      if (spec.area === 'bardCrescendo') {
        const movement = phone
          ? motion.bossPos.y - contact.bossPos.y
          : contact.bossPos.x - motion.bossPos.x;
        assert.ok(movement > 10, spec.name);
      }
      await shot('motion');
      const settled = await step(31);
      await shot('recovered');
      if (spec.skill === 'ba_whispers_mantle') {
        assert.deepEqual(contact.mantle, before.bardPos);
        // Camera motion and a diagonal blink can put the boss off the original axis.
        const dx = settled.bossPos.x - settled.bardPos.x;
        const dy = settled.bossPos.y - settled.bardPos.y;
        const distance = Math.hypot(dx, dy);
        if (phone) {
          const box = await page.locator('.wb-touch-stick-right').boundingBox();
          const start = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
          await touch('touchStart', [start]);
          await touch('touchMove', [
            { ...start, x: start.x + (dx / distance) * 48, y: start.y + (dy / distance) * 48 },
          ]);
          await step();
          await touch('touchEnd', []);
        } else {
          const pos = await page.evaluate(() => window.bardFixture.center());
          await page.mouse.move(pos.x + (dx / distance) * 132, pos.y + (dy / distance) * 132);
          await step();
        }
        const release = await press('basic');
        assert.equal(release.playerPose, 'basic');
        assert.equal(release.mantlePose, undefined);
        assert.equal(release.mantleFacing, settled.mantleFacing);
        assert.deepEqual(release.mantle, before.bardPos);
        await shot('mirror');
        let hit = release;
        for (let i = 0; i < 24 && hit.bossHp === settled.bossHp; i++) hit = await step();
        assert.ok(hit.receipts.some((event) => event.bardArt === 'whisperEcho'));
        assert.equal(hit.mantlePose, 'basic');
        assert.equal(
          hit.bardBuffs.find((buff) => buff.kind === 'whisperRefrain').mult,
          spec.upgrade ? 3 : 2,
        );
        await shot('echo');
      }
      if (spec.skill === 'ba_valor_bolster' && spec.upgrade) {
        let hit = await press('basic');
        for (let i = 0; i < 22 && hit.bossHp === contact.bossHp; i++) hit = await step();
        assert.ok(hit.areas.some((area) => area.style === 'bardCourage' && area.radius === 90));
        assert.ok(!hit.bardBuffs.some((b) => b.kind === 'brambleReady'));
        assert.ok(hit.courage, 'Courage material absent at damage');
        await shot('burst');
        const burstMotion = await step(8);
        assert.ok(burstMotion.courage);
        assert.notDeepEqual(burstMotion.courage, hit.courage);
        await shot('burst-motion');
      }
      if (spec.receipt === 'chorus') {
        const rally = contact.zones[0];
        const dx = rally.pos.x - contact.bardPos.x;
        const dy = rally.pos.y - contact.bardPos.y;
        const distance = Math.hypot(dx, dy);
        if (phone) {
          const box = await page.locator('.wb-touch-stick-left').boundingBox();
          assert.ok(box);
          const start = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
          await touch('touchStart', [start]);
          await touch('touchMove', [
            {
              ...start,
              x: start.x + (dx / distance) * 57,
              y: start.y + (dy / distance) * 57,
            },
          ]);
        } else await page.keyboard.down('d');
        const entering = await step(48);
        if (phone) await touch('touchEnd', []);
        else await page.keyboard.up('d');
        assert.ok(
          entering.bardBuffs.some((buff) => buff.kind === 'rallyPassage'),
          `Bard at ${JSON.stringify(entering.bardPos)} missed Rally at ${JSON.stringify(rally.pos)}`,
        );
        assert.ok(entering.bardBuffs.some((buff) => buff.kind === 'flight'));
        await shot('pickup');
        await step(10);
        await shot('wingbeat');
      }
      assert.deepEqual(errors, []);
      console.log(`${spec.name} ${view}: passed`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
