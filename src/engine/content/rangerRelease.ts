import { resolvedShadowCommit, type PlayerAbilityDef } from './classes';

const RELEASE_TIMES: Partial<Record<NonNullable<PlayerAbilityDef['visualStyle']>, number>> = {
  quarryArrow: 0.31,
  hunterVolley: 0.29,
  rangerRain: 0.32,
  rangerStand: 0.32,
  rangerSnare: 0.24,
  berserkerChain: 0.19,
  monkStrike: 0.16,
};

export function mobileReleaseTime(ability: PlayerAbilityDef | undefined): number {
  const style = ability?.visualStyle;
  if (ability?.visualStyle === 'monkStrike' && (ability.flowUsed || resolvedShadowCommit(ability)))
    return 0;
  return (style && RELEASE_TIMES[style]) || 0;
}
