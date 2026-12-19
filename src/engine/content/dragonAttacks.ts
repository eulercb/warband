/** The rear arc follows the tail. Breath sweeps across its full wind-up warning. */
export const DRAGON_TAIL_HALF = 1.43;
export const DRAGON_TAIL_EDGE = 0.23;
export const DRAGON_TAIL_TRAVEL = 0.35;
export const DRAGON_BREATH_SWEEP = Math.PI / 12;
export const DRAGON_BREATH_DURATION = 0.91;
export const DRAGON_BREATH_ADVANCE = 0.57;
export const DRAGON_LANDING_REACH = 2.07;

export function dragonAttackSector(
  id: string,
  angle: number,
  halfAngle: number,
): { angle: number; halfAngle: number } {
  if (id === 'tailSweep') return { angle: angle + Math.PI, halfAngle: DRAGON_TAIL_HALF };
  return { angle, halfAngle };
}
