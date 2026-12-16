import type { Add, Boss, Vec2 } from '../core/types';
import { dist } from '../core/torus';

interface HurtVolume {
  pos: Vec2;
  radius: number;
}

// A continuous core from the neck and skull to the strong base of the tail.
// The wing membranes and the decorative tip move far beyond this ground footprint.
const DRAGON_CORE = [
  { offset: -1.18, radius: 0.35 },
  { offset: -0.73, radius: 0.51 },
  { offset: 0, radius: 0.76 },
  { offset: 0.69, radius: 0.62 },
  { offset: 1.19, radius: 0.42 },
  { offset: 1.6, radius: 0.31 },
] as const;

export function bossHurtVolumes(boss: Boss): readonly HurtVolume[] {
  if (boss.monsterId !== 'dragon') return [boss];
  const cos = Math.cos(boss.facing);
  const sin = Math.sin(boss.facing);
  return DRAGON_CORE.map(({ offset, radius }) => ({
    pos: {
      x: boss.pos.x + cos * offset * boss.radius,
      y: boss.pos.y + sin * offset * boss.radius,
    },
    radius: radius * boss.radius,
  }));
}

export function bossOverlapsCircle(boss: Boss, center: Vec2, radius: number): boolean {
  return bossHurtVolumes(boss).some((volume) => dist(center, volume.pos) <= radius + volume.radius);
}

export function foeOverlapsCircle(foe: Boss | Add, center: Vec2, radius: number): boolean {
  return 'monsterId' in foe
    ? bossOverlapsCircle(foe, center, radius)
    : dist(center, foe.pos) <= radius + foe.radius;
}
