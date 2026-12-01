import type { PlayerAbilityDef } from './classes';
export function auraText(a: NonNullable<PlayerAbilityDef['paladinAura']>): string {
  const effect =
    a.kind === 'bulwark'
      ? '15% less damage and 35% shorter control'
      : a.kind === 'pursuit'
        ? '18% move speed and one +25% melee hit per ally per activation'
        : a.kind === 'armament'
          ? 'one +40% direct hit per ally per activation, including ranged hits'
          : '10 HP/s recovery after an effective heal';
  const faith =
    a.kind === 'bulwark' && a.unyielding
      ? '; once per hero per aura, defer 50% of their first hit dealing at least 15% max HP or otherwise downing them (up to 25% max HP) for 3s; healing pays it first'
      : '';
  return `${a.kind} aura — follows you for ${a.duration}s within ${a.radius}u; ${effect}${faith}${a.counterOnDodge ? '; the first hit avoided during Divine Shield immunity readies a 4s +30% melee counter' : ''}; one active aura, strongest equivalent wins`;
}
