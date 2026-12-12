import type { PlayerAbilityDef } from './classes';
import type { BladeAreaStyle } from '../core/types';

export function weaponStyle(ab: PlayerAbilityDef): BladeAreaStyle | undefined {
  if (ab.visualStyle === 'lifeReproach') return ab.knockback ? 'lifeReproving' : 'lifeReproach';
  if (ab.visualStyle === 'divineSmite') return ab.pull ? 'magneticOath' : 'divineSmite';
  if (ab.visualStyle === 'wrathfulSmite') return ab.knockback ? 'exilingJudgment' : 'wrathfulSmite';
  if (ab.visualStyle === 'knightBash') return ab.pull ? 'thunderclap' : 'knightBash';
  if (ab.visualStyle === 'championEarth') return ab.pull ? 'turningEarth' : 'championEarth';
  if (ab.visualStyle === 'berserkerCleave') return 'axeSwing';
  if (ab.visualStyle === 'championRiposte') return 'championRiposte';
  if (ab.visualStyle === 'battleTrip')
    return ab.controlDamageBonus ? 'exploitFooting' : 'battleTrip';
  if (ab.basicPresentation === 'bardFlourish' && ab.knockback) return 'bardSweepingFlourish';
  return ab.basicPresentation === 'arcaneBolt' ? undefined : ab.basicPresentation;
}

export function weaponWindup(style: BladeAreaStyle | undefined): number {
  switch (style) {
    case 'lifeReproach':
    case 'lifeReproving':
      return 0.16;
    case 'divineSmite':
    case 'magneticOath':
    case 'wrathfulSmite':
    case 'exilingJudgment':
    case 'knightBash':
    case 'thunderclap':
    case 'axeSwing':
      return 0.12;
    case 'cleave':
    case 'holyStrike':
    case 'bardFlourish':
    case 'bardSweepingFlourish':
    case 'savageBite':
      return 0.075;
    default:
      return 0;
  }
}
