import type { PlayerAbilityDef } from '../content/classes';
import type { Player, SkillArea, Vec2 } from '../core/types';
import { applyBuff, makeBuff, type EventSink } from './combat';

export function monkSubclassCue(
  sink: EventSink,
  entity: { id: number; pos: Vec2; radius: number },
  style: NonNullable<SkillArea['style']>,
  angle = 0,
): void {
  sink.events.push({
    t: 'skillArea',
    sourceId: entity.id,
    side: 'player',
    color: 0xb8a0ef,
    area: {
      kind: 'circle',
      style,
      origin: { ...entity.pos },
      radius: entity.radius,
      range: 0,
      halfAngle: 0,
      angle,
    },
  });
}

export function preparePrecision(sink: EventSink, player: Player, ability: PlayerAbilityDef): void {
  if (!ability.prepareCrit) return;
  const incarnate =
    player.charUpgradeIds?.includes('mo_shadow_g_a') &&
    (ability.visualStyle === 'shadowStep' ||
      ability.visualStyle === 'shadowCloud' ||
      (ability.visualStyle === 'monkWind' && ability.slot === 'a2'));
  applyBuff(player, {
    ...makeBuff('precision', 1, ability.prepareCrit, 'preparedCrit'),
    ...(incarnate && { monkVisual: 'shadowPrecision' }),
  });
  if (incarnate)
    monkSubclassCue(sink, player, 'shadowPrecision', Math.atan2(player.aim.y, player.aim.x));
}
