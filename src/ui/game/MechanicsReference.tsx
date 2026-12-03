/** Shared rules live here so reward cards can focus on what their choice changes. */
export default function MechanicsReference() {
  return (
    <details className="wb-mechanics-reference">
      <summary tabIndex={0}>Combat &amp; upgrade rules</summary>
      <p>
        Upgrade cards describe changes to a skill. Effects they do not mention stay in place. “Gains
        +5%” adds to a bonus: 20% becomes 25%. “5% more damage” multiplies damage by 1.05.
      </p>
      <p>
        When independent timed damage buffs and prepared hits qualify together, the largest damage
        bonus counts in full. The next counts at half value, the third at one-quarter, and so on.
        Recasting the same buff refreshes it. Prepared bonuses spend only on their eligible
        contacts. Critical hits, backstabs, and effects tied to a particular enemy follow their own
        rules.
      </p>
      <p>
        Haste and upgrades share recharge limits. Nonbasic skills cannot recharge in less than 4s;
        lasting effects usually reserve another 2s of recovery. A listed recharge improvement may
        stop helping once a limit is reached. Basics use their own faster limit.
      </p>
      <p>
        Movement distance and area size are capped to fit the arena. Absorption takes damage before
        health, grows with maximum health, and shares a cap of 50% of the recipient’s maximum
        health. Repeated shields do not all add together. Frontal guard charges do not stack; a
        weaker guard does not replace a stronger one. Flight avoids ground hazards; direct attacks
        can still hit flyers.
      </p>
      <p>
        Each class equips four grands: two for starting skills (including the basic attack and
        grafts), one for a chosen subclass skill, and one identity. Only the active class’s grands
        apply. Earned alternatives stay available for free swaps between fights.
      </p>
      <p>
        Sorcerers bank up to three Spell Surge stacks. A preparer adds one stack and refreshes the
        shared timer. Eligible spells spend the bank for +20%, +30% or +40% total damage and half
        wind-up when applicable. Extra projectiles split that total. Other classes keep one stack.
      </p>
      <p>
        Whispered Doom spends a prepared Surge when its special starts. Its first successful direct
        boss interruption cancels that wind-up or channel into ordinary recovery and starts the
        interrupted ability's normal cooldown. The boss then resists Thought Break for 8s across the
        whole party. Damage must connect before the attack resolves; misses spend the prepared cast.
        Idle bosses, adds, immunity and already-created projectiles or hazards are unaffected.
        Native basics preserve Surge. A copied/Forge Thought Break needs no Surge and gains no Surge
        damage or cast-speed bonus; its description identifies the direct carrier, including a basic
        fallback when the random starting special cannot hit directly.
      </p>
      <p>
        Unbroken Champion projects Taunt and Shield Wall's existing blocks into a 120u-wide shield
        60u ahead, turning with aim. Hostile shots crossing it spend one block and ready your melee
        counter, protecting bodies behind it and preventing that shot's contact effects. Bodies or
        cover reached first still intercept first. Body blocks share the same pool; projected blocks
        still cost a charge during i-frames. Each emitted cone or boss-centered pulse spends one
        block to protect everyone fully behind the shield; each beam tick costs another block. Tall
        obstacles and Aperture barricades also stop these attacks. Low rubble stops projectiles
        only. Targeted ground impacts, placed hazards and enemy movement bypass the projection. Cyan
        rings mark players currently covered against an incoming wave; moving or exhausting charges
        can expose them. Downing, class changes and expiry remove it. The visible line and pips show
        the active guard and remaining blocks; stronger-guard precedence applies.
      </p>
      <p>
        Silence locks every special skill, including subclass skills, Return and Ember. Basic
        attacks remain available. The purple status shows remaining time, or asks you to leave an
        antimagic pool while it keeps refreshing the effect. After leaving, the lingering silence
        counts down. A crossed speech bubble marks affected heroes in the arena.
      </p>
      <p>
        Grand Tactician immediately steers every eligible enemy hit by a direct special, including
        different victims of one volley. Each foe moves at most 80u once per cast and has 6s shared
        recovery. Hold movement when pressing the skill to choose direction; standing still pushes
        away. The short slide starts in the hit frame, including during windups and channels, and
        attack countdowns continue. Body-bound cones and bursts move with the caster. A charge keeps
        its heading and length from its moved origin. Ground marks and already placed hazards stay
        fixed. Tracking beams keep their target; moving their source can break range or gain cover.
        Other knockback or pulls combine with steering; cover can stop travel. Roots and Steadfast
        prevent steering. Basic attacks and damage ticks do not steer.
      </p>
      <p>
        Perfect Maneuver lets a new press of Taunt, Shield Wall, Menacing Roar or Rally while moving
        start a step of up to 180u in that direction. The defensive effect resolves where you cast,
        then you move; no target, hit or counter is needed. Standing still holds position. Movement
        has a shared 6s personal recovery; casting while stationary does not spend it. Holding a
        skill with autofire does not repeat the step. It grants no immunity and ends at solid cover.
        Roots prevent travel while allowing the defensive cast; stuns prevent the cast and incoming
        knockback can interrupt travel. Copied and Forge maneuvers use these same rules: steering
        fits direct special strikes and footwork fits defensive utility specials. Class changes
        discard pending movement; old delayed hits cannot restore it.
      </p>
      <p>
        Elder Mind opens two consecutive boss reveals from a positive direct hit, without a curse.
        Move 1/2 is followed automatically by 2/2 after the first ends or is interrupted; the second
        uses the boss's actual next decision. Each pending read lasts up to 8s. Hits cannot refresh
        or refill the window. After move two ends, Mind closed blocks all readers of that boss for
        8s. Invalid or expired pending reads also close the window. Loss of the original reader
        prevents an unstarted second reveal. Violet footprints reserve early aim; boss-centered
        rings follow the boss, beams track their victim and hazards form at release. Revealed cues
        last through the actual wind-up/channel. Copied/Forge reads share this contract, with a
        basic fallback for a utility starting special.
      </p>
      <p>
        Infernal Aperture fixes an entrance and exit along your setup aim. Only your shots crossing
        the entrance forward with enough clearance route; the exit keeps setup aim plus authored
        spread. Conduit travel costs the original shot's range and takes distance ÷ speed in time.
        Cover and enemies before entry and after exit still intercept; the intervening space is
        bypassed. Mouths adjust up to 108u to find clear space. A temporary 96u-wide midpoint
        barricade blocks physical shots and hostile approach; allies can walk through it. Enemies
        detour, and blocked routes dissolve the barricade. Targeted ground impacts and placed
        hazards can still hit you. If no safe barricade fits, the mouths still open; if no nearby
        lane fits, the follow-up ember remains usable. One fresh press of the owning skill fires an
        ember from your current position toward current aim, without refreshing buffs or cooldown.
        Holding/autofire cannot fire it. An earned Shadow Reprise return takes priority on a shared
        Forge slot. Gate expiry stops new entry; admitted shots finish transit. Downing, death,
        changing class or replacing the owning skill cancels pending transit.
      </p>
      <p>
        Shadow Reprise leaves a departure anchor for up to 6s. A later prepared direct hit
        (including a killing hit) unlocks up to 2s to return. Release and press the owning skill
        again; holding or autofire cannot return you. You must stay within the outbound blink's
        range. Roots, silence, stun, casting and forced movement block returning. The original
        cooldown keeps running; returning grants no cast effects or immunity. Forge's portable
        version accepts any later direct hit and can anchor a nonblink skill at its cast position.
        Its card lists the resulting duration and range. An owning cast's own delayed hits cannot
        unlock its return. Changing class or replacing the skill discards the anchor.
      </p>
      <p>
        Whispers spends one learned secret on a fixed apparition. Normal fear retreats for up to
        1.4s/160u; field fear tries for up to 3s/300u. Slows, roots and cover matter. Taunt or an
        immobile target can reject fear without spending the secret. Committed attacks finish first.
        False quarries redirect the next targeted attack, not an attack already winding up; allies
        standing beside the double can still be hit. Words’ conversion affects one add, never a
        boss.
      </p>
      <p>
        Moon claws can also release a prepared close burst, even though they do not trigger other
        direct-hit rewards.
      </p>
      <p>
        A prepared poison with at least as much damage per second and duration, and more of either,
        keeps its original readiness timer when you cast a weaker coating. Equal coatings and
        short/strong versus long/weak tradeoffs can replace it.
      </p>
    </details>
  );
}
