import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { applyBuff, damagePlayer, makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ButtonState, SkillArea } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import { drawShadowCloud, drawShadowDart } from '../src/render/overlays/monkSubclassVisuals';
import { drawShadowCommit } from '../src/render/pipeline/shadowCommitVisuals';

const idle = { x: 0, y: 0 };
const right = { x: 1, y: 0 };

function setup(skill: string, upgrades: string[] = []) {
  const w = new World({
    seed: 31,
    monsterId: 'lich',
    players: [
      { peerId: 'monk', name: 'Monk', classId: 'monk', subSkills: [skill], charUpgrades: upgrades },
      { peerId: 'ally', name: 'Ranger', classId: 'ranger' },
    ],
  });
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  const [p, ally] = w.players;
  const foe = w.boss!;
  p.pos = { x: 600, y: 400 };
  p.aim = right;
  p.critChance = 0;
  ally.pos = { x: 750, y: 425 };
  foe.pos = { x: 652, y: 400 };
  foe.facing = Math.PI;
  foe.hp = foe.maxHp = 10000;
  foe.moveSpeed = 0;
  foe.decisionTimer = 1000;
  const step = (buttons: Partial<ButtonState> = {}) =>
    w.step(
      0.02,
      new Map([
        [
          p.peerId,
          {
            seq: w.tick,
            aim: right,
            move: idle,
            buttons: { basic: false, a1: false, a2: false, a3: false, revive: false, ...buttons },
          },
        ],
      ]),
    );
  const view = () => w.serialize().players[0];
  const areas = (style: SkillArea['style']) =>
    w.events.flatMap((e) => (e.t === 'skillArea' && e.area.style === style ? [e.area] : []));
  const compose = () => {
    const ab = p.subAbilities!.sub1!;
    p.subAbilities!.sub1 = recompose(decompose(ab), ab);
  };
  return { w, p, ally, foe, step, view, areas, compose };
}

it.each([false, true])(
  'shows each Barrage hand on contact and Parting only on final displacement (grand %s)',
  (grand) => {
    const { foe, step, areas, compose } = setup(
      'mo_openhand_flurry',
      grand ? ['mo_openhand_flurry_g'] : [],
    );
    if (grand) compose();
    const hits: number[] = [];
    step({ sub1: true });
    for (let i = 0; i < 17; i++) {
      const hit = areas('monkPalm')[0];
      if (hit) {
        expect(hit.barrage).toBe(true);
        hits.push(hit.daggerHand!);
        if (hits.length < 3) expect(foe.shove).toBeFalsy();
        else expect(areas('partingBarrage')).toHaveLength(grand ? 1 : 0);
      }
      step();
    }
    expect(hits).toEqual([0, 1, 0]);
    expect(foe.hp).toBeLessThan(10000);
    expect(!!foe.shove).toBe(grand);
  },
);

it.each([false, true])(
  'marks the Wave Palm footprint and only its actual push or pull (grand %s)',
  (grand) => {
    const { p, foe, step, areas, view } = setup(
      'mo_openhand_wave',
      grand ? ['mo_openhand_wave_g'] : [],
    );
    applyBuff(p, makeBuff('flow', 1, 4, 'flow'));
    step({ sub1: true });
    expect(areas(grand ? 'returningTide' : 'wavePalm')[0]).toMatchObject({
      flowUsed: true,
      range: 200,
    });
    expect(areas(grand ? 'palmPull' : 'palmPush')).toHaveLength(1);
    expect(Math.sign(foe.shove!.vx)).toBe(grand ? -1 : 1);
    expect(view().buffs.some((b) => b.visual === 'flowguard')).toBe(true);
  },
);

it('shows the travelling Returning Tide body and the first actual Wind Step recipient', () => {
  const surge = setup('mo_openhand_wave', ['mo_openhand_wave_g', 'mo_openhand_g_b']);
  applyBuff(surge.p, makeBuff('flow', 1, 4, 'flow'));
  surge.step({ sub1: true });
  expect(surge.view().palmSweep).toMatchObject({ active: true, monkDelivery: 'returningTide' });
  expect(surge.areas('returningTide')).toHaveLength(0);
  expect(surge.areas('palmPull')).toHaveLength(1);

  const wind = setup('mo_openhand_wind', ['mo_openhand_wind_g']);
  wind.compose();
  wind.foe.pos = { x: 500, y: 550 };
  wind.ally.pos = { x: 720, y: 405 };
  applyBuff(wind.ally, makeBuff('moveSpeed', 0.5, 4, 'slow'));
  wind.step({ sub1: true });
  expect(wind.view().monkWind).toMatchObject({ crossing: true });
  expect(wind.view().buffs.some((b) => b.visual === 'shelteredCrossing')).toBe(true);
  expect(wind.w.serialize().players[1].buffs.some((b) => b.visual === 'crossingWard')).toBe(false);
  for (let i = 0; i < 30 && wind.view().monkWind; i++) wind.step();
  const crossed = wind.w.serialize().players[1];
  expect(crossed.buffs).toContainEqual(expect.objectContaining({ visual: 'crossingWard' }));
  expect(crossed.buffs.some((b) => b.kind === 'moveSpeed' && b.mult < 1)).toBe(false);
  expect(wind.areas('monkWindLand')[0]).toMatchObject({ origin: wind.p.pos, crossing: true });
});

it('centers Wholeness at full health and follows the actual Whole in Spirit absorption', () => {
  const { p, step, areas, view } = setup('mo_openhand_ki', ['mo_openhand_ki_g', 'mo_openhand_g_a']);
  step({ sub1: true });
  expect(areas('wholeness')).toHaveLength(1);
  expect(areas('wholeInSpirit')).toHaveLength(1);
  expect(p.hp).toBe(p.maxHp);
  expect(view().buffs).toContainEqual(expect.objectContaining({ kind: 'flow', remaining: 6 }));
  expect(view().buffs).toContainEqual(expect.objectContaining({ visual: 'wholeInSpirit' }));
  for (let i = 0; i < 210; i++) step();
  expect(view().buffs.some((b) => b.visual === 'wholeInSpirit')).toBe(false);
});

it.each([false, true])(
  'shows the Dart through travel and reports the actual collision (grand %s)',
  (grand) => {
    const { w, p, foe, step, areas, compose } = setup(
      'mo_shadow_dart',
      grand ? ['mo_shadow_dart_g'] : [],
    );
    if (grand) compose();
    foe.pos.x = 745;
    applyBuff(p, makeBuff('flow', 1, 4, 'flow'));
    step({ sub1: true });
    const projectile = w.serialize().projectiles[0];
    expect(projectile.presentation).toBe(grand ? 'splinteringDart' : 'shadowDart');
    const g = new Graphics();
    drawShadowDart(g, projectile, { x: 50, y: 60 }, 0.6);
    expect(g.context.instructions).toHaveLength(grand ? 30 : 10);
    g.destroy();
    for (let i = 0; i < 40 && foe.hp === foe.maxHp; i++) step();
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(areas(grand ? 'shadowSplinters' : 'shadowDartContact')).toHaveLength(1);
    expect(foe.buffs.some((b) => b.kind === 'stun')).toBe(true);
  },
);

it.each([false, true])(
  'projects actual Guarded Arrival, counter contact and Shadow Rhythm through Forge=%s',
  (composed) => {
    const { w, p, foe, step, view, areas, compose } = setup('mo_shadow_step', [
      'mo_shadow_step_g',
      'mo_shadow_g_a',
    ]);
    if (composed) compose();
    step({ sub1: true });
    expect(w.events.find((e) => e.t === 'blink')).toMatchObject({
      presentation: 'shadow',
      to: p.pos,
    });
    expect(view().buffs).toContainEqual(expect.objectContaining({ visual: 'shadowGuard' }));
    expect(view().buffs).toContainEqual(expect.objectContaining({ visual: 'shadowPrecision' }));
    for (let i = 0; i < 24; i++) step();
    foe.pos = { x: p.pos.x + 60, y: p.pos.y };
    damagePlayer(w, p, 30, foe.pos);
    expect(view().buffs.some((b) => b.visual === 'shadowGuard')).toBe(false);
    expect(view().buffs.some((b) => b.visual === 'shadowCounter')).toBe(true);
    expect(areas('monkGuardContact')).toHaveLength(1);
    const cooldown = p.cooldowns.sub1!;
    step({ a1: true });
    expect(areas('shadowRhythm')).toHaveLength(1);
    expect(p.cooldowns.sub1).toBeCloseTo(cooldown - 0.02);
    expect(view().buffs.some((b) => b.visual === 'shadowRhythm')).toBe(true);
    expect(w.events.some((e) => e.t === 'hit' && e.shadowContact && e.targetId === foe.id)).toBe(
      true,
    );
    expect(view().buffs.some((b) => b.visual === 'shadowPrecision')).toBe(false);
  },
);

it('shows the armed Flow cloud, then follows the actual first hit before detaching', () => {
  const { w, p, foe, step, compose } = setup('mo_shadow_cloud', ['mo_shadow_cloud_g']);
  compose();
  applyBuff(p, makeBuff('flow', 1, 4, 'flow'));
  step({ sub1: true });
  const zone = () => w.serialize().groundZones[0];
  expect(zone()).toMatchObject({ shadowCloud: { creeping: true, flow: true } });
  expect(zone().armRemaining).toBeGreaterThan(0);
  expect(zone().followsTarget).toBeUndefined();
  const g = new Graphics();
  drawShadowCloud(g, { ...zone(), shadowCloud: undefined }, { x: 180, y: 60 }, 0.6, 0.1);
  expect(g.context.instructions).toHaveLength(0);
  drawShadowCloud(g, zone(), { x: 180, y: 60 }, 0.6, 0.1);
  expect(g.context.instructions.length).toBeGreaterThan(10);
  foe.pos = { ...zone().pos };
  for (let i = 0; i < 70 && !zone().followsTarget; i++) step();
  expect(foe.hp).toBeLessThan(foe.maxHp);
  expect(zone().followsTarget).toBe(true);
  foe.pos.y += 30;
  step();
  expect(zone().pos).toEqual(foe.pos);
  drawShadowCloud(g, zone(), { x: 180, y: 60 }, 0.6, 0.27);
  expect(g.context.instructions.length).toBeGreaterThan(45);
  for (let i = 0; i < 150; i++) step();
  expect(zone().followsTarget).toBeUndefined();
  g.clear();
  drawShadowCloud(g, zone(), { x: 180, y: 60 }, 0.6, 0.48);
  expect(g.context.instructions.length).toBeGreaterThan(45);
  g.destroy();
});

it('keeps a base Cloud fixed and shows Shadow Incarnate preparation on its caster', () => {
  const { w, foe, step, view, areas } = setup('mo_shadow_cloud', ['mo_shadow_g_a']);
  step({ sub1: true });
  const zone = () => w.serialize().groundZones[0];
  expect(areas('shadowPrecision')).toHaveLength(1);
  expect(view().buffs.some((b) => b.visual === 'shadowPrecision')).toBe(true);
  expect(zone().shadowCloud).toEqual({ creeping: false, flow: false });
  foe.pos = { ...zone().pos };
  for (let i = 0; i < 70 && foe.hp === foe.maxHp; i++) step();
  expect(foe.hp).toBeLessThan(foe.maxHp);
  expect(zone().followsTarget).toBeUndefined();
  const g = new Graphics();
  drawShadowCloud(g, zone(), { x: 180, y: 60 }, 0.6, 0.27);
  drawShadowCloud(g, { ...zone(), remaining: 0.1 }, { x: 180, y: 60 }, 0.6, 0.75);
  expect(g.context.instructions.length).toBeGreaterThan(40);
  g.destroy();
});

it('holds Silent Death at the departure, then shows Grand Ambush and effective leech at release', () => {
  const { w, p, foe, step, view, areas } = setup('mo_shadow_strike', [
    'mo_shadow_strike_g',
    'mo_shadow_g_b',
  ]);
  p.hp -= 30;
  const health = p.hp;
  step({ sub1: true });
  const shadow = view().shadowCommits![0];
  const g = new Graphics();
  drawShadowCommit(g, shadow, (pos) => pos, 0.6, true);
  drawShadowCommit(
    g,
    { ...shadow, kind: 'pbaoe', remaining: shadow.duration / 2 },
    (pos) => pos,
    0.45,
    false,
  );
  expect(g.context.instructions.length).toBeGreaterThan(12);
  g.destroy();
  p.pos.y += 60;
  for (let i = 0; i < 32 && view().shadowCommits?.length; i++) {
    expect(foe.hp).toBe(10000);
    step();
  }
  expect(foe.hp).toBeLessThan(10000);
  expect(p.hp).toBeGreaterThan(health);
  expect(areas('unerringAmbush')[0]).toMatchObject({
    origin: shadow.origin,
    remoteRelease: true,
    range: 75,
  });
  expect(areas('shadowLeech')[0].origin).toEqual(p.pos);
  expect(w.serialize().players[0].shadowCommits).toBeUndefined();
});
