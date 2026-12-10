/** Bounded martial skill interactions. Ordinary buff timers carry all readiness. */
import {
  BLOOD_PRICE,
  BLOOD_LEECH,
  HUNT_STEP,
  MOMENTUM_HOLD,
  meleeMomentumTime,
  FLOW_EXTENSION_CAP,
  flowConeEffects,
  FLOW_AREA,
  FLOW_STUN,
} from '../content/martialRules';
import type { Buff, Player } from '../core/types';
import type { PlayerAbilityDef } from '../content/classes';
function put(p: Player, buff: Buff): void {
  // Repeated triggers from the same source refresh its existing readiness.
  const index = p.buffs.findIndex((b) => b.source === buff.source);
  if (index < 0) p.buffs.push(buff);
  else {
    const old = p.buffs[index];
    if (buff.kind === 'counter' && old.remaining > 0) {
      buff.mult = Math.max(buff.mult, old.mult);
      buff.remaining = Math.max(buff.remaining, old.remaining);
    }
    p.buffs[index] = buff;
  }
}
function ready(p: Player, kind: Buff['kind']): Buff | undefined {
  return p.buffs.find((b) => b.kind === kind && b.remaining > 0);
}
export function armMartialUtility(p: Player, ab: PlayerAbilityDef): void {
  if (ab.guardWindow)
    put(p, {
      kind: 'guard',
      mult: 1.3,
      remaining: ab.guardWindow,
      source: `martialGuard:${p.classId}:${ab.slot}`,
    });
  const window = ab.momentumWindow ?? 0;
  const hunt = ab.wolfHunt ?? 0;
  if (window > hunt)
    put(p, {
      kind: 'rageRhythm',
      mult: hunt > 0 ? window - hunt : 0,
      remaining: window,
      source: `rageRhythm:${p.classId}:${ab.slot}`,
    });
  if (hunt > 0) {
    const current = ready(p, 'wolfHunt');
    if (!current) p.huntDistance = 0;
    if (!current || current.remaining <= hunt)
      put(p, {
        kind: 'wolfHunt',
        mult: 0,
        remaining: hunt,
        source: 'wolfHunt',
        ...(ab.visualStyle === 'totemWolf' && { totemSpirit: 'totemWolf' }),
      });
  }
  if (ab.bloodRage && (ready(p, 'bloodRage')?.remaining ?? 0) <= ab.bloodRage)
    put(p, {
      kind: 'bloodRage',
      mult: BLOOD_LEECH,
      remaining: ab.bloodRage,
      source: 'bloodRage',
      rageVisual:
        ab.visualStyle === 'berserkerFrenzy'
          ? 'berserkerFrenzy'
          : ab.visualStyle === 'barbarianRage'
            ? 'undyingRage'
            : undefined,
    });
}

export function prepareMartialFlow(p: Player, ab: PlayerAbilityDef): void {
  if (ab.prepareFlow)
    put(p, {
      kind: 'flow',
      mult: 0,
      remaining: ab.prepareFlow,
      source: 'martialFlow',
      flowExtended: 0,
    });
}
/** First real, nonlethal guarded hit readies a counter; dodges/zero hits do not. */
export function armCovenantCounter(p: Player): void {
  p.buffs = p.buffs.filter((buff) => buff.kind !== 'covenantCounter');
  p.buffs.unshift({ kind: 'covenantCounter', mult: 1.3, remaining: 4, source: 'covenantCounter' });
}

export function onGuardedDamage(p: Player): void {
  for (const guard of p.buffs.filter((b) => b.kind === 'guard' && b.remaining > 0)) {
    p.buffs.splice(p.buffs.indexOf(guard), 1);
    put(p, {
      kind: 'counter',
      mult: guard.mult,
      remaining: 4,
      source: `guardCounter:${guard.source}`,
    });
  }
}
export function preparedCounter(p: Player): Buff | undefined {
  return ready(p, 'covenantCounter') ?? ready(p, 'counter');
}

/** Collect eligible preparations from a connecting hit for the outgoing damage pool. */
export function takeMartialBonuses(p: Player, melee?: boolean, direct?: boolean): number[] {
  const bonuses: number[] = [];
  p.buffs = p.buffs.filter((buff) => {
    const spends =
      buff.remaining > 0 &&
      ((melee &&
        (buff.kind === 'counter' ||
          buff.kind === 'covenantCounter' ||
          buff.kind === 'auraStrike')) ||
        (direct && buff.kind === 'oathStrike'));
    if (spends) bonuses.push(buff.mult);
    return !spends;
  });
  return bonuses;
}
/** Parry is armed after the entire cone, never chained across its victims. */
export function onParryHit(p: Player, ab: PlayerAbilityDef, dealt: number): void {
  if (dealt <= 0 || p.state !== 'alive' || p.hp <= 0) return;
  if (ab.kind === 'meleeCone') {
    for (const challenge of p.buffs.filter((b) => b.kind === 'challengeReady' && b.remaining > 0)) {
      p.buffs.splice(p.buffs.indexOf(challenge), 1);
      put(p, {
        kind: 'counter',
        mult: challenge.mult,
        remaining: 4,
        source: `challengeCounter:${challenge.damageOrigin ?? challenge.source}`,
      });
    }
  }
  if (!ab.parryOnHit) return;
  put(p, {
    kind: 'counter',
    mult: 1.3,
    remaining: 4,
    source: `parryCounter:${p.classId}:${ab.slot}`,
  });
  put(p, { kind: 'parryReady', mult: 0.6, remaining: ab.parryOnHit, source: 'parryDef' });
}

export function prepareMonkParry(
  p: Player,
  duration: number,
  visual: 'flowguard' | 'crossingWard' | 'shadowGuard',
  source: string,
  counter?: number,
): void {
  put(p, {
    kind: 'parryReady',
    mult: 0.6,
    remaining: duration,
    source,
    monkVisual: visual,
    parryCounter: counter,
  });
}

export function spendParry(p: Player, incoming: number): number {
  if (incoming <= 0) return incoming;
  const parry = ready(p, 'parryReady');
  if (!parry) return incoming;
  p.buffs.splice(p.buffs.indexOf(parry), 1);
  if (parry.parryCounter)
    put(p, {
      kind: 'counter',
      mult: parry.parryCounter,
      remaining: 4,
      source: `parryCounter:${parry.source}`,
      monkVisual: 'shadowCounter',
    });
  return incoming * parry.mult;
}
/** Voluntary blood cost bypasses wards, causes no hit procs, and cannot kill. */
export function tickBloodPrice(p: Player, dt: number): void {
  const blood = ready(p, 'bloodRage');
  if (!blood || p.state !== 'alive' || p.hp <= 0 || dt <= 0) return;
  p.hp = Math.min(p.hp, Math.max(1, p.hp - p.maxHp * BLOOD_PRICE * Math.min(dt, blood.remaining)));
}
export function directHitHealing(
  p: Player,
  effective: number,
  direct: boolean | undefined,
): number {
  return direct && effective > 0 && p.state === 'alive' && p.hp > 0
    ? effective * ((ready(p, 'bloodRage')?.mult ?? 0) + (ready(p, 'armamentLeech')?.mult ?? 0))
    : 0;
}
function gainMomentum(p: Player): void {
  const stacks = Math.min(3, (ready(p, 'momentum')?.mult ?? 0) + 1);
  put(p, { kind: 'momentum', mult: stacks, remaining: MOMENTUM_HOLD, source: 'martialMomentum' });
  put(p, { kind: 'momentumBeat', mult: 0, remaining: 0.4, source: 'momentumBeat' });
}
/** Only resolved, ordinary walking is credited; teleports and shoves are excluded by World. */
export function onHuntWalk(p: Player, distance: number): void {
  if (!ready(p, 'wolfHunt') || p.state !== 'alive' || distance <= 0) return;
  p.huntDistance = Math.min(HUNT_STEP, (p.huntDistance ?? 0) + distance);
  if (p.huntDistance >= HUNT_STEP && !ready(p, 'momentumBeat')) {
    p.huntDistance = 0;
    gainMomentum(p);
  }
}
/** One momentum beat per 0.4s; Flow extensions share a 1s lifetime budget. */
export function onMartialHit(
  p: Player,
  effective: number,
  melee: boolean | undefined,
  flowExtend?: number,
): void {
  if (effective <= 0 || p.state !== 'alive') return;
  const flow = flowExtend && ready(p, 'flow');
  if (flow) {
    const extension = Math.min(
      flowExtend,
      Math.max(0, FLOW_EXTENSION_CAP - (flow.flowExtended ?? 0)),
    );
    flow.remaining += extension;
    flow.flowExtended = (flow.flowExtended ?? 0) + extension;
  }
  if (melee && !ready(p, 'momentumBeat') && meleeMomentumTime(p.buffs) > 0) gainMomentum(p);
}
/** Commit finisher preparation after normal cast gates, carrying the resolved def. */
export function consumeMartialFinishers(p: Player, ab: PlayerAbilityDef): PlayerAbilityDef {
  let out = ab;
  const rampage = ab.slot === 'basic' && ready(p, 'rampage');
  if (rampage) {
    p.buffs.splice(p.buffs.indexOf(rampage), 1);
    out = {
      ...out,
      damage: out.damage * (1 + rampage.mult * 0.1),
      ...(out.kind === 'meleeCone' ? { range: (out.range ?? 70) + rampage.mult * 8 } : {}),
    };
  }
  const momentum = ab.spendsMomentum && ready(p, 'momentum');
  if (momentum) {
    p.buffs.splice(p.buffs.indexOf(momentum), 1);
    out = {
      ...out,
      momentumUsed: momentum.mult,
      ...(out.landingDamage != null
        ? { landingDamage: out.landingDamage * (1 + momentum.mult * 0.1) }
        : {}),
      damage: out.damage * (1 + momentum.mult * 0.1),
      ...(out.zoneTickDamage != null
        ? { zoneTickDamage: out.zoneTickDamage * (1 + momentum.mult * 0.1) }
        : {}),
      ...(out.kind === 'meleeCone'
        ? { range: (out.range ?? 70) + momentum.mult * 8 }
        : { radius: (out.radius ?? (out.kind === 'dash' ? 120 : 130)) + momentum.mult * 10 }),
    };
  }
  if (out.momentumUsed && out.components && out.kind === 'groundZone')
    out = {
      ...out,
      components: {
        ...out.components,
        effects: out.components.effects.map((e) =>
          e.kind === 'zone'
            ? {
                ...e,
                zone: { ...e.zone, radius: out.radius!, tickDamage: out.zoneTickDamage ?? 0 },
              }
            : e,
        ),
      },
    };
  const flow = ab.consumesFlow && ready(p, 'flow');
  if (flow) {
    p.buffs.splice(p.buffs.indexOf(flow), 1);
    out = { ...out, castTime: 0, flowUsed: true };
    if (out.kind === 'projectile') out.freeze = Math.max(out.freeze ?? 0, FLOW_STUN);
    else if (out.kind === 'groundZone') {
      out.radius = (out.radius ?? 130) + FLOW_AREA;
      out.slowMult = Math.min(out.slowMult ?? 1, 0.6);
      out.slowDuration = Math.max(out.slowDuration ?? 0, 0.8);
      if (out.components)
        out.components = {
          ...out.components,
          effects: out.components.effects.map((e) =>
            e.kind === 'zone'
              ? {
                  ...e,
                  zone: {
                    ...e.zone,
                    radius: out.radius!,
                    slowMult: Math.min(e.zone.slowMult ?? 1, 0.6),
                    slowDuration: Math.max(e.zone.slowDuration ?? 0, 0.8),
                  },
                }
              : e,
          ),
        };
    } else if (out.kind === 'meleeCone') out = { ...out, ...flowConeEffects(out) };
    else out.radius = (out.radius ?? 130) + FLOW_AREA;
  }
  return out;
}
