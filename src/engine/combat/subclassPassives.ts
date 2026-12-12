import { prepareMonkParry } from './martial';
import { supportCue } from './visualCues';
import { refundRecharge } from '../content/abilityLimits';
import { prepareCompanionWard } from './companions';
import { cleanseMovement, grantFrontGuard } from './defense';
import { grantAbsorption } from './absorption';
import { isBurstControl } from '../core/control';
import { dist } from '../core/torus';
import { healPlayer, type EventSink } from './combat';
import type { World } from '../world/world';
import { personallyCursed } from '../core/curses';
import { monkSubclassCue } from './monkSubclass';
/** Bounded passive hooks. All state is host-owned; no randomness or recursive hits. */
import type { Buff, Player } from '../core/types';
import type { PlayerAbilityDef } from '../content/classes';
import { getSubclassPassive } from '../content/subclassPassives';

const PREFIX = 'subclass:';
function putBuff(p: { buffs: Buff[] }, buff: Buff): void {
  const old = p.buffs.findIndex((b) => b.source === buff.source);
  if (old >= 0) p.buffs[old] = buff;
  else p.buffs.push(buff);
}

/** Active effects expire on a class change; proc cooldowns are never reset by swaps. */
export function setSubclassPassive(p: Player, id: string | undefined): void {
  p.buffs = p.buffs.filter(
    (b) => b.kind !== 'whisperRefrain' || b.source === `whisperRefrain:${p.classId}`,
  );
  p.buffs = p.buffs.filter(
    (b) => b.kind !== 'fortune' || b.source === `subclass:fortune:${p.classId}`,
  );
  if (p.subclassPassiveId === id) return;
  p.whisperSecret = undefined;
  p.buffs = p.buffs.filter((b) => b.kind !== 'secretReady' && b.kind !== 'refrainEcho');
  p.buffs = p.buffs.filter((b) => !b.source.startsWith(PREFIX));
  delete p.spiritCompanion;
  p.subclassPassiveId = id;
}

export function tickSubclassPassives(p: Player, dt: number): void {
  if (!p.subclassPassiveCooldowns) return;
  for (const id of Object.keys(p.subclassPassiveCooldowns))
    p.subclassPassiveCooldowns[id] = Math.max(0, p.subclassPassiveCooldowns[id] - dt);
}

function offCooldown(p: Player, id: string): boolean {
  return (p.subclassPassiveCooldowns?.[id] ?? 0) <= 0;
}
function spendCooldown(p: Player, id: string, seconds = 6): void {
  p.subclassPassiveCooldowns ??= {};
  p.subclassPassiveCooldowns[id] = seconds;
}

export function onSubclassAbility(p: Player, ab: PlayerAbilityDef): void {
  if (
    p.subclassPassiveId === 'wild_spell_weave' &&
    ab.slot !== 'basic' &&
    ab.prepareSurge &&
    !(
      (ab.kind === 'blink' || ab.kind === 'dash') &&
      !ab.steadfastDuration &&
      p.buffs.some((b) => b.kind === 'root' && b.remaining > 0)
    ) &&
    offCooldown(p, 'wild_spell_weave')
  ) {
    putBuff(p, {
      kind: 'wildWeave',
      mult: 2,
      remaining: 6,
      source: PREFIX + 'wildMemory',
      weaveSlot: ab.slot,
    });
  }

  const passive = getSubclassPassive(p.subclassPassiveId);
  if (
    passive?.id !== 'trickster_spellblade' ||
    ab.slot === 'basic' ||
    ab.kind === 'meleeCone' ||
    ((ab.kind === 'blink' || ab.kind === 'dash') && p.buffs.some((b) => b.kind === 'root')) ||
    !offCooldown(p, passive.id)
  )
    return;
  spendCooldown(p, passive.id);
  putBuff(p, { kind: 'spellblade', mult: 1.2, remaining: 5, source: PREFIX + passive.id });
}

export function preparedSubclassCritBonus(p: Player): number {
  return p.subclassPassiveId === 'assassin_opening' ? 0.2 : 0;
}

interface Target {
  id?: number;
  hp: number;
  maxHp: number;
  buffs: Buff[];
}
interface PassiveHit {
  direct?: boolean;
  prepared?: boolean;
  melee?: boolean;
}
/** Only connecting, positive hits call this; misses and invulnerability preserve readiness. */
export function subclassDamageMultiplier(p: Player, target: Target, hit?: PassiveHit): number {
  switch (p.subclassPassiveId) {
    case 'light_refulgence': {
      const ready =
        hit?.direct && p.buffs.find((b) => b.kind === 'radiantCharge' && b.remaining > 0);
      if (!ready) return 1;
      p.buffs.splice(p.buffs.indexOf(ready), 1);
      putBuff(target, { kind: 'castSlow', mult: 1.3, remaining: 3, source: 'lightRefulgence' });
      return 1.25;
    }
    case 'assassin_opening':
      return hit?.prepared &&
        target.hp <= target.maxHp * (p.charUpgradeIds?.includes('ro_assassin_g_a') ? 0.5 : 0.35)
        ? p.charUpgradeIds?.includes('ro_assassin_g_a')
          ? 1.3
          : 1.15
        : 1;
    case 'trickster_spellblade': {
      const cunning = p.charUpgradeIds?.includes('ro_trickster_g_a');
      const sleight = p.charUpgradeIds?.includes('ro_trickster_g_b');
      const ready =
        (hit?.melee || (cunning && hit?.direct)) &&
        p.buffs.find((b) => b.kind === 'spellblade' && b.remaining > 0);
      if (!ready) return 1;
      p.buffs.splice(p.buffs.indexOf(ready), 1);
      if (cunning) {
        putBuff(target, {
          kind: 'moveSpeed',
          mult: 0.65,
          remaining: 2,
          source: 'cunningSpellbladeMove',
        });
        putBuff(target, {
          kind: 'castSlow',
          mult: 1.3,
          remaining: 2,
          source: 'cunningSpellblade',
          rogueVisual: 'rogueCunning',
        });
      }
      if (sleight) {
        grantFrontGuard(p, 1, 3, undefined, undefined, 'rogueSleight', 'frontGuard:trickster');
        putBuff(p, {
          kind: 'moveSpeed',
          mult: 1.25,
          remaining: 2,
          source: 'sleightSpellblade',
          rogueVisual: 'rogueSleightSpeed',
        });
      }
      return ready.mult;
    }
    case 'old_one_dread_insight':
      return personallyCursed(p.id, target) &&
        target.buffs.some(
          (b) =>
            b.remaining > 0 &&
            (b.kind === 'root' ||
              b.kind === 'stun' ||
              (b.kind === 'moveSpeed' && b.mult < 1) ||
              (b.kind === 'castSlow' && b.mult > 1) ||
              (b.kind === 'damageDealt' && b.mult < 1)),
        )
        ? 1.08
        : 1;
    default:
      return 1;
  }
}

/** Personal curse damage sustains Fiend and builds a visible, nonstacking reserve. */
export function onSubclassCursedHit(
  sink: EventSink,
  p: Player,
  target: Target,
  effective: number,
): void {
  const id = 'fiend_soul_ember';
  if (
    p.subclassPassiveId !== id ||
    effective <= 0 ||
    p.state !== 'alive' ||
    p.hp <= 0 ||
    !personallyCursed(p.id, target) ||
    !offCooldown(p, id)
  )
    return;
  const healed = healPlayer(sink, p, p, p.maxHp * 0.05);
  const shield = grantAbsorption(p, Math.max(15, p.maxHp * 0.12), 6);
  if (healed <= 0 && shield <= 0) return;
  spendCooldown(p, id);
  if (shield > 0)
    sink.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: p.id,
      from: { ...p.pos },
      pos: { ...p.pos },
      kind: 'absorb',
    });
}

/** Positive direct hits only: neither zone ticks nor invulnerable hits spend a gate. */
export function onSubclassDirectHit(
  sink: EventSink,
  p: Player,
  target: Target,
  effective: number,
  direct?: boolean,
  melee?: boolean,
  counter?: boolean,
  controlOnHit = false,
): void {
  const id = p.subclassPassiveId;
  if (!direct || effective <= 0 || p.state !== 'alive' || p.hp <= 0) return;
  if (id === 'wild_spell_weave' && offCooldown(p, id)) {
    const weave = p.buffs.find((b) => b.kind === 'wildWeave' && b.remaining > 0);
    if (!weave?.weaveSlot) return;
    if (refundRecharge(p, weave.weaveSlot, 2) <= 0)
      putBuff(p, { kind: 'moveSpeed', mult: 1.2, remaining: 2, source: PREFIX + 'weaveSpeed' });
    p.buffs.splice(p.buffs.indexOf(weave), 1);
    spendCooldown(p, id);
    sink.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: p.id,
      from: { ...p.pos },
      pos: { ...p.pos },
      kind: 'haste',
      spellWeave: true,
    });
    return;
  }
  if (id === 'hunter_quarry') {
    putBuff(target, { kind: 'damageTaken', mult: 1.1, remaining: 3, source: 'hunterQuarry' });
    return;
  }
  if (id === 'champion_reprise' && counter && offCooldown(p, id) && p.hp < p.maxHp) {
    healPlayer(sink, p, p, Math.min(20, p.maxHp * 0.08));
    spendCooldown(p, id);
    return;
  }
  if (id === 'battle_opening' && target.buffs.some(isBurstControl) && offCooldown(p, id)) {
    putBuff(p, {
      kind: 'counter',
      mult: 1.3,
      remaining: 4,
      source: PREFIX + id,
    });
    putBuff(target, { kind: 'castSlow', mult: 1.3, remaining: 3, source: 'battleOpening' });
    spendCooldown(p, id);
    return;
  }
  const aura = p.paladinAura;
  if (
    id === 'vengeance_procession' &&
    melee &&
    aura &&
    aura.remaining > 0 &&
    aura.classId === p.classId &&
    !aura.passiveExtended
  ) {
    aura.remaining = Math.min(aura.duration + 2, aura.remaining + 2);
    aura.passiveExtended = true;
    putBuff(target, { kind: 'moveSpeed', mult: 0.75, remaining: 2, source: 'vengeanceProcession' });
    return;
  }
  if (
    (id !== 'evoker_arcane_cadence' && id !== 'abjurer_binding_ward') ||
    !(target.buffs.some(isBurstControl) || (id === 'evoker_arcane_cadence' && controlOnHit)) ||
    !offCooldown(p, id)
  )
    return;
  if (id === 'evoker_arcane_cadence') {
    let reduced = false;
    for (const slot of ['a1', 'a2', 'a3', 'sub1', 'sub2'] as const) {
      const remaining = p.cooldowns[slot];
      if (remaining == null || remaining <= 0) continue;
      reduced = refundRecharge(p, slot, 4) > 0 || reduced;
    }
    const held = p.buffs.some((b) => b.kind === 'evocation' && b.remaining > 0);
    if (!reduced && held) return;
    if (!held)
      putBuff(p, { kind: 'evocation', mult: 1.25, remaining: 6, source: PREFIX + 'evocation' });
  } else {
    if (grantAbsorption(p, Math.max(20, p.maxHp * 0.1), 5, false, 'arcaneWard') <= 0) return;
  }
  spendCooldown(p, id);
  sink.events.push({
    t: 'support',
    sourceId: p.id,
    targetId: p.id,
    from: { ...p.pos },
    pos: { ...p.pos },
    kind: id === 'abjurer_binding_ward' ? 'absorb' : 'empower',
  });
}

export function onSubclassSurge(p: Player, sink?: EventSink): void {
  const id = 'draconic_surge_ascent';
  if (p.subclassPassiveId !== id || !offCooldown(p, id)) return;
  const dragon = p.charUpgradeIds?.includes('so_draconic_g_a');
  const flight = p.buffs
    .filter((b) => b.kind === 'flight' && b.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining)[0];
  if (flight) {
    flight.remaining = Math.max(flight.remaining, Math.min(9, flight.remaining + (dragon ? 2 : 1)));
    flight.draconicFlight = true;
  } else
    putBuff(p, {
      kind: 'flight',
      mult: 0,
      remaining: dragon ? 4 : 2,
      source: PREFIX + id,
      draconicFlight: true,
    });
  putBuff(p, { kind: 'moveSpeed', mult: 1.2, remaining: 3, source: PREFIX + 'ascentSpeed' });
  const shield = grantAbsorption(
    p,
    Math.max(dragon ? 30 : 20, p.maxHp * (dragon ? 0.15 : 0.1)),
    dragon ? 4 : 3,
  );
  if (sink) {
    sink.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: p.id,
      from: { ...p.pos },
      pos: { ...p.pos },
      kind: 'haste',
    });
    if (shield > 0)
      sink.events.push({
        t: 'support',
        sourceId: p.id,
        targetId: p.id,
        from: { ...p.pos },
        pos: { ...p.pos },
        kind: 'absorb',
      });
  }
  spendCooldown(p, id);
}

/** Called only after a real two-verse chorus, never ordinary Inspiration spam. */
export function onSubclassChorus(world: World, p: Player, range: number): void {
  const id = p.subclassPassiveId;
  if (id !== 'valor_rallying_chorus' || !offCooldown(p, id)) return;
  spendCooldown(p, id, 8);
  for (const ally of world.players) {
    if (ally.state !== 'alive' || ally.hp <= 0 || dist(p.pos, ally.pos) > range) continue;
    putBuff(ally, { kind: 'rallyingBeat', mult: 1.5, remaining: 5, source: PREFIX + id });
    world.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: ally.id,
      from: { ...p.pos },
      pos: { ...ally.pos },
      kind: 'protect',
      bardArt: 'rallyBeat',
    });
  }
}

export function onSubclassHeal(
  _world: World,
  p: Player,
  recipient: Player,
  effective: number,
): void {
  prepareCompanionWard(p, recipient, effective);
  onSubclassProtection(p, effective);
}

/** Only an effective heal or a real direct shield gain may ready Light's follow-through. */
export function onSubclassProtection(p: Player, effective: number): void {
  const id = 'light_refulgence';
  if (
    p.subclassPassiveId !== id ||
    p.state !== 'alive' ||
    p.hp <= 0 ||
    effective <= 0 ||
    !offCooldown(p, id)
  )
    return;
  if (p.buffs.some((b) => b.kind === 'radiantCharge' && b.remaining > 0)) return;
  putBuff(p, { kind: 'radiantCharge', mult: 1.25, remaining: 6, source: PREFIX + id });
  spendCooldown(p, id);
}

export function onSubclassOverheal(world: World, p: Player, target: Player, unused: number): void {
  const id = 'life_abundance';
  if (
    p.subclassPassiveId !== id ||
    p.state !== 'alive' ||
    p.hp <= 0 ||
    unused <= 0 ||
    !offCooldown(p, id)
  )
    return;
  if (
    grantAbsorption(target, Math.min(Math.max(25, target.maxHp * 0.12), unused * 0.5), 6, 'heal') <=
    0
  )
    return;
  spendCooldown(p, id);
  supportCue(world, p, target, 'absorb');
}

export function onSubclassAura(world: World, p: Player, radius: number): void {
  const id = 'devotion_anchor';
  if (p.subclassPassiveId !== id || !offCooldown(p, id)) return;
  for (const ally of world.players) {
    if (ally.state !== 'alive' || ally.hp <= 0 || dist(p.pos, ally.pos) > radius) continue;
    cleanseMovement(ally);
    ally.shove = null;
    putBuff(ally, { kind: 'steadfast', mult: 0, remaining: 2, source: PREFIX + id + ':' + p.id });
    world.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: ally.id,
      from: { ...p.pos },
      pos: { ...ally.pos },
      kind: 'protect',
    });
  }
  spendCooldown(p, id, 8);
}

/** Fires once at resolution, on both native and composed paths. */
export function onSubclassFinisher(world: World, p: Player, ab: PlayerAbilityDef): void {
  if (p.state !== 'alive' || p.hp <= 0) return;
  const id = p.subclassPassiveId;
  if (ab.momentumUsed && id === 'berserker_rampage') {
    putBuff(p, {
      kind: 'rampage',
      mult: Math.min(3, ab.momentumUsed),
      remaining: 4,
      source: PREFIX + id,
    });
  }
  if (ab.momentumUsed && id === 'totem_shelter' && offCooldown(p, id)) {
    let gained = false;
    for (const ally of world.players) {
      if (
        ally.state !== 'alive' ||
        ally.hp <= 0 ||
        dist(ab.finisherOrigin ?? p.pos, ally.pos) > 180
      )
        continue;
      if (
        grantAbsorption(
          ally,
          Math.max(
            8 + 4 * Math.min(3, ab.momentumUsed),
            ally.maxHp * (0.04 + 0.02 * Math.min(3, ab.momentumUsed)),
          ),
          4,
          false,
          'spiritShelter',
        ) <= 0
      )
        continue;
      gained = true;
      world.events.push({
        t: 'support',
        sourceId: p.id,
        targetId: ally.id,
        from: { ...(ab.finisherOrigin ?? p.pos) },
        pos: { ...ally.pos },
        kind: 'absorb',
      });
    }
    if (gained) {
      spendCooldown(p, id);
      world.events.push({
        t: 'skillArea',
        sourceId: p.id,
        side: 'player',
        color: 0xf8d7a3,
        area: {
          kind: 'circle',
          style: 'spiritShelter',
          origin: { ...(ab.finisherOrigin ?? p.pos) },
          radius: 180,
          range: 0,
          angle: 0,
          halfAngle: 0,
        },
      });
    }
  }
  if (!ab.flowUsed) return;
  if (id === 'openhand_flowguard') prepareMonkParry(p, 3, 'flowguard', 'parry:flowguard');
  if (id === 'shadow_rhythm' && offCooldown(p, id)) {
    let reduced = false;
    for (const slot of ['a1', 'a2', 'a3', 'sub1', 'sub2'] as const) {
      const skill =
        slot === 'sub1' || slot === 'sub2' ? p.subAbilities?.[slot] : p.abilities?.[slot];
      if (!skill || (skill.kind !== 'dash' && skill.kind !== 'blink')) continue;
      const remaining = p.cooldowns[slot] ?? 0;
      if (remaining <= 0) continue;
      reduced = refundRecharge(p, slot, 2) > 0 || reduced;
    }
    const protectedMobility = Object.entries(p.rechargeLocks?.[p.classId] ?? {}).some(
      ([slot, remaining]) => {
        const skill =
          slot === 'sub1' || slot === 'sub2'
            ? p.subAbilities?.[slot]
            : p.abilities?.[slot as 'a1' | 'a2' | 'a3'];
        return remaining > 0 && (skill?.kind === 'dash' || skill?.kind === 'blink');
      },
    );
    if (!reduced && protectedMobility) {
      p.buffs = p.buffs.filter((b) => b.kind !== 'root' && !(b.kind === 'moveSpeed' && b.mult < 1));
      putBuff(p, {
        kind: 'steadfast',
        mult: 1,
        remaining: 1,
        source: PREFIX + 'shadowRhythm',
        monkVisual: 'shadowRhythm',
      });
    }
    if (reduced || protectedMobility) {
      spendCooldown(p, id, 4);
      monkSubclassCue(world, p, 'shadowRhythm', Math.atan2(p.aim.y, p.aim.x));
    }
  }
}
