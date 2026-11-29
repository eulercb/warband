import { MOON_CLAW_DELAY, resolveMoonClaws } from '../src/engine/combat/moonForm';
import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/engine/world/world';
import { advanceMeleeSequences, resolvePlayerAbility } from '../src/engine/combat/abilities';
import {
  applyBuff,
  BOSS_INVULN_SOURCE,
  cleanseControl,
  makeBuff,
} from '../src/engine/combat/combat';
import { absorptionAmount } from '../src/engine/combat/absorption';
import { commandCompanion, updateCompanions } from '../src/engine/combat/companions';
import { decompose, recompose, setForgeSeed, synthesizeAbility } from '../src/engine/content/forge';
import { effectiveRecharge } from '../src/engine/content/abilityLimits';
import { getSubSkill, subclassesFor } from '../src/engine/content/subclasses';
import {
  applySubSkillUpgrades,
  CHAR_UPGRADES_BY_CLASS,
  GRAND_BY_CLASS,
  SKILL_GRANDS,
  SUBCLASS_GRANDS,
  PILOT_SUB_SKILL_GRANDS,
  previewSubAbility,
} from '../src/engine/content/charUpgrades';
import {
  grandCategory,
  grandSlot,
  normalizeGrandLoadout,
} from '../src/engine/content/grandSelections';
import type { ClassId, AbilitySlot } from '../src/engine/core/types';

const zero = { x: 0, y: 0 };
afterEach(() => setForgeSeed(null));
function setup(classId: ClassId, history: string[] = [], subSkills: string[] = []) {
  const w = new World({
    monsterId: 'lich',
    seed: 31,
    players: [{ peerId: 'a', name: 'A', classId, charUpgrades: history, subSkills }],
  });
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  const p = w.players[0];
  p.pos = { x: 600, y: 400 };
  p.aim = { x: 1, y: 0 };
  p.critChance = 0;
  w.boss!.pos = { x: 640, y: 400 };
  w.boss!.hp = w.boss!.maxHp = 10000;
  return { w, p };
}

describe('Ranger/Druid authored builds', () => {
  it('resolves compatible grand builds through actual Forge deliveries, all first picks and ordinary/Haste caps', () => {
    for (const seed of [7, 29]) {
      setForgeSeed(seed);
      for (const classId of ['ranger', 'druid'] as const) {
        const native = SKILL_GRANDS.filter((d) => d.classId === classId);
        for (const sub of subclassesFor(classId))
          for (const [index, first] of sub.skills.entries())
            for (const identity of SUBCLASS_GRANDS.filter((d) => d.subclassId === sub.id)) {
              const selected = [
                native[index % 4].id,
                native[(index + 1) % 4].id,
                `${first.id}_g`,
                identity.id,
              ];
              const context = { classes: [classId], history: selected, subSkills: [first.id] };
              const loadout = normalizeGrandLoadout(
                { version: 1, classes: { [classId]: { bank: selected, equipped: selected } } },
                context,
              );
              const w = new World({
                monsterId: 'lich',
                seed: 31,
                players: [
                  {
                    peerId: 'a',
                    name: 'Forged',
                    classId,
                    subSkills: [first.id],
                    grandLoadout: loadout,
                    charUpgrades: [
                      ...selected,
                      ...CHAR_UPGRADES_BY_CLASS[classId].flatMap((d) =>
                        Array<string>(5).fill(d.id),
                      ),
                      ...Array<string>(5).fill(`subup_${first.id}`),
                    ],
                    upgrades: Array<'haste'>(5).fill('haste'),
                  },
                ],
              });
              const p = w.players[0];
              expect(p.grandLoadout!.classes[classId]!.bank).toHaveLength(4);
              expect(p.grandLoadout!.classes[classId]!.equipped).toEqual(
                loadout.classes[classId]!.equipped,
              );
              for (const ab of [...Object.values(p.abilities!), p.subAbilities!.sub1!]) {
                expect(JSON.stringify(ab), `${seed}/${first.id}/${identity.id}`).not.toContain(
                  'null',
                );
                if (ab.slot !== 'basic')
                  expect(effectiveRecharge(ab, p.cooldownMult, p.castMult)).toBeGreaterThanOrEqual(
                    4,
                  );
                if (ab.kind === 'dash' || ab.kind === 'blink')
                  expect(ab.range).toBeLessThanOrEqual(420);
              }
            }
      }
    }
  });

  it('preserves individual Honed leech without an unrelated identity rider', () => {
    for (const identity of [false, true]) {
      const { p } = setup(
        'ranger',
        [
          ...(identity ? ['rg_beastmaster_g_b'] : []),
          ...Array<string>(5).fill('subup_rg_beast_bite'),
        ],
        ['rg_beast_bite'],
      );
      expect(p.subAbilities!.sub1!.lifestealFrac).toBeCloseTo(0.3);
    }
    for (const [classId, skill] of [
      ['ranger', 'rg_beast_bite'],
      ['monk', 'mo_shadow_strike'],
    ] as const) {
      const { p } = setup(classId, [], [skill]);
      p.subAbilities!.sub1!.lifestealFrac = 0.7;
      applySubSkillUpgrades(p, [`subup_${skill}`]);
      expect(p.subAbilities!.sub1!.lifestealFrac).toBe(0.7);
    }
  });

  it('uses the generic Honed fallback for a real synthesized same-kind healing field without native hooks', () => {
    const skill = 'rg_hunter_stand';
    const { p } = setup('ranger', [], [skill]);
    const fused = synthesizeAbility(7, 'nature-recovery', 'a2', [
      {
        classId: 'druid',
        className: 'Druid',
        name: 'Recovery Field',
        slot: 'a2',
        def: {
          name: 'Recovery Field',
          kind: 'groundZone',
          damage: 0,
          cooldown: 12,
          range: 200,
          radius: 100,
          zoneDuration: 3,
          zoneTickHeal: 10,
          zoneKind: 'sanctuary',
        },
      },
    ]).def;
    expect(fused.kind).toBe('groundZone');
    expect(fused.zoneTickDamage).toBeFalsy();
    const before = fused.zoneTickHeal!;
    p.subAbilities!.sub1 = { ...fused, slot: 'sub1' };
    applySubSkillUpgrades(p, [`subup_${skill}`]);
    expect(p.subAbilities!.sub1.zoneTickHeal).toBeGreaterThan(before);
    expect(p.subAbilities!.sub1.zoneAllyMoveMult).toBeUndefined();
    expect(p.subAbilities!.sub1.zoneTickDamage).toBeFalsy();
  });

  it.each([false, true])(
    'Wild Bloom protects at full HP and Gust has a real aimed front, composed=%s',
    (composed) => {
      const { w, p } = setup('druid', ['dr_gk_a2_a', 'dr_land_wind_g'], ['dr_land_wind']);
      for (const slot of ['a2'] as const)
        if (composed)
          p.abilities![slot] = recompose(decompose(p.abilities![slot]), p.abilities![slot]);
      if (composed)
        p.subAbilities!.sub1 = recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!);
      resolvePlayerAbility(w, p, 'a2', zero);
      expect(p.hp).toBe(p.maxHp);
      expect(absorptionAmount(p.buffs)).toBe(35);
      w.spawnAddWave({ x: 540, y: 400 }, 1, { minR: 0, maxR: 0 });
      const rear = w.adds.at(-1)!;
      const hp = rear.hp;
      resolvePlayerAbility(w, p, 'sub1', zero);
      expect(w.boss!.hp).toBeLessThan(10000);
      expect(w.boss!.buffs.some((b) => b.kind === 'stun' && b.source === 'freeze')).toBe(true);
      expect(w.boss!.shove!.vx).toBeGreaterThan(0);
      expect(rear.hp).toBe(hp);
    },
  );

  it.each(['ranger', 'druid'] as const)(
    '%s has four native, eight bound-skill and four identity choices with useful first picks',
    (classId) => {
      const native = [
        ...(GRAND_BY_CLASS[classId] ?? []),
        ...SKILL_GRANDS.filter((d) => d.classId === classId),
      ];
      const identities = SUBCLASS_GRANDS.filter((d) => d.classId === classId);
      const skills = PILOT_SUB_SKILL_GRANDS.filter((d) => d.classId === classId);
      expect(native).toHaveLength(4);
      expect(new Set(native.map((d) => grandSlot(d.id))).size).toBe(4);
      expect(identities).toHaveLength(4);
      expect(skills).toHaveLength(8);
      for (const sub of subclassesFor(classId))
        for (const first of sub.skills) {
          const baseline = setup(classId, [], [first.id]).p;
          for (const identity of identities.filter((d) => d.subclassId === sub.id)) {
            const changed = setup(classId, [identity.id], [first.id]).p;
            if (identity.id === 'rg_beastmaster_g_b') {
              expect(changed.subclassPassiveId).toBe('beast_pack_bond');
              expect(changed.charUpgradeIds).toContain(identity.id);
            } else
              expect(changed.abilities, `${identity.id}/${first.id}`).not.toEqual(
                baseline.abilities,
              );
          }
        }
      for (const grand of skills) {
        expect(grandCategory(grand.id)).toBe('skill');
        const skill = grand.subSkillId!;
        expect(previewSubAbility(skill, [grand.id]), grand.id).not.toEqual(
          previewSubAbility(skill, []),
        );
      }
    },
  );

  it.each([false, true])(
    'wolf identity changes commands and controlled bites without extra orders, composed=%s',
    (composed) => {
      for (const grand of [false, true]) {
        const first = subclassesFor('ranger').find((s) => s.id === 'rg_beastmaster')!.skills[0].id;
        const { w, p } = setup('ranger', grand ? ['rg_beastmaster_g_a'] : [], [first]);
        expect(p.subclassPassiveId).toBe('beast_pack_bond');
        if (composed)
          p.abilities!.basic = recompose(decompose(p.abilities!.basic), p.abilities!.basic);
        applyBuff(w.boss!, makeBuff('root', 0, 3, 'test'));
        resolvePlayerAbility(w, p, 'basic', zero);
        const shot = w.projectiles.at(-1)!;
        shot.pos = { ...w.boss!.pos };
        (
          w as unknown as { resolvePlayerProjectile: (projectile: typeof shot) => boolean }
        ).resolvePlayerProjectile(shot);
        const before = w.boss!.hp;
        expect(p.spiritCompanion!.order!.windup).toBe(grand ? 0.15 : 0.3);
        for (let i = 0; i < 30; i++) updateCompanions(w, 1 / 60);
        expect(before - w.boss!.hp).toBe(grand ? 24 : 20);
        expect(p.spiritCompanion!.order).toBeUndefined();
        expect(p.subclassPassiveCooldowns!.beast_pack_bond).toBe(2.5);
        commandCompanion(p, w.boss!, 'boss', 1, true);
        expect(p.spiritCompanion!.order).toBeUndefined();
      }
    },
  );

  it.each([false, true])(
    'Moon identities change form window versus real aimed claw reach, composed=%s',
    (composed) => {
      const first = subclassesFor('druid').find((s) => s.id === 'dr_moon')!.skills[0].id;
      for (const identity of [undefined, 'dr_moon_g_a', 'dr_moon_g_b']) {
        const { w, p } = setup('druid', identity ? [identity] : [], [first]);
        if (composed)
          for (const slot of ['basic', 'a2'] as AbilitySlot[])
            p.abilities![slot] = recompose(decompose(p.abilities![slot]), p.abilities![slot]);
        resolvePlayerAbility(w, p, 'a2', zero);
        expect(p.buffs.find((b) => b.kind === 'moonForm')!.remaining).toBe(
          identity === 'dr_moon_g_a' ? 8 : 6,
        );
        expect(p.buffs.find((b) => b.source === 'subclass:moon:stride')!.remaining).toBe(
          identity === 'dr_moon_g_a' ? 8 : 6,
        );
        expect(p.subclassPassiveCooldowns!.moon_aspect).toBe(12);
        w.boss!.pos = { x: 1100, y: 700 };
        w.spawnAddWave({ x: 715, y: 400 }, 1, { minR: 0, maxR: 0 });
        const target = w.adds.at(-1)!;
        target.radius = 5;
        const before = target.hp;
        w.events = [];
        resolvePlayerAbility(w, p, 'basic', zero);
        expect(target.hp).toBe(before);
        w.elapsed += MOON_CLAW_DELAY;
        resolveMoonClaws(w);
        expect(before - target.hp).toBe(identity === 'dr_moon_g_b' ? 14 : 0);
        const cue = w.events.find((e) => e.t === 'skillArea');
        expect(cue && cue.t === 'skillArea' && cue.area.range).toBe(
          identity === 'dr_moon_g_b' ? 125 : 95,
        );
      }
    },
  );

  it('all authored Honed profiles remain useful at five ranks on native and actual Forge kits', () => {
    for (const seed of [null, 7, 29]) {
      setForgeSeed(seed);
      for (const classId of ['ranger', 'druid'] as const)
        for (const sub of subclassesFor(classId))
          for (const skill of sub.skills) {
            const { p } = setup(classId, [], [skill.id]);
            const before = structuredClone(p.subAbilities!.sub1!);
            applySubSkillUpgrades(p, Array(5).fill(`subup_${skill.id}`));
            const after = p.subAbilities!.sub1!;
            expect(after, `${seed}/${skill.id}`).not.toEqual(before);
            expect(effectiveRecharge(after, 0.9 ** 5, 0.7 ** 5)).toBeGreaterThanOrEqual(4);
            expect(JSON.stringify(after)).not.toContain('null');
            expect(getSubSkill(skill.id)).toBeTruthy();
          }
    }
  });
});

it('carries Druid field, contact and projectile art from the actual starting kit grants', () => {
  const starts = (grand?: string) => setup('druid', grand ? [grand] : [], ['dr_moon_regen']);

  const grove = starts('dr_gk_a1_b');
  resolvePlayerAbility(grove.w, grove.p, 'a1', zero);
  expect(grove.w.serialize().groundZones[0]).toMatchObject({
    natureArt: 'vines',
    natureCanopy: true,
  });
  expect(grove.w.events.some((e) => e.t === 'cast' && e.druidGesture === 'plant')).toBe(true);

  const regrowth = starts('dr_gk_a2_a');
  resolvePlayerAbility(regrowth.w, regrowth.p, 'a2', zero);
  const bloom = regrowth.w.events.find((e) => e.t === 'skillArea' && e.area.style === 'druidBloom');
  expect(bloom).toMatchObject({ area: { origin: regrowth.p.pos } });
  regrowth.p.hp -= 25;
  resolvePlayerAbility(regrowth.w, regrowth.p, 'a2', zero);
  expect(regrowth.w.serialize().groundZones[0]?.natureArt).toBe('grove');

  for (const grand of [undefined, 'dr_gk_a3_a']) {
    const wind = starts(grand);
    resolvePlayerAbility(wind.w, wind.p, 'a3', zero);
    expect(
      wind.w.events.some(
        (e) => e.t === 'skillArea' && e.area.style === (grand ? 'druidTempest' : 'druidCyclone'),
      ),
    ).toBe(true);
    expect(wind.w.boss!.hp).toBeLessThan(10000);
  }

  const spear = starts('dr_gk_basic_b');
  resolvePlayerAbility(spear.w, spear.p, 'basic', zero);
  expect(spear.w.serialize().projectiles[0]?.presentation).toBe('brambleSpear');
});

describe('Druid subclass visual delivery', () => {
  it.each([false, true])(
    'keeps Winter Gale on the resolved cone and paints ice only on an applied freeze (immune=%s)',
    (immune) => {
      const { w, p } = setup('druid', ['dr_land_wind_g'], ['dr_land_wind']);
      const source = p.subAbilities!.sub1!;
      p.subAbilities!.sub1 = recompose(decompose(source), source);
      if (immune) applyBuff(w.boss!, makeBuff('invuln', 0, 1, BOSS_INVULN_SOURCE));
      resolvePlayerAbility(w, p, 'sub1', zero);
      expect(
        w.events.some((event) => event.t === 'skillArea' && event.area.style === 'druidWinterGale'),
      ).toBe(true);
      expect(
        w.events.some(
          (event) => event.t === 'skillArea' && event.area.style === 'druidFrostContact',
        ),
      ).toBe(!immune);
    },
  );

  it.each([false, true])(
    'sweeps Encircling Maul clockwise and hits each foe once, composed=%s',
    (composed) => {
      const { w, p } = setup('druid', ['dr_moon_maul_g'], ['dr_moon_maul']);
      if (composed) {
        const ab = p.subAbilities!.sub1!;
        p.subAbilities!.sub1 = recompose(decompose(ab), ab);
      }
      w.boss!.pos = { x: 900, y: 400 };
      const target = (angle: number) => ({
        id: w.allocId(),
        pos: { x: p.pos.x + Math.cos(angle) * 70, y: p.pos.y + Math.sin(angle) * 70 },
        hp: 1000,
        maxHp: 1000,
        radius: 10,
        moveSpeed: 0,
        buffs: [],
        targetId: null,
        attackCd: 0,
      });
      const early = target(Math.PI / 4);
      const late = target((7 * Math.PI) / 4);
      w.adds.push(early, late);
      resolvePlayerAbility(w, p, 'sub1', zero);
      expect(
        w.events.find((e) => e.t === 'skillArea' && e.area.style === 'druidMaul'),
      ).toMatchObject({
        area: { halfAngle: Math.PI, sweepDuration: 0.58 },
      });
      expect(early.hp).toBe(1000);
      expect(late.hp).toBe(1000);
      p.aim = { x: -1, y: 0 };
      w.elapsed += 0.15;
      advanceMeleeSequences(w);
      expect(early.hp).toBeLessThan(1000);
      expect(late.hp).toBe(1000);
      const hp = early.hp;
      w.elapsed += 0.44;
      advanceMeleeSequences(w);
      expect(early.hp).toBe(hp);
      expect(late.hp).toBe(hp);
      expect(w.meleeSequences).toHaveLength(0);
    },
  );

  it('uses the actual full Maul angle and holds the bramble until a qualifying contact', () => {
    const maul = setup('druid', ['dr_moon_maul_g'], ['dr_moon_maul']);
    resolvePlayerAbility(maul.w, maul.p, 'sub1', zero);
    const swipe = maul.w.events.find((e) => e.t === 'skillArea' && e.area.style === 'druidMaul');
    expect(swipe).toMatchObject({ area: { halfAngle: Math.PI } });
    const roar = setup('druid', ['dr_moon_roar_g'], ['dr_moon_roar']);
    resolvePlayerAbility(roar.w, roar.p, 'sub1', zero);
    const has = (style: 'druidRoar' | 'druidBramble') =>
      roar.w.events.some((e) => e.t === 'skillArea' && e.area.style === style);
    expect(has('druidRoar')).toBe(true);
    expect(has('druidBramble')).toBe(false);
    roar.w.releaseCloseBurst(roar.p, roar.w.boss!, 5);
    expect(has('druidBramble')).toBe(true);
  });

  it('distinguishes a launched stone from its impact and a pounce leap from contact', () => {
    const earth = setup('druid', ['dr_land_spike_g'], ['dr_land_spike']);
    earth.w.boss!.decisionTimer = 100;
    resolvePlayerAbility(earth.w, earth.p, 'sub1', zero);
    expect(earth.w.serialize().projectiles[0]?.presentation).toBe('druidEarth');
    earth.w.step(0.05, new Map());
    expect(earth.w.events.some((e) => e.t === 'skillArea' && e.area.style === 'druidEarth')).toBe(
      true,
    );

    const pounce = setup('druid', ['dr_moon_pounce_g'], ['dr_moon_pounce']);
    pounce.w.boss!.pos.x = 820;
    pounce.w.boss!.decisionTimer = 100;
    resolvePlayerAbility(pounce.w, pounce.p, 'sub1', { x: 1, y: 0 });
    expect(pounce.w.serialize().players[0].druidPounce).toMatchObject({ progress: 0, angle: 0 });
    expect(pounce.w.boss!.hp).toBe(10000);
    expect(absorptionAmount(pounce.p.buffs)).toBeGreaterThan(0);
    pounce.w.step(0.18, new Map());
    expect(pounce.w.serialize().players[0].druidPounce).toBeUndefined();
    expect(pounce.w.events.some((e) => e.t === 'skillArea' && e.area.style === 'druidPounce')).toBe(
      true,
    );
  });

  it('keeps authored plant art with a retained field, independently of the caster', () => {
    const { w, p } = setup('mage');
    const source = { ...getSubSkill('dr_land_wall')!.ability, slot: 'a1' as const };
    p.abilities!.a1 = recompose(decompose(source), source);
    resolvePlayerAbility(w, p, 'a1', zero);
    expect(w.serialize().groundZones[0]).toMatchObject({ natureArt: 'briar' });
    expect(w.serialize().groundZones[0]?.naturePaths).toBeUndefined();
  });

  it('shows Pack Shelter on its ally and a field root on a foe only when active', () => {
    const w = new World({
      seed: 31,
      monsterId: 'lich',
      players: [
        {
          peerId: 'a',
          name: 'A',
          classId: 'druid',
          subSkills: ['dr_moon_roar'],
          charUpgrades: ['dr_moon_roar_g'],
        },
        { peerId: 'b', name: 'B', classId: 'knight' },
      ],
    });
    const [p, ally] = w.players;
    w.scene = null;
    w.obstacles = [];
    p.pos = { x: 500, y: 400 };
    ally.pos = { x: 545, y: 400 };
    resolvePlayerAbility(w, p, 'sub1', zero);
    const views = w.serialize().players;
    expect(views[0].buffs.some((b) => b.visual === 'natureWard')).toBe(false);
    expect(views[1].buffs.some((b) => b.visual === 'natureWard' && b.mult === 0.8)).toBe(true);
    applyBuff(w.boss!, makeBuff('root', 0, 1, 'zoneRoot'));
    expect(w.serialize().bosses[0].buffs.some((b) => b.visual === 'natureRoot')).toBe(true);
  });
  it('reports actual nature protection and an effective Feral cleanse', () => {
    const bloom = setup('druid', ['dr_gk_a2_a'], ['dr_moon_maul']);
    resolvePlayerAbility(bloom.w, bloom.p, 'a2', zero);
    expect(bloom.w.serialize().players[0].buffs.some((b) => b.visual === 'natureBarrier')).toBe(
      true,
    );
    const feral = setup('druid', ['dr_moon_g_b'], ['dr_moon_regen']);
    applyBuff(feral.p, makeBuff('root', 0, 3, 'test'));
    resolvePlayerAbility(feral.w, feral.p, 'sub1', zero);
    expect(feral.p.buffs.some((b) => b.kind === 'root')).toBe(false);
    expect(feral.w.events.some((e) => e.t === 'skillArea' && e.area.style === 'druidBloom')).toBe(
      true,
    );
  });

  it('carries the spring ward and publishes a live briar acquisition separately', () => {
    const spring = setup('druid', ['dr_land_spring_g'], ['dr_land_spring']);
    resolvePlayerAbility(spring.w, spring.p, 'sub1', zero);
    expect(spring.w.serialize().groundZones[0]).toMatchObject({
      natureArt: 'spring',
      natureCanopy: true,
      naturePaths: true,
    });
    const wall = setup('druid', ['dr_land_wall_g'], ['dr_land_wall']);
    resolvePlayerAbility(wall.w, wall.p, 'sub1', zero);
    expect(wall.w.serialize().groundZones[0]).toMatchObject({ natureArt: 'briar' });
    const zone = wall.w.groundZones[0];
    zone.armRemaining = 0;
    zone.pos = { ...wall.w.boss!.pos };
    wall.w.boss!.decisionTimer = 100;
    wall.w.step(0.55, new Map());
    expect(wall.w.serialize().groundZones[0]?.natureFollowing).toBe(true);
  });
});

it('paints Pack Shelter and Shared Renewal only at their real recipients', () => {
  const makeParty = (skill: string) => {
    const w = new World({
      seed: 31,
      monsterId: 'lich',
      players: [
        {
          classId: 'druid',
          peerId: 'd',
          name: 'Druid',
          subSkills: [skill],
          charUpgrades: [`${skill}_g`],
        },
        { classId: 'knight', peerId: 'k', name: 'Knight' },
      ],
    });
    w.scene = null;
    const [druid, ally] = w.players;
    druid.pos = { x: 600, y: 400 };
    ally.pos = { x: 700, y: 400 };
    return { w, druid, ally };
  };
  const ward = makeParty('dr_moon_roar');
  resolvePlayerAbility(ward.w, ward.druid, 'sub1', zero);
  const bloom = ward.w.events.filter((e) => e.t === 'skillArea' && e.area.style === 'druidBloom');
  expect(bloom).toHaveLength(1);
  expect(bloom[0]).toMatchObject({ area: { origin: ward.ally.pos } });

  const renewal = makeParty('dr_moon_regen');
  resolvePlayerAbility(renewal.w, renewal.druid, 'sub1', zero);
  expect(renewal.w.events.some((e) => e.t === 'support' && e.natureRelay)).toBe(false);
  renewal.druid.hp -= 40;
  renewal.ally.hp -= 35;
  resolvePlayerAbility(renewal.w, renewal.druid, 'sub1', zero);
  expect(renewal.w.events.find((e) => e.t === 'support' && e.natureRelay)).toMatchObject({
    targetId: renewal.ally.id,
    from: renewal.druid.pos,
    pos: renewal.ally.pos,
  });
});

describe('Mage starting skill visual delivery', () => {
  it('uses the volley projectile and the Supernova contact rather than the base cue', () => {
    const { w, p } = setup('mage', ['mg_gk_basic_a', 'mg_gk_a1_a']);
    resolvePlayerAbility(w, p, 'basic', zero);
    const bolts = w.serialize().projectiles;
    expect(bolts).toHaveLength(3);
    expect(bolts.every((bolt) => bolt.presentation === 'arcaneBarrage')).toBe(true);
    w.projectiles = [];
    w.boss!.decisionTimer = 100;
    resolvePlayerAbility(w, p, 'a1', zero);
    expect(w.projectiles[0].impactStyle).toBe('mageSupernova');
    w.step(0.08, new Map());
    expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'mageSupernova')).toBe(
      true,
    );
  });

  it.each([false, true])(
    'shows Polar Vortex and ICE only on the actual Deep Freeze result (immune=%s)',
    (immune) => {
      const { w, p } = setup('mage', ['mg_gk_a2_b', 'mg_freeze']);
      if (immune) applyBuff(w.boss!, makeBuff('invuln', 0, 1, BOSS_INVULN_SOURCE));
      resolvePlayerAbility(w, p, 'a2', zero);
      expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'magePolarVortex')).toBe(
        true,
      );
      expect(
        w.events.some((e) => e.t === 'skillArea' && e.area.style === 'druidFrostContact'),
      ).toBe(!immune);
    },
  );

  it.each([false, true])(
    'marks the native and composed Displacement Ward arrivals (composed=%s)',
    (composed) => {
      const { w, p } = setup('mage', ['mg_gk_a3_b']);
      const blink = p.abilities!.a3;
      if (composed) p.abilities!.a3 = recompose(decompose(blink), blink);
      resolvePlayerAbility(w, p, 'a3', zero);
      expect(w.events.find((e) => e.t === 'blink')).toMatchObject({ warded: true, to: p.pos });
    },
  );
});

describe('live frost and subclass visual cues', () => {
  it('keeps ranked Deep Freeze in snapshots after the impact flash and drops it on control cleanse', () => {
    const { w, p } = setup('mage', ['mg_freeze', 'mg_freeze', 'mg_freeze']);
    w.boss!.decisionTimer = 100;
    resolvePlayerAbility(w, p, 'a2', zero);
    w.step(0.8, new Map());
    expect(w.serialize().bosses[0].buffs).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'stun', visual: 'ice' })]),
    );
    cleanseControl(w.boss!);
    expect(w.serialize().bosses[0].buffs.some((b) => b.visual === 'ice')).toBe(false);
  });

  it.each(['maul', 'pounce', 'roar'] as const)(
    'emits the %s gesture from a humanoid Moon Druid',
    (gesture) => {
      const { w, p } = setup('druid', [], [`dr_moon_${gesture}`]);
      resolvePlayerAbility(w, p, 'a2', zero);
      w.boss!.decisionTimer = 100;
      for (let i = 0; i < 70; i++) w.step(0.1, new Map());
      resolvePlayerAbility(w, p, 'sub1', zero);
      expect(w.serialize().players[0].form).not.toBe('moonBear');
      expect(w.events).toEqual(
        expect.arrayContaining([expect.objectContaining({ t: 'cast', druidGesture: gesture })]),
      );
    },
  );

  it('carries the actual Crystalline Edge freeze and resolved cone art', () => {
    const skill = 'mg_evoker_cone';
    const { w, p } = setup('mage', [`${skill}_g`], [skill]);
    resolvePlayerAbility(w, p, 'sub1', zero);
    const cone = w.events.find((e) => e.t === 'skillArea' && e.area.style === 'mageCold');
    expect(cone).toMatchObject({ t: 'skillArea', area: { crystalline: true } });
    expect(w.serialize().bosses[0].buffs.some((b) => b.visual === 'ice')).toBe(true);
  });

  it('exposes the cage and its hostile weakness through the resolved Sanctum Prison field', () => {
    const skill = 'mg_abjurer_bind';
    const { w, p } = setup('mage', [`${skill}_g`], [skill]);
    resolvePlayerAbility(w, p, 'sub1', zero);
    expect(w.serialize().groundZones[0]).toMatchObject({
      mageBind: true,
      prison: true,
      supportKinds: [],
    });
  });
});

it('shows Sculpted Blast preparation and then the retort only until its actual release', () => {
  const skill = 'mg_evoker_sculpt';
  const { w, p } = setup('mage', [`${skill}_g`], [skill]);
  w.boss!.decisionTimer = 100;
  w.step(
    0.05,
    new Map([
      [
        'a',
        {
          seq: 0,
          move: zero,
          aim: { x: 1, y: 0 },
          buttons: { basic: false, a1: false, a2: false, a3: false, revive: false, sub1: true },
        },
      ],
    ]),
  );
  const preparing = w.serialize().players[0];
  expect(preparing.sculpting).toBe(true);
  expect(preparing.buffs.some((b) => b.visual === 'sculptedRetort')).toBe(false);
  for (let i = 0; i < 16; i++) w.step(0.05, new Map());
  const armed = w.serialize().players[0];
  expect(armed.sculpting).toBeUndefined();
  expect(armed.buffs.some((b) => b.visual === 'sculptedRetort')).toBe(true);
  resolvePlayerAbility(w, p, 'basic', zero);
  w.step(0.08, new Map());
  expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'mageRetort')).toBe(true);
  expect(w.serialize().players[0].buffs.some((b) => b.visual === 'sculptedRetort')).toBe(false);
});
