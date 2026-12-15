/** Vite development fixture: exercises guides, labels, and real room navigation. */
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
});
let currentPage;
try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
    { width: 1280, height: 800 },
  ]) {
    const mobile = viewport.width !== 1280;
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    currentPage = page;
    const errors = [];
    page.on('pageerror', (e) => {
      if (!/tracker|websocket|webrtc|ice|trystero|net::ERR/i.test(e.message))
        errors.push(e.message);
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = async (name) => {
      if (mobile) await button(name).tap();
      else await button(name).click();
    };
    await page.goto(process.env.ROOM_SMOKE_URL || 'http://localhost:5173/');
    await page.waitForSelector('.wb-playground-root canvas');
    await page.evaluate(async () => {
      const loadedModule = (path) =>
        performance
          .getEntriesByType('resource')
          .find((entry) => new URL(entry.name).pathname === path)?.name || path;
      const { Renderer } = await import(loadedModule('/src/render/pipeline/renderer.ts'));
      const { useStore } = await import(loadedModule('/src/ui/state/store.ts'));
      window.roomState = useStore.getState;
      const original = Renderer.prototype.render;
      Renderer.prototype.render = function (state, presentation) {
        original.call(this, state, presentation);
        const texts = [];
        const visit = (node) => {
          if (node.visible === false) return;
          if (typeof node.text === 'string') texts.push(node.text);
          for (const child of node.children || []) visit(child);
        };
        visit(this.app.stage);
        window.roomProbe = {
          hero: state.players.find((p) => p.id === state.localPlayerId)?.pos,
          stations: state.stations || [],
          texts,
        };
      };
    });
    await page.waitForFunction(() => window.roomProbe?.stations.length > 0);
    const checkTargets = async () => {
      if (!mobile) return;
      await page.getByRole('group', { name: 'Touch controls' }).waitFor();
      const blocked = await page.locator('.wb-touch-btn,.wb-touch-stick').evaluateAll((elements) =>
        elements
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !hit || !(el === hit || el.contains(hit));
          })
          .map((el) => el.className),
      );
      assert.deepEqual(blocked, [], 'Guide must not block touch targets');
    };
    const checkGuide = async (label) => {
      await page.getByRole('region', { name: label }).waitFor();
      assert.equal(await page.getByRole('region', { name: 'Nearby option' }).count(), 0);
      await checkTargets();
      await click('Next tip');
      await click('Skip guide');
      assert.equal(await page.getByRole('region', { name: label }).count(), 0);
      await click('Guide');
      await page.getByRole('region', { name: label }).waitFor();
      await click('Close guide');
    };
    const checkDesktopCollapse = async (panelButton) => {
      if (mobile) return;
      assert.equal(await button(panelButton).count(), 0);
      await click('Show menu');
      await button(panelButton).waitFor();
      await click('Hide menu');
      assert.equal(await button(panelButton).count(), 0);
      assert.equal(await button('Show menu').getAttribute('aria-expanded'), 'false');
      await click('Show menu');
      await button(panelButton).waitFor();
    };
    const checkRecruitLabels = async (kind) => {
      const { stations, texts } = await page.evaluate(() => window.roomProbe);
      const recruits = stations.filter((station) => station.kind === kind && station.refId);
      assert.ok(recruits.length > 0, `Missing ${kind} stations`);
      for (const recruit of recruits) {
        const expected = recruit.selected ? `${recruit.label} ✓` : recruit.label;
        assert.ok(texts.includes(expected), `Missing ${expected} among ${texts.join(', ')}`);
      }
    };
    await checkGuide('Camp guide');
    await checkRecruitLabels('class');
    await checkDesktopCollapse('Host Game');
    if (mobile) await click('Menu');
    await click('Host Game');
    await checkGuide('Host setup guide');
    await page.waitForFunction(() => window.roomProbe.stations.some((s) => s.kind === 'boss'));
    const texts = await page.evaluate(() => window.roomProbe.texts);
    assert.ok(
      mobile ? texts.some((t) => /^B1( ✓)?$/.test(t)) : texts.some((t) => t.includes('Dragon')),
      texts.join(', '),
    );
    if (mobile) {
      await page.getByRole('region', { name: 'Nearby option' }).waitFor();
      assert.ok(
        await page
          .getByRole('region', { name: 'Nearby option' })
          .getByText(/create the room/i)
          .isVisible(),
      );
    }
    await click('List view');
    assert.equal(await button('Guide').count(), 0);
    await click('Create Room');
    await checkGuide('Lobby guide');
    await page.waitForFunction(() => window.roomProbe.stations.some((s) => s.kind === 'muster'));
    await checkRecruitLabels('addbot');
    await page.waitForFunction(() => window.roomProbe.texts.includes('Muster Yard'));
    assert.ok(
      await page.evaluate(() => window.roomProbe.stations.some((s) => s.kind === 'campExit')),
    );
    if (process.env.SHOT_DIR && (viewport.width === 1280 || viewport.width === 320)) {
      await page.screenshot({ path: `${process.env.SHOT_DIR}/muster-${viewport.width}.png` });
    }
    await checkDesktopCollapse('Leave');
    if (!mobile) {
      await click('Hide menu');
      const gate = await page.evaluate(
        () => window.roomProbe.stations.find((station) => station.kind === 'campExit').pos,
      );
      await page.keyboard.down('a');
      try {
        await page.waitForFunction((x) => window.roomProbe.hero.x <= x + 40, gate.x);
      } finally {
        await page.keyboard.up('a');
      }
      await page.waitForFunction(() => window.roomState().phase === 'menu');
      await click('Show menu');
      await click('Host Game');
      await click('List view');
      await click('Create Room');
      await page.waitForFunction(() => window.roomProbe.stations.some((s) => s.kind === 'muster'));
    }
    if (mobile) await click('Lobby menu');
    else await click('Show menu');
    // Preserve the classic bot path and ready/start flow while guide UI is present.
    await page
      .getByRole('group', { name: 'Add a bot' })
      .getByRole('button', { name: 'Knight', exact: true })
      .click();
    await page.waitForFunction(() => window.roomState().players.some((p) => p.isBot));
    await page.waitForFunction(() =>
      window.roomProbe.stations.some(
        (station) => station.kind === 'removebot' && station.actor?.classId === 'knight',
      ),
    );
    await click('Ready up');
    await click('Start Fight');
    await page.waitForFunction(() => window.roomState().phase === 'game');
    await page.waitForSelector('.game-canvas canvas');
    assert.deepEqual(errors, []);
    console.log(
      `PASS rooms ${viewport.width}×${viewport.height}: first-visit/replay guides, recruit names and room controls, fallback menus, bot addition, ready/start`,
    );
    await context.close();
  }
} catch (error) {
  await currentPage
    ?.screenshot({ path: `${process.env.SHOT_DIR || tmpdir()}/smoke-rooms-failure.png` })
    .catch(() => {});
  throw error;
} finally {
  await browser.close();
}
