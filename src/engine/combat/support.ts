import { segmentHitsCover } from '../world/coverGeometry';
import { prepareMonkParry } from './martial';
import { damageOrigin } from './damageBonuses';
import { armReflection } from './reflection';
import { spendSecret } from './whispers';
import {
  onSubclassFinisher,
  onSubclassChorus,
  onSubclassHeal,
  onSubclassProtection,
  onSubclassOverheal,
} from './subclassPassives';
import { cleanseMovement, grantFrontGuard } from './defense';
import { armMartialUtility } from './martial';
import { personallyCursed } from '../core/curses';
import { supportCue, buffCues } from './visualCues';
import { armPaladinAura } from './paladinAuras';
import { grantAbsorption, healthScaledAbsorption } from './absorption';
import { getClass, resolvedFrontGuard } from '../content/classes';
/** Authored support interactions travel with copied skills, not the active class. */
import type { AbsorptionVisual, Player, Vec2 } from '../core/types';
import type { PlayerAbilityDef } from '../content/classes';
import type { World } from '../world/world';
import { dist, pointInSegment, sub, wrapPos } from '../core/torus';
import { applyBuff, makeBuff, healPlayer, damageBoss, damageAdd } from './combat';
import { reserveFont } from './revivalFont';
import { spawnZone } from './abilities';
import { monkSubclassCue, preparePrecision } from './monkSubclass';

const ABSORPTION_ART: Partial<
  Record<NonNullable<PlayerAbilityDef['visualStyle']>, AbsorptionVisual>
> = {
  draconicScales: 'scaleArmor',
  mageShield: 'arcaneShield',
  mageWard: 'arcaneWard',
  mageTransfer: 'transferBarrier',
  natureMend: 'natureBarrier',
  lightWarding: 'lightBarrier',
  lifePreserve: 'lifeBarrier',
  bardInspiration: 'bardShelter',
  knightTaunt: 'bulwarkCall',
  championWind: 'bulwarkCall',
  totemBear: 'bearReserve',
  totemMend: 'spiritReserve',
  wholeness: 'wholeInSpirit',
  darkResilience: 'fiendBarrier',
  soulBastion: 'soulBastion',
  darkBlessing: 'fiendBarrier',
  eternalPact: 'fiendBarrier',
};

const RALLY_PASSAGE_SECONDS = 3;

export function nearbySupportAllies(world: World, p: Player, range: number): Player[] {
  return world.players.filter((a) => a.state === 'alive' && dist(p.pos, a.pos) <= range);
}

/** Both verses last eight seconds. A repeated verse refreshes, never adds stacks. */
export function beginSupportCast(world: World, p: Player, ab: PlayerAbilityDef): boolean {
  onSubclassFinisher(world, p, ab);
  const style = ab.visualStyle;
  const totemSpirit =
    ab.kind === 'selfBuff' &&
    (style === 'totemBear' || style === 'totemWolf' || style === 'totemMend')
      ? style
      : undefined;
  if (ab.mirrorImages) {
    const images = ab.mirrorImages;
    applyBuff(p, makeBuff('mirrorImages', images.count, images.duration, 'mirrorImages'));
    if (images.allyRange) {
      for (const ally of nearbySupportAllies(world, p, images.allyRange)) {
        if (ally === p) continue;
        const active = ally.buffs.find((b) => b.kind === 'mirrorImages' && b.remaining > 0);
        if (
          active &&
          (active.mult > 2 || (active.mult === 2 && active.remaining >= images.duration))
        )
          continue;
        applyBuff(ally, makeBuff('mirrorImages', 2, images.duration, 'mirrorImages'));
      }
    }
  }
  if (ab.kind === 'selfBuff' || ab.kind === 'groundZone') preparePrecision(world, p, ab);
  if (style === 'wholeness' && ab.kind === 'selfBuff')
    monkSubclassCue(world, p, 'wholeness', Math.atan2(p.aim.y, p.aim.x));
  const frontGuard = resolvedFrontGuard(ab);
  if (frontGuard?.parry)
    prepareMonkParry(
      p,
      frontGuard.duration,
      'shadowGuard',
      `parry:${damageOrigin(p, ab)}`,
      frontGuard.counter,
    );
  else if (frontGuard)
    grantFrontGuard(
      p,
      frontGuard.charges,
      frontGuard.duration,
      frontGuard.counter,
      frontGuard.projection,
      ab.visualStyle === 'rogueSpellShield'
        ? 'rogueSpellShield'
        : ab.visualStyle === 'knightWall'
          ? 'knightWall'
          : ab.visualStyle === 'lifePreserve'
            ? 'lifeVigil'
            : ab.visualStyle === 'entropicWard'
              ? 'propheticWard'
              : ab.visualStyle === 'lightWarding'
                ? 'lightFlareguard'
                : style === 'totemBear' || style === 'totemWolf' || style === 'barbarianRage'
                  ? 'totemGuard'
                  : undefined,
      `frontGuard:${damageOrigin(p, ab)}`,
    );
  if (totemSpirit)
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xd3f2d6,
      area: {
        kind: 'circle',
        style: totemSpirit,
        origin: { ...p.pos },
        radius: p.radius * 2.55,
        range: 0,
        angle: Math.atan2(p.aim.y, p.aim.x),
        halfAngle: 0,
      },
    });
  if (ab.visualStyle === 'championWind') {
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xa4efc5,
      area: {
        kind: 'circle',
        style: 'championWind',
        origin: { ...p.pos },
        radius: 42,
        range: 0,
        angle: Math.atan2(p.aim.y, p.aim.x),
        halfAngle: 0,
      },
    });
  }
  if (ab.visualStyle === 'knightWall') {
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xbce9ff,
      area: {
        kind: 'circle',
        style: 'knightWallSet',
        origin: { ...p.pos },
        radius: 43,
        range: 0,
        angle: Math.atan2(p.aim.y, p.aim.x),
        halfAngle: 0,
      },
    });
  }
  if (ab.steadfastDuration) {
    p.buffs = p.buffs.filter((b) => b.kind !== 'root');
    p.shove = null;
    applyBuff(p, {
      ...makeBuff('steadfast', 0, ab.steadfastDuration, 'steadfast'),
      totemSpirit,
      ...(style === 'monkWind' && { galeVisual: 'galeWard' }),
    });
  }
  if (ab.kind !== 'selfBuff' && ab.guardWindow) armMartialUtility(p, ab);
  if (ab.kind === 'selfBuff') {
    if (ab.iframes) applyBuff(p, makeBuff('invuln', 0, ab.iframes, 'divineGuard'));
    if (ab.cleanseOnHeal) cleanseMovement(p);
    if (!ab.components && ab.healOnUse && healPlayer(world, p, p, ab.healOnUse) > 0)
      supportCue(world, p, p, 'heal');
  }
  if (
    ab.visualStyle !== 'paladinHands' &&
    ab.visualStyle !== 'paladinBless' &&
    ab.visualStyle !== 'battleRally' &&
    ab.visualStyle !== 'bardInspiration' &&
    ab.visualStyle !== 'bardHealingWord' &&
    ab.visualStyle !== 'bardRefrain' &&
    (ab.kind === 'heal' ||
      ab.kind === 'buffAlly' ||
      (ab.absorption && ab.absorption.target !== 'self'))
  )
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xaecde1,
      area: {
        kind: 'circle',
        reach: true,
        origin: { ...p.pos },
        angle: 0,
        range: 0,
        radius: ab.range ?? 400,
        halfAngle: 0,
      },
    });
  if (ab.paladinAura && ab.paladinAura.kind !== 'renewal') armPaladinAura(world, p, ab);
  if (ab.absorption) {
    const nearby = nearbySupportAllies(world, p, ab.range ?? 420);
    const targets =
      ab.absorption.target === 'self'
        ? [p]
        : ab.absorption.target === 'nearby'
          ? nearby
          : nearby.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1);
    const siphon = ab.absorption.target === 'self' ? ab.absorption.curseSiphon : undefined;
    const candidates =
      siphon && p.state === 'alive' && p.hp > 0
        ? [...world.aliveBosses(), ...world.adds]
            .filter(
              (e) => e.hp > 0 && dist(p.pos, e.pos) <= siphon.range && personallyCursed(p.id, e),
            )
            .slice(0, siphon.maxTargets)
        : [];
    const marked = candidates.filter((enemy) => {
      const before = enemy.hp;
      if ('monsterId' in enemy) damageBoss(world, p, enemy, siphon!.amount);
      else damageAdd(world, p, enemy, siphon!.amount);
      if (enemy.hp >= before) return false;
      const pull = sub(p.pos, enemy.pos);
      world.events.push({
        t: 'skillArea',
        sourceId: p.id,
        side: 'player',
        color: 0xe48398,
        area: {
          kind: 'line',
          style: 'fiendSiphon',
          origin: { ...enemy.pos },
          angle: Math.atan2(pull.y, pull.x),
          range: Math.hypot(pull.x, pull.y),
          halfAngle: 0,
          radius: 0,
        },
      });
      return true;
    });
    const amount = ab.absorption.amount + (siphon ? marked.length * siphon.amount : 0);
    for (const ally of targets) {
      const gained = grantAbsorption(
        ally,
        healthScaledAbsorption(
          amount,
          ally.maxHp,
          getClass(ally.classes?.[0] ?? ally.classId).maxHp,
        ),
        ab.absorption.duration,
        false,
        ab.druidDelivery === 'pounce'
          ? 'natureBarrier'
          : style === 'monkWind' && ab.crossingGuard
            ? 'shelteredCrossing'
            : ab.visualStyle && ABSORPTION_ART[ab.visualStyle],
      );
      armReflection(world, p, ally, ab);
      if (gained <= 0) continue;
      if (style === 'wholeness') monkSubclassCue(world, ally, 'wholeInSpirit');
      onSubclassProtection(p, gained);
      supportCue(
        world,
        p,
        ally,
        'absorb',
        ab.visualStyle === 'mageTransfer',
        undefined,
        ab.visualStyle === 'paladinProtection',
        p.pos,
        undefined,
        style === 'bardInspiration' ? 'shelter' : undefined,
      );
      if (ab.visualStyle === 'paladinProtection')
        world.events.push({
          t: 'skillArea',
          sourceId: p.id,
          side: 'player',
          color: 0xffedb6,
          area: {
            kind: 'circle',
            style: 'paladinWard',
            origin: { ...ally.pos },
            radius: 40,
            range: 0,
            angle: 0,
            halfAngle: 0,
          },
        });
      if (ab.visualStyle === 'natureMend' || ab.druidDelivery === 'pounce')
        natureProtection(world, p, ally);
      // Cosmetic incoming links identify the marks supplying the barrier, without
      // consuming the curse. Bound to the same target cap.
      for (const enemy of marked)
        world.events.push({
          t: 'support',
          sourceId: enemy.id,
          targetId: p.id,
          from: { ...enemy.pos },
          pos: { ...p.pos },
          kind: 'absorb',
        });
    }
  }
  if (ab.wingLift) {
    for (const ally of nearbySupportAllies(world, p, 180)) {
      if (ally === p) continue;
      applyBuff(ally, makeBuff('flight', 0, 2, 'shelteringWings'));
      supportCue(world, p, ally, 'haste');
    }
  }
  if (ab.allyWard) {
    const ward = ab.allyWard;
    for (const ally of nearbySupportAllies(world, p, ward.range)) {
      if (ab.visualStyle === 'knightWall')
        world.events.push({
          t: 'skillArea',
          sourceId: p.id,
          side: 'player',
          color: 0xb5e5ff,
          area: {
            kind: 'circle',
            style: 'knightAegis',
            origin: { ...ally.pos },
            radius: 37,
            range: 0,
            angle: 0,
            halfAngle: 0,
          },
        });
      // The caster already receives the skill's own stronger ward.
      if (ally !== p) {
        applyBuff(ally, {
          ...makeBuff('damageTaken', ward.mult, ward.duration, 'sharedWard'),
          natureWard: ab.druidDelivery === 'roar',
        });
        if (ab.druidDelivery === 'roar') natureProtection(world, p, ally);
        if (ab.visualStyle === 'sorcererMirror') supportCue(world, p, ally, 'protect');
      }
    }
  }
  if (ab.bardSong === 'discord') {
    applyBuff(p, makeBuff('discord', 0, 8, 'bardDiscord'));
  }
  // A departure chorus commits only after its blink actually relocates.
  if (ab.kind === 'blink' && ab.whisperRefrain) return false;
  return spendSupportChorus(world, p, ab);
}

export function spendSupportChorus(world: World, p: Player, ab: PlayerAbilityDef): boolean {
  if (ab.bardSong !== 'chorus') return false;
  const ready = (kind: 'harmony' | 'discord') =>
    p.buffs.some((b) => b.kind === kind && b.remaining > 0);
  if (!ready('harmony') || !ready('discord')) return false;
  p.buffs = p.buffs.filter((b) => b.kind !== 'harmony' && b.kind !== 'discord');
  if (ab.rhapsody && world.scene === null) {
    world.groundZones = world.groundZones.filter((z) => !z.rally || z.ownerId !== p.id);
    spawnZone(world, {
      kind: 'sanctuary',
      pos: wrapPos({ x: p.pos.x + 200 * p.aim.x, y: p.pos.y + 200 * p.aim.y }),
      radius: 95,
      duration: 4,
      side: 'player',
      ownerId: p.id,
      damagePerTick: 0,
      healPerTick: 0,
      rally: {
        visitors: [],
        epoch: p.castEpoch ?? 0,
      },
    });
  }
  onSubclassChorus(world, p, ab.range ?? 420);
  // This chorus spends its verses on a departure afterimage, not a group rally.
  if (ab.kind === 'blink' && ab.whisperRefrain) return true;
  for (const ally of nearbySupportAllies(world, p, ab.range ?? 420)) {
    if (ab.cleanseOnHeal) cleanseMovement(ally);
    applyBuff(ally, makeBuff('moveSpeed', 1.15, ab.buffDuration ?? 6, 'chorusMove'));
    if (
      ab.visualStyle === 'bardInspiration' ||
      ab.visualStyle === 'bardBolster' ||
      ab.visualStyle === 'bardHymn'
    )
      supportCue(
        world,
        p,
        ally,
        'haste',
        undefined,
        undefined,
        undefined,
        p.pos,
        undefined,
        'chorus',
      );
  }
  return true;
}

function natureProtection(world: World, p: Player, ally: Player): void {
  world.events.push({
    t: 'skillArea',
    sourceId: p.id,
    side: 'player',
    color: 0xc6db9b,
    area: {
      style: 'druidBloom',
      kind: 'circle',
      origin: { ...ally.pos },
      angle: 0,
      range: 0,
      radius: ally.radius + 9,
      halfAngle: 0,
    },
  });
}

function emitPaladinBless(world: World, source: Player, target: Player): void {
  world.events.push({
    t: 'skillArea',
    sourceId: source.id,
    side: 'player',
    color: 0xffe3a1,
    area: {
      kind: 'circle',
      style: 'paladinBless',
      origin: { ...target.pos },
      radius: 38,
      range: 0,
      angle: 0,
      halfAngle: 0,
    },
  });
}

/** Only dedicated, effective heals trigger rescue, harmony and recovery territory. */
export function healSupportAlly(
  world: World,
  p: Player,
  target: Player,
  amount: number,
  ab: PlayerAbilityDef,
): number {
  if (ab.bardSong === 'harmony' && ab.whisperCast)
    spendSecret(world, p, ab.whisperCast, target.pos);
  if (ab.cleanseOnHeal) {
    const before = target.buffs.filter((buff) => buff.remaining > 0).length;
    cleanseMovement(target);
    if (target.buffs.filter((buff) => buff.remaining > 0).length < before) {
      if (ab.visualStyle === 'mageTransfer') supportCue(world, p, target, 'protect', true);
      if (ab.visualStyle === 'lifeCure') supportCue(world, p, target, 'protect', undefined, true);
      if (ab.visualStyle === 'natureMend') natureProtection(world, p, target);
    }
  }
  const rescue = target.hp <= target.maxHp * 0.35;
  const requested = amount * (rescue ? 1 + (ab.rescueHealBonus ?? 0) : 1);
  const due = target.faithWound?.amount ?? 0;
  const refrain = ab.visualStyle === 'bardRefrain';
  const bard = ab.visualStyle === 'bardHealingWord' || refrain;
  const effective = healPlayer(world, p, target, requested, bard);
  const paid = due - (target.faithWound?.amount ?? 0);
  if (ab.visualStyle === 'paladinBless' && (effective > 0 || paid > 0))
    emitPaladinBless(world, p, target);
  onSubclassOverheal(world, p, target, Math.max(0, requested - effective - paid));
  if (effective <= 0) {
    if (
      world.scene === null &&
      ab.rhapsody &&
      ab.bardSong === 'harmony' &&
      target.state === 'alive' &&
      target.hp === target.maxHp &&
      p.buffs.some((b) => b.kind === 'discord' && b.remaining > 0)
    ) {
      applyBuff(p, makeBuff('harmony', 0, 8, 'bardHarmony'));
      if (bard)
        world.events.push({
          t: 'skillArea',
          sourceId: p.id,
          side: 'player',
          color: 0xc1f5dc,
          area: {
            kind: 'circle',
            style: 'bardHarmony',
            origin: { ...p.pos },
            radius: p.radius,
            angle: 0,
            range: 0,
            halfAngle: 0,
          },
        });
    }
    return 0;
  }
  supportCue(
    world,
    p,
    target,
    'heal',
    ab.visualStyle === 'mageTransfer',
    ab.visualStyle === 'beastBond' || ab.visualStyle === 'lifeCure',
    ab.visualStyle === 'clericHeal' ||
      ab.visualStyle === 'lightFlash' ||
      ab.visualStyle === 'paladinHands',
    p.pos,
    undefined,
    refrain ? 'refrain' : bard ? (ab.recoveryZone ? 'rebirth' : 'healingWord') : undefined,
  );
  if (ab.visualStyle === 'clericHeal' || ab.visualStyle === 'lightFlash')
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xffe7a8,
      area: {
        kind: 'circle',
        style:
          ab.visualStyle === 'lightFlash'
            ? rescue
              ? 'lightRescue'
              : 'lightFlash'
            : ab.cleanseOnHeal
              ? 'clericMiracle'
              : 'clericHeal',
        origin: { ...target.pos },
        radius: 34,
        range: 0,
        angle: 0,
        halfAngle: 0,
      },
    });
  const canRewardRescue = rescue && p.state === 'alive' && p.hp > 0 && world.scene === null;
  if (ab.visualStyle === 'battleRally')
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xb6eced,
      area: {
        kind: 'circle',
        style: 'battleRally',
        origin: { ...target.pos },
        radius: 44,
        range: 0,
        angle: 0,
        halfAngle: 0,
      },
    });
  if (ab.visualStyle === 'paladinHands')
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xffc56e,
      area: {
        kind: 'circle',
        style: canRewardRescue && ab.rescueStrike ? 'paladinRescue' : 'paladinHands',
        origin: { ...target.pos },
        radius: 37,
        range: 0,
        angle: 0,
        halfAngle: 0,
      },
    });
  if (ab.visualStyle === 'beastBond')
    world.events.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xbdeba5,
      area: {
        kind: 'circle',
        style: rescue && ab.rescueStrike ? 'rescuingBond' : 'beastBond',
        origin: { ...target.pos },
        radius: 30,
        angle: 0,
        range: 0,
        halfAngle: 0,
      },
    });
  if (ab.kind === 'heal') {
    const boons = ab.components
      ? ab.components.effects.filter((e) => e.kind === 'buff' && e.target === 'allies')
      : [
          {
            kind: 'buff' as const,
            defMult: ab.buffDefMult,
            dmgMult: ab.buffDamageMult,
            moveMult: ab.buffMoveMult,
            duration: ab.buffDuration ?? 4,
          },
        ];
    for (const b of boons) {
      if (b.kind !== 'buff') continue;
      if (b.defMult != null)
        applyBuff(target, makeBuff('damageTaken', b.defMult, b.duration, 'healBoonDef'));
      if (b.dmgMult != null)
        applyBuff(target, {
          ...makeBuff('damageDealt', b.dmgMult, b.duration, 'healBoonDmg'),
          damageOrigin: damageOrigin(p, ab),
        });
      if (b.moveMult != null)
        applyBuff(target, makeBuff('moveSpeed', b.moveMult, b.duration, 'healBoonMove'));
      buffCues(world, p, target, {
        buffDefMult: b.defMult,
        buffDamageMult: b.dmgMult,
        buffMoveMult: b.moveMult,
      });
    }
  }
  if (ab.paladinAura?.kind === 'renewal') armPaladinAura(world, p, ab);
  if (ab.rescueHealBonus) {
    const ordinary = Math.min(effective * 0.25, target.maxHp * 0.15);
    const rescueBubble = rescue ? Math.min(effective * 0.75, target.maxHp * 0.3) : 0;
    grantAbsorption(target, ordinary + rescueBubble, 6, 'heal');
  }
  if (canRewardRescue && ab.rescueStrike) {
    const strike = ab.rescueStrike;
    const origin = damageOrigin(p, ab);
    const old = target.buffs.find(
      (b) => b.kind === 'rescueStrike' && b.remaining > 0 && b.damageOrigin === origin,
    );
    if (!old)
      applyBuff(target, {
        ...makeBuff('rescueStrike', strike.mult, strike.duration, `rescueStrike:${target.classId}`),
        damageOrigin: origin,
      });
    else {
      old.mult = Math.max(old.mult, strike.mult);
      old.remaining = Math.max(old.remaining, strike.duration);
    }
    supportCue(
      world,
      p,
      target,
      'empower',
      ab.visualStyle === 'mageTransfer',
      undefined,
      ab.visualStyle === 'paladinHands',
    );
  }
  if (ab.relayHeal && p.state === 'alive' && p.hp > 0 && world.scene === null) {
    const relay = ab.relayHeal;
    const other = world.players
      .filter(
        (a) =>
          a !== target &&
          a.state === 'alive' &&
          a.hp > 0 &&
          a.hp < a.maxHp &&
          dist(target.pos, a.pos) <= relay.radius,
      )
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id)[0];
    // Plain attributed healing: no rescue, overflow, verses, pet ward or another relay.
    if (other && healPlayer(world, p, other, effective * relay.fraction, refrain) > 0)
      supportCue(
        world,
        p,
        other,
        'heal',
        undefined,
        ab.visualStyle === 'natureMend' || ab.visualStyle === 'lifeCure',
        ab.visualStyle === 'paladinBless',
        target.pos,
        undefined,
        refrain ? 'refrainRelay' : undefined,
      );
  }
  onSubclassHeal(world, p, target, effective);
  if (ab.bardSong === 'harmony') applyBuff(p, makeBuff('harmony', 0, 8, 'bardHarmony'));
  if (ab.recoveryZone) placeRecoveryGrove(world, p, target, ab);
  return effective;
}

export function trySongRescue(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  range: number,
): boolean {
  if (
    !ab.recoveryZone?.rebirth ||
    world.scene !== null ||
    world.finished ||
    world.deadlineActive ||
    !reserveFont(world, p, ab)
  )
    return false;
  const target = world.players
    .filter((ally) => {
      if (
        ally.state !== 'downed' ||
        ally.downedTimer <= 0 ||
        world.fontRescues.some((rescue) => rescue.targetId === ally.id)
      )
        return false;
      const delta = sub(ally.pos, p.pos);
      const distance = Math.hypot(delta.x, delta.y);
      return distance <= range && p.aim.x * delta.x + p.aim.y * delta.y >= distance * 0.82;
    })
    .sort((a, b) => dist(p.pos, a.pos) - dist(p.pos, b.pos) || a.id - b.id)[0];
  if (!target) return false;
  placeRecoveryGrove(world, p, target, ab);
  supportCue(
    world,
    p,
    target,
    'heal',
    undefined,
    undefined,
    undefined,
    p.pos,
    undefined,
    'rebirth',
  );
  return true;
}

function placeRecoveryGrove(world: World, p: Player, target: Player, ab: PlayerAbilityDef): void {
  // One recovery field per caster across base/subclass/copied heals.
  world.groundZones = world.groundZones.filter((z) => !z.recovery || z.ownerId !== p.id);
  const field = ab.recoveryZone!;
  const font = field.rebirth ? reserveFont(world, p, ab) : undefined;
  if (font && target.state === 'downed') font.targetId = target.id;
  spawnZone(world, {
    kind: 'sanctuary',
    recovery: true,
    bardField: ab.visualStyle === 'bardHealingWord' ? 'rebirth' : undefined,
    revivalFont: font,
    natureArt:
      ab.visualStyle === 'battleRally'
        ? 'fieldAid'
        : ab.visualStyle === 'lightFlash'
          ? 'consecration'
          : undefined,
    color: ab.visualStyle === 'battleRally' ? 0xd1ad76 : 0x6bbf59,
    pos: { ...target.pos },
    radius: field.radius,
    duration: field.duration,
    side: 'player',
    ownerId: p.id,
    damagePerTick: 0,
    healPerTick: field.tickHeal,
  });
}

/** Called on actual travelled segments, so cover cannot grant protection through walls. */
export function guardCrossedAlly(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  from: Vec2,
  to: Vec2,
): boolean {
  if (
    !ab.crossingGuard ||
    p.state !== 'alive' ||
    p.hp <= 0 ||
    world.scene !== null ||
    dist(from, to) < 1e-6
  )
    return false;
  const guard = ab.crossingGuard;
  const path = sub(to, from);
  const lengthSq = path.x * path.x + path.y * path.y;
  const unobstructed = (a: Player) => {
    const d = sub(a.pos, from);
    const t = Math.max(0, Math.min(1, (d.x * path.x + d.y * path.y) / lengthSq));
    const closest = { x: from.x + path.x * t, y: from.y + path.y * t };
    return !world.obstacles.some((o) => segmentHitsCover(o, closest, a.pos));
  };
  const ally = world.players
    .filter(
      (a) =>
        a !== p &&
        a.state === 'alive' &&
        a.hp > 0 &&
        pointInSegment(a.pos, from, to, guard.width, a.radius) &&
        unobstructed(a),
    )
    .sort((a, b) => dist(from, a.pos) - dist(from, b.pos) || a.id - b.id)[0];
  if (!ally) return false;
  cleanseMovement(ally);
  if (guard.moveMult) {
    applyBuff(ally, makeBuff('moveSpeed', guard.moveMult, guard.duration, 'packCrossing'));
    supportCue(world, p, ally, 'haste');
  } else {
    if (guard.parry)
      prepareMonkParry(
        ally,
        guard.duration,
        'crossingWard',
        `parry:crossing:${damageOrigin(p, ab)}`,
      );
    else
      grantFrontGuard(
        ally,
        1,
        guard.duration,
        undefined,
        undefined,
        'crossingWard',
        `frontGuard:crossing:${damageOrigin(p, ab)}`,
      );
    supportCue(world, p, ally, 'protect');
  }
  return true;
}

/** A copied rescue needs no donor passive; zero/immune hits and damage ticks preserve it. */
export function takeRescueBonuses(p: Player, direct?: boolean): number[] {
  if (!direct || p.state !== 'alive' || p.hp <= 0) return [];
  const bonuses: number[] = [];
  p.buffs = p.buffs.filter((buff) => {
    const spends =
      buff.kind === 'rescueStrike' &&
      buff.remaining > 0 &&
      buff.source === `rescueStrike:${p.classId}`;
    if (spends) bonuses.push(buff.mult);
    return !spends;
  });
  return bonuses;
}

export function visitRhapsodyRallies(world: World): void {
  for (const z of world.groundZones) {
    const rally = z.rally;
    if (!rally || z.remaining <= 0) continue;
    const owner = world.players.find((p) => p.id === z.ownerId);
    if (
      !owner ||
      owner.state !== 'alive' ||
      owner.hp <= 0 ||
      (owner.castEpoch ?? 0) !== rally.epoch
    ) {
      z.remaining = 0;
      continue;
    }
    for (const ally of world.players) {
      if (
        ally.state !== 'alive' ||
        ally.hp <= 0 ||
        rally.visitors.includes(ally.id) ||
        dist(ally.pos, z.pos) > z.radius + ally.radius
      )
        continue;
      rally.visitors.push(ally.id);
      applyBuff(ally, makeBuff('rallyPassage', 0, RALLY_PASSAGE_SECONDS, 'rallyPassage'));
      const remainingFlight = ally.buffs.find((b) => b.source === 'rallyFlight')?.remaining ?? 0;
      applyBuff(
        ally,
        makeBuff('flight', 0, Math.max(remainingFlight, RALLY_PASSAGE_SECONDS), 'rallyFlight'),
      );
      supportCue(
        world,
        owner,
        ally,
        'haste',
        undefined,
        undefined,
        undefined,
        z.pos,
        undefined,
        'rally',
      );
    }
  }
}
