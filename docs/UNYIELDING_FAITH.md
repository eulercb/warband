# Unyielding Faith: a recovery window

The owner merged and tested the Relentless Vengeance tuning in #188. This
delivery addresses the next open support finding, Devotion's Unyielding Faith.

## How it plays

Divine Shield and Aura of Protection start a Bulwark. Every hit that reaches
HP inside the aura puts half its damage into that hero’s pending pool, capped
at 40% of maximum HP. Every addition resets the three-second timer. A blocked
hit or a hit received while the pool is full leaves the timer running. Healing
frees capacity by paying the pool first.

Heal before the timer ends. Healing pays the pending amount before restoring
HP, so a small heal can avert the deferred damage without moving the HP bar.
Any unpaid amount comes out of HP when the timer expires. It already passed the
original defenses and does not trigger another block, immunity check or
retaliation. Players can see the ready charge or the pending amount and timer.

Every hero tracks their own debt and capacity. The HUD shows the pending
amount and countdown and warns if settlement would be lethal. A bright
countdown ring marks the recipient in the arena. The debt stays on the
recipient after leaving or replacing the aura. Downing clears it before a
revival. Overlapping auras contribute to the same cap, with attribution in
player ID order.

## Kit and implementation

This replaces the old nearby weakness, proactive melee counter, heal haste,
suppression, ward and cleanse riders. Covenant of Steel readies a counter
on the first hit avoided during Divine Shield immunity. This route changes when a received hit is paid and when to
spend healing. Projected Guard, Reflection and Living Refuge operate earlier
through contact or movement, while Faith starts once a hit reaches HP.

Every Devotion first pick has Divine Shield and Lay on Hands. Smite can help
sustain a follow-up, Sacred Weapon trades the remaining Bulwark for Armament,
Bless offers another heal, and Aura of Protection offers a second way to start
Bulwark. Existing aura replacement rules still apply. Ordinary ranks improve
availability or payload. Unbreakable's frontal blocks defer the opportunity
until a hit reaches HP. Unbroken Circle keeps its control protection, and
Blessed Hands continues to use actual HP for its rescue threshold. Heals keep
their normal target selection. Dedicated heals, field ticks, Renewal, potions
and regeneration pay the pending wound. Repayment cannot also fund overflow
absorption or count as HP restored.

The bounded Sol 6.2 High review supported this approach over automatically
transferring damage or moving an ally. The owner merged and tested #189, liked deferral, and asked for independent
protection and clearer feedback in crowded fights. The latest follow-up accumulates damage across the aura’s lifetime and raises the cap so healing between hits can keep the protection working.

The Bulwark effect carries a rigid 32-value Forge premium. Native and reworked
readouts show the retained behavior, and the synthesis test casts a real
composed receiver. A build with no retained Bulwark can bank the identity
until it can use it.

## Playtest and next step

Try letting Shield's invulnerability absorb the opening hit, then take a
follow-up inside Bulwark. Compare using Lay on Hands immediately with saving
it until a wound appears. In co-op, try taking a group hit, then check that everyone has an independent countdown. A party hit and an overlapping second aura also have
focused engine cases.

This follow-up is bundled with [Battle Rhapsody](BATTLE_RHAPSODY.md).
Whole-system tuning, acquisition and grafts, and the visual milestone follow.
