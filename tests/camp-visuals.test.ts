import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { CLASS_IDS } from '../src/engine/content/classes';
import { CLASS_COLORS } from '../src/engine/core/constants';
import {
  drawCampMenu,
  drawClassCamp,
  drawMusterFacility,
  drawMusterSign,
  drawStrawDummy,
} from '../src/render/pipeline/campVisuals';

const point = { x: 288, y: 332 };

it.each(['host', 'join', 'class', 'controls'] as const)(
  'draws the %s landmark at the selection point',
  (kind) => {
    const graphics = new Graphics();
    const station = { id: 2, pos: point, kind, radius: 34, triggerRadius: 76 };
    drawCampMenu(graphics, station, point, 1, 0.25, 0xffcc88);
    const idle = graphics.context.instructions.length;
    graphics.clear();
    drawCampMenu(graphics, { ...station, active: true }, point, 1, 0.4, 0xffcc88);
    expect(idle).toBeGreaterThan(10);
    expect(graphics.context.instructions.length).toBeGreaterThan(idle);
    graphics.destroy();
  },
);

it.each(CLASS_IDS)('draws a workspace for %s with space for its rig', (refId) => {
  const graphics = new Graphics();
  drawClassCamp(
    graphics,
    {
      id: 4,
      kind: 'class',
      refId,
      pos: point,
      radius: 24,
      triggerRadius: 36,
      color: CLASS_COLORS[refId],
    },
    point,
    1,
  );
  expect(graphics.context.instructions.length).toBeGreaterThan(4);
  graphics.destroy();
});

it('has separate idle, active and selected pads and keeps disabled recruits subdued', () => {
  const graphics = new Graphics();
  const station = {
    id: 4,
    kind: 'addbot' as const,
    refId: 'mage',
    pos: point,
    radius: 24,
    triggerRadius: 36,
  };
  drawClassCamp(graphics, { ...station, active: true }, point, 1);
  const active = graphics.context.instructions.length;
  graphics.clear();
  drawClassCamp(graphics, { ...station, active: false, selected: true }, point, 1);
  expect(graphics.context.instructions.length).toBeGreaterThan(active);
  graphics.clear();
  drawClassCamp(graphics, { ...station, selected: true, disabled: true }, point, 1);
  expect(graphics.context.instructions.length).toBe(active);
  graphics.destroy();
});

it('animates practice feedback on the straw target', () => {
  const graphics = new Graphics();
  drawStrawDummy(graphics, point, 40, 0);
  const idle = graphics.context.instructions.length;
  graphics.clear();
  drawStrawDummy(graphics, point, 40, 0.6);
  expect(graphics.context.instructions.length).toBeGreaterThan(idle);
  graphics.destroy();
});

it.each(['sparring', 'scouting', 'remedies', 'observatory'] as const)(
  'draws the %s furniture inside its gathering area',
  (kind) => {
    const graphics = new Graphics();
    drawMusterFacility(graphics, kind, point, 1, 0.4);
    const bounds = graphics.getLocalBounds();
    expect(graphics.context.instructions.length).toBeGreaterThan(5);
    expect(bounds.x).toBeGreaterThanOrEqual(point.x - 95);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(point.x + 95);
    expect(bounds.y + bounds.height).toBeLessThan(point.y + 58);
    graphics.destroy();
  },
);

it('draws the yard sign above both posts', () => {
  const graphics = new Graphics();
  drawMusterSign(graphics, point, 1);
  expect(graphics.getLocalBounds().width).toBeGreaterThan(280);
  expect(graphics.getLocalBounds().y).toBeLessThan(point.y - 30);
  graphics.destroy();
});
