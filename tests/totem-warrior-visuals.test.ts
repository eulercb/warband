import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { applyBuff, damagePlayer, makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ButtonState, SkillArea, Vec2 } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import { drawTotemRelease } from '../src/render/overlays/totemVisual';
import { drawDefenseState } from '../src/render/pipeline/defenseVisuals';
import { drawBuffGlows, drawZone } from '../src/render/pipeline/entityView';
import { barbarianPose } from '../src/render/rig/math/barbarianMotion';

const bear = 'bb_totem_bear';
const wolf = 'bb_totem_wolf';
const earth = 'bb_totem_quake';
const mend = 'bb_totem_mend';

function setup(skill: string, upgrades: string[] = [], composed = false) {
  const w = new World({
    seed: 31,
    monsterId: 'lich',
    players: [
      {
        peerId: 'totem',
        name: 'Barbarian',
        classId: 'barbarian',
        subSkills: [skill],
        charUpgrades: upgrades,
      },
      { peerId: 'ally', name: 'Ally', classId: 'mage' },
    ],
  });
  const [p, ally] = w.players;
  const foe = w.boss!;
  w.scene = null;
  w.terrain = [];
  w.obstacles = [];
  p.pos = { x: 600, y: 440 };
  ally.pos = { x: 955, y: 499 };
  foe.pos = { x: 675, y: 440 };
  foe.moveSpeed = 0;
  foe.decisionTimer = 100;
  foe.hp = foe.maxHp = 10000;
  if (composed) {
    const ab = p.subAbilities!.sub1!;
    p.subAbilities!.sub1 = recompose(decompose(ab), ab);
  }
  const step = (buttons?: Partial<ButtonState>, move: Vec2 = { x: 0, y: 0 }) =>
    w.step(
      0.05,
      new Map([
        [
          p.peerId,
          {
            seq: w.tick,
            move,
            aim: { x: 1, y: 0 },
            buttons: { basic: false, a1: false, a2: false, a3: false, revive: false, ...buttons },
          },
        ],
      ]),
    );
  const areas = (style: SkillArea['style']) =>
    w.events.flatMap((e) => (e.t === 'skillArea' && e.area.style === style ? [e.area] : []));
  const view = () => w.serialize().players[0];
  const cast = () => step({ sub1: true });
  return { w, p, ally, foe, step, cast, areas, view };
}

describe('Totem Warrior resolved art', () => {
  it.each([false, true])('shows Bear bracing and each spent charge (grand %s)', (grand) => {
    const { w, p, foe, cast, step, areas, view } = setup(
      bear,
      grand ? [bear + '_g', 'bb_totem_g_a', 'subup_' + bear] : [],
      grand,
    );
    cast();
    expect(areas('totemBear')[0]?.origin).toEqual(p.pos);
    const guard = () => view().buffs.find((b) => b.visual === 'totemGuard');
    expect(guard()?.mult).toBe(2);
    expect(view().buffs).toContainEqual(
      expect.objectContaining({ kind: 'steadfast', visual: 'totemBear' }),
    );
    expect(view().buffs.some((b) => b.visual === 'bearReserve')).toBe(grand);
    damagePlayer(w, p, 8, { x: p.pos.x - 30, y: p.pos.y });
    expect(guard()?.mult).toBe(2);
    expect(areas('totemGuardContact')).toHaveLength(0);
    expect(damagePlayer(w, p, 66, foe.pos)).toBe(0);
    expect(guard()?.mult).toBe(1);
    expect(damagePlayer(w, p, 66, { x: p.pos.x + 35, y: p.pos.y - 20 })).toBe(0);
    expect(guard()).toBeUndefined();
    expect(areas('totemGuardContact').map((area) => area.angle)).toEqual([0, Math.atan2(-20, 35)]);
    expect(view().buffs.some((b) => b.kind === 'counter')).toBe(true);
    step({ basic: true });
    for (let i = 0; i < 16; i++) step();
    expect(foe.hp).toBeLessThan(10000);
    expect(view().buffs.some((b) => b.kind === 'counter')).toBe(false);
  });

  it.each([false, true])(
    'shows Wolf Hunt separately from frontal protection (grand %s)',
    (grand) => {
      const { w, p, foe, cast, step, areas, view } = setup(
        wolf,
        grand ? [wolf + '_g', 'subup_' + wolf] : [],
        grand,
      );
      cast();
      expect(areas('totemWolf')).toHaveLength(1);
      const hunt = () => view().buffs.find((b) => b.visual === 'totemWolf');
      expect(hunt()?.kind).toBe('wolfHunt');
      expect(view().buffs.some((b) => b.visual === 'totemGuard')).toBe(grand);
      if (grand) {
        damagePlayer(w, p, 20, foe.pos);
        expect(areas('totemGuardContact')).toHaveLength(1);
        expect(view().buffs.some((b) => b.visual === 'totemGuard')).toBe(false);
      }
      for (let i = 0; i < 24; i++) step(undefined, { x: -1, y: 0 });
      expect(view().buffs.some((b) => b.kind === 'momentum')).toBe(true);
      for (let i = 0; i < 77; i++) step();
      expect(!!hunt()).toBe(grand);
      for (let i = 0; i < 8; i++) step();
      expect(hunt()).toBeUndefined();
    },
  );

  it.each([false, true])('shows Mend cleanse at full health (grand %s)', (grand) => {
    const { w, p, cast, step, areas, view } = setup(mend, grand ? [mend + '_g'] : [], grand);
    applyBuff(p, makeBuff('moveSpeed', 0.5, 4, 'fixture'));
    cast();
    expect(p.hp).toBe(p.maxHp);
    expect(p.buffs.some((b) => b.source === 'fixture')).toBe(false);
    expect(areas('totemMend')).toHaveLength(1);
    expect(w.events.filter((e) => e.t === 'support').map((e) => e.kind)).toEqual(
      grand ? ['absorb'] : [],
    );
    expect(view().buffs.some((b) => b.visual === 'totemMend')).toBe(true);
    for (let i = 0; i < 41; i++) step();
    expect(view().buffs.some((b) => b.visual === 'totemMend')).toBe(false);
    expect(view().buffs.some((b) => b.visual === 'spiritReserve')).toBe(grand);
    for (let i = 0; i < 42; i++) step();
    expect(view().buffs.some((b) => b.visual === 'spiritReserve')).toBe(false);
  });

  it.each([false, true])(
    'matches Earth placement, first pulse and territory (grand %s)',
    (grand) => {
      const upgrades = grand ? [earth + '_g', 'subup_' + earth] : [];
      const { w, p, foe, ally, cast, step, view } = setup(earth, upgrades, grand);
      foe.pos = { x: 990, y: 435 };
      cast();
      const field = () => w.serialize().groundZones[0];
      const ward = () => w.serialize().players[1].buffs.find((b) => b.visual === 'fieldProtection');
      const armed = field();
      expect(armed).toMatchObject({
        natureArt: 'earthTotem',
        armFrom: p.pos,
        radius: p.subAbilities!.sub1!.radius,
        supportKinds: grand ? ['protect', 'haste'] : [],
      });
      expect(armed.armRemaining).toBeGreaterThan(0);
      expect(ward()).toBeUndefined();
      for (let i = 0; i < 24 && foe.hp === 10000; i++) {
        expect(ward()).toBeUndefined();
        step();
      }
      expect(foe.hp).toBeLessThan(10000);
      expect(foe.buffs.some((b) => b.mult === 0.5)).toBe(true);
      expect(!!ward()).toBe(grand);
      expect(view().buffs.some((b) => b.visual === 'fieldProtection')).toBe(false);
      ally.pos = { x: 600, y: 270 };
      for (let i = 0; i < 16; i++) step();
      expect(ward()).toBeUndefined();
    },
  );

  it('shows Great Spirit through actual Rage guard and relay Shelter on the remote ally', () => {
    const great = setup(wolf, ['bb_totem_g_a']);
    great.step({ a1: true });
    expect(great.view().buffs.find((b) => b.visual === 'totemGuard')?.mult).toBe(1);
    damagePlayer(great.w, great.p, 25, great.foe.pos);
    expect(great.areas('totemGuardContact')).toHaveLength(1);

    const relay = setup(earth, ['bb_totem_g_b', earth + '_g']);
    relay.step({ a1: true });
    expect(relay.view().ancestralRelay?.station).toEqual({ x: 780, y: 440 });
    applyBuff(relay.p, makeBuff('momentum', 2, 6, 'martialMomentum'));
    relay.cast();
    const placed = relay.w.serialize().groundZones[0];
    expect(placed.radius).toBe(relay.p.subAbilities!.sub1!.radius! + 20);
    expect(relay.areas('spiritShelter')[0]).toMatchObject({ origin: placed.pos, radius: 180 });
    expect(relay.w.events).toContainEqual(
      expect.objectContaining({
        t: 'support',
        kind: 'absorb',
        from: placed.pos,
        targetId: relay.ally.id,
      }),
    );
    expect(relay.w.serialize().players[1].buffs).toContainEqual(
      expect.objectContaining({ kind: 'absorption', visual: 'spiritShelter' }),
    );
    expect(relay.view().buffs.some((b) => b.visual === 'spiritShelter')).toBe(false);
  });
});

it('draws the resolved Totem phases and distinct body gestures through Pixi', () => {
  const g = new Graphics();
  const at = { x: 220, y: 160 };
  for (const style of ['totemBear', 'totemWolf', 'totemMend', 'totemEarth'] as const) {
    expect(
      barbarianPose(0, undefined, undefined, { kind: style, age: 0.1, angle: 0 }),
    ).toBeDefined();
    expect(
      barbarianPose(1.5, undefined, undefined, { kind: style, age: 0.53, angle: 1.5 }),
    ).toBeUndefined();
  }
  for (const style of [
    'totemBear',
    'totemWolf',
    'totemMend',
    'totemGuardContact',
    'spiritShelter',
  ] as const) {
    g.clear();
    expect(drawTotemRelease(g, at, 36, Math.PI / 2, 0.18, style)).toBe(true);
    expect(g.context.instructions.length).toBeGreaterThan(0);
  }
  expect(drawTotemRelease(g, at, 36, 0, 0.18, undefined)).toBe(false);
  for (const skill of [bear, wolf, mend, earth]) {
    const { w, cast, step, view } = setup(skill, [skill + '_g']);
    cast();
    const player = view();
    drawDefenseState(g, player, at.x, at.y, 18, 0.24);
    drawBuffGlows(g, at.x, at.y, 18, player.buffs, 0.24);
    if (skill === earth) {
      drawZone(g, w.serialize().groundZones[0], at, 0.68);
      for (let i = 0; i < 20; i++) step();
      drawZone(g, w.serialize().groundZones[0], at, 0.68);
    }
  }
  expect(g.context.instructions.length).toBeGreaterThan(20);
  const { w, cast, step } = setup(earth);
  cast();
  const arming = w.serialize().groundZones[0];
  g.clear();
  drawZone(g, { ...arming, armFrom: undefined, armTotal: undefined }, at, 0.68);
  const markerCount = g.context.instructions.length;
  for (let i = 0; i < 15; i++) step();
  const active = w.serialize().groundZones[0];
  g.clear();
  drawZone(g, { ...active, armRemaining: undefined, supportKinds: undefined }, at, 0.68);
  expect(g.context.instructions.length).toBeGreaterThan(markerCount);
  g.destroy();
});
