import { describe, expect, it } from 'vitest';
import { Graphics } from 'pixi.js';
import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ButtonState, SkillArea, Vec2 } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import {
  drawMonkBurst,
  drawMonkControl,
  drawMonkPull,
  drawMonkState,
  drawMonkStrike,
  drawMonkWind,
  drawMonkWindup,
} from '../src/render/overlays/monkVisual';
import { SnapshotInterpolator } from '../src/render/pipeline/interpolate';
import { drawPalmSweep } from '../src/render/pipeline/palmVisuals';
import { monkPose } from '../src/render/rig/math/monkMotion';

const right = { x: 1, y: 0 };
const up = { x: 0, y: -1 };
const idle = { x: 0, y: 0 };
const bossHp = 10000;

function setup(
  upgrades: string[] = [],
  subSkills: string[] = [],
  classId: 'monk' | 'bard' = 'monk',
) {
  const w = new World({
    seed: 31,
    monsterId: 'lich',
    players: [{ peerId: 'a', name: 'Monk', classId, charUpgrades: upgrades, subSkills }],
  });
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  const [p] = w.players;
  const foe = w.boss!;
  p.pos = { x: 600, y: 400 };
  p.aim = right;
  p.critChance = 0;
  foe.pos = { x: 667, y: 400 };
  foe.facing = Math.PI;
  foe.radius = 14;
  foe.moveSpeed = 0;
  foe.decisionTimer = 1000;
  foe.hp = foe.maxHp = bossHp;
  const step = (buttons?: Partial<ButtonState>, move: Vec2 = idle, aim: Vec2 = right) =>
    w.step(
      0.02,
      new Map([
        [
          p.peerId,
          {
            seq: w.tick,
            move,
            aim,
            buttons: { basic: false, a1: false, a2: false, a3: false, revive: false, ...buttons },
          },
        ],
      ]),
    );
  const areas = (style: SkillArea['style']) =>
    w.events.flatMap((e) => (e.t === 'skillArea' && e.area.style === style ? [e.area] : []));
  const view = () => w.serialize().players[0];
  return { w, p, foe, step, areas, view };
}

describe('Monk Flurry contact art', () => {
  it.each([false, true])('keeps every punch on the resolved footprint (grand %s)', (grand) => {
    const { foe, step, areas } = setup(grand ? ['mo_gk_basic_b'] : []);
    const hands: number[] = [];
    step({ basic: true });
    for (let i = 0; i < 40; i++) {
      for (const area of areas('monkPalm')) {
        expect(area.flurryPunch).toBe(!grand);
        expect(area.halfAngle === 0).toBe(grand);
        hands.push(area.daggerHand!);
      }
      step();
    }
    expect(hands).toEqual(grand ? [0, 1, 0, 1, 0] : [0, 1, 0]);
    expect(foe.hp).toBeLessThan(bossHp);
  });
});

describe('Monk starting special contact', () => {
  it.each([false, true])(
    'aligns the prepared strike and actual stun on the release tick (grand %s)',
    (grand) => {
      const { foe, p, step, areas } = setup(grand ? ['mo_gk_a1_a', 'mo_stun'] : []);
      const style = grand ? 'paralyzingBlow' : 'monkStrike';
      step({ a1: true });
      expect(foe.hp).toBe(bossHp);
      for (let i = 0; i < 8 && p.castTimer > 0; i++) step();
      expect(foe.hp).toBeCloseTo(bossHp - p.abilities!.a1.damage);
      expect(foe.buffs.some((b) => b.kind === 'stun')).toBe(true);
      expect(areas(style)[0]).toMatchObject({
        angle: 0,
        origin: p.pos,
        range: p.abilities!.a1.range,
      });
      expect(areas('monkControlContact')).toHaveLength(0);
    },
  );

  it.each([false, true])(
    'shows and applies the grand bonus only against an already controlled target (composed %s)',
    (composed) => {
      const { foe, p, step, areas } = setup(['mo_gk_a1_a']);
      if (composed) p.abilities!.a1 = recompose(decompose(p.abilities!.a1), p.abilities!.a1);
      applyBuff(foe, makeBuff('stun', 1, 1, 'stun'));
      step({ a1: true });
      for (let i = 0; i < 8 && p.castTimer > 0; i++) step();
      expect(foe.hp).toBeCloseTo(bossHp - p.abilities!.a1.damage * 1.35);
      expect(areas('paralyzingBlow')).toHaveLength(1);
      expect(areas('monkControlContact')[0]).toMatchObject({ amplified: true, origin: foe.pos });
    },
  );

  it('lets the Monk move during preparation and aim on the contact tick', () => {
    const { foe, p, step, areas } = setup();
    foe.pos = { x: 620, y: 330 };
    step({ a1: true }, right);
    for (let i = 0; i < 6; i++) step({}, right);
    expect(p.pos.x).toBeGreaterThan(600);
    expect(foe.hp).toBe(bossHp);
    for (let i = 0; i < 3 && p.castTimer > 0; i++) step({}, idle, up);
    expect(areas('monkStrike')[0]?.angle).toBeCloseTo(-Math.PI / 2);
    expect(foe.hp).toBeLessThan(bossHp);
  });

  it('uses Flow on the actual extended contact, including a vertical aim', () => {
    const { foe, step, areas, view } = setup();
    foe.pos = { x: 600, y: 310 };
    foe.facing = Math.PI / 2;
    step({ a2: true }, right, up);
    for (let i = 0; i < 30 && view().monkWind; i++) step();
    expect(areas('monkWindLand')).toHaveLength(1);
    foe.pos.x = view().pos.x;
    const oldHp = foe.hp;
    step({ a1: true }, idle, up);
    expect(areas('monkStrike')[0]).toMatchObject({
      angle: -Math.PI / 2,
      flowUsed: true,
      range: 92,
    });
    expect(foe.hp).toBeLessThan(oldHp);
    expect(view().buffs.some((b) => b.kind === 'flow')).toBe(false);
  });

  it.each([false, true])(
    'shows the real resolved palm radius and contact beat (grand %s)',
    (grand) => {
      const { w, foe, p, step, view, areas } = setup(grand ? ['mo_gk_a3_a', 'mo_palm'] : []);
      if (grand) p.abilities!.a3 = recompose(decompose(p.abilities!.a3), p.abilities!.a3);
      foe.pos.x = grand ? 755 : 730;
      const style = grand ? 'deathTouch' : 'monkBurst';
      const interp = new SnapshotInterpolator();
      interp.push(w.serialize());
      const sample = () =>
        interp.sample(performance.now(), { localPlayerId: p.id, arena: w.arena });
      step({ a3: true });
      const windup = view().monkBurstWindup;
      expect(windup).toMatchObject({
        origin: p.pos,
        radius: p.abilities!.a3.radius,
        pulling: grand,
      });
      interp.push(w.serialize());
      expect(sample()?.players[0].monkBurstWindup).toEqual(windup);
      for (let i = 0; i < 40 && view().monkBurstWindup; i++) {
        expect(foe.hp).toBe(bossHp);
        expect(areas(style)).toHaveLength(0);
        step();
      }
      expect(foe.hp).toBeLessThan(bossHp);
      expect(areas(style)[0]).toMatchObject({ origin: windup?.origin, radius: windup?.radius });
      expect(areas('monkPullContact')[0]?.angle).toBe(grand ? Math.PI : undefined);
      expect(!!foe.shove).toBe(grand);
      expect(foe.buffs.some((b) => b.source === 'freeze')).toBe(grand);
      expect(areas('monkControlContact')).toHaveLength(grand ? 1 : 0);
      interp.push(w.serialize());
      expect(sample()?.players[0].monkBurstWindup).toBeUndefined();
    },
  );

  it('releases a prepared wider burst immediately and keeps resisted control out of the contact cues', () => {
    const { foe, p, step, view, areas } = setup(['mo_palm', 'mo_gk_a3_a']);
    applyBuff(p, makeBuff('flow', 1, 4, 'flow'));
    applyBuff(foe, makeBuff('steadfast', 1, 4, 'steadfast'));
    foe.pos.x = 786;
    step({ a3: true });
    expect(view().monkBurstWindup).toBeUndefined();
    expect(areas('deathTouch')[0]).toMatchObject({ radius: 190, flowUsed: true });
    expect(foe.hp).toBeLessThan(bossHp);
    expect(areas('monkPullContact')).toHaveLength(0);
    expect(areas('monkControlContact')).toHaveLength(0);
  });

  it('uses physical travelling reach on Flowing Water and the detached origin on Silent Death', () => {
    const open = setup(['mo_openhand_g_b', 'mo_gk_a3_a'], ['mo_openhand_ki']);
    open.foe.pos.x = 812;
    open.step({ sub1: true });
    open.step({ a3: true }, right);
    expect(open.view().palmSweep).toMatchObject({ active: true, monkDelivery: 'deathTouch' });
    expect(open.foe.hp).toBe(bossHp);
    let pulled = false;
    for (let i = 0; i < 40 && open.view().palmSweep?.active; i++) {
      open.step();
      pulled ||= open.areas('monkPullContact').length > 0;
    }
    expect(open.foe.hp).toBeLessThan(bossHp);
    expect(pulled).toBe(true);
    expect(open.view().palmSweep?.active).toBe(false);

    const shadow = setup(['mo_shadow_g_b'], ['mo_shadow_strike']);
    applyBuff(shadow.p, makeBuff('flow', 1, 4, 'flow'));
    shadow.step({ a1: true });
    const origin = shadow.view().shadowCommits?.[0]?.origin;
    expect(origin).toBeDefined();
    expect(shadow.areas('monkStrike')).toHaveLength(0);
    for (let i = 0; i < 40 && shadow.view().shadowCommits?.length; i++) shadow.step(undefined, up);
    expect(shadow.areas('monkStrike')[0]).toMatchObject({ origin, remoteRelease: true });
    expect(shadow.foe.hp).toBeLessThan(bossHp);
  });
});

describe('Step of the Wind artwork follows actual movement and grants', () => {
  it.each([false, true])(
    'uses the blocked endpoint and actual Gale duration (composed %s)',
    (composed) => {
      const { w, p, step, areas, view } = setup(composed ? ['mo_wind', 'mo_gk_a2_a'] : []);
      if (composed) p.abilities!.a2 = recompose(decompose(p.abilities!.a2), p.abilities!.a2);
      const obstacle = (w.obstacles[0] = { id: 1001, pos: { x: 600, y: 265 }, radius: 30 });
      p.hp -= 60;
      const origin = { x: p.pos.x, y: p.pos.y - p.moveSpeed * 0.02 };
      step({ a2: true }, up, right);
      expect(areas('monkWindDepart')[0]).toMatchObject({
        angle: -Math.PI / 2,
        origin,
        gale: composed,
      });
      expect(view().monkWind?.angle).toBe(-Math.PI / 2);
      expect(p.hp).toBeCloseTo(p.maxHp - 60 + (p.abilities!.a2.healOnUse ?? 0));
      expect(view().buffs.some((b) => b.kind === 'flow')).toBe(true);
      for (let i = 0; i < 30 && view().monkWind; i++) step();
      expect(p.pos.y).toBeCloseTo(obstacle.pos.y + obstacle.radius + p.radius);
      expect(areas('monkWindLand')[0]).toMatchObject({ origin: p.pos, gale: composed });
      const statuses = () =>
        view()
          .buffs.filter((b) => b.visual === 'galeSpeed' || b.visual === 'galeWard')
          .map((b) => b.visual)
          .sort();
      expect(statuses()).toEqual(composed ? ['galeSpeed', 'galeWard'] : []);
      for (let i = 0; i < 109; i++) step();
      expect(statuses()).toEqual(composed ? ['galeSpeed'] : []);
      for (let i = 0; i < 59; i++) step();
      expect(statuses()).toEqual([]);
    },
  );

  it('tags native Gale on its actual speed buff and retains the graft wind visuals', () => {
    const monk = setup(['mo_gk_a2_a']);
    monk.step({ a2: true });
    expect(monk.view().buffs.find((b) => b.kind === 'moveSpeed')?.visual).toBe('galeSpeed');
    const bard = setup(['hy_windstep'], [], 'bard');
    bard.step({ a3: true });
    expect(bard.areas('monkWindDepart')).toHaveLength(1);
    expect(bard.view().monkWind).toBeDefined();
  });
});

it('separates the tucked glide, low landing, one-handed hit and gathered two-handed burst', () => {
  const fromRelease = (kind: 'strike' | 'burst' | 'land', age: number) =>
    monkPose(0, undefined, undefined, undefined, { kind, angle: -Math.PI / 2, age });
  const loadedStrike = monkPose(0, undefined, undefined, undefined, undefined, 0.9)!;
  expect(loadedStrike.lean).toBeLessThan(-0.45);
  expect(loadedStrike.lead.forward).toBeLessThan(loadedStrike.off.forward);
  const setup = monkPose(0, undefined, 0.99, undefined, undefined)!;
  const strike = fromRelease('strike', 0)!;
  const release = fromRelease('burst', 0)!;
  expect(setup.charge).toBeGreaterThan(0.9);
  expect(setup.lead.spread).toBeLessThan(release.lead.spread * 0.25);
  expect(strike.heading).toBe(-Math.PI / 2);
  expect(strike.lead.forward).toBeGreaterThan(strike.off.forward + 1.9);
  expect(fromRelease('strike', 0.25)!.lead.forward).toBeLessThan(1.05);
  expect(fromRelease('burst', 0.33)).toBeUndefined();
  expect(fromRelease('land', 0)?.crouch).toBeGreaterThan(0.5);
  expect(
    monkPose(0, { angle: -1, progress: 0.5, gale: true }, undefined, undefined, undefined)?.stride,
  ).toBe(1);
  expect(monkPose(0, undefined, undefined, undefined, undefined)).toBeUndefined();
});

it.each([false, true])(
  'draws the resolved cones, burst, timed grants and travel phases (grand %s)',
  (grand) => {
    const g = new Graphics();
    const p = { x: 50, y: 50 };
    drawMonkStrike(g, p, 52, 0, Math.PI / 3, 0, grand, !grand);
    drawMonkStrike(g, p, 52, -Math.PI / 2, Math.PI, 0.25, grand, grand);
    drawMonkWindup(g, p, 10, 52, 0.6, grand);
    drawMonkBurst(g, p, 52, 0, 0.25, grand, grand);
    drawMonkControl(g, p, 18, 0, 0.25, grand);
    drawMonkPull(g, p, { x: 30, y: 50 }, 10, Math.PI, 0.25);
    drawMonkWind(g, p, 10, 0, 0.6, grand);
    drawMonkWind(g, p, 10, 0, 0.6, grand, true);
    drawMonkState(g, p, 10, 0.6, true, grand, grand);
    drawMonkState(g, p, 10, 0.6, false, grand, false);
    const { view, step } = setup(grand ? ['mo_openhand_g_b', 'mo_gk_a1_a'] : ['mo_openhand_g_b'], [
      'mo_openhand_ki',
    ]);
    step({ sub1: true });
    step(grand ? { a1: true } : { a3: true });
    const sweep = view().palmSweep!;
    expect(monkPose(0, undefined, undefined, sweep, undefined)?.lead.forward).toBeGreaterThan(1);
    expect(
      monkPose(1.2, undefined, undefined, { ...sweep, angle: undefined }, undefined)?.heading,
    ).toBe(1.2);
    drawPalmSweep(g, sweep, p, (pos) => pos, 0.5, true);
    drawPalmSweep(
      g,
      { ...sweep, angle: undefined, range: undefined, halfAngle: undefined },
      p,
      (pos) => pos,
      0.5,
      false,
    );
    expect(g.context.instructions.length).toBeGreaterThan(100);
    g.destroy();
  },
);
