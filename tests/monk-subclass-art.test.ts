import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import type { BuffView, PalmSweepView, SkillArea } from '../src/engine/core/types';
import { drawPalmSweep } from '../src/render/pipeline/palmVisuals';
import { monkPose, type MonkReleaseKind } from '../src/render/rig/math/monkMotion';
import {
  drawCrossingWind,
  drawMonkRecipient,
  drawMonkSubclassArea,
} from '../src/render/overlays/monkSubclassVisuals';

const origin = { x: 120, y: 100 };
const cone = { kind: 'cone', origin, range: 90, radius: 15, angle: 0.15, halfAngle: 0.6 } as const;

it('draws both palm wave directions, alternating Barrage beats and the separate ambush wake', () => {
  const g = new Graphics();
  const count = (area: SkillArea) => {
    g.clear();
    expect(drawMonkSubclassArea(g, origin, area, 0.8, 0.28)).toBe(true);
    return g.context.instructions.length;
  };
  expect(count({ ...cone, style: 'wavePalm' })).toBeGreaterThan(3);
  expect(count({ ...cone, style: 'returningTide', flowUsed: true })).toBeGreaterThan(3);
  expect(count({ ...cone, style: 'monkPalm', barrage: true })).toBeGreaterThan(4);
  expect(
    count({ ...cone, style: 'monkPalm', barrage: true, daggerHand: 1, flowUsed: true }),
  ).toBeGreaterThan(4);
  expect(count({ ...cone, style: 'unerringAmbush', flowUsed: true })).toBeGreaterThan(
    count({ ...cone, style: 'shadowStrike' }),
  );
  g.clear();
  expect(drawMonkSubclassArea(g, origin, { ...cone, style: 'monkPalm' }, 1, 0.28)).toBe(false);
  expect(drawMonkSubclassArea(g, origin, cone, 1, 0.28)).toBe(false);
  expect(g.context.instructions).toHaveLength(0);
  g.destroy();
});

it('marks only active recipients and adds a distinct traveling and landing trail', () => {
  const g = new Graphics();
  const visuals: BuffView['visual'][] = [
    'flowguard',
    'crossingWard',
    'shadowGuard',
    'shelteredCrossing',
    'wholeInSpirit',
    'shadowPrecision',
    'shadowCounter',
    'shadowRhythm',
  ];
  for (const visual of visuals) {
    g.clear();
    const buff: BuffView = { kind: 'frontGuard', remaining: 1, mult: 1, visual };
    drawMonkRecipient(g, origin, 14, 0.5, 0.2, [
      { ...buff, remaining: 0 },
      { ...buff, mult: 0 },
      { ...buff, visual: undefined },
    ]);
    expect(g.context.instructions).toHaveLength(0);
    drawMonkRecipient(g, origin, 14, 0.5, 0.2, [buff]);
    expect(g.context.instructions.length).toBeGreaterThan(0);
  }
  for (const landing of [undefined, true]) {
    g.clear();
    drawCrossingWind(g, origin, 12, 0.54, 0.8, landing);
    expect(g.context.instructions.length).toBeGreaterThan(6);
  }
  g.destroy();
});

it('draws subclass cast and contact cues from their delivered events', () => {
  const g = new Graphics();
  const circle = { ...cone, kind: 'circle', range: 0, halfAngle: 0 } as const;
  const styles: SkillArea['style'][] = [
    'shadowDartContact',
    'shadowSplinters',
    'shadowPrecision',
    'shadowDepart',
    'shadowArrive',
    'shadowRhythm',
    'shadowLeech',
    'wholeness',
    'wholeInSpirit',
    'palmPush',
    'palmPull',
    'partingBarrage',
    'monkGuardContact',
  ];
  for (const style of styles) {
    g.clear();
    expect(drawMonkSubclassArea(g, origin, { ...circle, style }, 0.8, 0.28)).toBe(true);
    expect(g.context.instructions.length).toBeGreaterThan(4);
  }
  expect(
    drawMonkSubclassArea(
      g,
      origin,
      { ...circle, style: 'monkGuardContact', amplified: true },
      0.8,
      0.28,
    ),
  ).toBe(true);
  g.destroy();
});

it('keeps the Wave and Barrage previews and active forms visually distinct', () => {
  const g = new Graphics();
  for (const monkDelivery of ['wavePalm', 'returningTide', 'barrage', 'partingBarrage'] as const) {
    for (const active of [false, true]) {
      const sweep: PalmSweepView = {
        monkDelivery,
        slot: 'sub1',
        origin,
        active,
        ready: !active,
        casting: !active,
        blocked: null,
        radius: 20,
        dir: { x: 1, y: 0 },
        distance: 80,
        shape: 'meleeCone',
        ...(active && { range: 115, angle: 0.6, halfAngle: 0.8, hand: 1, progress: 0.5 }),
      };
      g.clear();
      drawPalmSweep(g, sweep, origin, (point) => point, 0.8, !active);
      expect(g.context.instructions.length).toBeGreaterThan(4);
      if (active)
        expect(monkPose(0, undefined, undefined, sweep, undefined)?.heading).toBeCloseTo(0.6);
    }
  }
  g.destroy();
});

it('gives the center, pushing, pulling and hidden cast gestures their own poses', () => {
  const release = (kind: MonkReleaseKind) =>
    monkPose(0, undefined, undefined, undefined, { kind, angle: 1, age: 0.1 })!;
  expect(release('wave').lean).toBeGreaterThan(0);
  expect(release('tide').lean).toBeLessThan(0);
  expect(release('center').charge).toBeGreaterThan(0);
  expect(release('shadow').crouch).toBeGreaterThan(release('dart').crouch);
  expect(release('dart').lead.height).toBeGreaterThan(release('shadow').lead.height);
  expect(
    monkPose(
      0,
      { angle: 1, progress: 0.4, crossing: true, gale: false },
      undefined,
      undefined,
      undefined,
    )?.off.spread,
  ).toBeGreaterThan(1);
});
