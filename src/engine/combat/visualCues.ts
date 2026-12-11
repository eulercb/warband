/** Cosmetic recipient feedback. Target selection and effect resolution stay authoritative. */
import type { BardSupportArt, Player, GroundZone, SupportCueKind, Vec2 } from '../core/types';
import type { World } from '../world/world';
export function supportCue(
  world: World,
  source: Player,
  target: Player,
  kind: SupportCueKind,
  mageTransfer?: boolean,
  natureRelay?: boolean,
  radiant?: boolean,
  from: Vec2 = source.pos,
  rage?: boolean,
  bardArt?: BardSupportArt,
): void {
  world.events.push({
    t: 'support',
    sourceId: source.id,
    targetId: target.id,
    from: { ...from },
    pos: { ...target.pos },
    kind,
    ...(mageTransfer && { mageTransfer }),
    ...(natureRelay && { natureRelay }),
    ...((radiant || source.classId === 'cleric') && { radiant: true }),
    ...(rage && { rage }),
    ...(bardArt && { bardArt }),
  });
}
export function buffCues(
  world: World,
  source: Player,
  target: Player,
  effects: {
    buffDefMult?: number;
    buffDamageMult?: number;
    buffMoveMult?: number;
    grantsFlight?: number;
    visualStyle?: string;
  },
): void {
  const radiant = effects.visualStyle === 'clericBlessing';
  const rage = effects.visualStyle === 'barbarianRage' || effects.visualStyle === 'berserkerFrenzy';
  const bard =
    effects.visualStyle === 'bardInspiration'
      ? 'inspiration'
      : effects.visualStyle === 'bardHymn'
        ? 'hymn'
        : effects.visualStyle === 'bardBolster'
          ? 'bolster'
          : undefined;
  if (effects.buffDamageMult)
    supportCue(
      world,
      source,
      target,
      'empower',
      undefined,
      undefined,
      radiant,
      source.pos,
      rage,
      bard,
    );
  if (effects.buffDefMult)
    supportCue(
      world,
      source,
      target,
      'protect',
      undefined,
      undefined,
      radiant,
      source.pos,
      undefined,
      bard,
    );
  if (effects.buffMoveMult || effects.grantsFlight)
    supportCue(
      world,
      source,
      target,
      'haste',
      undefined,
      undefined,
      radiant,
      source.pos,
      rage,
      bard,
    );
}

/** Use actual zone payloads, including Forge mixtures, rather than ability names/colors. */
export function zoneSupportKinds(z: GroundZone): SupportCueKind[] {
  if (z.side !== 'player') return [];
  const kinds: SupportCueKind[] = [];
  if (z.healPerTick > 0) kinds.push('heal');
  if (z.overflowShield) kinds.push('absorb');
  if (z.allyBuff?.defMult) kinds.push('protect');
  if (z.allyBuff?.dmgMult) kinds.push('empower');
  if (z.allyBuff?.moveMult) kinds.push('haste');
  return kinds;
}
