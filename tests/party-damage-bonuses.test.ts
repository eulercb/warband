import { describe, expect, it } from 'vitest';
import { World } from '../src/engine/world/world';
import {
  applyBuff,
  damageAdd,
  damageBoss,
  damagePlayer,
  makeBuff,
} from '../src/engine/combat/combat';
import { resolvePlayerAbility, spawnZone } from '../src/engine/combat/abilities';
import { stackDamageBonuses } from '../src/engine/combat/damageBonuses';
import { decompose, recompose } from '../src/engine/content/forge';
import type { Add } from '../src/engine/core/types';

const zero = { x: 0, y: 0 };
const setup = () => {
  const world = new World({
    seed: 31,
    monsterId: 'troll',
    players: [
      {
        peerId: 'a',
        name: 'Paladin',
        classId: 'paladin',
        subSkills: ['pa_devotion_bless'],
        charUpgrades: ['pa_gk_basic_a', 'pa_gk_a2_a', 'pa_devotion_bless_g', 'pa_devotion_g_a'],
      },
      { peerId: 'b', name: 'Cleric', classId: 'cleric' },
      { peerId: 'c', name: 'Other Cleric', classId: 'cleric' },
    ],
  });
  world.scene = null;
  const [paladin, cleric, other] = world.players;
  paladin.pos = { x: 500, y: 400 };
  cleric.pos = { x: 490, y: 400 };
  other.pos = { x: 480, y: 400 };
  paladin.aim = { x: 1, y: 0 };
  paladin.critChance = 0;
  const boss = world.boss!;
  boss.pos = { x: 550, y: 400 };
  boss.hp = boss.maxHp = 10000;
  return { world, paladin, cleric, other, boss };
};

describe('party damage bonuses', () => {
  it('uses every independent bonus independent of arrival order', () => {
    expect(stackDamageBonuses([1.25, 1.3, 1.25, 1.3])).toBeCloseTo(1.54375);
    expect(stackDamageBonuses([1.3, 1.25, 1.3, 1.25])).toBeCloseTo(1.54375);
    expect(stackDamageBonuses(Array<number>(30).fill(1.3))).toBeLessThan(1.6);
  });

  it('combines Radiant Riposte, Blessed Hands, Blessed Reprisal and Covenant in play', () => {
    const { world, paladin, boss } = setup();
    resolvePlayerAbility(world, paladin, 'basic', zero);
    resolvePlayerAbility(world, paladin, 'a3', zero);
    damagePlayer(world, paladin, 20, boss.pos);
    paladin.hp = 40;
    resolvePlayerAbility(world, paladin, 'sub1', zero);
    paladin.hp = 40;
    resolvePlayerAbility(world, paladin, 'a2', zero);
    const before = boss.hp;
    resolvePlayerAbility(world, paladin, 'basic', zero);
    expect(before - boss.hp).toBeCloseTo(paladin.abilities!.basic.damage * 1.54375);
    expect(
      paladin.buffs.some((b) => b.kind === 'rescueStrike' || b.kind === 'covenantCounter'),
    ).toBe(false);
    expect(paladin.buffs.some((b) => b.kind === 'damageDealt')).toBe(true);
  });

  it.each([false, true])(
    'Cleric casts refresh their own grant and both count, Forge=%s',
    (forge) => {
      const { world, paladin, cleric, other, boss } = setup();
      paladin.hp = 80;
      for (const caster of [cleric, other, cleric]) {
        const bless = caster.abilities!.a3;
        const ab = forge ? recompose(decompose(bless), bless) : bless;
        resolvePlayerAbility(world, caster, 'a3', zero, ab);
      }
      const timed = paladin.buffs.filter((b) => b.kind === 'damageDealt');
      expect(timed).toHaveLength(2);
      expect(new Set(timed.map((b) => b.damageOrigin)).size).toBe(2);
      const expected = stackDamageBonuses(timed.map((b) => b.mult));
      expect(damageBoss(world, paladin, boss, 100, { direct: true })).toBeCloseTo(100 * expected);
    },
  );

  it('keeps independent rescues and eligibility in the add path', () => {
    const { world, paladin, cleric, other } = setup();
    for (const caster of [cleric, other, cleric]) {
      paladin.hp = 25;
      const ab = { ...paladin.abilities!.a2, rescueStrike: { mult: 1.25, duration: 6 } };
      resolvePlayerAbility(world, caster, 'a2', zero, ab);
    }
    const add: Add = {
      id: world.allocId(),
      pos: { x: 540, y: 400 },
      hp: 500,
      maxHp: 500,
      radius: 10,
      moveSpeed: 0,
      targetId: null,
      attackCd: 0,
      buffs: [],
    };
    applyBuff(paladin, makeBuff('damageDealt', 1.2, 4, 'testTimed'));
    expect(damageAdd(world, paladin, add, 20)).toBeCloseTo(24);
    expect(damageAdd(world, paladin, add, 20, { direct: true, borrowed: true })).toBe(20);
    expect(paladin.buffs.filter((b) => b.kind === 'rescueStrike')).toHaveLength(2);
    expect(damageAdd(world, paladin, add, 20, { direct: true })).toBeCloseTo(28.5);
    expect(paladin.buffs.filter((b) => b.kind === 'rescueStrike')).toHaveLength(0);
  });
});

it('lets separate challenge casts prepare counters without banking repeated casts of either slot', () => {
  const { world, paladin, boss } = setup();
  const roar = { ...paladin.abilities!.a3, warCry: { radius: 180, duration: 4 } };
  paladin.buffs = [];
  for (const slot of ['a3', 'a1', 'a3'] as const) {
    resolvePlayerAbility(world, paladin, slot, zero, { ...roar, slot });
  }
  boss.decisionTimer = 1000;
  world.step(0.05, new Map());
  expect(paladin.buffs.filter((b) => b.kind === 'challengeReady')).toHaveLength(2);
  resolvePlayerAbility(world, paladin, 'basic', zero, {
    ...paladin.abilities!.basic,
    parryOnHit: undefined,
  });
  expect(paladin.buffs.filter((b) => b.kind === 'counter')).toHaveLength(2);
  const before = boss.hp;
  resolvePlayerAbility(world, paladin, 'basic', zero);
  expect(before - boss.hp).toBeCloseTo(paladin.abilities!.basic.damage * 1.45);
});

it('keeps separately owned field buffs and refreshes repeated ticks', () => {
  const { world, paladin, cleric, other, boss } = setup();
  world.obstacles = [];
  world.terrain = [];
  boss.decisionTimer = 1000;
  for (const owner of [cleric, other]) {
    spawnZone(world, {
      kind: 'sanctuary',
      side: 'player',
      ownerId: owner.id,
      pos: { ...paladin.pos },
      radius: 100,
      damagePerTick: 0,
      healPerTick: 0,
      duration: 4,
      allyBuff: { dmgMult: 1.2, duration: 2 },
    });
  }
  for (let i = 0; i < 25; i++) world.step(0.05, new Map());
  expect(paladin.buffs.filter((b) => b.source === 'zoneAllyDmg')).toHaveLength(2);
  expect(damageBoss(world, paladin, boss, 100, { direct: true })).toBeCloseTo(130);
});

it('still converts a saved challenge with no cast identity into a counter', () => {
  const { world, paladin } = setup();
  applyBuff(paladin, makeBuff('challengeReady', 1.3, 4, 'challengeReady:paladin'));
  resolvePlayerAbility(world, paladin, 'basic', zero, {
    ...paladin.abilities!.basic,
    parryOnHit: undefined,
  });
  expect(paladin.buffs.find((b) => b.kind === 'counter')?.mult).toBe(1.3);
});
