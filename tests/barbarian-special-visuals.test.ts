import { describe, expect, it } from 'vitest';
import {
  drawFlurryContact,
  drawFlowMantle,
  drawMomentumSparks,
} from '../src/render/overlays/martialResourceVisual';
import { Graphics } from 'pixi.js';
import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ButtonState, SkillArea } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import { barbarianPose, whirlwindRotation } from '../src/render/rig/math/barbarianMotion';
import {
  drawForceWake,
  drawLeapContact,
  drawRageEmbers,
  drawWhirlwindCut,
  drawWhirlwindWindup,
} from '../src/render/overlays/barbarianVisual';
import { SnapshotInterpolator } from '../src/render/pipeline/interpolate';

function setup(
  upgrades: string[] = [],
  subSkills: string[] = [],
  classId: 'barbarian' | 'mage' = 'barbarian',
) {
  const w = new World({
    seed: 31,
    monsterId: 'lich',
    players: [
      { peerId: 'barbarian', name: 'Barbarian', classId, charUpgrades: upgrades, subSkills },
    ],
  });
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  const p = w.players[0];
  const foe = w.boss!;
  p.pos = { x: 600, y: 400 };
  p.critChance = 0;
  foe.pos = { x: 710, y: 400 };
  foe.moveSpeed = 0;
  foe.decisionTimer = 100;
  foe.hp = foe.maxHp = 10000;
  const step = (buttons?: Partial<ButtonState>) =>
    w.step(
      0.05,
      new Map([
        [
          'barbarian',
          {
            seq: w.tick,
            move: { x: 0, y: 0 },
            aim: { x: 1, y: 0 },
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

describe('Barbarian authored special delivery', () => {
  it.each([false, true])('ties Rage art to the live grants (composed %s)', (composed) => {
    const { w, p, step, view, areas } = setup(['bb_gk_a1_a']);
    if (composed) p.abilities!.a1 = recompose(decompose(p.abilities!.a1), p.abilities!.a1);
    step({ a1: true });
    expect(areas('undyingRage')[0]?.origin).toEqual(p.pos);
    expect(w.events.filter((e) => e.t === 'support').map((e) => e.kind)).toEqual([
      'empower',
      'haste',
    ]);
    const read = () =>
      view().buffs.filter(
        (buff) => buff.visual === 'barbarianRage' || buff.visual === 'undyingRage',
      );
    expect(read().map((buff) => buff.visual)).toContain('undyingRage');
    for (let i = 0; i < 122; i++) step();
    expect(read().map((buff) => buff.visual)).toEqual(['barbarianRage', 'barbarianRage']);
    for (let i = 0; i < 25; i++) step();
    expect(read()).toEqual([]);
  });

  it.each([false, true])('lands damage with the actual touchdown (grand %s)', (grand) => {
    const { p, foe, step, view, areas } = setup(grand ? ['bb_gk_a2_b'] : []);
    foe.pos.x = 960;
    const style = grand ? 'thunderousLeap' : 'barbarianLeap';
    step({ a2: true });
    expect(areas('leapTakeoff')).toHaveLength(1);
    expect(view().barbarianLeap?.progress).toBeGreaterThan(0);
    while (view().barbarianLeap) {
      expect(foe.hp).toBe(10000);
      expect(areas(style)).toHaveLength(0);
      step();
    }
    expect(foe.hp).toBeLessThan(10000);
    expect(areas(style)[0]?.origin).toEqual(p.pos);
    expect(areas(style)[0]?.contacts?.[0]?.angle).toBe(grand ? 0 : undefined);
    expect(Boolean(foe.shove)).toBe(grand);
  });

  it.each([false, true])(
    'spends retained Momentum on Leap while Whirlwind recharges (Forge %s)',
    (forge) => {
      const { p, foe, step, view, areas } = setup();
      if (forge) p.abilities!.a2 = recompose(decompose(p.abilities!.a2), p.abilities!.a2);
      p.cooldowns.a3 = 7;
      foe.pos.x = 960;
      applyBuff(p, makeBuff('momentum', 3, 4, 'martialMomentum'));
      step({ a2: true });
      expect(view().buffs.some((buff) => buff.kind === 'momentum')).toBe(false);
      expect(areas('momentumRelease')[0]?.momentumSpent).toBe(3);
      for (let i = 0; i < 30 && view().barbarianLeap; i++) step();
      expect(areas('barbarianLeap')[0]).toMatchObject({ radius: 150, momentumSpent: 3 });
      expect(foe.hp).toBeCloseTo(10000 - 22 * 1.3);
    },
  );
  it.each([false, true])('matches Whirlwind preparation and impact reach (grand %s)', (grand) => {
    const { p, foe, step, view, areas } = setup(grand ? ['bb_gk_a3_b'] : []);
    const style = grand ? 'cyclonicFury' : 'barbarianWhirlwind';
    if (grand) p.abilities!.a3 = recompose(decompose(p.abilities!.a3), p.abilities!.a3);
    step({ a3: true });
    const windup = view().whirlwindWindup;
    expect(windup?.radius).toBe(p.abilities!.a3.radius);
    while (view().whirlwindWindup) {
      expect(foe.hp).toBe(10000);
      expect(areas(style)).toHaveLength(0);
      step();
    }
    expect(foe.hp).toBeLessThan(10000);
    expect(areas(style)[0]).toMatchObject({ origin: windup?.origin, radius: windup?.radius });
    expect(areas(style)[0]?.contacts?.[0]?.angle).toBe(grand ? Math.PI : undefined);
  });

  it('keeps a steadfast foe out of the rendered pull contacts', () => {
    const { foe, step, view, areas } = setup(['bb_gk_a3_b']);
    foe.buffs.push(makeBuff('steadfast', 1, 3, 'test'));
    step({ a3: true });
    while (view().whirlwindWindup) step();
    expect(foe.hp).toBeLessThan(10000);
    expect(areas('cyclonicFury')[0]?.contacts).toEqual([]);
  });

  it('retains Rage art and both grants on a hybrid recipient', () => {
    const { w, p, step, view, areas } = setup(['hy_warhowl'], [], 'mage');
    step({ a1: true });
    expect(areas('barbarianRage')[0]?.origin).toEqual(p.pos);
    expect(w.events.filter((e) => e.t === 'support').map((e) => e.kind)).toEqual([
      'empower',
      'haste',
    ]);
    expect(
      view()
        .buffs.filter((b) => b.visual === 'barbarianRage')
        .map((b) => b.kind),
    ).toEqual(['damageDealt', 'moveSpeed']);
  });

  it('mirrors Whirlwind preparation and release at the Ancestral Relay station', () => {
    const { w, p, foe, step, view, areas } = setup(
      ['bb_totem_g_b', 'bb_gk_a3_b'],
      ['bb_totem_bear'],
    );
    step({ a1: true });
    p.pos.x = 488;
    foe.pos = { x: 810, y: 420 };
    const interpolation = new SnapshotInterpolator();
    interpolation.push(w.serialize());
    step({ a3: true });
    const live = view().whirlwindWindup;
    expect(live?.origin).toEqual({ x: 780, y: 400 });
    expect(view().ancestralRelay?.authoredWindup).toBe(true);
    interpolation.push(w.serialize());
    const sample = () =>
      interpolation.sample(performance.now(), { localPlayerId: p.id, arena: w.arena });
    expect(sample()?.players[0].whirlwindWindup).toEqual(live);
    while (view().whirlwindWindup) step();
    expect(foe.hp).toBeLessThan(10000);
    expect(areas('cyclonicFury')[0]).toMatchObject({ origin: live?.origin, remoteRelease: true });
    interpolation.push(w.serialize());
    expect(sample()?.players[0].whirlwindWindup).toBeUndefined();
    expect(sample()?.players[0].castTimer).toBe(0);
  });
});

describe('Barbarian motion and material accents', () => {
  it('coils, turns through contact and eases into the idle carry', () => {
    const start = barbarianPose(0, undefined, 0, undefined)!;
    const windup = barbarianPose(0, undefined, 1, undefined)!;
    const release = (age: number) =>
      barbarianPose(0, undefined, undefined, { kind: 'whirlwind', angle: 0, age });
    const at = release(0)!;
    expect(windup.brace).toBeGreaterThan(start.brace);
    expect(Math.sin(windup.weaponAngle)).toBeCloseTo(Math.sin(at.weaponAngle), 1);
    expect(at.weaponAngle).toBe(whirlwindRotation(0));
    expect(release(0.5)?.brace).toBeLessThan(at.brace);
    expect(release(0.52)).toBeUndefined();
    expect(barbarianPose(0, undefined, undefined, undefined)).toBeUndefined();
  });

  it('raises the axe and tucks both feet in flight before absorbing touchdown', () => {
    const t = (progress: number) =>
      barbarianPose(0, { angle: -1.4, progress }, undefined, undefined)!;
    expect(t(-0.05).lift).toBe(0);
    expect(t(0.5).tuck).toBe(1);
    expect(t(0.5).lift).toBeGreaterThan(2);
    expect(t(1.05).weaponAngle).toBeCloseTo(-1.4);
    const stand = (age: number) =>
      barbarianPose(0, undefined, undefined, { kind: 'land', angle: -1.4, age });
    expect(stand(0)?.crouch).toBeGreaterThan(stand(0.2)!.crouch);
    expect(stand(0.32)).toBeUndefined();
  });

  it('raises the free hand and axe during Rage, then returns to carry', () => {
    const shout = (age: number) =>
      barbarianPose(0, undefined, undefined, { kind: 'rage', angle: 0, age });
    expect(shout(0)?.shout).toBe(0);
    expect(shout(0.15)?.shout).toBe(1);
    expect(shout(0.52)).toBeUndefined();
  });

  it.each([false, true])(
    'renders distinct non-empty accents for each phase (grand %s)',
    (grand) => {
      const g = new Graphics();
      const at = { x: 0, y: 0 };
      drawRageEmbers(g, at, 14, 0.05, grand, 1);
      drawWhirlwindWindup(g, at, 70, 0, 0.4, grand);
      drawWhirlwindCut(g, at, 70, 0, 0.06, 0.1, grand);
      drawWhirlwindCut(g, at, 70, 0, 0.3, 0.6, grand);
      drawLeapContact(g, at, 90, 0, 0.1, grand);
      drawForceWake(g, at, 25, Math.PI, 0.12, grand);
      expect(g.context.instructions.length).toBeGreaterThan(40);
      g.destroy();
    },
  );
});

it('refreshes and clears the rendition when a speed grant is replaced', () => {
  const { p, view } = setup();
  const speed = makeBuff('moveSpeed', 1.2, 6, 'selfBuffMove');
  applyBuff(p, speed);
  applyBuff(p, { ...speed, rageVisual: 'barbarianRage' });
  expect(view().buffs[0].visual).toBe('barbarianRage');
  applyBuff(p, { ...speed, rageVisual: undefined });
  expect(view().buffs[0].visual).toBeUndefined();
});

it('draws each held spark, spent sparks, and the distinct Monk resource and strikes', () => {
  const g = new Graphics();
  const at = { x: 0, y: 0 };
  drawMomentumSparks(g, at, 14, 3, 0.4, 0, 1);
  expect(g.context.instructions).toHaveLength(6);
  g.clear();
  drawMomentumSparks(g, at, 14, 2, 0.4, 0.75, 0.5);
  expect(g.context.instructions).toHaveLength(4);
  g.clear();
  drawFlowMantle(g, at, 14, Math.PI / 3, 0.4, 1);
  expect(g.context.instructions).toHaveLength(4);
  drawFlurryContact(g, at, 66, Math.PI / 3, -1, 0.4, 0.65);
  expect(g.context.instructions).toHaveLength(7);
  g.destroy();
});
