import type { PlayerAbilityDef } from './classes';
import type { BladeAreaStyle } from '../core/types';

export function weaponStyle(ab: PlayerAbilityDef): PlayerAbilityDef['basicPresentation'] {
  if (ab.visualStyle === 'lifeReproach') return ab.knockback ? 'lifeReproving' : 'lifeReproach';
  return ab.basicPresentation;
}

export function weaponWindup(style: BladeAreaStyle | 'arcaneBolt' | undefined): number {
  switch (style) {
    case 'lifeReproach':
    case 'lifeReproving':
      return 0.16;
    case 'axeSwing':
      return 0.12;
    case 'cleave':
    case 'holyStrike':
    case 'bardFlourish':
    case 'savageBite':
      return 0.075;
    default:
      return 0;
  }
}
