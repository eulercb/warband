/** Production caster/Warlock loadouts, real casting, recipient states and touch controls. */
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
const tests = [
  { classId: 'mage', name: 'Arcane Shield', text: /absorption.*yourself/, bubble: true },
  { classId: 'mage', name: 'Arcane Ward', text: /absorption.*yourself/, bubble: true },
  { classId: 'sorcerer', name: 'Draconic Scales', text: /gain 1 spell surge/i, bubble: true },
  { classId: 'sorcerer', name: 'Dragon Wings', text: /fly 7s/, badge: /Airborne/ },
  {
    classId: 'sorcerer',
    name: 'Wild Ward',
    text: /gain 1 spell surge/,
    badge: /Spell surge:/,
  },

  {
    classId: 'warlock',
    name: 'Dark Resilience',
    text: /30 absorption.*personally cursed enemies/,
    bubble: true,
  },
  { classId: 'warlock', name: 'Fire Pit', text: /searing curse.*4s minimum linger/, zone: true },
  {
    classId: 'warlock',
    name: 'Dissonant Whispers',
    text: /dread curse.*20% less damage/,
    zone: true,
  },
].filter(
  (test) => !process.env.SMOKE_CASTER_CLASS || test.classId === process.env.SMOKE_CASTER_CLASS,
);
assert.ok(tests.length, 'Unknown SMOKE_CASTER_CLASS');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
let currentPage;
try {
  for (const mobile of [false, true])
    for (const test of tests) {
      const classId = test.classId;
      const context = await browser.newContext({
        viewport: mobile ? { width: 320, height: 568 } : { width: 1280, height: 800 },
        isMobile: mobile,
        hasTouch: mobile,
      });
      const page = await context.newPage();
      currentPage = page;
      page.setDefaultTimeout(20000);
      const errors = [];
      page.on('pageerror', (e) => {
        if (!/tracker|websocket|webrtc|\bice\b|trystero|net::ERR/i.test(e.message))
          errors.push(e.message);
      });
      const click = async (locator) => {
        await locator.scrollIntoViewIfNeeded();
        if (mobile) await locator.tap();
        else await locator.click();
      };
      const button = (name) => page.getByRole('button', { name, exact: true });
      await page.goto(process.env.SMOKE_URL || 'http://localhost:4173/');
      await click(button(mobile ? 'Menu' : 'Show menu'));
      await click(button('Hero: Knight'));
      await click(page.locator(`.wb-codex-card[data-cls="${classId}"]`));
      if (mobile) await click(button('Menu'));
      await click(button('Host Game'));
      await click(button('List view'));
      await click(button('Create Room'));
      await click(button(mobile ? 'Lobby menu' : 'Show menu'));
      if (classId === 'warlock')
        await click(
          page.getByRole('group', { name: 'Change boss' }).getByRole('button', {
            name: 'Kobold Firebrand',
            exact: true,
          }),
        );
      {
        await click(page.locator('.wb-sf-loadout-toggle'));
        await click(
          page
            .getByRole('group', { name: 'Test loadout' })
            .getByRole('button', { name: new RegExp(test.name) }),
        );
      }
      await click(button('Start Fight'));
      const touchButton = () => page.locator('.wb-touch-btn-sub').last();
      const tile = page.locator(`.hud-ability[aria-label*="${test.name} —"]`);
      await tile.waitFor({ state: mobile ? 'attached' : 'visible' });
      if (mobile) await touchButton().waitFor();
      assert.match(await tile.getAttribute('aria-label'), test.text);
      const touch = mobile ? await context.newCDPSession(page) : null;
      const hold = async (key, until) => {
        if (mobile) {
          const b = await touchButton().boundingBox();
          assert.ok(b);
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ id: 1, x: b.x + b.width / 2, y: b.y + b.height / 2 }],
          });
        } else await page.keyboard.down(key);
        try {
          await until();
        } finally {
          if (mobile)
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          else await page.keyboard.up(key);
        }
      };
      if (!mobile && classId === 'warlock') await page.mouse.move(640, 200);
      await hold('KeyZ', () =>
        mobile
          ? touchButton().locator('.wb-touch-btn-label.cooling').waitFor()
          : page.waitForFunction((n) => {
              const el = document.querySelector(`.hud-ability[aria-label*="${n} —"]`);
              return el && !el.classList.contains('ready');
            }, test.name),
      );
      const self = page.locator('.hud-selfhp');
      if (test.bubble) {
        // Combat can consume a bubble between locator reads. Capture one positive
        // frame atomically so disappearance after observation cannot race getAttribute.
        const observed = await page.waitForFunction(() => {
          const meter = document.querySelector(
            '.hud-selfhp [role="meter"][aria-label="Absorption"]',
          );
          if (!meter) return null;
          const amount = Number(meter.getAttribute('aria-valuenow'));
          return amount > 0 ? { amount, max: Number(meter.getAttribute('aria-valuemax')) } : null;
        });
        const { amount, max } = await observed.jsonValue();
        assert.ok(amount > 0 && amount <= max);
      } else if (test.badge) await self.getByTitle(test.badge).waitFor();
      // Let the normal ranged-zone arming animation finish for the review capture.
      if (test.zone) await page.waitForTimeout(700);
      if (mobile) assert.ok(await page.getByRole('group', { name: 'Touch controls' }).isVisible());
      if (process.env.SHOT_DIR)
        await page.screenshot({
          path: `${process.env.SHOT_DIR}/caster-${test.name}-${mobile ? 'touch' : 'desktop'}.png`,
        });
      if (mobile) await click(button('Pause'));
      else await page.keyboard.press('Escape');
      await page.locator('.wb-pause-skills').waitFor();
      assert.match(await page.locator('.wb-pause-skills').textContent(), test.text);
      if (classId === 'warlock') {
        await click(page.getByText('Combat effect symbols', { exact: true }));
        assert.ok(await page.getByText(/Curse zones use linked diamonds/).isVisible());
      }
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${mobile ? 'mobile 320×568' : 'desktop'} ${test.name}: real cast, effect state, pause description`,
      );
      await context.close();
    }
} catch (error) {
  if (currentPage && !currentPage.isClosed())
    await currentPage
      .screenshot({ path: `${process.env.SHOT_DIR || tmpdir()}/smoke-caster-defense-failure.png` })
      .catch(() => {});
  throw error;
} finally {
  await browser.close();
}
