# Rogue visual review

Backstab uses the actual contact event to pose the Rogue. The lead foot
plants, the torso lowers and lunges, the main wrist extends, and the offhand
turns across the body. The main dagger withdraws as the shoulders and feet
return to stance. Assassinate holds the heavier lunge longer and shows its
recovery cue on effective healing. Both attacks still resolve damage on the
release tick, and neither gains an input wind-up. Their effect uses the
actual contact angle and reach even if the Rogue turns during recovery.

## Kit inventory

| Slot or pick                          | Base delivery                                                                                                                                                                      | Linked grand and visible outcome                                                                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slash `basic`                         | Two contact-timed dagger sweeps use the existing per-hand trails. Both hands now carry tapered metal blades.                                                                       | Whirling Blades `ro_gk_basic_b` retains the existing continuous two-dagger turn and broader travelling contact.                                                   |
| Backstab `a1`                         | A planted dagger thrust and pressure wake reach the resolved cone.                                                                                                                 | Assassinate `ro_gk_a1_a` has a lower stance, longer recovery, a warmer edge, and a cue for actual healing.                                                        |
| Shadowstep `a2`                       | The existing departure and arrival smoke follows the wrapped blink path.                                                                                                           | Death from Shadow `ro_gk_a2_b` retains the wider fold, extended precision timer, and recovery indicator.                                                          |
| Poison Vial `a3`                      | The existing turning glass bottle lands on the resolved vapor footprint.                                                                                                           | Grand Venom `ro_grand_venom` retains its larger field and target-bound venom droplets.                                                                            |
| Death Strike `ro_assassin_strike`     | Tight wrist lead and short, straight pressure fragments. Prepared contacts intensify the steel sparks.                                                                             | Perfect Opening `ro_assassin_strike_g` adds three moving gold points on the actual exposed target until the mark is spent or expires.                             |
| Deadly Throw `ro_assassin_throw`      | A rotating, edge-on stiletto leaves a short silver wake.                                                                                                                           | Seeking Blade `ro_assassin_throw_g` has a longer forked trail and continues through the first target. Each positive impact gives its own contact flash.           |
| Coated Blade `ro_assassin_poison`     | The offhand applies the coating across the grip. Green droplets move along the main dagger while its coating waits. A positive application moves the venom cue to the recipient.   | Lasting Venom `ro_assassin_poison_g` adds the warm precision edge to the coating and retains poison droplets for the actual extended duration.                    |
| Smoke Bomb `ro_assassin_smoke`        | A low toss leaves ground smoke with independently drifting texture layers. Silver flecks follow allies who receive movement speed.                                                 | Cover of Night `ro_assassin_smoke_g` adds faster counter-drift and more smoke grains. Its faster movement and longer precision follow their buff timers.          |
| Mage Hand Bolt `ro_trickster_bolt`    | An articulated spectral hand carries a dart. Its fingers change shape in flight and a positive hit lights precision on the caster.                                                 | Threading Bolt `ro_trickster_bolt_g` braids two moving strands through the hand and leaves a stronger splintered contact as the bolt pierces and slows.           |
| Ensnaring Strike `ro_trickster_snare` | A twisting knot travels the wrapped path to the field. Fixed anchors show the radius while threads tension and brighten. Actual rooted foes carry close web strands at their feet. | Living Snare `ro_trickster_snare_g` spreads from the caster at release. The wider web has denser mesh, faster glints, and moving details on allies granted speed. |
| Mirror Cut `ro_trickster_step`        | A diagonal cut opens into glass facets. A prepared positive hit sends moving reflections around the Rogue for the actual phase window.                                             | Echoing Cut `ro_trickster_step_g` sends a second glass impact from the foe that actually received echo damage.                                                    |
| Shield Spell `ro_trickster_shield`    | The offhand braces in front of the Rogue. One refractive plate slides internal highlights along the live guard and cracks in the direction of the blocked hit.                     | Double Deception `ro_trickster_shield_g` gives two visible plates. Spending the first charge leaves the second plate in place.                                    |

Honed skill ranks retain the resolved ability as the source of the tell.
Reach and field radius follow casts and zone snapshots. Shield extensions,
venom, and precision follow buff expiry. Ordinary Rogue picks keep the same
geometry and healing routes where applicable. Flurry `ro_flurry` advances the
two basic contacts through the existing recovery cadence. Envenomed Blades
`ro_envenom` and Vanish `ro_vanish` report returned health on successful
healing. Deadly Poison `ro_poison` extends the vial and reports actual exit
poison. The ordinary Assassinate pick `ro_assassin` relies on the live
Shadowstep cooldown display and the existing recipient speed cue.
Two presentation classifications merit a later starting-skill audit.
Envenomed Blades can select Assassinate’s lunge art through its lifesteal
field. Deadly Poison can select Grand Venom’s field art through its exit
poison rider. Both ordinary upgrades use their own gameplay outcomes.

## Passives and identities

- **Death’s Opening** `assassin_opening` cites its distinct execution contact
  only when the prepared hit receives the low-health damage bonus. The gold
  fragments and existing combat text share the positive hit. Perfect Opening
  uses a separate mark by the foe’s feet and leaves the status strip readable.
- **Shadow Reprise** `ro_assassin_g_a` keeps the departure fixed while ash
  drifts outward. Once the prepared hit earns a return, the ash folds inward
  and the near-owner chevron points toward the anchor when it is off-screen.
  Its blocked color and recast affordance still come from the host. A
  successful return uses the Rogue shadow fold and consumes the marker.
- **One with Shadow** `ro_assassin_g_b` shows poison on the dagger after
  Shadowstep and transfers its cue only when the coating applies. A stronger
  held coating remains in effect, including its original expiry.
- **Spellblade** `trickster_spellblade` keeps blue sparks on the dagger
  while the charge waits. Its own impact fractures follow a positive spend.
- **Archmage’s Cunning** `ro_trickster_g_a` allows a ranged Spellblade spend.
  Its wind-up and movement slows now refresh independently. They previously
  shared a source key, causing the wind-up slow to replace the movement slow.
  A single tightening cue stays with the affected enemy.
- **Sleight of Time** `ro_trickster_g_b` shows a gold frontal plate and
  moving foot highlights after a successful Spellblade spend. The plate and
  haste follow their independent expiry. The plate cracks on a frontal block.

In the native and retained Forge melee versions of Echoing Cut, the first
positive contact now echoes 35% of effective damage. Preparation still gates
Mirror Cut’s phase. Other retained echo deliveries keep their preparation
condition. The resolved and Forge descriptions describe each rule.

## Local verification

The focused tests exercise native casts, retained Forge casts, positive hits,
target and ally effects, finite block charges, and advancing geometry frames.
The browser fixture drives the production renderer with keyboard and mobile
touch input while stepping combat in 20ms frames. For guard comparisons, it
delivers a controlled hit through the real frontal block rule. Phone captures
include near-vertical aim and two nearby combat labels. Desktop uses side
aim at the same cast stages.

The next review is owner live playtesting of the Rogue and Monk. The following
batch covers the Bard’s remaining specials, skill grands, subclasses and
identity overlays.

[Backstab at rest, contact and recovery](images/rogue-backstab-phases-phone.png) ·
[Seeking Blade, Cover of Night, Living Snare and Double Deception](images/rogue-subclass-cues-phone.png)
