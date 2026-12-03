import type { PlayerAbilityDef } from '../content/classes';
import type { Player } from '../core/types';

/** A repeat cast refreshes its own contribution. Independent casters and slots retain theirs. */
export function damageOrigin(caster: Player, ability: PlayerAbilityDef): string {
  return `${caster.id}:${caster.classId}:${ability.slot}`;
}

/** Rank positive bonuses by size so application order never affects the result. */
export function stackDamageBonuses(multipliers: number[]): number {
  const bonuses = multipliers.filter((mult) => mult > 1).sort((a, b) => b - a);
  return bonuses.reduce((total, mult, rank) => total + (mult - 1) * 0.5 ** rank, 1);
}
