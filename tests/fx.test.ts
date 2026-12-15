import { ARENA_W } from '../src/engine/core/constants';
import { drawDragonWings, drawScaleArmor } from '../src/render/rig/draconicArmor';
/**
 * Warband — FX layer regression tests.
 *
 * Every attack (player or boss) emits a `cast` event, which spawns a short-lived
 * "burst" circle. Those bursts are drawn into a PixiJS `Graphics` that — unlike
 * every other render layer — is only ever cleared inside `Fx.draw`. PixiJS v8
 * Graphics is retained-mode, so a missing `clear()` makes each frame's circles
 * pile up forever, leaving a permanent ring on the ground under every attack.
 *
 * These tests pin the fix: `draw` must fully redraw the layer each frame so
 * bursts appear and then disappear after a while.
 */
import { describe, it, expect } from 'vitest';
import { Container, Graphics, Text } from 'pixi.js';
import { drawFrozenBody, Fx } from '../src/render/overlays/fx';
import { drawBlinkEndpoint } from '../src/render/overlays/blinkVisual';
import {
  advanceAnimalMotion,
  animalFoot,
  moonBasicPose,
  blendAnimalFacing,
  strikeProgress,
} from '../src/render/pipeline/animalMotion';
import { drawSkeleton } from '../src/render/pipeline/skeletonVisual';
import { drawElementalBurst } from '../src/render/overlays/elementalBurst';
import type { PlayerView } from '../src/engine/core/types';
import { drawMeleeGarment, drawSunShield } from '../src/render/rig/meleeGarments';
import { drawDefenseState } from '../src/render/pipeline/defenseVisuals';
import { drawRosterGarment } from '../src/render/rig/rosterGarments';
import { drawBardLute, drawGreatAxe, drawStaffCrown } from '../src/render/rig/heroGear';
import { drawKnightArmor, drawKnightShield } from '../src/render/rig/knightArmor';
import { heroStance } from '../src/render/rig/math/heroStance';
import { drawMageGarment, playerVisualHeadroom } from '../src/render/rig/mageGarment';
import { Camera } from '../src/render/pipeline/camera';
import type { GameEvent } from '../src/engine/core/types';

/** Number of retained draw instructions currently held by a Graphics. */
function instructionCount(g: Graphics): number {
  return (g as unknown as { context: { instructions: unknown[] } }).context.instructions.length;
}

const castEvent: GameEvent = {
  t: 'cast',
  ability: 'Slash',
  sourceId: 1,
  pos: { x: 800, y: 500 },
  side: 'player',
};

it('separates Echoing Cut damage from the direct strike as both numbers rise', () => {
  const layer = new Container<Text>();
  const fx = new Fx(layer);
  const camera = new Camera(1600, 1000);
  const g = new Graphics();
  const hit = { t: 'hit', targetId: 4, pos: castEvent.pos, side: 'boss' } as const;
  fx.processEvents(
    [
      { ...hit, amount: 120, crit: true },
      { ...hit, amount: 42, echoingCut: true },
    ],
    camera,
  );
  const numbers = layer.children.filter((text) => text.visible);
  expect(numbers.map((text) => text.text)).toEqual(['120!', '42']);
  fx.draw(g, camera);
  const separation = numbers[1].x - numbers[0].x;
  expect(separation).toBeGreaterThan(40);
  fx.update(200);
  fx.draw(g, camera);
  expect(numbers[1].x - numbers[0].x).toBe(separation);
  expect(numbers[1].style.fill).toBe(0xe4bdff);

  fx.update(800);
  fx.processEvents([{ ...hit, amount: 42, echoingCut: true }], camera);
  fx.draw(g, camera);
  expect(layer.children.filter((text) => text.visible).map((text) => text.text)).toEqual(['42']);
});

it('keeps three poison ticks and a direct hit in separate lanes across event batches', () => {
  const layer = new Container<Text>();
  const fx = new Fx(layer);
  const camera = new Camera(1600, 1000);
  const g = new Graphics();
  const hit = { t: 'hit', targetId: 4, pos: castEvent.pos, side: 'boss' } as const;
  fx.processEvents([{ ...hit, amount: 120, crit: true }], camera);
  fx.update(30);
  fx.processEvents(
    [24, 12, 8].map((amount) => ({ ...hit, amount, poisonTick: true })),
    camera,
  );
  fx.draw(g, camera);
  const text = layer.children.filter((number) => number.visible);
  expect(text.map((number) => number.text)).toEqual(['120!', '24', '12', '8']);
  expect(text[1].style.fill).toBe(0xcbe87b);
  const positions = text.map((number) => number.x).sort((a, b) => a - b);
  expect(positions.slice(1).every((x, index) => x - positions[index] >= 32)).toBe(true);
});

it('animates fading frost vapor across a wide creature', () => {
  const g = new Graphics();
  const center = { x: 150, y: 100 };
  const frame = (time: number, remaining: number) => {
    g.clear();
    drawFrozenBody(g, center, 44, 18, time, remaining);
    return JSON.stringify(
      g.context.instructions.flatMap(({ action, data }) =>
        'path' in data ? [[action, data.path.instructions, data.style.alpha]] : [],
      ),
    );
  };
  const first = frame(0.23, 1);
  expect(g.getLocalBounds().width).toBeGreaterThan(60);
  expect(g.getLocalBounds().minY).toBeLessThan(92);
  expect(frame(0.47, 1)).not.toBe(first);
  expect(frame(0.23, 0.1)).not.toBe(first);
});

describe('Fx: attack bursts do not accumulate on the ground', () => {
  it('redraws the fx layer each frame instead of piling up geometry', () => {
    const fx = new Fx(new Container());
    const camera = new Camera(1600, 1000);
    const g = new Graphics();

    // A player attack: spawns a filled burst circle.
    fx.processEvents([castEvent], camera);

    // Drive ~2s of frames (the cast burst lives 0.3s) reusing the SAME Graphics,
    // exactly as the renderer does. Retained geometry must stay bounded — with
    // the pre-fix code (no clear) it would grow by a circle every single frame.
    let peak = 0;
    for (let frame = 0; frame < 120; frame++) {
      fx.update(16);
      fx.draw(g, camera);
      peak = Math.max(peak, instructionCount(g));
    }

    expect(peak).toBeGreaterThan(0); // the burst really was drawn at some point
    expect(peak).toBeLessThan(16); // ...but a single burst never balloons the layer
    expect(instructionCount(g)).toBe(0); // and once it expires the ground is clean
  });

  it('draws a circle while the burst is alive, then none once it expires', () => {
    const fx = new Fx(new Container());
    const camera = new Camera(1600, 1000);

    fx.processEvents([castEvent], camera);

    const alive = new Graphics();
    fx.draw(alive, camera);
    expect(instructionCount(alive)).toBeGreaterThan(0); // visible right after the attack

    // Advance well past the burst's 0.3s time-to-live.
    for (let frame = 0; frame < 40; frame++) fx.update(16);

    const expired = new Graphics();
    fx.draw(expired, camera);
    expect(instructionCount(expired)).toBe(0); // no lingering circle on the ground
  });
});

describe('Fx: fight-start and party-wipe transitions (item)', () => {
  it('a fightStart event paints an opening burst that then clears', () => {
    const fx = new Fx(new Container());
    const camera = new Camera(1600, 1000);

    fx.processEvents([{ t: 'fightStart', pos: { x: 800, y: 500 } }], camera);
    const alive = new Graphics();
    fx.draw(alive, camera);
    expect(instructionCount(alive)).toBeGreaterThan(0); // the opening ring is drawn

    for (let frame = 0; frame < 80; frame++) fx.update(16);
    const cleared = new Graphics();
    fx.draw(cleared, camera);
    expect(instructionCount(cleared)).toBe(0); // and it doesn't linger
  });

  it('a defeat event kicks off a somber ember lap that feeds bursts, then settles', () => {
    const fx = new Fx(new Container());
    const camera = new Camera(1600, 1000);

    fx.processEvents([{ t: 'defeat', pos: { x: 800, y: 500 } }], camera);

    // Over the defeat lap, updateDefeat keeps spawning embers — the layer stays lit
    // (and bounded) rather than empty, distinguishing it from a single one-shot burst.
    let peak = 0;
    for (let frame = 0; frame < 30; frame++) {
      fx.update(16);
      const g = new Graphics();
      fx.draw(g, camera);
      peak = Math.max(peak, instructionCount(g));
    }
    expect(peak).toBeGreaterThan(0); // embers were actively drawn during the lap

    // After the lap (~2.2s) the embers stop and the ground clears.
    for (let frame = 0; frame < 200; frame++) fx.update(16);
    const settled = new Graphics();
    fx.draw(settled, camera);
    expect(instructionCount(settled)).toBe(0);
  });
});

it.each([
  [14, 14],
  [24, 20],
])(
  'draws a lightning strike of half-width %i and clears it after fading',
  (halfWidth, activePaths) => {
    const fx = new Fx(new Container());
    const camera = new Camera(1600, 1000);
    const g = new Graphics();
    fx.processEvents(
      [
        {
          t: 'skillArea',
          sourceId: 1,
          side: 'player',
          color: 0x75aaff,
          area: {
            kind: 'line',
            style: 'lightning',
            contacts: [{ id: 2, pos: { x: 700, y: 500 }, radius: 26 }],
            stoppedByCover: true,
            origin: { x: 450, y: 500 },
            angle: 0,
            range: 500,
            radius: halfWidth,
            halfAngle: 0,
          },
        },
      ],
      camera,
    );
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(activePaths);
    for (let frame = 0; frame < 18; frame++) fx.update(16);
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(9);
    for (let frame = 0; frame < 12; frame++) fx.update(16);
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(9);
    for (let frame = 0; frame < 40; frame++) fx.update(16);
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(0);
  },
);

it('keeps the Mage garment ordered around the body and bends its trailing cloth', () => {
  const behind = new Graphics();
  const front = new Graphics();
  const at = (forward: number, lateral: number, height = 0) => ({
    x: 200 + forward * 16,
    y: 200 + lateral * 16 - height * 16,
  });
  drawMageGarment(behind, front, at, 16, 0, 0);
  const resting = { ...behind.getLocalBounds() };
  expect(instructionCount(behind)).toBe(8);
  expect(instructionCount(front)).toBe(8);
  expect(front.getLocalBounds().minY).toBeLessThan(170);
  behind.clear();
  front.clear();
  drawMageGarment(behind, front, at, 16, 0.24, 0.9);
  expect(behind.getLocalBounds().maxY).toBeGreaterThan(resting.maxY);
  expect(instructionCount(front)).toBe(8);
});

it('changes the skeleton silhouette on hit at phone scale and settles at the same anchor', () => {
  const g = new Graphics();
  const anchor = { x: 100, y: 100 };
  drawSkeleton(g, anchor, 8, 0, 0);
  const idle = { ...g.getLocalBounds() };
  expect(instructionCount(g)).toBeGreaterThan(20);
  g.clear();
  drawSkeleton(g, anchor, 8, 1, 0);
  const struck = g.getLocalBounds();
  expect(struck.minY).toBeLessThan(idle.minY);
  expect(struck.maxY).toBe(idle.maxY);
});

it('lifts alternating feet and changes the sword silhouette on an authored attack frame', () => {
  const g = new Graphics();
  const anchor = { x: 100, y: 100 };
  drawSkeleton(g, anchor, 12, 0, 0);
  const idle = { ...g.getLocalBounds() };
  g.clear();
  drawSkeleton(g, anchor, 12, 0, 0, { distance: Math.PI * 2, moving: true, swing: 0, facing: 1 });
  expect(g.getLocalBounds().minY).toBeLessThan(idle.minY);
  g.clear();
  drawSkeleton(g, anchor, 12, 0, 0, { distance: 0, moving: false, swing: 0.18, facing: -1 });
  const strike = { ...g.getLocalBounds() };
  g.clear();
  drawSkeleton(g, anchor, 12, 0, 0, { distance: 0, moving: false, swing: 0.08, facing: -1 });
  expect(g.getLocalBounds().minX).toBeGreaterThan(strike.minX);
});

it.each([
  ['mage', 'alive', undefined, 37.44],
  ['knight', 'alive', undefined, 40.8],
  ['rogue', 'alive', undefined, 37.44],
  ['paladin', 'alive', undefined, 37.44],
  ['mage', 'downed', undefined, 16],
  ['mage', 'alive', 'moonBear', 25.92],
  ['druid', 'downed', 'moonBear', 16],
  ['ranger', 'alive', undefined, 37.44],
] as const)('reserves headroom for the raised heroes', (classId, state, form, expected) => {
  const p = { classId, state, form } as PlayerView;
  expect(playerVisualHeadroom(p, 16)).toBeCloseTo(expected);
});

it.each([false, true])('draws bounded elemental layers, ice=%s', (ice) => {
  const g = new Graphics();
  for (const age of [0, 0.3, 0.95]) {
    g.clear();
    drawElementalBurst(g, { x: 100, y: 100 }, 40, age, ice);
    expect(instructionCount(g)).toBeGreaterThan(20);
    const bounds = g.getLocalBounds();
    expect(bounds.minX).toBeGreaterThanOrEqual(59);
    expect(bounds.maxX).toBeCloseTo(140);
    expect(bounds.minY).toBeGreaterThanOrEqual(59);
    expect(bounds.maxY).toBeLessThanOrEqual(141);
  }
});

it.each(['shutter', 'tiles'] as const)(
  'draws %s Blink at two separate local endpoints',
  (variant) => {
    const g = new Graphics();
    drawBlinkEndpoint(g, { x: 100, y: 100 }, 1, 0.05, false, variant);
    const departure = { ...g.getLocalBounds() };
    g.clear();
    drawBlinkEndpoint(g, { x: 320, y: 100 }, 1, 0.05, true, variant);
    const arrival = g.getLocalBounds();
    expect(instructionCount(g)).toBeGreaterThan(5);
    expect(departure.maxX).toBeLessThan(130);
    expect(arrival.minX).toBeGreaterThan(290);
    expect(arrival.maxY - arrival.minY).not.toBe(departure.maxY - departure.minY);
  },
);

it('keeps the torso near travel while aim points across the circle', () => {
  let facing = 0;
  for (let i = 0; i < 30; i++) facing = heroStance(facing, Math.PI * 0.8, 0, true, 1 / 60);
  expect(facing).toBeCloseTo(0.64);
  expect(heroStance(facing, Math.PI * 0.8, 0, false, 1 / 60)).toBeGreaterThan(facing);
  expect(heroStance(-Math.PI + 0.05, Math.PI - 0.05, 0, false, 1 / 60)).toBeCloseTo(
    -Math.PI - 0.05,
  );
});

it('draws a raised Knight silhouette and opens the shield on guard', () => {
  const g = new Graphics();
  drawKnightArmor(g, (x, y, h) => ({ x: 100 + x * 16, y: 100 + y * 8 - h * 16 }), 16);
  expect(g.getLocalBounds().minY).toBeLessThan(67);
  g.clear();
  drawKnightShield(g, { x: 100, y: 100 }, 16, 0);
  const idle = g.getLocalBounds().width;
  g.clear();
  drawKnightShield(g, { x: 100, y: 100 }, 16, 1);
  expect(g.getLocalBounds().width).toBeGreaterThan(idle * 2);
});

it.each(['fireball', 'frostNova'] as const)(
  'keeps %s readable past the old area lifetime and then retires it',
  (style) => {
    const fx = new Fx(new Container());
    const g = new Graphics();
    const camera = new Camera(1600, 1000);
    fx.processEvents(
      [
        {
          t: 'skillArea',
          sourceId: 1,
          side: 'player',
          color: 0xffffff,
          area: {
            kind: 'circle',
            style,
            origin: { x: 800, y: 500 },
            angle: 0,
            range: 0,
            radius: 110,
            halfAngle: 0,
          },
        },
      ],
      camera,
    );
    for (let i = 0; i < 28; i++) fx.update(17);
    fx.draw(g, camera);
    expect(instructionCount(g)).toBeGreaterThan(20);
    for (let i = 0; i < 14; i++) fx.update(17);
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(0);
  },
);

it('smooths animal gait and heading across the arena seam and resets after a discontinuity', () => {
  const initial = advanceAnimalMotion(undefined, { x: ARENA_W - 2, y: 100 }, 0, Math.PI - 0.1);
  const next = advanceAnimalMotion(initial, { x: 3, y: 100 }, 24, -Math.PI + 0.1);
  expect(next.speed).toBeGreaterThan(0);
  expect(next.speed).toBeLessThan(210);
  expect(next.phase).toBeGreaterThan(0);
  expect(next.facing).toBeGreaterThan(initial.facing);
  expect(blendAnimalFacing(initial.facing, -Math.PI + 0.1, 0.5)).toBeCloseTo(Math.PI);
  expect(advanceAnimalMotion(next, { x: 320, y: 100 }, 40, 0).phase).toBe(0);
  expect(advanceAnimalMotion(next, { x: 4, y: 100 }, 300, 0).stride).toBe(0);
  expect(strikeProgress(undefined, 0, 400)).toBe(1);
  const strike = { angle: Math.PI, started: 100 };
  expect(strikeProgress(strike, 90, 400)).toBe(0);
  expect(strikeProgress(strike, 300, 400)).toBe(0.5);
  expect(strikeProgress(strike, 601, 400)).toBe(1);
});

it('pushes planted paws against travel while the lifted paws reach along travel', () => {
  const plant = animalFoot(Math.PI * 1.25, Math.PI, 0, 1);
  const plantLater = animalFoot(Math.PI * 1.75, Math.PI, 0, 1);
  expect(plant.lift).toBe(0);
  expect(plantLater.x).toBeGreaterThan(plant.x);
  const lift = animalFoot(Math.PI * 0.25, Math.PI / 2, 0, 1);
  const liftLater = animalFoot(Math.PI * 0.75, Math.PI / 2, 0, 1);
  expect(lift.lift).toBeGreaterThan(0);
  expect(liftLater.y).toBeGreaterThan(lift.y);
  expect(moonBasicPose(100, Infinity)).toMatchObject({ cast: 1, sweep: 0 });
  expect(moonBasicPose(340, 120)).toMatchObject({ cast: 0, sweep: 1 });
  expect(moonBasicPose(700, 480)).toMatchObject({ cast: 0, sweep: 0 });
});

it.each([
  ['cleave', Math.PI / 4],
  ['cleave', Math.PI],
  ['daggerSlash', Math.PI / 4],
  ['daggerSlash', Math.PI],
  ['holyStrike', Math.PI / 4],
  ['monkPalm', Math.PI / 4],
  ['monkPalm', Math.PI],
  ['axeSwing', Math.PI / 2],
  ['moonClaw', Math.PI / 4],
] as const)('draws and retires the authored %s effect with half-angle %s', (style, halfAngle) => {
  const fx = new Fx(new Container());
  const camera = new Camera(1600, 1000);
  const graphics = new Graphics();
  fx.processEvents(
    [
      {
        t: 'skillArea',
        side: 'player',
        sourceId: 1,
        color: 0xffffff,
        area: {
          kind: 'cone',
          style,
          origin: { x: 500, y: 500 },
          angle: 0,
          range: 70,
          radius: 0,
          halfAngle,
        },
      },
    ],
    camera,
  );
  fx.draw(graphics, camera);
  expect(instructionCount(graphics)).toBeGreaterThanOrEqual(
    (style === 'daggerSlash' || style === 'monkPalm') && halfAngle === Math.PI ? 2 : 3,
  );
  fx.update(150);
  fx.draw(graphics, camera);
  expect(instructionCount(graphics)).toBeGreaterThanOrEqual(
    (style === 'daggerSlash' || style === 'monkPalm') && halfAngle === Math.PI ? 2 : 3,
  );
  fx.update(550);
  fx.draw(graphics, camera);
  expect(instructionCount(graphics)).toBe(0);
  graphics.destroy();
});

it('draws both melee silhouettes and the live Radiant Riposte badge', () => {
  const behind = new Graphics();
  const front = new Graphics();
  const at = (x: number, y: number, h: number) => ({ x: 100 + x * 14, y: 100 + y * 8 - h * 14 });
  for (const style of ['paladin', 'rogue', 'monk', 'barbarian'] as const) {
    drawMeleeGarment(behind, front, at, 14, style, 0.1);
    expect(instructionCount(behind)).toBeGreaterThan(0);
    expect(instructionCount(front)).toBeGreaterThan(0);
    behind.clear();
    front.clear();
  }
  drawSunShield(front, { x: 100, y: 100 }, 14);
  expect(instructionCount(front)).toBeGreaterThan(8);
  front.clear();
  drawDefenseState(
    front,
    {
      aim: { x: 1, y: 0 },
      state: 'alive',
      buffs: [{ kind: 'parryReady', remaining: 1, mult: 0.6 }],
    } as PlayerView,
    100,
    100,
    12,
  );
  expect(instructionCount(front)).toBe(4);
  behind.destroy();
  front.destroy();
});

it('renders one dagger ribbon for each independent cut', () => {
  const g = new Graphics();
  const camera = new Camera(1600, 1000);
  for (const daggerHand of [0, 1] as const) {
    const fx = new Fx(new Container());
    fx.processEvents(
      [
        {
          t: 'skillArea',
          side: 'player',
          sourceId: 1,
          color: 0xffffff,
          area: {
            kind: 'cone',
            style: 'daggerSlash',
            origin: { x: 500, y: 500 },
            angle: 0,
            range: 62,
            radius: 0,
            halfAngle: 0.73,
            daggerHand,
          },
        },
      ],
      camera,
    );
    fx.draw(g, camera);
    expect(instructionCount(g)).toBe(4);
  }
  g.destroy();
});

it('draws the new roster layers and signature props at arena scale', () => {
  const behind = new Graphics();
  const front = new Graphics();
  const at = (x: number, y: number, h: number) => ({ x: 100 + x * 11, y: 100 + y * 6 - h * 11 });
  for (const style of ['ranger', 'bard', 'cleric', 'druid', 'sorcerer', 'warlock'] as const) {
    drawRosterGarment(behind, front, at, 11, style, 0.16);
    expect(instructionCount(behind)).toBeGreaterThanOrEqual(2);
    expect(instructionCount(front)).toBeGreaterThanOrEqual(8);
    behind.clear();
    front.clear();
  }

  const gear = (x: number, y = 0) => at(x, y, 0);
  drawGreatAxe(front, gear, 11);
  expect(instructionCount(front)).toBeGreaterThan(8);
  front.clear();
  drawBardLute(front, at(0, 0, 2), at(0, 1, 1), 11, false);
  const instrument = instructionCount(front);
  front.clear();
  drawBardLute(front, at(0, 0, 2), at(0, 1, 1), 11);
  expect(instructionCount(front)).toBe(instrument + 1);
  for (const style of ['druid', 'sorcerer', 'warlock'] as const) {
    front.clear();
    drawStaffCrown(front, gear, 1.6, 11, style);
    expect(instructionCount(front)).toBeGreaterThanOrEqual(3);
  }
  behind.destroy();
  front.destroy();
});

it('draws the Focused Flurry lane with a moving palm front', () => {
  const fx = new Fx(new Container());
  const camera = new Camera(1600, 1000);
  const g = new Graphics();
  fx.processEvents(
    [
      {
        t: 'skillArea',
        side: 'player',
        sourceId: 1,
        color: 0xffffff,
        area: {
          kind: 'line',
          style: 'monkPalm',
          origin: { x: 500, y: 500 },
          angle: 0,
          range: 108,
          radius: 21,
          halfAngle: 0,
        },
      },
    ],
    camera,
  );
  fx.draw(g, camera);
  expect(instructionCount(g)).toBe(11);
  g.destroy();
});

it.each([
  [{ kind: 'invuln', visual: 'phaseShift', mult: 0 }, 2],
  [{ kind: 'fortune', mult: 0 }, 3],
  [{ kind: 'damageTaken', visual: 'fieldProtection', mult: 0.85 }, 3],
] as const)('shows the active Sorcerer state and clears its art at expiry', (status, paths) => {
  const g = new Graphics();
  const p = { aim: { x: 1, y: 0 }, state: 'alive' } as PlayerView;
  drawDefenseState(g, { ...p, buffs: [{ ...status, remaining: 1 }] }, 100, 100, 12);
  expect(instructionCount(g)).toBe(paths);
  g.clear();
  drawDefenseState(g, { ...p, buffs: [{ ...status, remaining: 0 }] }, 100, 100, 12);
  expect(instructionCount(g)).toBe(0);
  g.destroy();
});

it('flaps a back-mounted silhouette and only draws armor with an active pool', () => {
  const g = new Graphics();
  const project = (x: number, y: number, h: number) => ({ x: x * 14, y: (y - h) * 14 });
  drawDragonWings(g, project, 14, 0);
  const start = g.getLocalBounds().clone();
  expect(start.minX).toBeLessThan(-30);
  g.clear();
  drawDragonWings(g, project, 14, 0.13);
  expect(g.getLocalBounds().minY).toBeLessThan(start.minY - 5);
  g.clear();
  drawScaleArmor(g, project, 14, 0);
  expect(instructionCount(g)).toBe(0);
  drawScaleArmor(g, project, 14, 0.4);
  expect(instructionCount(g)).toBe(18);
  g.destroy();
});
