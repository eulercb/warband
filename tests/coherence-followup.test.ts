import { Graphics } from 'pixi.js';
import { drawDefenseState } from '../src/render/pipeline/defenseVisuals';
import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/engine/world/world';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { applyBuff, damageBoss, makeBuff } from '../src/engine/combat/combat';
import { subclassDamageMultiplier } from '../src/engine/combat/subclassPassives';
import type { GroundZone, MonsterId, Player } from '../src/engine/core/types';
import {
  componentValue,
  decompose,
  recompose,
  setForgeSeed,
  synthesizeAbility,
} from '../src/engine/content/forge';
import { CLASSES, describeAbility } from '../src/engine/content/classes';
import { getSubclass } from '../src/engine/content/subclasses';
import { previewAbilityTable, previewSubAbility } from '../src/engine/content/charUpgrades';

const ZERO = { x: 0, y: 0 };
afterEach(() => setForgeSeed(null));
function setup(
  classId: 'rogue' | 'warlock' | 'ranger' | 'cleric',
  upgrades: string[] = [],
  skill?: string,
  monsterId: MonsterId = 'lich',
) {
  const w = new World({
    monsterId,
    seed: 31,
    players: [
      { peerId: 'a', name: 'A', classId, charUpgrades: upgrades, subSkills: skill ? [skill] : [] },
    ],
  });
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  const p = w.players[0],
    boss = w.boss!;
  p.pos = { x: 600, y: 400 };
  p.aim = { x: 1, y: 0 };
  p.critChance = 0;
  boss.pos = { x: 650, y: 400 };
  boss.hp = boss.maxHp = 10000;
  boss.moveSpeed = 0;
  boss.decisionTimer = 100;
  boss.buffs = [];
  return { w, p, boss };
}
function impact(w: World) {
  for (const shot of w.projectiles) shot.pos = { ...w.boss!.pos };
  (w as unknown as { updateProjectiles(dt: number): void }).updateProjectiles(0);
}
function tickZone(w: World) {
  const z = w.groundZones.at(-1)!;
  z.pos = { ...w.boss!.pos };
  z.armRemaining = 0;
  (w as unknown as { applyZoneTick(zone: GroundZone): void }).applyZoneTick(z);
  return z;
}

describe('pilot ability coherence', () => {
  it('keeps only the ordinary Assassin refund and the authored Hex follow/direct retort owners', () => {
    expect(previewAbilityTable('rogue', ['ro_assassin']).a1.preparedRefund).toBe(1);
    expect(previewAbilityTable('rogue', ['ro_assassin_g_a']).a1.preparedRefund).toBeUndefined();
    expect(
      previewSubAbility('ro_assassin_strike', ['ro_assassin_strike_g'])!.preparedRefund,
    ).toBeUndefined();
    expect(previewAbilityTable('warlock', ['wa_fiend_g_a']).a1.zoneFollow).toBeUndefined();
    expect(previewAbilityTable('warlock', ['wa_gk_a1_a']).a1.zoneFollow).toBe(3);
    expect(previewAbilityTable('warlock', ['wa_rebuke']).a2.rebukeDirect).toBe(true);
    expect(previewAbilityTable('warlock', ['wa_gk_a2_a']).a2.rebukeDirect).toBeUndefined();
    expect(previewAbilityTable('warlock', ['wa_fiend_g_a']).a2.rebukeDirect).toBeUndefined();
    expect(CLASSES.rogue.abilities.a2.kind).toBe('blink');
    expect(
      getSubclass('ro_trickster')!.skills.find((s) => s.id === 'ro_trickster_step')!.ability.kind,
    ).toBe('meleeCone');
    expect(CLASSES.warlock.abilities.a2.kind).toBe('pbaoe');
    expect(
      getSubclass('wa_fiend')!.skills.find((s) => s.id === 'wa_fiend_rebuke')!.ability
        .infernalClaim,
    ).toBe(true);
  });

  it('keeps ordinary, identity and skill-grand Rogue payoffs distinct in one active kit', () => {
    const { w, p, boss } = setup(
      'rogue',
      ['ro_assassin', 'ro_assassin_g_a', 'ro_assassin_strike_g'],
      'ro_assassin_strike',
    );
    boss.hp = boss.maxHp * 0.45;
    expect(subclassDamageMultiplier(p, boss, { direct: true, prepared: true })).toBe(1.3);
    p.cooldowns.a2 = 5;
    applyBuff(p, makeBuff('precision', 1, 4, 'test'));
    resolvePlayerAbility(w, p, 'a1', ZERO);
    expect(p.cooldowns.a2).toBe(4); // ordinary Assassinate only
    applyBuff(p, makeBuff('precision', 1, 4, 'test'));
    resolvePlayerAbility(w, p, 'sub1', ZERO);
    expect(boss.buffs.some((b) => b.kind === 'grandOpening')).toBe(true);
    expect(p.cooldowns.a2).toBe(4); // skill grand marks; it does not refund
  });

  it('keeps ordinary, base-grand and Fiend-identity Rebuke payoffs distinct in one kit', () => {
    const { w, p, boss } = setup(
      'warlock',
      ['wa_rebuke', 'wa_gk_a2_a', 'wa_fiend_g_a'],
      'wa_fiend_hurl',
    );
    applyBuff(boss, makeBuff('curse', 1.15, 4, `curse:${p.id}:hex`));
    resolvePlayerAbility(w, p, 'a2', ZERO);
    expect(p.buffs.some((b) => b.kind === 'rebuke' && b.retaliation?.direct)).toBe(true);
    const before = boss.hp;
    damageBoss(w, p, boss, 1, { direct: true });
    expect(boss.hp).toBeLessThan(before - 1); // ordinary proactive retort
    expect(p.buffs.some((b) => b.source === 'infernalCataclysm')).toBe(true); // base grand
    damageBoss(w, p, boss, 1, { direct: true });
    damageBoss(w, p, boss, 1, { direct: true });
    expect(p.buffs.some((b) => b.kind === 'grandCadence')).toBe(false); // retired identity counter
    resolvePlayerAbility(w, p, 'a3', ZERO);
    expect(p.infernalAperture).toBeDefined();
  });

  it.each([false, true])(
    'reports the live Warlock specials and their grands, upgraded=%s',
    (grand) => {
      const { w, p } = setup('warlock', grand ? ['wa_gk_a2_a', 'wa_gk_a3_b'] : []);
      resolvePlayerAbility(w, p, 'a2', ZERO);
      const style = grand ? 'infernalRetort' : 'hellishRetort';
      const areaStyles = () => w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []));
      expect(areaStyles()).toContain(grand ? 'infernalCataclysm' : 'hellishRebuke');
      expect(w.serialize().players[0].buffs).toContainEqual(
        expect.objectContaining({ kind: 'rebuke', visual: style }),
      );
      w.onPlayerDamaged(p);
      expect(areaStyles()).toContain(style);
      const after = w.serialize().players[0].buffs;
      expect(after.some((b) => b.visual === 'infernalPhase')).toBe(grand);
      expect(after.some((b) => b.visual === style)).toBe(false);

      resolvePlayerAbility(w, p, 'a3', ZERO);
      expect(w.serialize().players[0].buffs).toContainEqual(
        expect.objectContaining({
          kind: 'damageDealt',
          visual: grand ? 'eternalPact' : 'darkBlessing',
        }),
      );
    },
  );

  it.each([false, true])(
    'Mage Hand Bolt prepares only on a positive impact, composed=%s',
    (composed) => {
      const { w, p, boss } = setup('rogue', [], 'ro_trickster_bolt');
      if (composed)
        p.subAbilities!.sub1 = recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!);
      resolvePlayerAbility(w, p, 'sub1', ZERO);
      expect(p.buffs.some((b) => b.kind === 'precision')).toBe(false);
      applyBuff(boss, makeBuff('invuln', 1, 2, 'test'));
      impact(w);
      expect(p.buffs.some((b) => b.kind === 'precision')).toBe(false);
      boss.buffs = [];
      resolvePlayerAbility(w, p, 'sub1', ZERO);
      impact(w);
      expect(p.buffs.find((b) => b.kind === 'precision')?.remaining).toBe(4);
    },
  );

  it.each([false, true])(
    'Mirror Cut spends preparation for phase and one echo, composed=%s',
    (composed) => {
      const { w, p, boss } = setup('rogue', ['ro_trickster_step_g'], 'ro_trickster_step');
      if (composed)
        p.subAbilities!.sub1 = recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!);
      applyBuff(p, makeBuff('precision', 1, 4, 'test'));
      resolvePlayerAbility(w, p, 'sub1', ZERO);
      expect(p.buffs.some((b) => b.kind === 'precision')).toBe(false);
      expect(p.buffs.find((b) => b.source === 'mirrorCut')?.remaining).toBe(0.35);
      expect(boss.hp).toBeLessThan(boss.maxHp - 48);
    },
  );

  it.each([false, true])(
    'Infernal Claim needs an own living curse before cooldown and wards from primary damage, composed=%s',
    (composed) => {
      const { w, p, boss } = setup('warlock', ['wa_fiend_rebuke_g'], 'wa_fiend_rebuke');
      if (composed)
        p.subAbilities!.sub1 = recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!);
      const use = (
        w as unknown as { tryUseAbility(player: Player, slot: 'sub1', dir: typeof ZERO): void }
      ).tryUseAbility.bind(w);
      applyBuff(p, makeBuff('precision', 1, 4, 'test'));
      use(p, 'sub1', ZERO);
      expect(p.cooldowns.sub1 ?? 0).toBe(0);
      expect(p.buffs.some((b) => b.kind === 'precision')).toBe(true);
      expect(w.events.some((e) => e.t === 'cast' && e.ability === 'Infernal Claim')).toBe(false);
      applyBuff(boss, makeBuff('curse', 1.15, 4, `curse:${p.id}:hex`));
      use(p, 'sub1', ZERO);
      expect(p.cooldowns.sub1).toBeGreaterThanOrEqual(4);
      expect(boss.hp).toBeLessThan(boss.maxHp);
      expect(p.buffs.find((b) => b.kind === 'absorption')?.mult).toBeGreaterThan(0);
      expect(p.buffs.find((b) => b.kind === 'rebuke')).toBeUndefined();
    },
  );

  it('caps Claim target search with Honed ranks, Haste and its grand equipped', () => {
    const w = new World({
      monsterId: 'lich',
      seed: 31,
      players: [
        {
          peerId: 'a',
          name: 'A',
          classId: 'warlock',
          subSkills: ['wa_fiend_rebuke'],
          charUpgrades: [
            ...Array.from({ length: 5 }, () => 'subup_wa_fiend_rebuke'),
            'wa_fiend_rebuke_g',
          ],
          upgrades: Array.from({ length: 5 }, () => 'haste'),
        },
      ],
    });
    w.scene = null;
    w.obstacles = [];
    const p = w.players[0],
      boss = w.boss!;
    p.pos = { x: 600, y: 400 };
    p.aim = { x: 1, y: 0 };
    boss.pos = { x: 1050, y: 400 };
    boss.hp = boss.maxHp = 10000;
    applyBuff(boss, makeBuff('curse', 1.15, 4, `curse:${p.id}:hex`));
    const use = (
      w as unknown as { tryUseAbility(player: Player, slot: 'sub1', dir: typeof ZERO): void }
    ).tryUseAbility.bind(w);
    expect(describeAbility(p.subAbilities!.sub1!)).toContain('within 400u');
    use(p, 'sub1', ZERO);
    expect(p.cooldowns.sub1 ?? 0).toBe(0);
    boss.pos.x = 990;
    use(p, 'sub1', ZERO);
    expect(p.cooldowns.sub1).toBeGreaterThanOrEqual(4);
    expect(boss.hp).toBeLessThan(boss.maxHp);
  });

  it('prices a synthesized Infernal Claim and brands its aimed foe when the forged kit lacks Hex', () => {
    const authored = getSubclass('wa_fiend')!.skills.find(
      (s) => s.id === 'wa_fiend_rebuke',
    )!.ability;
    const plain = { ...authored, infernalClaim: undefined };
    expect(componentValue(decompose(authored))).toBeGreaterThan(componentValue(decompose(plain)));
    const synthesized = synthesizeAbility(31, 'claim-only', 'a2', [
      {
        name: authored.name,
        classId: 'warlock',
        className: 'Warlock',
        slot: 'a2',
        def: authored,
      },
    ]).def;
    expect(synthesized.infernalClaim).toBe(true);
    expect(synthesized.forgeClaimFallback).toBe(true);
    expect(describeAbility(synthesized)).toContain('brand an aimed foe');
    const { w, p, boss } = setup('warlock');
    p.abilities!.a2 = synthesized;
    const use = (
      w as unknown as { tryUseAbility(player: Player, slot: 'a2', dir: typeof ZERO): void }
    ).tryUseAbility.bind(w);
    boss.pos.x = 500;
    use(p, 'a2', ZERO);
    expect(p.cooldowns.a2).toBe(0);
    expect(boss.buffs.some((b) => b.kind === 'curse')).toBe(false);
    boss.pos.x = 650;
    use(p, 'a2', ZERO);
    expect(p.cooldowns.a2).toBeGreaterThanOrEqual(4);
    expect(boss.hp).toBeLessThan(boss.maxHp);
    expect(boss.buffs.some((b) => b.source === `curse:${p.id}:searing`)).toBe(true);
  });

  it('Hex reaches native, copied and composed flying targets while Fire Pit stays ground-bound', () => {
    for (const variant of ['native', 'copied', 'composed'] as const) {
      const { w, p, boss } = setup(
        variant === 'copied' ? 'rogue' : 'warlock',
        variant === 'copied' ? ['hy_hexbrand'] : [],
      );
      if (variant === 'composed')
        p.abilities!.a1 = recompose(decompose(p.abilities!.a1), p.abilities!.a1);
      applyBuff(boss, makeBuff('flight', 1, 4, 'test'));
      resolvePlayerAbility(w, p, variant === 'copied' ? 'a3' : 'a1', ZERO);
      const z = tickZone(w);
      expect(z.airborne, variant).toBe(true);
      expect(boss.hp, variant).toBeLessThan(boss.maxHp);
      expect(
        boss.buffs.some((b) => b.kind === 'curse'),
        variant,
      ).toBe(true);
    }
    const { w, p, boss } = setup('warlock', [], 'wa_fiend_pit');
    applyBuff(boss, makeBuff('flight', 1, 4, 'test'));
    resolvePlayerAbility(w, p, 'sub1', ZERO);
    const z = tickZone(w);
    expect(z.airborne).toBe(false);
    expect(boss.hp).toBe(boss.maxHp);
    expect(boss.buffs.some((b) => b.kind === 'curse')).toBe(false);
    expect(recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!).airborne).toBe(false);
    const staticFlyer = setup('warlock', [], undefined, 'harpy');
    expect(staticFlyer.w.bossFlying(staticFlyer.boss)).toBe(true);
    resolvePlayerAbility(staticFlyer.w, staticFlyer.p, 'a1', ZERO);
    tickZone(staticFlyer.w);
    expect(staticFlyer.boss.hp).toBeLessThan(staticFlyer.boss.maxHp);
  });
});

it.each([false, true])(
  'serializes Hurl Flame and its impact from live payloads, grand=%s',
  (grand) => {
    const { w, p } = setup('warlock', grand ? ['wa_fiend_hurl_g'] : [], 'wa_fiend_hurl');
    resolvePlayerAbility(w, p, 'sub1', ZERO);
    expect(w.serialize().projectiles[0].presentation).toBe(grand ? 'hellfireMeteor' : 'hurlFlame');
    impact(w);
    expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'hellfireMeteor')).toBe(
      grand,
    );
  },
);

it.each([false, true])(
  'serializes Great Old One skill art from the actual grand payload, grand=%s',
  (grand) => {
    const blast = 'wa_goo_blast';
    const tentacle = 'wa_goo_tentacle';
    const blink = 'wa_goo_flee';
    const upgrades = (skill: string) => (grand ? [skill + '_g'] : []);
    const projectile = setup('warlock', upgrades(blast), blast);
    resolvePlayerAbility(projectile.w, projectile.p, 'sub1', ZERO);
    expect(projectile.w.serialize().projectiles[0].presentation).toBe(
      grand ? 'rendingThought' : 'mindBlast',
    );
    const burst = setup('warlock', upgrades(tentacle), tentacle);
    resolvePlayerAbility(burst.w, burst.p, 'sub1', ZERO);
    expect(burst.w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []))).toContain(
      grand ? 'dreadReach' : 'deepTentacle',
    );
    const ward = setup('warlock', upgrades(blink), blink);
    resolvePlayerAbility(ward.w, ward.p, 'sub1', ZERO);
    expect(ward.w.events.flatMap((e) => (e.t === 'blink' ? [e.presentation] : []))).toContain(
      'entropy',
    );
    expect(ward.w.serialize().players[0].buffs.some((b) => b.visual === 'propheticWard')).toBe(
      grand,
    );
  },
);

it('keeps the Entropic Ward presentation on a composed blink', () => {
  const blink = 'wa_goo_flee';
  const { w, p } = setup('warlock', [blink + '_g'], blink);
  const payload = p.subAbilities!.sub1!;
  p.subAbilities!.sub1 = recompose(decompose(payload), payload);
  resolvePlayerAbility(w, p, 'sub1', ZERO);
  expect(w.events.flatMap((e) => (e.t === 'blink' ? [e.presentation] : []))).toContain('entropy');
  expect(w.serialize().players[0].buffs.some((b) => b.visual === 'propheticWard')).toBe(true);
});

it.each([false, true])(
  'lands Tentacle damage at the end of the live input wind-up, grand=%s',
  (grand) => {
    const id = 'wa_goo_tentacle';
    const { w, p, boss } = setup('warlock', grand ? [id + '_g'] : [], id);
    const tick = (pressed = false) =>
      w.step(
        0.02,
        new Map([
          [
            'a',
            {
              seq: w.tick,
              move: ZERO,
              aim: p.aim,
              buttons: {
                basic: false,
                a1: false,
                a2: false,
                a3: false,
                revive: false,
                sub1: pressed,
              },
            },
          ],
        ]),
      );
    const before = boss.hp;
    tick(true);
    expect(w.serialize().players[0].tentacleWindup).toEqual({ radius: 150, grand });
    for (let i = 0; i < 10; i++) tick();
    expect(boss.hp).toBe(before);
    expect(w.events.some((e) => e.t === 'skillArea')).toBe(false);
    for (let i = 0; i < 20 && p.castTimer > 0; i++) tick();
    expect(w.serialize().players[0].tentacleWindup).toBeUndefined();
    expect(boss.hp).toBeLessThan(before);
    expect(w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []))).toContain(
      grand ? 'dreadReach' : 'deepTentacle',
    );
  },
);

it.each([false, true])(
  'reports the live Ranger subclass delivery and authored grand variants, grand=%s',
  (grand) => {
    const ranger = (id: string) => setup('ranger', grand ? [id + '_g'] : [], id);
    const mark = ranger('rg_hunter_mark');
    resolvePlayerAbility(mark.w, mark.p, 'sub1', ZERO);
    expect(mark.w.serialize().projectiles[0].presentation).toBe(
      grand ? 'shatteringQuarry' : 'quarryArrow',
    );
    const volley = ranger('rg_hunter_volley');
    resolvePlayerAbility(volley.w, volley.p, 'sub1', ZERO);
    expect(volley.w.serialize().projectiles[0].presentation).toBe(
      grand ? 'concentratedVolley' : 'hunterVolley',
    );
    const hail = ranger('rg_hunter_hail');
    resolvePlayerAbility(hail.w, hail.p, 'sub1', ZERO);
    expect(hail.w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []))).toContain(
      grand ? 'drivingHail' : 'thornHail',
    );
    const snare = ranger('rg_beast_snare');
    resolvePlayerAbility(snare.w, snare.p, 'sub1', ZERO);
    expect(snare.w.serialize().groundZones[0].natureArt).toBe('snare');
    const pounce = ranger('rg_beast_pounce');
    resolvePlayerAbility(pounce.w, pounce.p, 'sub1', ZERO);
    expect(pounce.w.serialize().players[0].druidPounce).toBeDefined();
    for (let i = 0; i < 60 && pounce.p.glide; i++) pounce.w.step(0.02, new Map());
    expect(pounce.w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []))).toContain(
      'beastPounce',
    );
    const bond = ranger('rg_beast_bond');
    bond.p.hp *= 0.25;
    resolvePlayerAbility(bond.w, bond.p, 'sub1', ZERO);
    expect(bond.w.events.flatMap((e) => (e.t === 'skillArea' ? [e.area.style] : []))).toContain(
      grand ? 'rescuingBond' : 'beastBond',
    );
  },
);

it.each([false, true])(
  'marks Apex Predator shots only on already controlled quarry, controlled=%s',
  (controlled) => {
    const { w, p, boss } = setup('ranger', ['rg_hunter_g_a'], 'rg_hunter_mark');
    if (controlled) applyBuff(boss, makeBuff('moveSpeed', 0.7, 2, 'test'));
    resolvePlayerAbility(w, p, 'sub1', ZERO);
    impact(w);
    expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'apexContact')).toBe(
      controlled,
    );
  },
);

it.each([false, true])(
  'shows the Cleric support results with and without their grands, grand=%s',
  (grand) => {
    const { w, p } = setup('cleric', grand ? ['cl_gk_a1_a', 'cl_gk_a2_b', 'cl_gk_a3_b'] : []);
    p.hp *= 0.25;
    resolvePlayerAbility(w, p, 'a1', ZERO);
    expect(
      w.events.some(
        (e) => e.t === 'skillArea' && e.area.style === (grand ? 'clericMiracle' : 'clericHeal'),
      ),
    ).toBe(true);
    resolvePlayerAbility(w, p, 'a2', ZERO);
    expect(w.serialize().groundZones[0].natureArt).toBe(
      grand ? 'consecrationBastion' : 'consecration',
    );
    resolvePlayerAbility(w, p, 'a3', ZERO);
    expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'clericBlessing')).toBe(
      true,
    );
    expect(w.serialize().players[0].buffs.some((b) => b.visual === 'celestialWings')).toBe(grand);
  },
);

it.each([false, true])(
  'Pack Crossing speeds the crossed ally without a frontal block, composed=%s',
  (composed) => {
    const { w, p } = setup('ranger', ['rg_beast_pounce_g'], 'rg_beast_pounce');
    if (composed) {
      const payload = p.subAbilities!.sub1!;
      p.subAbilities!.sub1 = recompose(decompose(payload), payload);
    }
    const other = new World({
      monsterId: 'lich',
      seed: 31,
      players: [{ peerId: 'b', name: 'Ally', classId: 'knight' }],
    }).players[0];
    other.id = w.allocId();
    other.pos = { x: p.pos.x + 50, y: p.pos.y };
    w.players.push(other);
    applyBuff(other, makeBuff('root', 0, 5, 'test'));
    resolvePlayerAbility(w, p, 'sub1', p.aim);
    expect(w.serialize().players[0].rangerPounce).toBe(true);
    for (let i = 0; i < 30 && p.glide; i++) w.step(0.02, new Map());
    expect(other.buffs.some((b) => b.kind === 'root' || b.kind === 'frontGuard')).toBe(false);
    expect(other.buffs.find((b) => b.source === 'packCrossing')?.mult).toBe(1.35);
  },
);

it('Alpha’s Fury makes Roll a chase tool without granting a frontal charge', () => {
  const { w, p } = setup('ranger', ['rg_beastmaster_g_a'], 'rg_beast_bite');
  resolvePlayerAbility(w, p, 'a3', p.aim);
  expect(p.buffs.some((b) => b.kind === 'frontGuard')).toBe(false);
  expect(p.buffs.find((b) => b.kind === 'moveSpeed')).toMatchObject({ mult: 1.3, remaining: 3 });
});

it.each([
  ['rg_hunter_mark', 'quarryArrow'],
  ['rg_hunter_volley', 'hunterVolley'],
  ['rg_hunter_stand', 'rangerStand'],
  ['rg_beast_snare', 'rangerSnare'],
] as const)(
  'keeps the Ranger moving through %s preparation and releases afterward',
  (skill, style) => {
    const { w, p, boss } = setup('ranger', [], skill);
    boss.pos.x = p.pos.x + 400;
    const tick = (pressed = false) =>
      w.step(
        0.02,
        new Map([
          [
            'a',
            {
              seq: w.tick,
              move: p.aim,
              aim: p.aim,
              buttons: {
                basic: false,
                a1: false,
                a2: false,
                a3: false,
                revive: false,
                sub1: pressed,
              },
            },
          ],
        ]),
      );
    tick(true);
    const before = p.pos.x;
    expect(p.subAbilities!.sub1!.castTime ?? 0).toBe(0);
    for (let i = 0; i < 6; i++) tick();
    expect(p.pos.x).toBeGreaterThan(before + 10);
    expect(w.serialize().players[0].mobileRelease).toBe(style);
    expect(w.projectiles).toHaveLength(0);
    expect(w.groundZones).toHaveLength(0);
    expect(boss.hp).toBe(10000);
    for (let i = 0; i < 25 && p.castTimer > 0; i++) tick();
    expect(w.serialize().players[0].mobileRelease).toBeUndefined();
    expect(w.events.some((e) => e.t === 'cast' && e.visualStyle === style)).toBe(true);
    if (style === 'hunterVolley') {
      expect(w.projectiles).toHaveLength(5);
      expect(new Set(w.projectiles.map((shot) => shot.vel.y))).toEqual(new Set([0]));
      expect(new Set(w.projectiles.map((shot) => shot.pos.y)).size).toBe(5);
    }
  },
);

it('gives Judgment an authored projectile and Cleric Heal a radiant recipient cue', () => {
  const { w, p } = setup('cleric', ['cl_gk_basic_b']);
  p.hp *= 0.25;
  resolvePlayerAbility(w, p, 'basic', ZERO);
  expect(w.serialize().projectiles[0].presentation).toBe('clericJudgment');
  resolvePlayerAbility(w, p, 'a1', ZERO);
  expect(w.events.some((e) => e.t === 'support' && e.kind === 'heal' && e.radiant)).toBe(true);
});

it('releases Hail of Thorns with damage on the input frame', () => {
  const { w, p, boss } = setup('ranger', ['rg_hunter_hail_g'], 'rg_hunter_hail');
  w.step(
    0,
    new Map([
      [
        'a',
        {
          seq: 1,
          move: ZERO,
          aim: p.aim,
          buttons: { basic: false, a1: false, a2: false, a3: false, revive: false, sub1: true },
        },
      ],
    ]),
  );
  expect(w.serialize().players[0].mobileRelease).toBeUndefined();
  expect(boss.hp).toBeLessThan(10000);
  expect(w.events.some((e) => e.t === 'skillArea' && e.area.style === 'drivingHail')).toBe(true);
});

it.each([false, true])('shows the Light base skills and linked outcomes, grand=%s', (grand) => {
  const light = (id: string) => setup('cleric', grand ? [id + '_g'] : [], id);
  const burst = light('cl_light_flare');
  resolvePlayerAbility(burst.w, burst.p, 'sub1', ZERO);
  expect(
    burst.w.events.some(
      (e) => e.t === 'skillArea' && e.area.style === (grand ? 'lightReversal' : 'lightRadiance'),
    ),
  ).toBe(true);
  const bolt = light('cl_light_beam');
  resolvePlayerAbility(bolt.w, bolt.p, 'sub1', ZERO);
  expect(bolt.w.serialize().projectiles[0].presentation).toBe(
    grand ? 'lightLance' : 'lightGuiding',
  );
  const flash = light('cl_light_flash');
  if (grand) flash.p.hp *= 0.22;
  else flash.p.hp *= 0.55;
  resolvePlayerAbility(flash.w, flash.p, 'sub1', ZERO);
  expect(
    flash.w.events.some(
      (e) => e.t === 'skillArea' && e.area.style === (grand ? 'lightRescue' : 'lightFlash'),
    ),
  ).toBe(true);
  expect(flash.w.serialize().groundZones.some((z) => z.natureArt === 'consecration')).toBe(grand);
  const ward = light('cl_light_warding');
  resolvePlayerAbility(ward.w, ward.p, 'sub1', ZERO);
  expect(ward.w.serialize().players[0].buffs.some((b) => b.visual === 'lightBarrier')).toBe(true);
  const view = ward.w.serialize().players[0];
  expect(view.buffs.some((b) => b.visual === 'lightFlareguard')).toBe(grand);
  const art = new Graphics();
  drawDefenseState(art, view, 50, 50, 15);
  expect(art.context.instructions.length > 0).toBe(grand);
  art.destroy();
});

it('distinguishes Dawnbreaker’s slow Smite and keeps Judgment’s own look', () => {
  for (const grand of [false, true]) {
    const { p, w } = setup(
      'cleric',
      ['cl_light_g_a', ...(grand ? ['cl_gk_basic_b'] : [])],
      'cl_light_flare',
    );
    resolvePlayerAbility(w, p, 'basic', ZERO);
    expect(w.serialize().projectiles[0].presentation).toBe(
      grand ? 'clericJudgment' : 'lightDawnSmite',
    );
  }
});

it('directs Warding Flare and capped Endless Radiance to the actual ally using styled cues', () => {
  const skill = 'cl_light_warding';
  const w = new World({
    monsterId: 'lich',
    seed: 31,
    players: [
      {
        peerId: 'a',
        name: 'Cleric',
        classId: 'cleric',
        subSkills: [skill],
        charUpgrades: ['cl_light_g_b'],
      },
      { peerId: 'b', name: 'Ally', classId: 'knight' },
    ],
  });
  w.scene = null;
  const [cleric, ally] = w.players;
  ally.pos = { x: cleric.pos.x + 60, y: cleric.pos.y };
  ally.hp = ally.maxHp / 2;
  resolvePlayerAbility(w, cleric, 'sub1', ZERO);
  expect(
    w.events.some(
      (e) => e.t === 'support' && e.targetId === ally.id && e.kind === 'absorb' && e.radiant,
    ),
  ).toBe(true);
  resolvePlayerAbility(w, cleric, 'sub1', ZERO);
  w.events.length = 0;
  resolvePlayerAbility(w, cleric, 'sub1', ZERO);
  expect(
    w.events.some((e) => e.t === 'support' && e.targetId === ally.id && e.kind === 'absorb'),
  ).toBe(false);
  expect(
    w.events.some(
      (e) => e.t === 'support' && e.targetId === ally.id && e.kind === 'protect' && e.radiant,
    ),
  ).toBe(true);
});

it.each([false, true])('renders Life Bloom, Preserve and Reproach payloads, grand=%s', (grand) => {
  const life = (id: string) => setup('cleric', grand ? [id + '_g'] : [], id);
  const bloom = life('cl_life_bloom');
  resolvePlayerAbility(bloom.w, bloom.p, 'sub1', ZERO);
  expect(bloom.w.serialize().groundZones[0].natureArt).toBe('lifeBloom');
  const preserve = life('cl_life_preserve');
  resolvePlayerAbility(preserve.w, preserve.p, 'sub1', ZERO);
  const view = preserve.w.serialize().players[0];
  expect(view.buffs.some((b) => b.visual === 'lifeBarrier')).toBe(true);
  expect(view.buffs.some((b) => b.visual === 'lifeVigil')).toBe(grand);
  const art = new Graphics();
  drawDefenseState(art, view, 50, 50, 15);
  art.destroy();
  const reproach = life('cl_life_smite');
  resolvePlayerAbility(reproach.w, reproach.p, 'sub1', ZERO);
  expect(
    reproach.w.events.some(
      (e) => e.t === 'skillArea' && e.area.style === (grand ? 'lifeReproving' : 'lifeReproach'),
    ),
  ).toBe(true);
});
