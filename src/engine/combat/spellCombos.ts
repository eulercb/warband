import type { EventSink } from './combat';
import { onSubclassSurge } from './subclassPassives';
import { isBurstControl } from '../core/control';
export const MAX_SURGE_STACKS = 3;
export const METEOR_LANE_SPACING = 22;

/** Shared authored spell interactions; copied skills retain their own behavior. */
import type { Player, Boss, Add } from '../core/types';
import type { PlayerAbilityDef } from '../content/classes';

export function controlledSpellMultiplier(target: Boss | Add, bonus: number | undefined): number {
  return bonus && target.buffs.some(isBurstControl) ? 1 + bonus : 1;
}

/** Evoker's held payoff is reserved at cast start; basics, zones and utility cannot waste it. */
export function consumeEvocation(p: Player, ab: PlayerAbilityDef): PlayerAbilityDef {
  if (
    ab.slot === 'basic' ||
    ab.damage <= 0 ||
    !['projectile', 'pbaoe', 'meleeCone'].includes(ab.kind)
  )
    return ab;
  const charge = p.buffs.find((b) => b.kind === 'evocation' && b.remaining > 0);
  if (!charge || p.subclassPassiveId !== 'evoker_arcane_cadence') return ab;
  p.buffs.splice(p.buffs.indexOf(charge), 1);
  return { ...ab, damage: ab.damage * 1.25, castTime: (ab.castTime ?? 0) * 0.5 };
}

/** Reserve all prepared stacks at cast start, even for a wind-up spell. */
export function consumeSpellSurge(
  p: Player,
  ab: PlayerAbilityDef,
  sink?: EventSink,
): PlayerAbilityDef {
  if (!ab.consumesSurge) return ab;
  const index = p.buffs.findIndex((b) => b.kind === 'spellSurge' && b.remaining > 0);
  if (index < 0) return ab;
  const [{ mult }] = p.buffs.splice(index, 1);
  const stacks = Math.max(1, Math.min(MAX_SURGE_STACKS, Math.floor(mult)));
  onSubclassSurge(p, sink);
  const count = Math.max(1, ab.projCount ?? 1);
  // Zone-payload fusions keep their original delivery: extra shots must not duplicate zones.
  const twin =
    ab.surgeTwin &&
    ab.kind === 'projectile' &&
    !ab.components?.effects.some((e) => e.kind === 'zone');
  return {
    ...ab,
    ...(ab.surgeRider?.interrupt
      ? { thoughtBreakCast: { spent: false, ownerClass: p.classId } }
      : {}),
    ...(ab.surgeRider?.halfAngleDeg && ab.kind === 'meleeCone'
      ? {
          halfAngleDeg: Math.max(
            ab.halfAngleDeg ?? 45,
            Math.min(80, (ab.halfAngleDeg ?? 45) + ab.surgeRider.halfAngleDeg),
          ),
        }
      : {}),
    ...(ab.surgeRider?.radius && ab.kind === 'pbaoe'
      ? { radius: (ab.radius ?? 150) + ab.surgeRider.radius }
      : {}),
    ...(ab.surgeRider?.castSlow
      ? {
          castSlow: Math.max(ab.castSlow ?? 1, ab.surgeRider.castSlow),
          castSlowDuration: Math.max(ab.castSlowDuration ?? 0, ab.surgeRider.castSlowDuration ?? 3),
        }
      : {}),
    ...(ab.surgeRider?.pierce &&
    ab.kind === 'projectile' &&
    !ab.impactRadius &&
    !ab.components?.effects.some((e) => e.kind === 'zone')
      ? { pierce: (ab.pierce ?? 0) + ab.surgeRider.pierce }
      : {}),
    ...(ab.surgeRider?.spreadDeg != null && ab.kind === 'projectile'
      ? { spreadDeg: Math.min(ab.spreadDeg ?? 0, ab.surgeRider.spreadDeg) }
      : {}),
    damage: ab.damage * ((110 + stacks * 10) / 100) * (twin ? count / (count + stacks) : 1),
    castTime: (ab.castTime ?? 0) * 0.5,
    ...(twin
      ? {
          projCount: count + stacks,
          ...(ab.visualStyle === 'sorcererMeteor' && { meteorSalvoCount: count + stacks }),
          spreadDeg: Math.max(4, Math.min(ab.spreadDeg ?? 0, ab.surgeRider?.spreadDeg ?? Infinity)),
        }
      : {}),
  };
}

export function heldSpellSurge(p: Player): number {
  const mult = p.buffs.find((b) => b.kind === 'spellSurge' && b.remaining > 0)?.mult ?? 0;
  return Math.min(MAX_SURGE_STACKS, Math.floor(mult));
}

export function prepareSpellSurge(p: Player, ab: PlayerAbilityDef): void {
  if (!ab.prepareSurge) return;
  const buff = {
    kind: 'spellSurge' as const,
    mult: 1,
    remaining: ab.prepareSurge,
    source: 'spellSurge',
  };
  const index = p.buffs.findIndex((b) => b.kind === 'spellSurge');
  if (index < 0) p.buffs.push(buff);
  else {
    const old = p.buffs[index];
    p.buffs[index] = {
      ...buff,
      mult: p.classId === 'sorcerer' ? Math.min(MAX_SURGE_STACKS, Math.floor(old.mult) + 1) : 1,
      remaining: Math.max(old.remaining, buff.remaining),
    };
  }
}
