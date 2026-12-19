import { pointInCone, sub, wrapPos } from '../core/torus';
import type { Vec2 } from '../core/types';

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

/** Shared ground projection of the Dragon's committed jaw. */
export function dragonBreathOrigin(body: Vec2, facing: number, radius: number): Vec2 {
  const reach = radius * 2.12;
  return wrapPos({ x: body.x + Math.cos(facing) * reach, y: body.y + Math.sin(facing) * reach });
}

export function dragonBreathContains(
  target: Vec2,
  origin: Vec2,
  angle: number,
  reach: number,
  halfAngle: number,
  radius: number,
): boolean {
  const offset = sub(target, origin);
  return (
    offset.x * Math.cos(angle) + offset.y * Math.sin(angle) >= 0 &&
    pointInCone(target, origin, angle, reach, halfAngle, radius)
  );
}
