import type { PlayerAbilityDef } from '../content/classes';
import type { GroundZone, SkillArea, Vec2 } from '../core/types';
import type { EventSink } from './combat';

export function rogueFieldArt(
  style: PlayerAbilityDef['visualStyle'],
  range: number,
  allyMoveMult?: number,
): GroundZone['rogueField'] {
  if (style === 'rogueSmoke') return (allyMoveMult ?? 0) >= 1.4 ? 'cover' : 'smoke';
  if (style === 'rogueSnare') return range === 0 ? 'livingSnare' : 'snare';
  return undefined;
}

export function rogueContactCue(
  sink: EventSink,
  target: { id: number; pos: Vec2; radius: number },
  style: SkillArea['style'],
  angle = 0,
  amplified = false,
  origin = target.pos,
): void {
  sink.events.push({
    t: 'skillArea',
    sourceId: target.id,
    side: 'player',
    color: 0xffffff,
    area: {
      kind: 'circle',
      style,
      origin: { ...origin },
      radius: target.radius,
      range: 0,
      halfAngle: 0,
      angle,
      amplified,
    },
  });
}
