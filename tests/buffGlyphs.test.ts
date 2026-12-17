import { describe, it, expect } from 'vitest';
import { buffBadges, buffLabel } from '../src/render/overlays/buffGlyphs';
import type { BuffView, BuffKind } from '../src/engine/core/types';

const buff = (kind: BuffKind, remaining: number, mult = 1): BuffView => ({ kind, remaining, mult });

describe('buffBadges', () => {
  it('returns nothing for missing / empty buff lists', () => {
    expect(buffBadges(undefined)).toEqual([]);
    expect(buffBadges([])).toEqual([]);
  });

  it('labels a solid freeze separately from a daze', () => {
    const [frost, stun] = buffBadges([{ ...buff('stun', 2), visual: 'ice' }, buff('stun', 1)]);
    expect(frost.label).toBe('Frozen solid');
    expect(stun.label).toBe('Stunned');
  });

  it('describes stun and invuln', () => {
    const [stun] = buffBadges([buff('stun', 2)]);
    expect(stun.glyph).toBe('💫');
    expect(stun.good).toBe(false);
    expect(stun.label).toBe('Stunned');

    const [inv] = buffBadges([buff('invuln', 2)]);
    expect(inv.glyph).toBe('✨');
    expect(inv.good).toBe(true);
  });

  it('describes silence', () => {
    const [sil] = buffBadges([buff('silence', 3)]);
    expect(sil.glyph).toBe('🔇');
    expect(sil.color).toBe(0xc06cff);
    expect(sil.good).toBe(false);
    expect(sil.label).toBe('Silenced');
  });

  it('describes root (item 9)', () => {
    const [rooted] = buffBadges([buff('root', 3)]);
    expect(rooted.glyph).toBe('🌿');
    expect(rooted.good).toBe(false);
    expect(rooted.label).toBe('Rooted');
  });

  it('describes castSlow → Sluggish (item 9) and flight → Airborne (item 7)', () => {
    const [slug] = buffBadges([buff('castSlow', 3, 1.4)]);
    expect(slug.glyph).toBe('⏳');
    expect(slug.good).toBe(false);
    expect(slug.label).toBe('Sluggish');

    const [air] = buffBadges([buff('flight', 5)]);
    expect(air.glyph).toBe('🕊️');
    expect(air.good).toBe(true);
    expect(air.label).toBe('Airborne');
  });

  it('splits moveSpeed into slow (mult<1) vs haste (mult>=1)', () => {
    expect(buffBadges([buff('moveSpeed', 3, 0.5)])[0]).toMatchObject({
      glyph: '🐌',
      good: false,
      label: 'Slowed',
    });
    expect(buffBadges([buff('moveSpeed', 3, 1.4)])[0]).toMatchObject({
      glyph: '💨',
      good: true,
      label: 'Hastened',
    });
  });

  it('splits damageDealt into empower (mult>=1) vs weaken (mult<1)', () => {
    expect(buffBadges([buff('damageDealt', 3, 1)])[0]).toMatchObject({ glyph: '💪', good: true });
    expect(buffBadges([buff('damageDealt', 3, 0.7)])[0]).toMatchObject({
      glyph: '🔻',
      good: false,
    });
  });

  it('splits damageTaken into shield (mult<=1) vs vulnerable (mult>1)', () => {
    expect(buffBadges([buff('damageTaken', 3, 1)])[0]).toMatchObject({ glyph: '🛡️', good: true });
    expect(buffBadges([buff('damageTaken', 3, 1.5)])[0]).toMatchObject({
      glyph: '💔',
      good: false,
    });
  });

  it('ignores unknown buff kinds', () => {
    expect(buffBadges([buff('unknownKind' as BuffKind, 3)])).toEqual([]);
  });

  it('rounds remaining up, with a floor of 1 second', () => {
    expect(buffBadges([buff('stun', 2.1)])[0].secs).toBe(3);
    expect(buffBadges([buff('stun', 0.2)])[0].secs).toBe(1);
    expect(buffBadges([buff('stun', 0)])[0].secs).toBe(1);
  });

  it('dedupes by glyph, keeping the longest remaining', () => {
    const badges = buffBadges([buff('stun', 2), buff('stun', 5), buff('stun', 1)]);
    expect(badges).toHaveLength(1);
    expect(badges[0].secs).toBe(5);
  });

  it('surfaces a constant flyer (item 1) as a permanent, no-countdown Airborne badge', () => {
    // A constant flyer (MonsterDef.flying) carries no timed 'flight' buff, so the
    // `flying` flag synthesises the chip. It must read as permanent (no shrinking
    // timer), which is what tells it apart from a timed Dragon take-off.
    const [air] = buffBadges(undefined, 4, true);
    expect(air.glyph).toBe('🕊️');
    expect(air.good).toBe(true);
    expect(air.label).toBe('Airborne');
    expect(air.permanent).toBe(true);
    // Empty / absent buff lists still surface the constant status.
    expect(buffBadges([], 4, true)).toHaveLength(1);
  });

  it('keeps the constant flyer badge first (surviving the cap) alongside real buffs', () => {
    const badges = buffBadges([buff('stun', 2), buff('moveSpeed', 3, 0.5)], 4, true);
    expect(badges[0].glyph).toBe('🕊️');
    expect(badges[0].permanent).toBe(true);
    expect(badges.map((b) => b.glyph)).toContain('💫');
  });

  it('the permanent flight badge is not overwritten by a same-glyph timed flight buff', () => {
    const badges = buffBadges([buff('flight', 9)], 4, true);
    expect(badges).toHaveLength(1);
    expect(badges[0].permanent).toBe(true);
    expect(badges[0].secs).toBe(0);
  });

  it('leaves non-flyers byte-identical (flying defaults to false)', () => {
    const buffs = [buff('stun', 2)];
    expect(buffBadges(buffs)).toEqual(buffBadges(buffs, 4, false));
    expect(buffBadges(buffs, 4, false).some((b) => b.glyph === '🕊️')).toBe(false);
  });

  it('caps the number of badges returned', () => {
    const many = [
      buff('stun', 2),
      buff('invuln', 2),
      buff('moveSpeed', 2, 1.5),
      buff('damageDealt', 2, 1.5),
      buff('damageTaken', 2, 1.5),
    ];
    expect(buffBadges(many)).toHaveLength(4); // default cap
    expect(buffBadges(many, 2)).toHaveLength(2);
  });
});

describe('buffLabel', () => {
  it('renders a compact one-line summary', () => {
    expect(buffLabel([buff('stun', 2), buff('invuln', 3)])).toBe('💫2 ✨3');
  });

  it('is empty when nothing surfaces', () => {
    expect(buffLabel([])).toBe('');
    expect(buffLabel([buff('unknownKind' as BuffKind, 3)])).toBe('');
  });

  it('honours the cap', () => {
    const many = [buff('stun', 2), buff('invuln', 2), buff('moveSpeed', 2, 1.5)];
    expect(buffLabel(many, 1).split(' ')).toHaveLength(1);
  });

  it('renders a constant flyer with the glyph alone — no countdown number (item 1)', () => {
    expect(buffLabel(undefined, 4, true)).toBe('🕊️');
    // Timed buffs keep their seconds; the permanent flight glyph stays bare.
    expect(buffLabel([buff('stun', 2)], 4, true)).toBe('🕊️ 💫2');
  });
});
