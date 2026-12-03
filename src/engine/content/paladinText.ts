import type { PlayerAbilityDef } from './classes';
export function auraText(a: NonNullable<PlayerAbilityDef['paladinAura']>): string {
  const effect =
    a.kind === 'bulwark'
      ? '15% less damage and 35% shorter control'
      : a.kind === 'pursuit'
        ? '18% move speed and one +25% melee hit per ally per activation'
        : a.kind === 'armament'
          ? '10% direct-hit lifesteal while inside; one +40% direct hit per ally per activation, including ranged hits'
          : '10 HP/s recovery after an effective heal';
  const faith =
    a.kind === 'bulwark' && a.unyielding
      ? '; defer 50% of incoming HP damage up to 40% max HP; adding debt refreshes its 3s timer; healing pays it first and frees room'
      : '';
  return `${a.kind} aura — follows you for ${a.duration}s within ${a.radius}u; ${effect}${faith}${a.counterOnDodge ? '; the first hit avoided during Divine Shield immunity readies a 4s +30% melee counter; overlap adds half the smaller counter bonus' : ''}; one active aura per caster; equivalent continuous effects do not stack`;
}
