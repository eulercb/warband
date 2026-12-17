# Visual and ability revamp

Give players enough information to predict what a skill will do from its shape,
motion and timing, then confirm what happened from its impact. Fire should have
a readable moving body and ignition. An arrow should have a shaft, a flight
direction and a distinct hit. Lightning can connect its entire strike path in a
single instant. Review each skill for the behavior its fantasy communicates,
including simple deliveries that already fit.

## Production order

1. Start with Lightning Bolt. Compare its aim, reach, contact width, cover and
   multi-foe handling with the rendered strike. Review ranks, grand choices,
   grafts and Forge together. Test it in solo and in an overlapping party fight.
2. Build a representative player and alternate form, one summon, and readable
   mechanics for attack, healing, barriers and control. Test at desktop and
   phone scale, including crowded status cues. Check silhouettes, facing,
   movement and attack animation, damage confirmation and hazard overlap.
   Apply the treatment across class kits and stable shared assets in cohorts.
3. Establish reusable terrain, cover, obstacle and zone cues with representative
   arena art. Match apparent edges and directional tells to actual targeting,
   whether the effect is ground-bound, airborne, body-bound or placed.
4. Produce bosses, summons, arenas, arena events and associated skill effects
   alongside the [encounter redesign](BOSS_AND_ENCOUNTER_REVAMP.md). Start with
   one complete encounter, test timings and safe routes with provisional art,
   then finish the visuals once the encounter's main decisions hold up.
5. Resume the [balance pass](CLASS_BALANCE_COVERAGE.md) against the new versions.
   Keep evidence for geometry or timing changes that could shift power and use
   the existing seeded comparisons to check solo, role composition and full parties.

For each delivery record the original action, the player expectation, the
actual hit and timing rules, and what the player sees before, during and after
the effect. Check equivalent upgrades and composed variants, and use gameplay
footage or live playtesting to catch effects that read poorly in motion. When an identity replaces delivery, compare it with the ordinary release at the same camera scale.
Exercise movement across the aim direction and verify that both the pose and
effect follow the resolved hit. For statuses shared by different abilities,
check the smallest summon, a large boss and multiple overlapping sources.
Compare the actual paired hit numbers and recovery as well as the cast frame.

## Lightning Bolt pilot

Aim down a line through the boss and its summons. The strike applies on cast
along an 820u path from the release point, 28u wide at base. Solid cover,
including temporary Aperture cover, ends both damage and the visible path.
A jagged bright core shows the discharge and fades in under half a second.
A Forge blast or field carried by the strike resolves at the first enemy
contact, where the visible path also ends.

Conducting Lance widens the whole strike to 48u. A broader line makes moving
or side-by-side enemies easier to catch, including a single moving boss.
Honed and Evoker identities keep their existing controlled-target bonuses
and setup interactions. Forge can use lightning as a priced delivery and
combine it with direct-hit riders. Steering and returning effects require
travel time and are excluded from this delivery.

The timing and ability to pass through multiple targets are intentional
power changes. Revisit their value with the redesigned encounters. A fork
or sky strike would add a different targeting decision and can be evaluated
on a skill or upgrade that needs it.

## Lightning release and impact

The initial prototype proved that the hit and the visible line used the same
path. Its simple double-stroke flash and generic cast/impact cues were a scope
choice. Pixi already supports animated rigs, layered geometry, lighting, pooled
particles and authored sprites. The production work is building distinct poses,
silhouettes, timing and effects that hold up on a phone and during overlapping
party effects.

The follow-up adds a directional casting snap, a bright core with a secondary
arc, local contact sparks and short cosmetic recoil on rigged targets. Cover
now gives a small endpoint spatter. The release and visible contacts come from
the resolved strike. Damage, hit timing, movement and boss actions stay the same.

A fork was considered for a later variant focused on choosing a lead target and
routing damage through a group. A sky strike would instead reward placement on
a predicted position. The aimed line rewards lining up enemies and reading
cover, so it remains the visual baseline after the owner's playtest. Next, use
the release-and-impact approach on a representative player/form and summon and
contrast a traveling projectile with this instant cast.

## Mage and Lich skeleton pilot

The Mage has a collared mantle, split cloth panels that trail lateral motion,
and a crystalline staff tip. The lightning release moves the existing
articulated grip while the cloth follows the motion. The Lich's actual summons
have skulls, rib cages and weapons, and a damage pulse shifts the skull and
weapon while the feet stay planted. Other add types retain their current
presentation. Arrows have shafts, fletching and arrowheads. Fireballs have a
bright center and a tapered flame. Both retain their existing combat geometry.

The owner accepted the controller handoff and found vertical calibration
helpful. The remaining SN30 Pro button translation is deferred for a future
controls review with actual browser reports from the affected setup.

Preserve the pre-art-slice presentation at `4ebdbee` as the reference for a
future classic-look option. A renderer-only preset later could preserve new
combat rules while restoring prototype bodies and effects. Build it once the
new visual language settles, so it has a clear baseline and the current art
pass does not have to maintain two evolving presentations.

After this playtest, move to a representative alternate form and a player
companion, then compare healing, barrier and control readability alongside
the new character silhouettes.

## Motion and perspective pilot

The skeleton preview revealed the limits of judging a still silhouette. The
raised skull, knees and weapon keep the simulation's existing ground anchor.
Foot motion follows actual travel, the normal melee attack starts a sword
animation, and a stronger hit pose pulls the skull and weapon away while the
feet hold their place. Combat timing and ground geometry remain the same.

Keep the arena camera and aiming projection for this comparison. Try a
three-quarter drawing style on individual actors first, with visible height
and a planted floor shadow. A global tilt would require coordinated changes
to pointer aiming, telegraphs, obstacle edges and wrapped-world rendering.
Consider it only if the actor treatment proves insufficient.

Regular Ranger Arrow and Multishot use the arrow artwork. Returning Shot has
its own directional marker. Mage Fireball uses the flame artwork, while its
basic Arcane Bolt is a different projectile. The additive trails on ordinary
arrows and fireballs are smaller so the projectile silhouettes can show.

After this playtest, compare a larger three-quarter Mage or alternate-form
silhouette beside the skeleton. Use stills at native zoom and moving footage
to check stance, actual hits, and telegraphs in a fight before rolling a style
out to the roster.

Actual game renders from the motion fixture: [desktop](images/skeleton-motion-desktop.png)
and [phone](images/skeleton-motion-phone.png). The struck skeleton is above
and left of the Mage. The second skeleton is beside the Mage in its melee pose.

## Raised Mage and elemental contrast

The Mage’s hood and shoulders now sit above the existing floor anchor. The robe
has a broader collar and a larger trailing motion on release. The pose pulls
the staff up during a charge, follows the casting direction on Fireball
release, sweeps across the body for Nova, and snaps forward for Lightning Bolt.
Nameplates and bars clear the taller hood. Aim, feet and hit placement still
use the same world coordinates.

Fireball is a traveling shot that blooms on combat impact. It layers a warm
core, expanding lobes and embers over the resolved blast. The Frost Nova cue
starts at the Mage and spreads rapidly as an angular ice front with small
shards. The boundary shows the actual hit radius from the first frame, while
the interior animates for readability. The ice art depicts the burst and the
existing slow. Freeze remains an upgrade/status distinction. Arrow and
Fireball trails are thinner so the bodies remain visible in flight.

Frost Nova brings the area-control visual comparison forward into the Mage
batch. The next character comparison is a larger alternate form and a
persistent player companion. That gives us a large body and a small allied
body for evaluating healing and barrier cues amid movement and attack effects.

In-game examples at native viewport sizes: [Frost Nova on desktop](images/mage-nova-desktop.png)
and [Fireball impact on phone](images/mage-fireball-phone.png).

## Material effects and independent Mage arms

The owner accepted the three-quarter Mage as the direction for other players.
The current batch keeps the existing ground anchor and gives the Mage a
separate staff hand and free hand. The staff rests upright between casts.
The free hand gathers during the charge, opens during Nova, and extends for
Lightning. Sleeves, visible hands and small gait-driven boots fill out the
limbs while retaining their bend and timing.

The soft-dot particle texture has a 16px radius. The pool previously applied
world-space emission sizes as raw sprite scale, multiplying the visible glow.
The renderer now sizes the texture in world units. The generic cast flash is
also smaller and dimmer. This applies across the shared particle pool and
keeps Arcane Bolt and the other projectile silhouettes visible.

Fireball uses curved orange tongues, embers and a fading smoky underside.
Frost Nova sends out forked blue and white rime facets. Separate pieces of
scorch and rime touch the resolved radius on the hit frame. The material cues
replace the continuous effect outlines for these two friendly spells. The
actual hit geometry and the boss telegraph language stay intact.

Two independent design reviews used the same brief. Sol 6.2 High supplied
concrete timing, overlapping flame tongues, and widening forked rime. Astra
6.2 High proposed making the burst lean with projectile travel, reading frost
as ground fractures, and testing the result in grayscale with a debug radius
visible only during verification. The shipped prototype combines these ideas.
The experiment compares proposals and one implementation. Separate rendered
implementations would be needed to compare the models’ finished visual quality.

After this playtest, bring the three-quarter approach to a contrasting player
silhouette, then use a large alternate form and small companion to check
healing and barriers in motion.

In-game examples: [Frost Nova on desktop](images/mage-material-nova-desktop.png)
and [Fireball on phone](images/mage-material-fireball-phone.png).

## Blink comparison, gait and projectile readability

The owner liked the independent arms and the material-shaped range cues.
The shared particle size correction went too far in playtesting. The new
baseline restores a modest short trail across projectiles and retains
world-space particle sizing. The Lich's shared hostile-bolt art also has a
brighter tip and a high-contrast forked silhouette. The shared trail sets
visibility; individual body shapes identify delivery. Future effects can
override the baseline when their own motion or contrast requires it.

The Mage pulls the free palm inward, braces the staff and settles after the
actual Blink. Two separately rendered variants use the same cast, camera and
animation age. Sol 6.2 High's [shutter](images/mage-blink-shutter.png) contracts
a doorway at departure and opens one at arrival. The Astra 6.2 High-inspired
[facets](images/mage-blink-tiles.png) refit the iris concept into four pieces
that gather at departure and fan from the destination. The shutter is active
during play because the closing/opening contrast makes direction easier to
read in this setup. The alternate remains available to renderer comparisons.
Both are local endpoint cues. The movement, dispel and protection rules are
unchanged.

The gait investigation reproduced a biped that could lift the first foot
continually while the second stayed planted. The rig now gives the opposite
foot priority when both qualify. It also reprojects planted feet through
camera movement, resets the rig on teleport, and ties the Mage's free wrist
to the active footstep. This pass retains the visible bend and lift of the gait.
Remote client interpolation remains a separate presentation check for a
future multiplayer visual pass.

The Mage is a representative pilot, covering a raised humanoid body, walking
and hand gestures, a basic projectile visibility check, traveling impact,
area control, instant line and mobility. A full Mage pass later covers every
remaining subclass, upgrade, graft and stance with the production standards
learned here. After Blink playtesting, prototype a contrasting player, then
an alternate form and small companion with support effects. Boss and arena
production continues alongside the encounter revamp, with balance afterwards.

## Knight and animation timing

**Review model for this batch** — Astra 6.2 High. Sol 6.2 High follows on the
next substantial visual batch. Each delivery uses one reviewer during this
trial, with the implemented result documented for comparison.

The live walk exposed a wider issue than step alternation. The Mage's stance
now follows travel with a bounded turn toward aim. Weapon releases and the
Knight's raised shield can follow the full aim separately. Feet start closer
under raised actors and their forward plant adapts to walking speed. The
upright hip, alternating feet and small knee lift keep the gait animated.
Hand targets stay within arm reach. The raised design currently applies to
Mage and Knight, leaving other silhouettes available as references.

Knight uses a steel visor, broad pauldrons, a blue chest panel and a breastplate.
An actual front guard widens the kite shield and lifts it toward the defended
direction. The narrow resting shield leaves the sword arm readable. The
existing guard cone and block rules still describe the mechanics.

The Mage release poses hold for about 100 ms before easing through a short
recovery. Fireball has a longer reach with the throwing hand, Nova opens the
hand farther to the side and Blink draws it to the chest. Fireball's visual
tail ends at 630 ms and Nova's at 680 ms. Blink's departure and arrival fade
by 340 and 430 ms. The lighter late frames aim to preserve recognition
without leaving extra full-strength footprints. All effects start on their
original gameplay frame. Shared projectile trails gained a small size and
opacity increase, with no change to the Lich bolt's readable body.

In-game examples: [Knight strafing with Shield Wall](images/knight-shield-stride-desktop.png)
and [Mage at 357 ms after Frost Nova](images/mage-nova-recovery-phone.png).
The renderer fixture confirmed both feet lifted during the Knight strafe while
the guard continued to face north. Next, compare Moon Bear and the Beast
Master wolf as contrasting recipients of healing and barrier effects.

## Moon Bear, Beast Master wolf and stationary turning

**Review model** — Sol 6.2 High. Astra 6.2 High is next in the one-model
rotation.

Moon Bear has a raised shoulder mass, broad paws, rounded ears and an ivory
muzzle. The wolf trades that bulk for a tapered tail, pointed muzzle and
raised ears. Paws cycle with actual ground travel, using short heavy steps
on the bear and a faster trot on the wolf. Each pack member keeps its own
trot through wrapped movement. The bear's HP and label clear the raised
body. The existing claw healing stays on the bear. Nature's Bond shows
readiness on the wolf and transfers the barrier to the linked ally when
the bite lands.

A stationary raised hero now turns its foot targets with its smoothed
stance. Short alternating replants catch up with a large aim change while
small movements can stay planted. The travel gait remains as playtested.
Mage cast poses have a slightly longer peak, broader hand movements and
a longer recovery. Lightning keeps the fast bright flash and adds a
faint trace through 510 ms with contact sparks through 620 ms. Actual
cast, hit and movement timing is unchanged.

Mage, Knight, Moon Bear and Beast Master wolf are examples for the art and
motion system. This pass does not finish the humanoid Ranger or Druid
rosters. The production pass should give every damaging basic a recognizable
delivery, pose and impact. Include different projectile shapes and travel
effects, a distinct Knight and Paladin sword treatment, close rogue dagger
cuts, monk strikes, and subclass or hybrid melee such as Ranger, Bard and
Warlock routes. Revisit the Knight's sword carry and other weapon idle,
movement and release poses as those attacks are authored. Test basic
shots at native phone size and under party overlap.

In-game captures from the browser smoke tests:
[Moon Bear claw on desktop](images/moon-bear-claw-desktop.png) and
[Beast Master wolf with Nature’s Bond ready on phone](images/beast-wolf-bond-phone.png).

## Animal locomotion and attack follow-through

The playtest accepted the stationary replant, longer Mage releases and extended
Lightning fade. Carry the same stance correction and readable release/recovery
timing into the roster work.

Idle wolves now have stable follow offsets with a small movement tolerance.
Pack Tactics takes its flank positions from the lead wolf's approach to the
quarry; they follow the quarry as it moves and stay put when the owner circles.
The lead and flankers still share the return route. Slow movement uses short
alternating steps, while a faster run blends into a longer bound with a capped
cadence and smoothed turning. The head and torso keep their volume nose-on and
from behind. Each wolf shows a short jaw snap and recovery on its own bite.

Moon Bear carries more of its weight through its shoulders and hips. Paw lift,
body roll and step length change together. The rear view hides the eyes and
muzzle, and the side view keeps the near eye. The visible forepaw sweeps and
settles on a Moon claw. The claw actually fires with the basic cast, so the pose
starts at that moment and follows through while the ordinary Thornlash travels.
There is no added gameplay delay for the claw or bite.

This follow-up was kept to the two animal issues to fit the available session.
Astra 6.2 High remains next for the first basic-attack cohort.

Browser captures: [Moon Bear claw on desktop](images/moon-bear-swipe-desktop.png)
and [wolf bite on phone](images/beast-wolf-attack-phone.png).

## Basic-attack pilot: Cleave and Arcane Bolt

Astra 6.2 High reviewed this cohort. Cleave uses the live hit geometry for a
soft sector and a steel edge that sweeps across it. The Knight carries the
sword off to one side at rest and rotates sword and hand through the Cleave
while the shield stays on its own arm. The same effect reads the expanded
range and full circle of the grand. Arcane Bolt uses a violet crystal with
a bright facet and two short wakes, including on each bolt in Arcane Barrage.
The silhouette follows the authored basic and its ordinary upgrades.

For Moon Bear and the wolves, the paw cycle now uses wrapped travel direction
independently of the body's facing. Lifted paws advance along travel, and
planted paws move back relative to the moving body. This also covers a bear
walking sideways with aim held on a boss and a wolf retreating after its bite.

The bear's basic now has two overlapping beats. One forepaw releases
Thornlash with a brief green cue. The opposite paw then crosses the chest
with three near-body claw trails. Thornlash and the claw retain their
original combat timing. This pilot covers the basic pair. Other skills get
their own bear poses in the production animation pass.

The next basic-attack cohort should compare Paladin sword work with Rogue
dagger work, then extend the visual separation to the Monk and hybrid melee
kits. Sol 6.2 High is next in the review rotation.

In-game captures:
[Knight full-circle Cleave on phone](images/knight-cleave-grand-phone.png),
[Mage Arcane Barrage on phone](images/mage-arcane-barrage-phone.png), and
[Moon Bear claw follow-through](images/moon-bear-follow-through.png).

## Melee basics and linked grand follow-through

Sol 6.2 High reviewed this batch. The Moon basic now gives Thornlash a
visible foreleg lift, extension and return. The opposite paw then makes
the accepted claw sweep with the same near-body claw trails. An immediate
soft contact flash marks the existing hit, and layered lunar ribbons
follow through across the resolved cone. The sequencing is visual.
Thornlash, the claw and its healing still resolve at their original times.

Cleave reads through a fading steel blade sweep across the actual sector,
without a stroked area border or the old always-on basic aim cone. Whirlwind of Steel drives a full turn of the
Knight's torso, shield, feet and sword while the effect travels around the
full resolved radius. The ordinary cut sweeps for 320 ms before recovery,
with the area effect fading through 580 ms. The grand spends 470 ms on the
full turn. This applies the Mage pilot's separation of a readable peak and
gradual recovery to a melee stroke.

Holy Strike leads with an elevated sword hand and cuts down behind its
separately braced shield. The broader ivory and gold shape distinguishes
it from Cleave. Radiant Riposte shows protection when positive contact
actually arms it. Slash uses short independent dagger motions and two
tapered violet bands. Whirling Blades pivots the Rogue through a full turn
with the daggers spread. Arcane Bolt remains at its current dart and split
wake for now. Its cast and impact treatment can be addressed in the
projectile delivery pass.

### Acceptance criteria from the pilot

- Review the caster pose, launch or swing, contact, and recovery together.
  Give a pose enough displacement and time to read at normal speed.
- Convey the actual hit geometry through the effect. Use a subtle contact
  fill and moving material where useful. Avoid generic stroked boundaries
  for friendly strikes with authored effects.
- Check linked upgrades that change geometry or grant a visible payoff.
  Full-circle attacks need a full-turn pose; on-hit payoffs need a miss
  case. Test the actual resolved range and aim at both normal and phone scale.
- Separate overlapping release poses when needed. Keep effective hit
  timing visible and preserve combat timing unless a mechanical change is
  part of the delivery. Capture live game frames and check motion and
  recovery in addition to the representative stills.

Next is Monk and a bounded batch of hybrid melee basics. Astra 6.2 High is
next in the reviewer rotation.

In-game captures:
[Thornlash paw release](images/moon-bear-thornlash-paw.png),
[claw reach](images/moon-bear-claw-reach.png),
[Whirlwind of Steel](images/knight-whirlwind-turn-phone.png),
[Holy Strike with Radiant Riposte](images/paladin-holy-strike-phone.png), and
[Whirling Blades](images/rogue-whirling-blades-phone.png).

## Character rigs before ability production

Astra 6.2 High reviewed the new order. An attack-only preview cannot show how
a shield braces, where a blade starts or whether the weapon silhouettes differ.
Establish each class's body, equipment, idle carry, locomotion, aim turns and
downed pose first. Use its existing basic and one linked grand to verify how
the body reads during combat. Finish the class's other attacks and hybrid
deliveries against that accepted rig.

The Paladin has a raised gold helm, ivory split tabard, red cloth and a sun
shield on its own arm. The Rogue has a lower hood, short asymmetrical cape and
independent dagger holds at rest and during attacks. Whirling Blades now puts
its trails on opposite sides, aligned with the rotating dagger hands.

Moon Bear releases Thornlash as before. After 220 ms, the server resolves the
claw from the bear's current position using the aim and reach captured on cast.
The paw, area and damage all start on that later beat. Leaving the form before
impact cancels the pending swipe. Radiant Riposte now arms one timed charge on
positive Holy Strike contact. It reduces the next incoming hit that reaches
its defenses by 40% within 2s and retains the separate melee counter. The
shield badge shows readiness and remaining time, and a protection flash shows
consumption. This revision applies to Radiant Riposte.

The remaining rig cohorts are Monk and Barbarian, Ranger and Bard, Cleric and
base-form Druid, then Sorcerer and Warlock. Mage, Knight and Moon Bear remain
references. Finish remaining gameplay effects against these silhouettes before
moving into the paired boss/arena encounter slices. Sol 6.2 High reviews the
next rig cohort.

**Impact alignment criterion.** For every new or revised gameplay effect, verify
when the host applies it, when the active animation reaches the impact pose and
when the effect first shows damage/coverage. A delayed follow-up must deliver
on its own visual beat. Use an earlier cue only for deliberate preparation or
telegraphing, and visually distinguish it from a resolved hit.

In-game captures: [Paladin with Riposte ready](images/paladin-raised-riposte-phone.png),
[Rogue Whirling Blades](images/rogue-raised-whirling-phone.png), and
[Moon Claw impact](images/moon-claw-timed-impact.png).

## Monk and Barbarian rigs, shared parry and dual daggers

Sol 6.2 High reviewed this batch. Monk has a wrapped, empty-hand guard and
an open-fist contact pose. Barbarian has a raised pelt silhouette and an
independently posed axe hand. Their existing basic attacks verify the raised
bodies. The rest of each ability set stays in the ability production pass.

The delayed Moon Claw uses the bear's live aim and position at impact.
All authored parry sources share one charge and one visible countdown:
Paladin's Radiant Riposte, Knight Champion's Riposte (including Honed), and
Ranger's Defiant Bite. Each starts with a 2s window and reduces the next
eligible incoming hit by 40%. Honed Riposte adds 0.1s per rank up to 2.5s.
Forge carries the same one-hit behavior and still scales the window.

Rogue Slash hits once per dagger. The first cut resolves on cast and the
off-hand follows 120ms later using live aim. Each uses 56% of the resolved
base damage, for 112% if both land. Ordinary bonuses apply to the base
before the split, and lifesteal follows damage actually dealt. Whirling
Blades tests the arc passed by each opposing dagger as the Rogue rotates.
A foe can be hit once per dagger. The rig, trail and host use the same
rotation duration, shortened if necessary to fit recharge.

When authoring the Rogue's remaining abilities, choose which hand leads each
move. Weight committed strikes toward the main dagger and consider the
off hand for throws or trickier actions. Verify attached hands at rest and
through release so the two weapons remain distinctive.

Ranger and Bard are the next rig cohort. Astra 6.2 High is next in rotation.

In-game captures: [Monk wraps and stance](images/monk-wrapped-guard.png),
[Barbarian pelt and axe](images/barbarian-raised-axe-phone.png),
[Rogue Whirling Blades](images/rogue-contact-arcs-phone.png).

## Raised roster completed and weapon carry refinements

The six remaining classes now use the raised hero gait and footing rules.
Ranger has a short green mantle, shoulder quiver and separate bow and draw
hands. Bard carries a lute under a feathered cap. Cleric uses a pale vestment,
a lifted halo and a compact mace. Base Druid has a leaf mantle and forked
staff, with Moon Bear still taking over during the transformation. Sorcerer
has a high collar, crystal staff and open release hand. Warlock has a low
cowl, a crooked eye staff and a closer free hand. Each keeps identifiable
cloth or headwear in its collapsed pose.

Monk's earlier silhouette relied on an oval head and small same-height
hands. The refined rig adds substantial forearm wraps, a staggered guard
and split cloth. Barbarian's previous axe head was a small triangle. The
new player axe has a broad bearded blade, socket, wrapped haft and bright
edge. Paladin and Barbarian carry off to the side between attacks. Their
hands and props use the same grips throughout release and recovery.

In ability production, plan alternating Monk hands across attacks. Review
Flurry of Blows and Flurry Barrage as actual alternating multi-strikes with
each gameplay hit aligned to contact. Review two-handed axe grips on
Barbarian's stronger swings and keep the quieter one-handed carry at rest.
This rig pass keeps the gameplay behavior of those skills.

### Model selection after the trial

Astra 6.2 High reviewed Ranger/Bard, the Monk and Barbarian refinements,
and Sorcerer/Warlock. It was useful for silhouette contrast, larger
signature props, and spotting cloth obscuring hands. Sol 6.2 High reviewed
Cleric/Druid and found pose, launch origin, raised halo, and transformation
test dependencies. The earlier matched Blink trial favored Sol's shutter
for clear direction, so the visual choice depends on the specific problem.
The six rigs here were reviewed by cohort, so these results do not rank
the models on matched designs.

End the fixed rotation. Use Sol High for planning, implementation review
and mechanics/animation timing. Use Astra High for hard silhouette or
motion design decisions with native-size in-game captures. One bounded
review at a time is the default. A matched comparison is useful when a
specific art decision remains open after review.

In-game phone captures:
[Ranger and Bard](images/roster-ranger-bard-phone.png),
[Cleric and Druid](images/roster-cleric-druid-phone.png),
[Sorcerer and Warlock](images/roster-sorcerer-warlock-phone.png), and
[Monk, Barbarian and Paladin](images/roster-monk-barbarian-paladin-phone.png).

## Caster carry and the first martial basics

Mage, Cleric, Druid, Sorcerer and Warlock hold their prop at the side while
idle. Both the grip and the free hand move into the cast and recover over
several frames. The prop stays tied to its solved wrist. Ranger rests the draw
hand and reaches for the line on release. Bard keeps both hands on the lute.

The ability production queue begins with basics and their linked grands.
Flurry of Blows lands three alternating palms over 150ms, with the starting
hand alternating across casts. Individual contacts use live aim and each
deals 36% of the resolved base. Whirling Fists uses two opposite passing arcs,
one contact per hand and target at 54% each. The full basic remains 108% when
all contacts land. Flow extension is apportioned among the contacts so the
cast has the former extension budget, and a delayed palm cannot extend a
newly prepared Flow buff. These are provisional tuning values.

Reckless Swing and Cleaving Fury use a two-handed axe contact and an authored
fading edge across the actual 110° or 180° sector. Both keep their existing
single damage hit. Barbarian returns to the one-handed carry.

Next is Flurry Barrage and Parting Barrage, including the Flowing Water
travel path, followed by the outstanding basics in class groups and then
their remaining specials and linked upgrades. Sol 6.2 High reviewed delivery,
Forge handling and test scope for this batch.

For session sizing, log the reported quota at the start, review count,
mechanical changes, and validation scope in the handoff. Compare usage with
the next reported meter only if the same window is still running and other
work is accounted for. This batch started at 71% of the five-hour quota and
64% of the weekly quota, using one bounded review for the two basics and
their grands, plus carry refinements. Local test minutes measure wall time.

In-game phone captures: [caster side carry](images/caster-side-carry-phone.png),
[the same group in release](images/caster-release-phone.png),
[Sorcerer, Warlock and Ranger at rest](images/sorcerer-warlock-ranger-carry-phone.png),
and [Whirling Fists with Cleaving Fury](images/monk-barbarian-grands-phone.png).

## Focused Flurry and martial follow-through

The Monk's basic contacts are 105ms apart at baseline. Each hand gets its
own hold and eased recovery so an incoming contact does not snap the other
arm back to guard. Recharge can compress the interval evenly.

Focused Flurry replaces Whirling Fists in the same skill-grand slot. It
lands five alternating palms in a finite rectangle, 42u wide with 108u
baseline reach. Each beat follows live aim. Its total damage when all
five land matches the preceding grand, and its base recovery is 120ms
longer to give the longer sequence room. The host tests the same lane the
effect shows, accounting for the target's radius.

The Barbarian's free hand eases onto the haft and releases after the sweep.
The axe and its fading edge rotate across the full resolved sector, including
Cleaving Fury's wider fan. Gameplay retains the single hit on release.
Sorcerer carries the resting staff more upright and leans its crown away
from the body as the carrier turns.

Flurry Barrage remains next. Sol 6.2 High found that its Flowing Water
version would lose most of its hit path if it reused the basic's timing
unchanged. The next pass needs to distribute the strikes across the full
glide and verify Parting Barrage's force resolves once per foe. This batch
began at 40% of the five-hour allowance and 59% weekly. The reset prevents a
like-for-like post-batch reading.

In-game captures: [Sorcerer staff at rest](images/sorcerer-staff-clearance-phone.png)
and [Focused Flurry with Cleaving Fury](images/focused-flurry-cleaving-fury-phone.png).

### Weapon preparation and Flurry Barrage

Cleave, Holy Strike and Reckless Swing now show a brief gathering motion followed by
a quicker sweep and a longer return. The Barbarian uses preparation
to bring the free hand onto the haft. The grip begins from the resting pose
and the sweep uses the resolved ability's angle. These basics still deal
damage on input, so the short visual preparation can follow the hit. Relentless Vengeance
keeps its immediate pursuit on a fresh basic press with a valid quarry.
The Sorcerer's resting staff is sorted using the projected depth of the
grip, so it crosses in front when near the camera and behind when farther away.

Flurry Barrage alternates three palms and divides its existing total damage
among them. Flowing Water uses the same three strikes across the actual
glide, retaining the captured attack aim even when the Monk travels another
way. Parting Barrage pushes each struck foe once, after the sequence.
The patch began at 73% of the five-hour allowance and 52% weekly.

[Flurry Barrage and Reckless Swing on phone](images/flurry-barrage-and-axe-phone.png).

### Weapon contact and hybrid melee

The owner accepted Sorcerer staff layering and Flurry Barrage in #228 and
flagged that Cleave, Holy Strike and Reckless Swing damaged enemies while still
preparing. The host now reserves the swing when input is accepted, captures its
aim, and resolves against live positions when the preparation ends. The release
tick starts the rig sweep and its reach effect. The Knight and Paladin use a
75ms preparation and the Barbarian uses 120ms, rounded up to the next host tick.
Walking remains available during preparation. Relentless Vengeance raises the
weapon during travel and keeps the hit on arrival.

Sol 6.2 High reviewed input, reload and contact ordering. The implementation
keeps preparation out of the spell cast timer and uses one host release for
damage, the area cue and on-hit riders. The visual check now includes the
last preparation frame and first contact frame, using ordinary input.

Valor's Blade Flourish uses a free-hand short blade while the other hand carries
the lute. Sweeping Flourish retains its push on contact. Beast Master's Savage
Bite reads as two closing jaws; Defiant Bite prepares its parry on a connecting
bite. These are visual and timing updates to existing skills. Their upgrades
and identities continue to use the receiving skill's actual payoff and geometry.
The Warlock has no native melee basic to convert in this batch.

The patch started at 55% of the five-hour allowance and 49% weekly. The next
cohort is the remaining ranged and caster basics.

[Blade Flourish and Savage Bite on phone](images/hybrid-melee-contact-phone.png).

### Bard draw, wolf bite, victory and caster projectiles

The owner accepted the three synchronized weapon swings in #229. Relentless
Vengeance is the Paladin's **Vengeance identity grand**. Equip it in the grand
panel between fights, then aim at a foe outside Holy Strike reach and make a
fresh basic press. The pursuit has a six-second recovery and needs a clear path.
See [Relentless Vengeance approach](RELENTLESS_VENGEANCE_APPROACH.md).

The Valor Bard carries a sheathed blade alongside the lute. Blade Flourish,
an equipped subclass skill, brings the free hand to the hilt, follows the
existing contact arc, then returns the blade during recovery. Its skill grand,
Sweeping Flourish, pushes foes on contact.

The Beast Master Ranger's Savage Bite appears as a wolf during preparation,
lunges and snaps at contact, then holds the visible form through a 580ms
recovery. Defiant Bite is the skill grand and retains its parry on contact.
The form is a presentation of the same hero. It gives no combat movement,
protection or pet command. A wolf that delivers the winning bite can howl in
that form after recovery. The Druid's Moon Bear rears, and the Ranger's spirit
wolves, including Pack Tactics flankers, stagger their howls and tail motions.

Living heroes now have class-specific victory rhythms and equipment gestures
instead of using the same repeated attack clip. Bard strums; Paladin salutes
with the weapon; Monk alternates hands; Cleric raises both hands. Sol 6.2 High
reviewed the victory lifecycle and the transition from Bite's contact to its
recovery. The shared clock starts on the victory event, including on a peer
whose interpolated boss pose has yet to fall.

The ranged basic batch adds a crossed ray for Cleric Smite, a bent thorn for
Druid Thornlash, sound fronts for Bard Vicious Mockery, a paired zigzag for
Sorcerer Chaos Bolt, and a dark taper with a bright core for Warlock Eldritch
Blast. These marks follow the existing friendly projectile families and cover
other friendly skills that send the same bolt family. Range, hit timing and
delivery stayed as authored. Mage Arcane Bolt and Ranger arrows already have
their own silhouettes.

This batch started at 97% of the five-hour allowance and 46% weekly. The next
batch starts the special-ability passes and their linked upgrades.

Phone captures: [Blade Flourish and wolf bite](images/bard-wolf-bite-phone.png)
and [victory with the wolf Ranger, spirit wolf, and Moon Bear](images/animal-victory-phone.png).

### Ranged release gestures and Ranger volleys

The owner accepted the sheath, wolf form, celebrations and projectile
silhouettes in #230. Bard **Vicious Mockery** is the basic attack. Its
free hand now crosses the strings at release, the hand follows through
and recovers, and brief light strokes mark the string contact. The left
hand keeps the neck steady, and the instrument body has its own anchor.

Smite (Cleric) pushes an open palm forward. Thornlash (Druid) scoops with
the free arm and sweeps the staff. Chaos Bolt (Sorcerer) flicks outward
against a counter-rotation of the staff. Eldritch Blast (Warlock) extends
the free claw while carrying the staff. Arcane Bolt (Mage) puts more
weight behind the staff point, and Arrow (Ranger) snaps the string and
lets the draw hand recoil. These are presentation changes to the basic
attacks.

**Ranger Multishot** is the first starting special. Its draw follows the
host's cast bar, and the string lets go on the release event. **Frostvolley**
is its starting-skill grand. Freezing arrows carry ice facets and returning
arrows keep their outbound and inbound chevrons. Volley ranks and the
Hunter identity grand Relentless Hunt continue to use their actual arrow count, spread,
and return path.

**Ranger Rain of Arrows** is the second starting special. The bow lifts at
launch, the arm phase still forecasts the destination, and arrows fall
into the live area with grounded marks keyed to its damage cadence.
**Pursuing Rain** is its starting-skill grand. The effect follows the
actual moving zone once a damaging tick acquires a target. The zone can
still hit flyers. Sol 6.2 High reviewed bow timing, visual anchors and the
grand cues. All damage, recharge and geometry rules stay as authored.

The batch began at 78% of the five-hour allowance and 43% weekly. Next is
Ranger Roll and Detonating Roll, then further class specials and linked
upgrades before the arena and encounter work.

Phone captures: [Vicious Mockery release](images/bard-strum-phone.png),
[Frostvolley fan](images/frostvolley-phone.png), and
[Pursuing Rain](images/arrow-rain-phone.png).

### Ranged readability at gameplay zoom and Ranger Roll

The owner could see the projectiles in #231 but had trouble seeing the cast
gestures. In the phone capture, the character was about 17 CSS pixels wide.
The muted Rain of Arrows fill was much larger than its thin falling strokes.
A wrist coordinate changing in a browser probe did not establish that anyone
could see the animation in a fight.

Astra 6.2 High reviewed the phone capture and the Ranger rig. The revision
puts more movement into the silhouette and uses hand and weapon effects
sparingly so animation cues are visible near labels. The Bard's strumming
hand travels farther across the lute. Cleric, Druid, Sorcerer and Warlock
add a cross flare, paired leaf strokes, a forked spark or an angular wake
respectively. Ranger Multishot visibly draws a nocked fan based on the resolved projectile
count, capped at five visible shafts to keep the pose readable. Ordinary ranged basics keep their existing
release cadence. References informed staging and contrast, without using
their artwork. [Riot's gameplay clarity notes](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
and [Adobe's guide to key poses](https://www.adobe.com/creativecloud/animation/discover/animation-key-poses.html).

**Ranger Arrow** is the basic attack. Its starting-skill grand, **Railshot**,
has a long bodkin, broad vanes and a narrow attached wake. This still
represents a traveling projectile. Piercing, speed and reach are unchanged.

**Ranger Rain of Arrows** is the second starting special. Three rising
arrows guide the eye from the bow toward five ground pips that hint at the
footprint. The live field has no painted disc. Visible shafts, broadheads,
feathers and dirt chips show the incoming volleys and contact. Existing
arming, damage-tick and **Pursuing Rain** follow rules govern the effect.

**Ranger Roll** is the third starting special. The body tucks and rotates
during the actual glide, with a dust trail. Its starting-skill grand,
**Detonating Roll**, throws up earth and an amber flash at the same
touchdown that deals damage, including a touchdown stopped early by
cover. The native roll has no landing blast.

The patch began at 78% of the five-hour allowance and 32% weekly. Next
are Druid specials and linked upgrades, including those cast in Moon
Bear form. Arena and encounter work follows the class-special passes.

Normal-zoom phone captures: [Bard strum in two aim directions](images/bard-strum-motion-phone.gif),
[Rain of Arrows with the Lich's labels and target marks](images/arrow-rain-readability-phone.png),
and [Detonating Roll at touchdown](images/detonating-roll-phone.png).

### Druid starting kit and upgrade coverage

The owner accepted the Ranger readability update in #232. This Druid slice
covers the four starting slots and their starting-skill grands:

| Starting skill    | Visual delivery                                                                                                                                                     | Grand and actual payoff                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thornlash (basic) | The narrow thorn still launches with the existing caster gesture or Moon paw. Moon Aspect's delayed claw remains a separate beat.                                   | Bramble Spear sends a longer, forked shaft on its piercing path.                                                                                                   |
| Entangle          | The caster plants with the staff and Moon Bear scrapes with a front paw. A seed crosses to the arming destination and rooted shoots grow across the live footprint. | Ancient Grove adds taller gold leaves while the field carries allied mitigation.                                                                                   |
| Regrowth          | The caster cups a hand and Moon Bear dips its head and braces. Petals grow at the actual recovery grove recipient.                                                  | Wild Bloom gives a separate petal flash to the ally who actually gained absorption, including at full health. The flash does not add a recovery grove on overheal. |
| Cyclone           | The caster circles an arm and Moon Bear braces and rolls its shoulders. Wind follows the resolved footprint at contact.                                             | Tempest swirls inward with the forced movement from its hit.                                                                                                       |

Sol 6.2 High reviewed the native and composed kits, including actual support
recipient, arming, and hit timing. The cast and field work uses resolved delivery
and payloads and does not change damage, healing, cooldown or targeting rules.
Recovery groves and compatible Druid-owned thorn and healing fields share the
new ground art. Existing curse and support marks stay visible on those fields.

Normal-zoom phone captures: [Ancient Grove](images/ancient-grove-phone.png),
[Regrowth and Wild Bloom](images/wild-bloom-phone.png), and
[Moon Bear Tempest](images/moon-tempest-phone.png).

#### What counts as a finished class pass

Check every starting basic and its grand, every starting special and its
grand, every subclass skill and individual grand, the subclass passive and
both identity grands. Then check ordinary or Honed upgrades that change
visible behavior. Record whether the existing cue covers the resolved
effect, whether it needs an authored variant, or where it is scheduled.
Readouts alone do not finish a row.

| Review area                         | Examples and what to verify                                                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projectile geometry and travel      | Ranger Volley changes count and spread. Druid Splintering Thorns can coexist with Bramble Spear. Check the actual resolved count and material distinctly.                                                                                |
| Control on contact                  | Mage Deep Freeze changes Frost Nova's target effect. Druid Winter Gale adds a freeze to Gust. Sorcerer Extinction adds freeze and wider impact to Meteor. Verify a landed freeze and an immune target.                                   |
| Displacement and altered footprints | Mage Polar Vortex pulls inward. Monk's Quivering Palm upgrade adds a stun and radius. Gust pushes along its resolved fan. Verify the visible footprint and the actual recipient movement.                                                |
| Defensive and healing outcomes      | Wild Bloom uses actual barrier gained. Shared Renewal should show the actual secondary recipient. Sheltering Spring and Pack Shelter should show when protection is active and who receives it.                                          |
| Delayed, moving and recast delivery | Wandering Briar moves only after its first qualifying hit. Eternal Season moves the existing field once and preserves cadence. Primal Roar prepares a later bramble burst. Verify the release and direction at the actual gameplay beat. |

The next Druid slice covers **Circle of the Moon** skills Dire Maul, Feral
Pounce, Primal Roar and Frenzied Regen, and **Circle of the Land** skills
Erupting Earth, Wall of Thorns, Gust and Healing Spring. Review their grands
and identity interactions through the same checklist. Continue that coverage
for all twelve classes before the arena and encounter pass.

This batch began at 77% of the five-hour allowance and 26% weekly. The
previous batch crossed a five-hour reset, so it has no exact rolling cost reading.

### Circle of the Moon and Circle of the Land

The owner accepted the Druid starting kit in #233. This slice uses the bounded
Sol 6.2 High review from that batch, which covered all eight subclass skills
and their grand interactions. The effects below use resolved geometry, actual
recipients and live gameplay state.

| Subclass skill      | Delivery                                                                                                            | Individual skill grand                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Moon Dire Maul      | The bear swipes at the hit, with claw bands in the resolved sector.                                                 | Encircling Maul wraps the bands through the actual full-circle footprint.                                                                  |
| Moon Feral Pounce   | The caster rises during travel. Moon Bear stretches into the leap. Earth breaks at the host's actual landing.       | Unstoppable Pounce shows the protective petal cue on a real absorption grant. The existing hard-control protection status remains visible. |
| Moon Primal Roar    | The bear rears and roars on activation. Brambles break the ground only when the prepared close-hit payoff releases. | Pack Shelter places the petal ward on the nearby recipients who gained it.                                                                 |
| Moon Frenzied Regen | The bear lowers its head and braces. The established recovery grove grows from effective healing.                   | Shared Renewal sends petals to the actual wounded ally who received relay healing.                                                         |
| Land Erupting Earth | An angular stone travels to its real collision and throws up rock shards inside the resolved blast area.            | Staggering Eruption retains the applied enemy wind-up slow cue.                                                                            |
| Land Wall of Thorns | Ground-hugging thorn branches distinguish it from Entangle's upright roots.                                         | Wandering Briar bends while following an acquired foe and settles when the field anchors.                                                  |
| Land Gust           | Outward wind blades show its resolved fan.                                                                          | Winter Gale carries icy wind. The target ice cue requires an applied freeze; immunity still uses the resisted cue.                         |
| Land Healing Spring | Scattered water ripples and droplets cover the actual healing area.                                                 | Sheltering Spring adds gold glints while the field carries protection.                                                                     |

Eternal Season shows a leaf burst where the existing field re-anchors. The
field keeps its duration, cadence and ownership. Primal Avatar's expanded
grove and Feral Swiftness's longer Moon claw use their resolved geometry.
Wrath of the Land's damage bonuses use the established hit readout. The
batch preserves the existing damage, control and recharge rules.

The next class is Mage, including the planned Deep Freeze review, basic
grands, and the distinct behavior of each Evoker and Abjurer skill and
grand. Continue through the remaining class kits before the arena and
encounter revamp.

This batch started at 51% of the five-hour allowance and 22% weekly.

Normal-zoom phone captures: [Encircling Maul](images/encircling-maul-phone.png),
[Erupting Earth](images/erupting-earth-phone.png), and [Winter Gale](images/winter-gale-phone.png).

### Druid combat motion and Mage starting-skill grands

The owner accepted most of the Druid subclass pass and identified four
effects that needed stronger motion or more distinct materials. Astra 6.2
High reviewed the native-size phone frames and compared the shapes and
poses with the authored gameplay. This patch keeps the gameplay timing
and balance intact.

- **Circle of the Moon Dire Maul:** The bear loads its shoulder and
  sweeps with a visibly extended forepaw. **Encircling Maul**, its
  subclass-skill grand, turns the whole bear through the full swipe.
  The sweep starts with the existing hit and leaves a short curved trail.
- **Circle of the Moon Primal Roar:** The initial call sends short
  pressure waves from the muzzle. The later close-hit payoff emits wider
  pressure fronts. Both parts use the same acoustic motif at different
  scales. Feral Pounce keeps its physical landing effect.
- **Circle of the Land Erupting Earth:** A dark stone carries a glowing
  fracture. On impact the ground splits along molten seams, throwing
  embers and lit crust across the actual blast.
- **Circle of the Land Winter Gale**, Gust's subclass-skill grand:
  Splinters travel with the wind. Ice facets close around a foe only
  after a freeze is applied. Immune targets retain the resisted cue.

The **Mage** slice covers the starting-skill grands and Frost Nova's
ordinary **Deep Freeze** upgrade. **Arcane Barrage** (Arcane Bolt grand)
opens the Mage's free hand and gives the actual volley split wakes.
**Supernova** (Fireball grand) adds hot rays on the resolved blast.
**Polar Vortex** (Frost Nova grand) spirals inward with the pull. Deep
Freeze is compatible and uses the same target ice facets as Winter Gale
on a successful freeze. **Displacement Ward** (Blink grand) adds
converging facets at the protected arrival point.

The existing base Fireball, Frost Nova and Blink presentation remains
the baseline. This batch began at 100% of the five-hour allowance and
14% weekly. The next Mage slice is the **Evoker and Abjurer** subclass
skills, their grands and the two identity choices per subclass.

Phone captures from resolved gameplay include
[Encircling Maul](images/encircling-maul-motion-phone.gif),
[Primal Roar](images/primal-roar-pressure-phone.png),
[Erupting Earth](images/molten-earth-phone.png),
[Winter Gale](images/winter-gale-clasp-phone.png), and
[Polar Vortex](images/mage-polar-vortex-phone.png).

### Live freeze, humanoid Moon Druid and Mage subclasses

PR #235 was merged and playtested. Ranked Deep Freeze lasted longer than
its contact flash. Ice now clasps to the affected boss or summon for the
actual host-authoritative freeze status. It tracks the target's rendered
position and clears on expiration, cleanse or death. The small initial
splinter burst remains a hit cue. This also covers projectile freezes,
including Forge, without making an ordinary stun look icy.

**Circle of the Moon Druid** casts Dire Maul with the free hand raking
across the front and the staff arm braced. Feral Pounce reaches into the
actual leap, with the staff swept back and separate landing impact.
Primal Roar cups the free hand at the face and raises the staff. To see
these poses, trigger Moon Aspect with another special, wait for the
bear form to expire, then cast a subclass skill while the aspect is
still on cooldown. Swapping the animation does not change the passive.

Sol 6.2 High reviewed the resolved Mage kits. The Evoker pass keeps
Lightning Bolt's established instant delivery and shows the widened
Conducting Lance with outer branches. Cone of Cold sends a fan of
splinters. Crystalline Edge adds broader shards at its expanded reach,
and actual freezes use the sustained ice. Sculpted Blast gathers both
hands during its real wind-up and throws outward facets at resolution.
Sculpted Retort shows readiness on the caster and fractures around the
actual retaliation point. Arcane Shield uses braced forward hands and a
fan of force panes. Siphoning Shield uses existing heal feedback for
effective lifesteal.

The Abjurer's Arcane Ward uses radial panes and Warding Reversal
throws those panes outward. Otiluke Bind keeps its arming cue before
raising a suspended cage. The original Sanctum Prison showed protection panels. The containment follow-up below changes the panels and their effect.
Dimension Door opens and closes directional frames at its actual endpoints
and shows smaller frames for successfully relocated enemies. Guarded
Door uses the existing frontal guard cue. Life Transfer sends a
two-strand link to actual heal or absorption recipients. Rescuing
Transfer retains its real threshold empowerment cue and ready marker.

The identity review kept the existing effects legible through actual
outcomes. Arch-Evoker and Binding Dominion still use existing control
markers and hit feedback, with the actual Frost Nova radius under
Dominion. Overchannel uses the wind-up slow marker. Grand Warding keeps
the dispel, silence break, barrier and frontal guard feedback. Existing
feedback also covers Evocation Cadence readiness and positive Binding
Ward absorption. This pass changes presentation, including no changes to
damage, cooldowns, targeting or control.

The owner reported the preceding batch spent 28 percentage points of the
five-hour allowance and 4 weekly. This batch started at 72% and 10%,
respectively. The next roster slice is Sorcerer, beginning with starting
specials, linked grands, and the existing Chaos Crossing and Draconic
delivery cues. Keep remaining kits ahead of the joint arena and
encounter work on the roadmap.

Normal-zoom phone captures: [Dire Maul](images/humanoid-moon-maul-phone.gif),
[Feral Pounce](images/humanoid-moon-pounce-phone.gif),
[Primal Roar](images/humanoid-moon-roar-phone.gif),
[Deep Freeze hold](images/deep-freeze-hold-phone.png),
[Crystalline Edge](images/crystalline-edge-phone.png),
[Sanctum Prison](images/sanctum-prison-phone.png),
[Guarded Door](images/guarded-door-phone.png), and
[Rescuing Transfer](images/rescuing-transfer-phone.png).

### Otiluke containment and Sorcerer Meteor

Before this follow-up, Otiluke Bind dealt damage, slowed and reapplied a
generic root on field ticks. Bosses respected the root in ordinary movement,
blink and charge. Summon pursuit still moved under the slow because its
walking loop did not check roots. The cage could hit fliers in both cases.

The Mage Abjurer's Otiluke Bind now arms the same damaging field and keeps
its slow and air reach. Once armed, it catches hostile bosses and summons
whose centers enter the field. Occupants can navigate the interior and
attack. The rim limits escape by walking, charges, relocation and forced
movement. A charge ends along its original lane. The cage releases enemies
when it expires or is dispelled, and control-immune or steadfast enemies
can escape. Allies can freely cross the rim.

Sanctum Prison, the skill grand, adds 20u of radius and weakens trapped
foes' outgoing attacks by 20%. This protects allies wherever they are
standing. Projectiles and hostile fields use the modifier when the trapped
enemy creates them. Binding Dominion still stretches enemy wind-ups on
field ticks. One Sol 6.2 High review checked movement paths and Forge
retention. The cage travels with the field payload when retained in Forge.

The Sorcerer slice covers Meteor, the first starting special, and its
Extinction grand. Meteor visibly travels as fractured rock with ember
fragments. Its blast throws debris across the resolved impact footprint.
Extinction adds ice shards to the impact and the existing sustained ice
appears only when a freeze lands. Both share the same real charge,
projectile and impact timing, including Spell Surge.

The previous patch used 28 percentage points of the five-hour allowance
and 5 weekly. This batch started at 44% and 5%. Next is the Sorcerer's
Mirror Image and Arcane Phase and their linked grands, then Wild Magic
and Draconic Bloodline before the remaining roster and encounter passes.

Normal-zoom phone captures include
[Sanctum Prison](images/otiluke-sanctum-boundary-phone.png),
[Meteor](images/sorcerer-meteor-impact-phone.png), and
[Extinction](images/sorcerer-extinction-impact-phone.png).

### Spell Surge salvos, Sorcerer defenses and Sanctum Prison

Otiluke Bind's old root was removed when the boundary replaced it. A root
stopped walking inside the field, while the cage allows enemies to
maneuver and attack inside. The base field still respects Steadfast.
Sanctum Prison, the Mage Abjurer skill grand, now contains and weakens
Steadfast enemies. Control-immune enemies remain exempt. A pink double
down-chevron on the individual foe marks the actual outgoing damage penalty.

A Sorcerer preparer adds one Spell Surge stack and refreshes the shared
timer up to the stronger existing or new duration. A spender reserves the
bank when its cast starts. Up to three stacks give +20%, +30% or +40%
combined damage and halve applicable wind-up. Other classes keep one stack.
Existing control riders and the Draconic passive trigger once as before.
A zone-bearing Forge projectile retains its single-zone delivery.

Meteor, the Sorcerer's first special, forms a row of stones during its
surged charge and launches them in parallel. Each stack adds a stone:
from two at one stack to four at full Surge. Their damage is split across
the salvo, so aiming wide volleys around cover and into small targets
matters. An obstructed launch position folds back to the center lane.
Extinction applies its freeze once per target in the salvo, and the first
blast's freeze cannot grant its own later blasts a control bonus. The
target's control bonus is evaluated at first contact. Sol 6.2 High reviewed
the resource budget, Forge contracts and salvo hit interactions.

Mirror Image, the Sorcerer's second starting special, splits the hands
and shows one silhouette per actual mirror charge. A mirror shatters when
it catches a direct hit. The Legion of Mirrors grand cues the actual
allies who gain its shared ward. Arcane Phase, the third starting special,
folds at departure and opens at arrival. Phase Shift cues its frontal
guard at arrival. Chaos Crossing retains its separately marked casting
origin when that interaction arms.

Next is Wild Magic and Draconic Bloodline, then the remaining class kits
before the combined arena and encounter revamp.

Phone captures include [Meteor charge](images/surge-meteor-charge-phone.png),
[the four launch lanes](images/surge-meteor-lanes-phone.png),
[Mirror Image shatter](images/sorcerer-mirror-shatter-phone.png),
[Phase Shift](images/sorcerer-phase-shift-phone.png), and
[Sanctum Prison's weakness marker](images/sanctum-prison-weakness-phone.png).

### Sorcerer grands and subclass delivery

The preceding starting-special batch omitted the Sorcerer basic grand.
Chaos Lance now coats the actual Piercing Chaos Bolt in a narrow,
bright lance with two trailing filaments. An engine regression proves
the resolved projectile tag and pierce count in native and retained
Forge delivery. The batch checklist in AGENTS now requires a resolved
base-to-grand comparison or an explicit open row before handoff.

**Legion of Mirrors** shares two real images with each other living
ally within 180u. They use the caster's resolved image lifetime, catch
one direct hit each, shatter and leave stronger image pools intact. The
caster still gains Steadfast. **Phase Shift** adds 70u blink reach,
0.8s intangibility and 2s recharge. Distant Leap can extend the window.
Hostile bodies and shots pass through a phased caster, the caster takes
no damage during the window, and visual translucency ends when the phase
ends. Solid cover still constrains walking. Existing control effects and
aggro rules still apply. Chaos Crossing's optional origin retains its
separate active cue.

The same review found another generic ally mitigation rider on Dragon
Wings. **Sheltering Wings** now lifts nearby living allies for 2s, giving
them a window to cross ground hazards. The Sorcerer retains the longer
flight and movement. Ally flight comes from a separate source, so the
lift cannot replace an already longer flight.

| Stable skill and grand IDs                | Resolved evidence to review                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| basic / so_gk_basic_b                     | The basic stays as Chaos Bolt. Chaos Lance launches a piercing needle with split filaments.                             |
| a1 / so_gk_a1_a                           | Meteor salvos retain resolved lanes and Extinction freezes actual recipients.                                           |
| a2 / so_gk_a2_a                           | Native and shared mirror silhouettes use their own charges.                                                             |
| a3 / so_gk_a3_b                           | Base crossing and active Phase Shift use distinct cues.                                                                 |
| so_wild_surge / so_wild_surge_g           | Curved trails follow the fan. Focused Chaos uses narrow bright kernels on the concentrated delivery.                    |
| so_wild_tides / so_wild_tides_g           | Outward swirl on Tides, inward on Gravitic Tides. The resolved radius and remote detonation are authoritative.          |
| so_wild_bend / so_wild_bend_g             | Raised-hand preparation and a live Fortune glyph. Loaded Fate marks a target only after a real hit.                     |
| so_wild_font / so_wild_font_g             | Turning field petals fill Wild Ward's footprint. The sheltered variant adds golden edges from the live protect payload. |
| so_draconic_breath / so_draconic_breath_g | Flame tongues cover the actual cone. Driving Breath adds outward pressure streaks.                                      |
| so_draconic_wing / so_draconic_wing_g     | Wings follow actual flight. Sheltering Wings briefly adds wing silhouettes to lifted allies.                            |
| so_draconic_bolt / so_draconic_bolt_g     | A prism trail follows the shot. Hindrance adds a collar and uses the actual wind-up suppression indicator on contact.   |
| so_draconic_scales / so_draconic_scales_g | Scales shed from the cast. Molten Reprisal shows armed embers and the actual retaliation burst.                         |

Sol 6.2 High reviewed hostile contact paths and recipient state. This
batch starts at 61% of the five-hour allowance and 93% weekly. The next
visual pass begins with Warlock base skills and linked grands. Existing
Sorcerer identity feedback remains attached to the applicable state,
such as Chaos Crossing's active origin and flight from Draconic Ascent.

Normal-zoom phone captures include
[Chaos Lance](images/chaos-lance-phone.png),
[an ally image shattering](images/legion-ally-shatter-phone.png),
[Phase Shift overlapping a boss](images/phase-shift-intangible-phone.png),
[Gravitic Tides](images/gravitic-tides-phone.png),
[Sheltering Wings](images/sheltering-wings-lift-phone.png), and
[Molten Reprisal](images/molten-reprisal-phone.png).

### Draconic flight, fire and Surge follow-up

- **Sorcerer → Draconic → Surge Ascent and Dragon Wings.** Live draconic
  flight drives articulated membrane wings behind the body, with independently
  lagging wing tips. Sheltering Wings gives allies the same source-specific
  silhouette, including transformed allies.
- **Sorcerer → Draconic → Dragon Breath and Driving Breath.** A 16-frame
  flipbook advances turbulent flame through the resolved cone, with a hot
  front, eroded flame edges and cooling wisps. The WebGL mesh takes its
  angle, reach and facing from the release event. Driving Breath keeps a
  distinct pressure streak. The vector breath is the texture-load fallback.
- **Sorcerer → Draconic → Draconic Scales.** Scale plates persist on
  the character for the actual barrier. The cast prepares one Surge and
  adds 12u burst radius per stack held before casting. The barrier amount and
  Molten Reprisal retort retain their separate rules.
- **Sorcerer → Wild Magic → Unbound Chaos.** Banked Surge converges Chaos
  Bolt's side-launched volleys on the aim point while preserving the stack
  bank and damage budget. The result gives the basic a targeting benefit
  between prepared specials.
- **Sorcerer → Wild Magic → Bend Luck → Loaded Fate.** The next eligible
  later cast gains +20% direct damage on each marked recipient it reaches.
  The bonus follows its subsequent direct hits on that recipient. The mark
  still belongs to the original Sorcerer.
- **Protective fields.** Shield-shaped field markers identify defensive
  ground effects, and nearby player badges show whose mitigation is active.
  The delivery covers shared ground-defense effects, including Sheltering
  Chaos and Druid protective fields.

The next batch starts with the Warlock basic, its grands and the starting
specials. Celestial support can use a feathered wing motif when a Cleric
flight source is authored. The dragon-fire atlas is reproducible with
`scripts/generate-elemental-atlases.py` using NumPy and Pillow.

In-game phone captures from a two-player setup:
[Dragon Breath](images/draconic-breath.png),
[Dragon Wings on caster and ally](images/draconic-wings.png),
[Draconic Scales](images/draconic-scales.png), and
[Sheltering Chaos with active recipient markers](images/sheltering-chaos.png).

### Elemental material follow-up

The Dragon Breath feedback identified visible spokes and uneven-looking flow.
The previous cone used one radial span per angular slice, which stretched the
texture along long triangle diagonals. The replacement adds subdivisions along
both axes and uses sideways-moving turbulence with 24 frames. Driving Breath's
separate shove cue is one advancing pressure front.

| Spell                                          | Material and motion                                                                                                                                                     |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mage Fireball and Supernova                    | Ignition rolls outward in irregular hot billows, cools into smoke and throws embers. Supernova retains its separate starburst.                                          |
| Sorcerer Meteor and Extinction                 | A floor-level impact front, tumbling fragments and settling dust. Extinction mixes in cold vapor and ice fragments.                                                     |
| Mage Frost Nova, Polar Vortex and Cone of Cold | Ground-hugging rime over crystalline facets, inward-circling vapor for the pull, and a forward wake for the cone. Freeze duration keeps its existing status-driven cue. |
| Druid Gust, Winter Gale, Cyclone and Tempest   | Tapered wind currents carry leaves or ice. The circular versions use vortices with opposite motion and distinct expanding or contracting footprints.                    |
| Druid Erupting Earth and cold contact          | Separate rising ash and molten fissures for the eruption, with local frost vapor on the cold impact.                                                                    |

All material frames use the resolved area event. The renderer uses pooled
meshes and compact indexed atlases shared across scenes, with the earlier
vector presentation available when a texture fails to load. NumPy and Pillow
can reproduce the atlases with `scripts/generate-elemental-atlases.py`.
GPT-6.2 Astra High reviewed the native-size Breath capture and identified the
likely interpolation source. This batch stays with elemental follow-ups so the
next Warlock class slice can use the same material tools. Its curse effects,
Fiend fire, other elemental states, and encounter hazards still need their
own delivery-appropriate art as their scheduled passes come up.

In-game captures from resolved casts:
[Dragon Breath](images/elemental-breath-phone.png),
[Fireball](images/elemental-fireball-phone.png),
[Meteor](images/elemental-meteor-phone.png),
[Frost Nova](images/elemental-nova-phone.png), and
[Gust](images/elemental-gust-phone.png).

### Elemental cues and class theme review

The first refinement makes the textured material the dominant layer.
Cone of Cold and Crystalline Edge replace the old shard fan with a cold
front and drifting ice shavings. Frost Nova retains its broad crystalline
facets, which serve as a recognizable silhouette inside its mist. Supernova
changes its filled rays into thin trailing cinders. The directional cues
on Polar Vortex, Cyclone and Tempest use short open traces carried by the
flow. Erupting Earth's bright spokes give way to thinner cracks that grow
through the moving lava and ash.

The broader review also found two delivery types suitable for this batch.
Mage Lightning Bolt and Conducting Lance get a turbulent ion wake sized to
the resolved line and width. Cover stops the actual stroke, and exposed
branches and contact sparks remain readable over the wake. Ranger Detonating
Roll gets a dusty touchdown wave and smaller local grit. Rain of Arrows already
reads as falling shafts without a painted ground disc and remains readable
under its existing visual treatment.

Sol 6.2 High inspected the renderers and prior captures and identified
pressure-point effects for the follow-up queue. Mage, Druid and Sorcerer have
completed their first skill-family visual passes. The themed review below
covers their earlier delivery, status and field art. Ranger's full subclass
visual work is still open.

| Batch                      | Inventory and visual direction                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mage arcane                | Sculpted Blast and its answer or retaliation, Arcane Shield and Ward, Otiluke Bind and Sanctum Prison, and the bolt and blink grand branches. Use focused refraction for release, layered surfaces for barriers and a contained volume for the prison. Check Arcane Cadence readiness, shield contacts, field entry and actual weakening on enemies.             |
| Druid nature               | Entangle, Wall of Thorns, Healing Spring, Regrowth, Wild Bloom and Eternal Season, plus Moon form and Land identity payoffs. Show roots gripping, brambles enclosing, and water or living growth following the healing cadence. Give Feral Pounce a directional touchdown, and give transplanted fields a readable departure and replant.                        |
| Sorcerer draconic and wild | Scales and Molten Reprisal, Tides and Gravitic Tides, Wild Ward and Sheltering Chaos, Chromatic Bolt, identity and passive state cues. Preserve live wings and scale plates. Give retaliation, dispersal, pull and mitigation distinct delivery and recipient cues. Check Surge Ascent, Spell Weave, Bend Luck, and Chaos Crossing at ready, contact and expiry. |
| Ranger and later kits      | Recheck Frostvolley contact, return arrows, Pursuing Rain's acquisition and anchoring, and pet readiness in the Ranger subclass pass. Resume Warlock basics and starting specials with their grands after the Mage, Druid and Sorcerer theme batches. Carry the same audit into the other classes, then into boss and arena work.                                |

For each row, compare native and retained Forge delivery, both identity
choices when relevant, and ordinary or Honed ranks that add or extend visible
behavior. Record the resolved readiness, delivery, contact and expiry in a
desktop and phone fight. Use co-op for fields, status sharing and overlaps.

In-game phone captures: [Crystalline Edge](images/crystalline-edge-material-phone.png),
[Conducting Lance](images/conducting-lance-material-phone.png),
[Staggering Eruption](images/staggering-eruption-material-phone.png), and
[Detonating Roll](images/detonating-roll-material-phone.png).

### Mage arcane and Moon Druid follow-up

Sol 6.2 High reviewed the full Mage kit, including the eight subclass
abilities, their grands and Honed variants, and both identities and passives
per subclass. The material treatment follows the delivery and live state.

| Family                                                            | Delivery and linked variants                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arcane Bolt and Arcane Barrage                                    | Curved split wakes reveal the crystal and the separate Barrage lanes.                                                                                                                                                                                                                                                                    |
| Fireball, Frost Nova and their grands                             | Retain the newly authored combustion, rime, Supernova cinders and Polar Vortex pull. Deep Freeze uses the live target ice; numerical-only ranks do not need a second cue.                                                                                                                                                                |
| Blink, Flicker and Displacement Ward                              | Retain the established departure and arrival animation. Displacement Ward gains a refraction pulse on its existing delivery. Flicker extends range and uses those same endpoints.                                                                                                                                                        |
| Lightning Bolt and Cone of Cold                                   | Retain the ion line and cold wake. Conducting Lance grows the resolved line width and Crystalline Edge changes reach and confirmed freeze.                                                                                                                                                                                               |
| Sculpted Blast and Sculpted Retort                                | Held sculpting pose leads into violet refraction. Retort has a separate pink flash at its actual release center and the existing armed markers disappear when spent.                                                                                                                                                                     |
| Arcane Shield, Siphoning Shield, Arcane Ward and Warding Reversal | A forward pressure sheet distinguishes the cone from the Ward's radial release. The body-bound shell reflects the active absorption pool. Siphoning still reports real healing and Reversal uses its actual radial shove.                                                                                                                |
| Otiluke Bind and Sanctum Prison                                   | The incoming warning gives way to a transparent, moving cage. The grand uses denser pink panels and the existing per-enemy weakening marker. Forge uses the actual activation time of the retained field.                                                                                                                                |
| Dimension Door and Guarded Door                                   | Refracted gates appear at the two real endpoints. Guarded Door keeps the live directional guard charge and the resolved extra reach.                                                                                                                                                                                                     |
| Life Transfer and Rescuing Transfer                               | Teal ribbon connects the caster to actual recipients. A live barrier, effective healing, a real Grand Warding cleanse, and Rescuing Transfer readiness have separate cues. The cast can shield one player and cleanse another.                                                                                                           |
| Evoker and Abjurer identities and passives                        | Arcane Cadence gets a live readiness mark. Binding Ward uses the actual accepted pool. Grand Warding reacts to actual dispel, guard and cleanse. Overchannel, Binding Dominion, and Arch-Evoker retain their existing damage and live slow or suppression feedback. Honed ranges and durations flow through resolved geometry and state. |

Moon Druid Feral Pounce throws a forward sheet of dirt and small turf clumps
from the actual landing in the travel direction. Its grand retains the
separate crossing protection cue. Primal Roar shows two pressure fronts from
the caster and a separate green-tinged release for the prepared bramble hit.
The next Druid nature batch still owns the field and transformation review,
including Moon and Land variants beyond these two fixes.

The rest of the restoration proceeds with Druid nature, followed by Sorcerer
draconic and wild magic, then Warlock. Keep this inventory pattern across
future classes so healing, passive outcomes, and variants travel with their
related attack and field work.

In-game captures: [Life Transfer](images/life-transfer-material-phone.png),
[Sanctum Prison](images/sanctum-prison-material-phone.png),
[Sculpted Blast](images/sculpted-blast-material-phone.png),
[Feral Pounce](images/feral-pounce-material-phone.png), and
[Primal Roar](images/primal-roar-material-phone.png).

### Shared Threshold and field formation

- **Mage → Abjurer → Dimension Door → Shared Threshold** replaces the former
  Guarded Door grand on the same upgrade ID. The initial exchange and +40u
  reach are preserved. A successful, separated cast opens two gates for four
  seconds. Each living ally, including the caster, can walk into either gate
  once. A traveler lands in a clear pocket near the other gate. Heroes who start
  inside step out before re-entering. Blocked exits spend no traversal. Passing
  through adds no block, immunity, enemy displacement or spell proc.
- **Otiluke Bind and Sanctum Prison** send a short arc of moving facets while
  perimeter anchors rise into the cage. Anchors show the real boundary from the
  beginning. The live cage replaces them on activation. The projection uses the
  short path across wrapped arena edges.
- **Druid planted fields** use an arcing seed and staggered growth at the
  footprint. Existing plant, briar and spring families choose their own colors.
  Pursuing Rain keeps its arrow delivery. Generic player-field formation uses
  separated surface marks and a traveling payload. Boss hazards keep their
  warning footprint and timing.
- Use the payload's material, path, and activation cue to communicate placement.
  Reserve a full outline for a warning that requires it for readability.

This combines the Mage follow-up with the Druid formation work. The next Druid
batch covers live field material, Moon and Land variants, and passive and grand
payoffs. Sorcerer and Warlock follow in the established order.

In-game phone captures: [Shared Threshold](images/shared-threshold-phone.png),
[Sanctum Prison forming](images/sanctum-formation-phone.png), and
[Wall of Thorns forming](images/briar-formation-phone.png).

### Druid nature and bear closeout

The full-kit review paired the base kit, both Moon and Land identities,
both passives, all eight subclass skills and their skill grands. Sol 6.2
High audited the live field paths, bear renderer, public state and grafted
payloads. The new art reads from each resolved delivery and active recipient.

| Family reviewed                                    | Decision and live cue                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thornlash and Bramble Spear                        | Retain the direction, split and piercing silhouettes. Bramble Spear presentation now follows the authored ability through retained delivery. Splintering and range ranks use the resolved projectile count and travel.                                                                                                              |
| Entangle and Ancient Grove                         | Live root bed with actual root contacts at enemies' feet. The canopy and active ally mitigation remain tied to the applied field effects.                                                                                                                                                                                           |
| Regrowth, Wild Bloom and recovery groves           | Effective healing grows a textured bed. Wild Bloom adds a shorter petal release and persistent gold leaves on the actual barrier recipient, including full-health grants.                                                                                                                                                           |
| Cyclone and Tempest                                | Retain the accepted contrasting airflow and inward pull art using the resolved radius. Identity damage and confirmed cast suppression retain their ordinary impact and status feedback.                                                                                                                                             |
| Moon Aspect, Primal Avatar and Feral Swiftness     | Entry and exit accents are distinct, and remote casts use the same snapshot clock as the form. Keep the established gait, direction and victory pose. The live tooltip reports the applicable claw range. Primal Avatar retains the actual eight-second form and larger grove. Feral cleanse flashes only when a status is removed. |
| Moon Thornlash and claw follow-up                  | Retain the two-paw sequence and delayed claw, which uses the current aim on its actual hit.                                                                                                                                                                                                                                         |
| Dire Maul and Encircling Maul                      | The paw and sector start visibly at the hit, then follow through. Encircling Maul lights the actual full-circle contact; both forms retain their separate cast poses.                                                                                                                                                               |
| Feral Pounce and Unstoppable Pounce                | Keep directional turf at the actual impact. The bear now tucks in flight and braces at touchdown. The grand's real absorption wears gold leaves. A rooted cast with that grand can now trigger Moon Aspect, as the grand already clears the root.                                                                                   |
| Primal Roar and Pack Shelter                       | Keep the cast pressure fronts. Prepared brambles wear green leaves until spent. Pack Shelter uses gold leaves only on protected recipients, with a separate cue from the later bramble burst.                                                                                                                                       |
| Frenzied Regen and Shared Renewal                  | The bear lowers and gathers itself for recovery. The effective heal grows the grove and the grand sends a leaf trail only to the wounded ally it actually heals.                                                                                                                                                                    |
| Erupting Earth and Staggering Eruption             | Retain the distinct stone, molten impact and existing confirmed wind-up suppression.                                                                                                                                                                                                                                                |
| Wall of Thorns and Wandering Briar                 | The living thorn bed follows the active field center; the foreground brambles show direction during the actual following window.                                                                                                                                                                                                    |
| Gust and Winter Gale                               | Retain directional wind and confirmed freeze art. Reach ranks extend the resolved plume.                                                                                                                                                                                                                                            |
| Healing Spring and Sheltering Spring               | Pooled animated water remains within actual reach, with ripples on the zone's cadence. Sheltering uses the active recipient protection badge, including for full-health allies.                                                                                                                                                     |
| Living Paths, Wrath of the Land and Eternal Season | Living Paths gets an outward leaf accent only when the passive actually applied. Wrath uses the real controlled-hit and field results. Eternal Season shows separate uprooting and regrowth while the same zone preserves its age, tick schedule and anchor behavior.                                                               |

Wall, Spring and Entangle art stays with a retained Forge field including an
impact payload. Quantitative upgrades flow through actual range, duration,
amount and state. Non-nature effects borrowed by a Druid use their own art.

In-game phone captures: [Healing Spring and protection](images/druid-spring-water-phone.png),
[Shared Renewal and the recovery grove](images/druid-renewal-grove-phone.png),
[Feral Pounce touchdown](images/druid-bear-touchdown-phone.png), and
[Eternal Season replanting](images/druid-eternal-season-phone.png).

### Sorcerer materials and Druid corrections

Encircling Maul uses the combat sweep sequence on native and retained Forge
delivery. A committed clockwise turn starts in the aimed direction and
covers 360° in 0.58s, dealing the original damage once per foe when its
sector is swept. The paw, body and trail use the same duration. Ordinary
Dire Maul retains its immediate contact. Eternal Season now marks its
selected field with a small pair of leaves. The old ring came from the
recast overlay and was unrelated to the field material. The destination and
off-camera aiming cues remain available.

A full Sorcerer kit audit by Sol 6.2 High paired starting skills and linked
grands, both specializations, their passives and identities, and rank-visible
changes.

| Family reviewed                                              | Decision                                                                                                                                                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chaos Bolt, Chaos Lance, and Unbound Chaos                   | Keep the distinct piercing lanes and banked convergence. Read prepared stacks and actual projectile direction.                                                                                            |
| Meteor and Extinction                                        | Keep the separate charge lanes, molten impact, and confirmed freeze material.                                                                                                                             |
| Mirror Image and Legion of Mirrors                           | Keep actual images on the recipient and the shatter on contact.                                                                                                                                           |
| Arcane Phase, Phase Shift, and Chaos Crossing                | Keep endpoint and phase cues, the live departure echo and the aimed launch or detonation.                                                                                                                 |
| Chaos Surge and Focused Chaos                                | Keep the guided flight and grand's distinct nucleus.                                                                                                                                                      |
| Tides of Chaos and Gravitic Tides                            | New turbulent outward wave and separate contracting material on the actual pull. Resolved radius and Crossing origin drive both.                                                                          |
| Wild Ward and Sheltering Chaos                               | New live field material and rising motes. The active protection badges continue to identify recipients, including at full health.                                                                         |
| Bend Luck and Loaded Fate                                    | Keep the live readiness and target-owned mark, with the established cast-wide payout.                                                                                                                     |
| Spell Weave                                                  | Crossed strands show stored readiness. Successful consumption releases a separate woven pulse.                                                                                                            |
| Dragon Breath and Driving Breath                             | Keep the accepted continuous, subdivided flames and advancing pressure front.                                                                                                                             |
| Dragon Wings, Sheltering Wings, Surge Ascent and True Dragon | Keep source-driven, back-mounted wings and exact flight lifetime across recipients.                                                                                                                       |
| Chromatic Bolt and Chromatic Hindrance                       | Three refracted wakes replace the solid fan, including all retained Surge lanes. Hindrance retains its separate warm arcs and actual slow status.                                                         |
| Draconic Scales, Molten Reprisal and Wyrm's Pursuit          | Scales sheds textured embers and keeps actual armor and prepared Surge. The separate armed retort emits a hotter burst at the resolved hit center. Pursuit keeps its live control and readiness feedback. |

Honed sizes and durations follow the resolved area or state, including Tides
radius, Scales armor lifetime, Chromatic Bolt speed, Ward lifetime and Bend
Luck readiness. Warlock basic and starting specials with their grands are next,
followed by Warlock subclass visual work.

In-game phone captures: [Encircling Maul](images/encircling-maul-timed-phone.png),
[Gravitic Tides](images/gravitic-tides-material-phone.png),
[Sheltering Chaos](images/wild-ward-material-phone.png), and
[Molten Reprisal](images/molten-reprisal-material-phone.png).

### Illusion copies, Chaos Crossing and Warlock opening

**Mirror Image and Legion of Mirrors.** Each active charge draws a translucent
copy with the protected hero's rig, gear silhouette, facing and motions.
Copies of transformed allies use the relevant animal shape. The hit event
identifies the protected hero. A spent copy recoils and breaks into fragments
at its own location, while unused copies fade without impact.

**Chaos Crossing.** Guided projectiles have paired heading filaments. A
steered Tides nucleus carries turbulent material and sparse footprint accents,
with warmer markings when detonation is queued. Arcane Phase's stored point
uses a stationary Sorcerer copy that faces the live world aim. The authoritative
release carries the actual origin and heading so the copy performs the cast
there, then fades. Cancelling or expiring the origin dissolves the copy.
The large origin ring, center arrow, and straight targeting connector are removed.

**Warlock opening slice.** Eldritch Blast now has a dark lens and hooked wake.
Pact of the Fiend uses warmer twin bolts. Hex has a living fissure texture
within the actual field, and Word of Ruin shows its active pursuit with
warmer, faster marks before it anchors. Hellish Rebuke, Dark One's Blessing
and their grands come next, followed by the Fiend and Great Old One subclasses.

Eternal Season and Chaos Crossing revealed the same review gap. The check now
follows each identity from preparation through activation, retargeting,
cancellation and expiry, with special attention to separate targeting,
ownership, and recast overlays.

Phone captures from the running game include [Mirror Image](images/illusions-warlock-mirror.png),
the [Arcane Phase echo](images/illusions-warlock-phase.png), [steered Tides](images/illusions-warlock-burst.png),
and [Warlock Hex](images/illusions-warlock-warlock.png).

### Warlock retorts and cast synchronization

**Sorcerer.** Mirror Image copies hold slots relative to the protected hero’s
position. Turning changes their facing without rotating the formation. An
Arcane Phase echo reserves the wind-up origin and direction when a guided cast
starts. The reserved echo performs the charge and release even when the
original Phase window would have expired. An interrupted cast clears the
wind-up, letting the echo fade.

**Moon Druid.** Encircling Maul’s trail now retains the sweep duration in the
render handoff. Its leading edge, bear paw or humanoid casting hand, and damage
sweep share the same heading progression. The humanoid Druid pivots through the
full circle with the free hand extended and the staff held close.

**Warlock.** Hellish Rebuke throws a low burst of infernal fire on cast, leaves
two raised embers while the retort is armed, and snaps back in hooked lashes
when the charge is used. Infernal Cataclysm uses brighter fire and briefly
renders the Warlock translucent when a successful retort grants protection.
Dark One’s Blessing gathers embers inward and leaves animated traces during its
empowerment. Eternal Pact adds a wider, warmer mantle while its mitigation is
active. The Warlock’s damage, timing, and buffs keep their existing values.

The next pass covers the Warlock’s Fiend subclass skills, identities, and
grands, with the Great Old One subclass following it.

Browser captures show the [Phase echo](images/cast-sync-phase-phone.png), the
[humanoid Maul](images/cast-sync-maul-desktop.png), the [bear Maul](images/cast-sync-bear-phone.png),
[Infernal Cataclysm](images/cast-sync-rebuke-phone.png), and [Eternal Pact](images/cast-sync-blessing-phone.png).

### Fiend subclass and Mirror Image burst coverage

**Mirror Image.** Targeted boss impacts and the Barbed retaliation burst
now pass their impact center to the direct-contact protection. This gives
them the same 60% reduction and shatter as other direct hits without treating
a radial blast as a frontal hit. Persistent hazards still bypass copies.

**Dark One’s Blessing.** The curved marks were meant as a mantle of infernal
embers. The underlying empowerment now reads as flames rooted beside the
hero that turn with their aim. Eternal Pact adds taller, warmer flames.
Infernal Pact adds separately visible armor while the added absorption lasts.

**Fiend.** Hurl Flame has a hooked flame and Hellfire Meteor has a cinder core
and a matching impact. Fire Pit uses rising embers and a low ground texture.
Devouring Pit adds heated stones near the protected footprint. Infernal Claim
collapses fire inward from the marked target. Infernal Ward shows stored
protection as armor. Dark Resilience streams embers from the cursed foes it
actually damages, and Soul Bastion moves the armor forward while its frontal
charge is armed. Infernal Aperture uses two directional lava seams and a basalt
barricade, with a distinct ember projectile for its recast. Its placement and
cover mechanics and the Fiend’s skill values are unchanged.

The next pass covers the Warlock’s Great Old One subclass.

Browser captures show [Dark One’s Blessing](images/fiend-blessing-phone.png),
[Devouring Pit](images/fiend-pit-phone.png),
[Infernal Aperture](images/fiend-aperture-desktop.png), and
[Soul Bastion’s siphon](images/fiend-siphon-phone.png).

### Great Old One psychic delivery

- **Mind Blast and Rending Thought.** A pale pupil travels in a split psychic
  wake. The piercing grand has paired pink trails. The target shows a
  flickering echo while Mind Blast’s actual curse payoff slows its wind-up.
- **Tentacle of the Deep and Dread Reach.** Tendrils rise into the real burst
  footprint as the Warlock pulls upward. Dread Reach gives the lash a brighter
  fringe when it carries the extra wind-up delay.
- **Dissonant Whispers and Whispers That Follow.** An expanding whisper appears
  at the destination first. Murmurs drift across the active field and quicken
  while it follows its caught target. Curse, slow, and weakness badges still
  show the conditions used by Dread Insight.
- **Entropic Ward and Prophetic Ward.** Space folds at departure and unfolds at
  arrival. The grand's eye-shaped guard faces the aim and lasts while its
  frontal charge is ready.
- **Elder Mind and Whispered Doom.** The forecast eye shows which of the two
  reads is active. Its projected footprints and HUD hints remain in place.
  Doom shows the prepared Surge by the caster, a shatter at the interrupted
  boss, and the existing recovery badge while the boss resists another break.

**Arena follow-up.** Recheck dark Warlock effects against the revised arena
surfaces. Fire Pit's arming cue grows at the destination, with no travel cue.
Evaluate how clearly that destination reads on the revised terrain before
deciding whether a separate travel cue would help.

The next class pass returns to the Ranger’s subclass skills, pet states,
identities, and linked grands, building on the existing starting specials.

Gameplay captures show [Whispers That Follow](images/great-old-one-dread-phone.png),
[Prophetic Ward](images/great-old-one-ward-phone.png),
[Elder Mind](images/great-old-one-elder-phone.png), and
[Whispered Doom](images/great-old-one-doom-phone.png).

### Ranger subclasses and Tentacle slam

**Warlock — Tentacle of the Deep and Dread Reach.** Tentacles now rise during a
0.32s wind-up and slam together across the actual hit radius. The impact
event drives the splash, damage and control. Existing cast speed and Surge
still affect the wind-up. The slam damage and control values stay the same.

**Ranger — Hunter.** Hail of Thorns sends thorns out along the push, with longer
fragments for Driving Hail. Quarry Shot has a long shaft and a heavy point.
Shattering Quarry breaks at impact. Volley and Concentrated Volley use their
real fan patterns and distinct fletching. Stand as One adds visible field
pennants among the falling arrows, with brighter banners for Sheltering Stand.
Relentless Hunt replaces the turnaround ring with streaks that point into the
return leg.

**Ranger — Beast Master.** Pounce uses the live leap progress and a ground
burst on landing. Pack Crossing still signals protection on the ally actually
crossed. Snare places loops across its destination, and Clinging Snare uses
the existing poison status once it follows a victim. Nature’s Bond grows
leaves around the healed recipient, with a gold burst when Rescuing Bond
actually readies its next hit. Savage Bite keeps its wolf transformation.
The wolves signal an armed bite with forward trails. Pack Tactics puts a paw
and three timing marks on the hunted target. The Pack’s acquisition,
movement and damage are unchanged.

The next class pass starts with the Cleric’s starting specials and grands.

Apex Predator adds a brief streak on projectile contacts that actually gain
the controlled-target bonus. Alpha’s Fury uses gold bite trails on the wolf’s
armed attack.

Gameplay captures include the [Tentacle slam](images/ranger-tentacle-tentacle-phone.png),
[Shattering Quarry](images/ranger-tentacle-quarry-phone.png),
[Sheltering Stand](images/ranger-tentacle-stand-phone.png),
[Snare](images/ranger-tentacle-snare-phone.png),
[Pack Tactics](images/ranger-tentacle-pack-phone.png), and
[Rescuing Bond](images/ranger-tentacle-bond-phone.png).

### Ranger motion, Tentacle deformation and Cleric starting specials

- **Warlock — Tentacle of the Deep.** A moving bend travels along each arm.
  Cross-sections follow the changing centerline and suckers travel with it.
  The tips uncurl into the hit area, then recoil and sink. The established
  wind-up and impact timing still drive the actual damage.
- **Ranger — ranged delivery.** Quarry Shot and Volley have 0.34s and 0.28s
  draws respectively. Their real release starts the projectile. Hail carries
  hooked thorn branches and leaf fragments. Snare places hinged jaws and
  teeth across the footprint. Nature’s Bond sends leaves between the caster
  and receiver, and depicts the actual healing at the receiver.
- **Ranger — Beast Master.** Pounce uses wolf form through the leap and
  landing. Pack Crossing cleanses the first crossed ally and grants 35%
  movement speed for 3s. Alpha’s Fury grants 30% speed for 3s after Roll.
  Defiant Bite’s lifesteal is 35%. These are the authored Ranger cases that
  previously granted a directional block or parry.
- **Cleric — starting specials.** Heal and Miracle show light rising from
  the healed recipient. Sanctuary lights the field with warm candles,
  with warmer flames in Consecrated Bastion. Blessing gathers gold around
  the recipient. Zealotry projects animated feathered wings while the
  granted flight is active.

For follow-up visual work, check motion at preparation, contact and recovery
in the browser. An effect’s silhouette should develop across those stages.
For weapon attacks, check grip, wind-up, weapon travel, and the hit against
the visible contact. This is part of the repository’s visual closeout.

Next is the Cleric subclass pass, starting with Light.

Gameplay captures show the [Tentacle rise](images/motion-tentacle-rise-phone.png)
and [slam](images/motion-tentacle-phone.png), the [Quarry Shot draw](images/motion-quarry-draw-phone.png),
[wolf Pounce](images/motion-pounce-phone.png), [Snare](images/motion-snare-phone.png),
[Nature’s Bond](images/motion-bond-phone.png), and [Zealotry over Bastion](images/motion-cleric-phone.png).

### Mobile Ranger release and Cleric readability

**Ranger.** Quarry Shot and Volley use mobile bow preparation. The pose starts
on input, and the projectiles leave at release from the hero’s current
position. Volley sends a row of parallel arrows. Concentrated Volley narrows
the lane spacing, while Multishot keeps its fan. Rain of Arrows and Stand as
One share a bow draw and overhead release. Stand as One sends its payload up
over the caster’s release position before the field activates. Hail winds the
free hand around the body into a thorn scatter. Snare uses an overhand throw
with a spinning trap bundle that opens into the field.

**Warlock.** Tentacle of the Deep and Dread Reach give the rise more time and
keep the brighter recoil visible longer. Damage and riders still land on
the slam.

**Cleric.** Heal and Blessing use traveling light particles and a brighter
recipient effect in place of the old connection line. Judgment’s long
cross-tipped shot contrasts with Smite. Sanctuary and Consecrated Bastion
show particles rising from the illuminated ground. Zealotry’s wings have
separate shoulder and wrist movement, layered feathers, and visible shafts.

The repository closeout checks base and grand outcomes at phone zoom and
follows each visual through preparation, release, travel, contact and
persistent state. It also verifies that movement still works for a mobile
ability while its animation prepares the actual release. The next class
pass remains the Cleric’s Light subclass.

Phone captures show the [longer Tentacle recoil](images/readability-tentacle.png),
[Stand as One’s overhead payload](images/readability-stand.png),
[Snare’s traveling bundle](images/readability-snare.png),
[Hail of Thorns](images/readability-hail.png), and
[Cleric recipient effects, Judgment, Sanctuary and wings](images/readability-cleric.png).

### Light Cleric, instant Hail and wing depth

**Hail of Thorns.** The burst and its damage occur on input. The free hand
sweeps outward on the same beat and follows through as the thorn spray fades.
The animation carries no preparation delay.

**Zealotry.** The wing roots follow the torso. When the torso turns its back
toward the camera, the feathers draw over the body. They return to the rear
layer when the torso turns toward the camera.

**Cleric — Light.** Radiance sweeps light across the hit footprint, with
warmer outward rays on Dawning Reversal. Guiding Bolt and Guiding Lance use
distinct light projectiles. Flash of Light sends radiant particles to the
recipient and emphasizes a low-health rescue. Afterglow uses illuminated
ground at the healed recipient. Warding Flare shows a live pair of golden
barrier panels, and Flareguard’s separate frontal charge is gold. Dawnbreaker
gives the slowing Smite a warm wake and adds outward light trails to the
Sanctuary that grants haste. Endless Radiance uses the existing independent
reflection cue alongside the absorption. Light’s ability values are unchanged.

Next is the Cleric’s Life subclass, including both identities and linked grands.

Phone captures show [north-facing Zealotry wings](images/light-wings-phone.png),
[instant Hail](images/light-hail-phone.png), [Dawning Reversal](images/light-radiance-phone.png),
[Guiding Lance](images/light-lance-phone.png), [Flash rescue and Afterglow](images/light-rescue-phone.png),
and [Warding Flare with Flareguard and Endless Radiance](images/light-ward-phone.png).

### Life Cleric and ward delivery

**Warding Flare.** The recipient now gets a trail of golden petals and an
immediate ward cue. Endless Radiance’s reflection reports its own receipt,
including when the ally is already at the absorption cap. That cue reflects
the actual result and keeps the existing one-charge reflection display.

**Support fallback.** Plain receipts travel as discrete particles. Authored
styles such as the Mage’s transfer, the Bard’s notes, and the Ranger’s leaves
retain their own treatment. The visual closeout now traces actual ally
receipt, independent charges, relays, and overheal as well as the caster
animation and persistent art.

**Cleric — Life.** Blessed Bloom grows flowers across the active footprint.
Pilgrim Bloom’s flowers sway faster and change color while it follows a foe.
Mass Cure sends leaves to the primary ally and then from that recipient to the
actual relay target. Unburdening Cure shows the cleanse. Preserve Life uses
the same ward delivery and pale green live panels on protected allies.
Life’s Vigil keeps its frontal charges visible on the Cleric. Reproach has
a mace follow-through and a light wake at the actual damage arc, with an
outward trail for Reproving Blow.

**Life identities.** Font of Life uses a petal marker for the available
rescue and retains the revive footprint during the channel. Ceaseless
Mending’s outward leaves mark the refuge boundary. Healing and absorption
values, push, and rescue rules are unchanged.

Phone captures show [Warding Flare](images/life-ward-phone.png),
[Mass Cure](images/life-cure-phone.png), [Blessed Bloom](images/life-bloom-phone.png),
[Preserve Life](images/life-preserve-phone.png), and [Reproving Blow](images/life-reproach-phone.png).

Next is the Paladin’s starting specials and grands, followed by the Paladin
subclass passes.

### Reproach and Paladin starting kit

**Life Cleric.** Reproach now raises the mace while the free arm braces,
drives it down and across the aimed cone, then recovers into its carry pose.
The 0.16s preparation uses the existing mobile weapon-swing path. Damage,
stun and Reproving Blow’s shove resolve when the swing begins, with a broad
gold impact wake and scattered fragments. Reproving Blow scatters them
farther. Aim is captured at preparation, and the swing originates at the
Cleric’s position at release. The spell can be interrupted during preparation.

**Paladin.** Consecration uses a planting gesture and a textured field with
rising embers. Pilgrim Ground picks up brighter, moving embers when it locks
to a ground target. Lay on Hands uses a distinct offering gesture and sends
golden petals toward the ally actually healed. Blessed Hands adds a brighter
recipient burst when it grants the low-health rescue strike. Divine Shield
raises the fitted shield and displays a gold canopy for the immunity window.
A moving fringe shows the longer aura range. Unbreakable keeps its two
frontal charge markers and Steadfast cue after the canopy is gone. Holy
Strike and Radiant Riposte retain the already-tested swing and parry display.

Phone captures show the [mace windup](images/paladin-pass-mace-windup-phone.png),
[impact](images/paladin-pass-mace-impact-phone.png),
[Pilgrim Ground](images/paladin-pass-pilgrim-phone.png),
[Blessed Hands](images/paladin-pass-hands-phone.png), and
[Unbreakable](images/paladin-pass-shield-phone.png).

Next is the Paladin’s Devotion and Vengeance subclass pass.

### Overhead Reproach and Paladin subclasses

Reproach raises the mace and brings it down along the committed heading. The
ground shock and debris begin when damage, stun and the grand’s shove actually
resolve. The Life Cleric carries an oval purple-and-brass shield distinct from
the Knight’s steel shield and Paladin’s sun shield.

Frontal block poses read the live charge pool. Actual interception events kick
the shield or off-hand back, including projected protection. The guard stays
raised through recoil and lowers gradually once the pool is empty. Parry has a
separate weapon posture and recoil. Sol 6.2 High found that an early parry
could be hidden by the preceding swing. The contact recoil now layers over
the swing when those windows overlap. Radiant Riposte, Champion’s Riposte and
Defiant Bite share that path. Arcane Trickster’s Shield Spell uses its frontal
charge and thus the block path.

Prepared counters, Pursuit strikes, rescue strikes, Precision, Radiant Charge,
Spellblade and Evocation light the recipient’s weapon or striking hand. Hit-spent charges flash where they actually pay out, so incidental hits and missed shots do not get the
flash. Divine Shield’s immunity now uses animated shield plates with a bright
leading plate that follows aim.

Devotion raises Sacred Weapon in an oath, sends Bless to the actual recipient,
and uses radiant barrier delivery for Aura of Protection. Divine Smite uses a
brief mobile sword preparation. Vengeance adds traveling links to Vow of
Enmity, inward links for Gather the Guilty, and a landing wake for Avenging
Charge. Wrathful Smite uses the sword preparation and Exiling Judgment retains
its longer actual reach. Shared readiness also covers Covenant of Steel,
Guarded Weapon, Unflinching Hunt and Guardian Crossing’s guarded ally.
Unyielding Faith’s deferred damage and Relentless Vengeance’s pursuit retain
their existing cues.

Phone captures show the [mace lift](images/guard-pass-mace-windup-phone.png),
[impact](images/guard-pass-mace-impact-phone.png), [Divine Shield](images/guard-pass-shield-phone.png),
[block recoil](images/guard-pass-guard-recoil-phone.png), [parry recoil](images/guard-pass-parry-phone.png),
and [Gather the Guilty](images/guard-pass-gather-phone.png).

The next class review is Knight, including Champion and Battlemaster.

### Paladin corrections and Knight starting specials

Weapon windups use current aim on the contact tick and the preview follows
aim during preparation. Relentless Vengeance still commits to its selected
pursuit target. The overhead Reproach, its damage and the impact wake share
the resolved strike heading.

Vow of Enmity throws heated chain links across its snare footprint. Gather the
Guilty draws them inward. Avenging Charge braces the shield during the run
and throws up material on landing. Guardian Crossing lends a temporary
arm-mounted ward to a shieldless ally, which recoils and fades with the actual
block. Equipped shields keep using their own raise and recoil.

Divine Smite raises the blade into a gold flare. Magnetic Oath adds an inward
effect. Wrathful Smite drives low into an orange fire wake and Exiling Judgment
sends the wake out with the shove. Both use 0.12s of mobile preparation.
Bless cleanses hindrances and lights the actual recipient with ascending light.
Aura of Protection puts a gold ward on allies whose barrier increased.
Pursuit and Armament now show an enchantment on receipt as well as weapon glow.

Covenant of Steel prepares its counter on the first hit avoided during Divine
Shield immunity. Unbreakable independently supplies its two frontal blocks.
Sacred Weapon creates an Armament aura. It grants one +40% connecting direct
hit to each recipient, including ranged allies. Hunter’s Vow keeps its chase
speed and melee payoff. If a hero has both aura strikes, the stronger eligible
Armament charge pays out first and Pursuit is still available. An Unyielding
Faith charge waits for an after-defense hit of at least 15% of the recipient’s
maximum HP or a blow that would down them.

Knight starting specials are the first Knight slice. Taunt has a projected
pressure wave, Shield Wall raises the equipped shield, and Aegis Eternal
shows its ward per recipient. Shield Bash drives the shield forward and
Thunderclap has a wider inward wake tied to its live pull geometry.
Champion and Battlemaster follow in the next slice.

In-game phone captures show [Gather the Guilty](images/paladin-correction-gather-phone.png),
[Avenging Charge and Guardian Crossing](images/paladin-correction-charge-phone.png),
[Aura of Protection](images/paladin-correction-ward-phone.png), [Bless](images/paladin-correction-bless-phone.png),
[Magnetic Oath](images/paladin-correction-divine-phone.png), [Exiling Judgment](images/paladin-correction-wrath-phone.png),
and [Thunderclap](images/paladin-correction-bash-phone.png).

### Paladin aura tuning and Knight shield follow-up

Sacred Weapon retains its one +40% direct hit per recipient, with 10%
direct-hit lifesteal while the recipient stays inside Armament. It stops
healing on exit or aura replacement. Bless now relays 45% of actual HP
restored to one second injured ally within 130u of the recipient. Oath
Anchor still supplies its party cleanse on aura activation.

Covenant of Steel carries its own counter readiness. When both Covenant
and a normal counter are ready, the next successful melee hit uses the larger
bonus plus half the smaller. Two +30% bonuses become +45% once. Radiant
Riposte can rearm its own counter afterward. The Sol 6.2 High review caught
that merely queuing a second charge would add nothing to repeated Radiant
Holy Strikes.

Faith adds half of HP damage to a shared per-recipient pool up to 40% of
maximum HP. Adding to the pool restarts the three-second timer. Full-cap
hits and fully blocked hits leave the timer alone, and healing opens room.

Vow uses the real effect radius to limit the chain texture’s full extent.
Bulwark’s Call gives the Knight moving blue-and-gold plates while its
barrier lasts. Shield Wall plants the shield with a blue pressure-and-dust
pulse and keeps a gleam on the actual shield while its guard lasts.
Shield Bash keeps the sword on the hip, projects the shield on impact,
and lights its face through recovery. Thunderclap uses the same shield-first
contact with its existing wider pull.

Next are Champion and Battlemaster.

Phone captures show [Gather the Guilty](images/shield-followup-gather-phone.png),
[Shield Wall](images/shield-followup-wall-phone.png),
[Bulwark’s Call](images/shield-followup-taunt-phone.png), and
[Thunderclap](images/shield-followup-bash-phone.png).

### Party damage bonuses and Knight subclasses

Timed outgoing boosts formerly refreshed broad keys by delivery. Two
Blessings or two different heal boons could overwrite each other. Timed boosts
that survived then multiplied, and rescue preparations shared one recipient
class key. Covenant’s half-credit rule was specific to counters.

Now independent positive timed boosts and eligible hit preparations enter one
ranked damage pool on both bosses and summons. The largest contributes in
full, then 1/2, 1/4, 1/8, and so on. The total uplift stays below twice the
strongest individual uplift, and casting order does not affect the result.
For Radiant Riposte, Covenant, Blessed Hands and Blessed Reprisal active
together, the previous rule combined 1.45 × 1.25 × 1.25. The new rank rule
counts +30%, +15%, +6.25% and +3.125%, for +54.375%. Recasting the
same source refreshes its grant; different casters and slots retain theirs
through native, Forge, and field delivery. Repeated blocks from the shared
frontal pool refresh their own counter. Other parries, guard windows and
Covenant remain independent. Damage ticks can use timed bonuses, while ranged
contacts preserve melee-only preparations, and a miss, immunity or borrowed
hit does not spend one-hit readiness. Equipment, critical strikes, backstabs,
target-specific effects, incoming weakness, absorption and defensive charge
rules remain separate. Equivalent continuous Paladin aura effects still coalesce. Each caster’s
Pursuit or Armament strike can contribute once.

Champion gains an earth wake for Earthshaker, reversing its movement for
Turning Earth, a braced Bull Rush with touchdown dust, a Second Wind recovery
swirl and ward cue, and a distinct higher Riposte cut. Battlemaster gains a
low Trip Attack, a textured Menacing Roar, steel blades for Precision Volley
with a longer trace for Pinning Volley, and a Rally cue on the actual
recipient. Grand Tactician shows a directional wake on a foe that is actually
steered. Perfect Maneuver shows the wake when the step starts. Champion’s
projected guard keeps its agreed coverage cue, and Warlord’s Tempo contributes
to the same damage pool.

Phone captures show [Turning Earth](images/knight-subclasses-earth-phone.png),
[Bull Rush](images/knight-subclasses-rush-phone.png), [Riposte](images/knight-subclasses-riposte-phone.png),
[Trip Attack](images/knight-subclasses-trip-phone.png), [Pinning Volley](images/knight-subclasses-volley-phone.png),
[Rally](images/knight-subclasses-rally-phone.png), [Grand Tactician](images/knight-subclasses-steer-phone.png),
and [Perfect Maneuver](images/knight-subclasses-step-phone.png).

Next are Barbarian starting specials and grands.

### Knight cover and Rally follow-up

**Unbroken Champion** is the Champion Knight identity. Taunt and Shield Wall
project an azure kite shield with one pip per projected charge. When the boss
winds up a blockable cone, radial wave or beam, the blue part of the threat
footprint shows what the shield intercepts. A blue ring on a character confirms
that their full silhouette fits in cover. The mark updates as the shield moves,
turns or loses charges. The [encounter plan](BOSS_AND_ENCOUNTER_REVAMP.md#projected-cover-in-enemy-visuals)
carries this through to the eventual enemy attack art.

**Rally** is a Battlemaster Knight subclass heal. Its recovery field now looks
like a field-aid station with marked pennants, supply chests and drifting
motes. The existing recovery duration, healing and radius still drive the field.

Frontal guard reserves have separate timers by skill and caster. One contact
spends the earliest-expiring compatible charge. Interception requires a
projected charge. The six-charge cap favors charges that will last longest.
Repeated casts from one source do not bank additional reserves. A late Taunt
remains usable after earlier Shield Wall charges expire.

Taunt and Shield Wall now also arm separate melee counters. Riposte’s counter,
Menacing Roar’s challenge, Rally’s guarded hit and independent timed boosts
already participate in the damage bonus system. The next eligible connecting
hit spends ready counters. The biggest bonus applies in full, followed by
half of the next and a quarter of the third. Multiple blocks from one skill
refresh its own counter.

[Shield and breath coverage](images/champion-projected-cover.png) ·
[Battlemaster Rally field aid](images/battlemaster-field-aid.png)

### Barbarian starting specials

- **Rage** raises the axe into a shout with heat and embers. **Undying Rage**
  adds the blood-price and leech cues for as long as those effects apply.
- **Leap** loads into a tucked jump and lands with a ground impact at the
  resolved endpoint. **Thunderous Leap** adds lightning and outward hit
  cues where enemies are pushed.
- **Whirlwind** winds the axe back and pivots through a complete turn. Its
  perimeter shows at the damage beat. **Cyclonic Fury** carries dust inward
  across its larger radius and marks actual pulls. Ancestral Relay delivers
  the sweep at the standard when it redirects the cast.

The three grands are selected from the Barbarian starting-skill upgrades
after **Rage (Q)**, **Leap (E)** or **Whirlwind (R)**, respectively. The next
class slice covers Berserker and Totem Warrior.

[Undying Rage release](images/barbarian-undying-rage-phone.png) ·
[Thunderous Leap touchdown](images/barbarian-thunderous-leap-phone.png) ·
[Whirlwind wind-up](images/barbarian-whirlwind-windup-phone.png) ·
[Cyclonic Fury contact](images/barbarian-cyclonic-fury-phone.png)

### Berserker and Totem Warrior

**Berserker.** Frenzy uses a hotter blood-orange release and persistent embers.
Measured Madness marks the guard grant at activation. While an actual block
is ready, the Barbarian braces the axe across the body, recoils on contact and
lowers it as the final charge expires. Rampage illuminates the held axe until
the next basic spends the preparation. Blood Frenzy adds a low ember wake
while its movement-based Momentum window is active. Avatar of Fury keeps
the Rage art alive for its extended duration and Whirlwind's anticipation
moves with the shorter wind-up.

Reckless Cleave takes a short, mobile two-handed setup and reads live aim on
release. Reaping Arc turns the existing circular payoff into a full-body axe
swing with dust at the damage radius. Ground Slam breaks the ground on impact.
If it spends Momentum, the fractures stay for the live slowing field.
Lingering Fault makes the initial fracture brighter and keeps the resolved
slow and fissure damage. Chain Pull renders interlocking iron links and a
hook for each actual target. Binding Chain adds heated links and retains the
enemy's existing stun indicator. The hook follows the pulled foe before
recoiling. A miss shows the thrown chain without an attached target.

[Measured Madness](images/berserker-measured-madness-phone.png) ·
[Reaping Arc](images/berserker-reaping-arc-phone.png) ·
[Lingering Fault](images/berserker-lingering-fault-phone.png) ·
[Binding Chain](images/berserker-binding-chain-phone.png)

**Totem Warrior.** Bear Spirit lowers into a brace under a broad bear mask.
Each live frontal charge has an amber claw, and a successful block flashes
on the side it stopped. The axe lights while the next melee counter is
ready. Bear’s Reserve adds scored plates around the recipient while its
absorption lasts. Wolf Spirit uses a peaked mask and frost at the feet
through the walking Momentum window. Watchful Hunt gives it a live guard
claw and the same directional block and counter feedback.

Earth Totem throws a carved stone along the shortest wrapped path. Stones
mark the resolved radius in flight and form around a cracked field on
landing. The cracks brighten on the field's damage and slow ticks.
Sheltering Earth raises green pennants and marks each ally who actually
receives the field’s protection. Spirit Mend lifts jade leaves on release
and marks the active control resistance, including on a full-health cleanse.
Spirit Reserve shows green plates for the real shared absorption pool.

Great Spirit uses the frontal guard and melee counter cues on Rage and
follows the longer Totem guard and control-resistance windows. Ancestral
Relay uses a floating mask to mark the live ancestor, spaced landmarks for
the owner's next burst and a diamond where a committed cast will leave the
next ancestor. A committed Whirlwind uses its authored preparation
footprint. When spending Momentum actually grants Spirit Shelter, amber
particles expand from the burst or field and each protected recipient
shows a matching shell.

The Totem Warrior review covered base and linked grands for
`bb_totem_bear`, `bb_totem_wolf`, `bb_totem_quake` and `bb_totem_mend`,
Great Spirit (`bb_totem_g_a`), Ancestral Relay (`bb_totem_g_b`) and Spirit
Shelter (`totem_shelter`). The new visuals use the resolved cast, live grants
and field timers, including Honed extensions and retained Forge payloads.
The existing Totem cast timing and cooldowns are unchanged. Desktop and
phone fixture casts exercised base-to-grand differences, Earth travel and
the first field pulse, the remote Shelter recipient and guard contact.

[Bear’s Reserve](images/totem-bear-reserve-phone.png) ·
[Watchful Hunt](images/totem-watchful-hunt-phone.png) ·
[Earth Totem travel](images/totem-earth-travel-phone.png) ·
[Sheltering Earth](images/totem-sheltering-earth-phone.png) ·
[Spirit Reserve](images/totem-spirit-reserve-phone.png) ·
[Ancestral Relay](images/totem-ancestral-relay-phone.png)

### Barbarian Momentum and follow-up art

Rage and Frenzy used to replace each other's preparation and reset the existing
Momentum bank. Each stack also expired with its originating Rage window.
Momentum now holds up to three stacks for four seconds after the last
qualifying gain, including gains at the cap. Spending empties the bank and
generation continues while any applicable window is active.

The melee and running windows can coexist when different skills supply them.
A hunt on a single skill still uses walking for its hunt portion and uses
melee during any remaining tail. Qualifying hits and walking share the same
0.4s gain gate. Recasting preserves banked stacks, longer running windows
and partial walking progress. Overlapping blood-price windows keep the
longest remaining period with one drain and one leech effect.

The local HUD shows the three slots, stack expiry to the tenth of a second
and separate hit and run timers. A retained bank displays **Ready to spend**
when generation ends. Ancestral Relay includes retained stacks in its
finisher preview.

Reckless Cleave and Reaping Arc now have a broad ragged steel wake and hot
filings separate from the basic Reckless Swing. Bear and Wolf Spirit leave
animated silhouettes while their respective windows remain active. Chain
Pull adds a short mobile throw setup. The iron links extend from the free
hand at release, follow the pulled enemies, then retract to that same hand.

[Momentum HUD](images/barbarian-momentum-hud-phone.png) ·
[Reckless Cleave grand](images/barbarian-reaping-arc-steel-phone.png) ·
[Binding Chain](images/barbarian-hand-chain-phone.png) ·
[Bear Spirit active](images/barbarian-bear-spirit-active-phone.png) ·
[Wolf Spirit active](images/barbarian-wolf-spirit-active-phone.png)

### Monk starting specials

| Slot | Starting skill and linked grand                  | Runtime cues                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q    | Stunning Strike / Paralyzing Blow (`mo_gk_a1_a`) | A one-handed heel-palm strike reaches the edge of the resolved cone on the interrupt tick. Its recovery draws the lead hand back into guard. The grand splits the wake into violet ribs and marks the actual amplified contact if the foe was already controlled. Stunning Fist (`mo_stun`) retains the ordinary stun indicator for its longer duration.                                                                  |
| E    | Step of the Wind / Gale Walker (`mo_gk_a2_a`)    | The Monk lowers into the direction of travel, with wind behind the moving feet and the landing cue at the actual stop. Wind Walker (`mo_wind`) carries the same wake over its longer path. Gale Walker shows outer wind ribbons and then independent foot and shoulder wisps while its speed and control resistance grants last. The heal marks the departure where it happened.                                          |
| R    | Quivering Palm / Death Touch (`mo_gk_a3_a`)      | Both hands gather ki through the existing wind-up. Small marks show the resolved radius, and the release spreads to that perimeter with the first damage tick. Death Touch folds the pressure inward and leaves ribbons attached to enemies displaced by its pull. The ordinary Quivering Palm rank (`mo_palm`) widens the mark and adds a recipient flash when its stun lands, including when equipped with Death Touch. |

Stunning Strike gathers for 0.16 seconds while the Monk can move. Flow skips
that setup for an immediate interrupt. Silent Death still queues its own
detached strike on activation. Step of the Wind's direction,
healing, invulnerability and Flow start on use, and the travel ends at actual
cover contact or at the full resolved distance. Green motes follow a live Flow
grant. A prepared Stunning Strike shows the longer reach, and a prepared
Quivering Palm skips its wind-up and shows the larger burst at release. The
same cue follows the ability's retained Forge delivery. Flowing Water carries
the authored reach on the moving Monk and keeps its directional guidance.
Silent Death shows the hit at the detached shadow's position and keeps its
distinct preparation silhouette.

Flurry of Blows and its Focused Flurry grand (`mo_gk_basic_b`) are covered in
[the prior basics pass](#focused-flurry-and-martial-follow-through).
Ki Flow (`mo_ki`) uses the existing HP readout for its passive regeneration.

The browser fixture exercised the six resolved casts at 1280×800 with keyboard
and pointer input and at 320×568 with the touch controls. It captured the
standing pose, travel or wind-up, contact and recovery as applicable. Each
strike hit the Lich on its visible release tick. The Monk's cast balloon can
overlap the target on a straight upward strike or clip near the phone edge
after a long dash.

[Stunning Strike and Paralyzing Blow contact](images/monk-strike-compare-phone.png) ·
[Step of the Wind, Gale Walker and its active resistance](images/monk-wind-compare-phone.png) ·
[Quivering Palm contact and Death Touch wind-up, contact and recovery](images/monk-burst-compare-phone.png)

### Open Hand and Shadow

Equip the subclass skill through its first or second slot. Its individual
grand comes from that skill's upgrade, and its identity grands come from the
subclass. The `_g` suffix on each stable skill ID identifies its linked grand.

| Subclass skill and linked grand                         | Runtime delivery                                                                                                                                                                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flurry Barrage / Parting Barrage (`mo_openhand_flurry`) | Each alternating palm has a broad, hand-sided wake at its contact. Parting Barrage shows the longer contact reach and kicks a gold wake from each living foe it actually pushes on the final beat.                                          |
| Wave Palm / Returning Tide (`mo_openhand_wave`)         | The Monk thrusts both palms into layered wave fronts across the resolved cone. Returning Tide draws the palms in and sends the inside fronts back toward the Monk. A wake follows each foe that actually moves.                             |
| Wind Step / Sheltered Crossing (`mo_openhand_wind`)     | A low, reaching glide lays a leaf wake along the path. The first eligible ally crossed gets a prepared parry cue. Sheltered Crossing adds an independent moving shell to the Monk for the actual absorption lifetime.                       |
| Wholeness of Body / Whole in Spirit (`mo_openhand_ki`)  | The Monk gathers both hands and raises jade leaves when centering. Whole in Spirit unfurls gold leaves as absorption applies, including at full health, and carries them while absorption remains.                                          |
| Shadow Dart / Splintering Dart (`mo_shadow_dart`)       | The cast sends a silver-edged dart in flight. A brief shard marks a single hit. Splintering Dart carries three vanes and fans shards across the resolved impact radius on collision. Flow's actual stun uses the existing enemy status row. |
| Shadow Step / Guarded Arrival (`mo_shadow_step`)        | An outward smoke fold marks departure and an inward fold marks arrival. Guarded Arrival shows a prepared parry with a separate cue on the earned counter and its confirmed melee hit.                                                       |
| Cloud of Shadow / Creeping Shadow (`mo_shadow_cloud`)   | A short-path smoke seed travels toward scattered marks at the resolved perimeter. Active fog curls inside that footprint. Creeping Shadow's silver hooks close in when the field first attaches and relax when it detaches.                 |
| Shadow Strike / Unerring Ambush (`mo_shadow_strike`)    | A low swipe cuts across the resolved cone. Unerring Ambush shows the longer cut and a second angled edge. Violet wisps fold into the caster when the hit restores HP.                                                                       |

Open Hand's Flowguard (`openhand_flowguard`) shows jade and gold during its parry preparation and flashes in the actual contact direction. Perfect Harmony
(`mo_openhand_g_a`) uses the live Flow timer for its longer preparation, and
the controlled-target contact cue for its native amplified cone strikes.
Flowing Water (`mo_openhand_g_b`) carries the active palm fronts with the
Monk. Barrage alternates its hands over the travel and keeps its final
displacement cue. Dashed direction marks show where the glide can go and
the existing queued-slot cue identifies a buffered action.

Shadow Rhythm (`shadow_rhythm`) folds violet wisps around the Monk when it
actually recovers mobility or grants control resistance during the protected
recharge window. Shadow Incarnate (`mo_shadow_g_a`) marks the live prepared
precision beside the hands and flashes the effective spending hit. Silent
Death (`mo_shadow_g_b`) loads a crouched silhouette at departure, with the
locked cone or burst marked by spaced tips. The silhouette disappears on
release or cancellation and the hit stays at the detached origin. Ordinary
ranks carry through to the rendered reach, travel, field and guard timers.
The existing control indicators and HP/healing readouts carry individual stun,
slow and healing outcomes.

The browser fixture exercised the 16 native base and grand casts and Silent
Death at 1280×800 and 320×568 with keyboard and pointer or touch controls.
The Cloud comparison records its first damage tick and whether the field
actually attached. At full range on a 320px viewport, the far edge of the
Cloud footprint can extend under the controls or beyond the viewport. The
Silent Death comparison records departure while the Monk moves, the original
contact after the commitment and the recovery. The focused engine checks also
exercise recomposed Barrage, Wind Step, Dart and Cloud payloads, Shadow's earned
counter and its spending hit, and expiry of the field attachment and protection.

[Wave Palm and Returning Tide](images/monk-open-hand-wave-compare-phone.png) ·
[Sheltered Crossing and Whole in Spirit](images/monk-open-hand-protection-compare-phone.png) ·
[Shadow Dart and Splintering Dart](images/monk-shadow-dart-compare-phone.png) ·
[Cloud of Shadow preparation and Creeping Shadow contact](images/monk-shadow-cloud-compare-phone.png) ·
[Silent Death departure, contact and recovery](images/monk-shadow-silent-death-compare-phone.png)

### Momentum and Flow on the character

Barbarian Momentum draws one flying ember per banked charge. Newly earned
embers flare briefly and the bank dims near expiration. Spending sends those
embers outward at the resolved cast. Leap also leaves an ember impact at the
landing when it spends Momentum. Leap can spend the bank while Whirlwind
recharges, adding 10% landing damage and 10 units of landing radius per charge.
Qualifying melee hits can start a new bank after a spend while a
Momentum source is active. Overlapping sources grant one shared bank. New
stacks and qualifying hits at the cap refresh its four-second hold.
Totem Warrior has Leap, Whirlwind and Earth Totem as spending choices. Bear
Spirit and Spirit Mend stay available for defense and recovery on demand.

The Monk carries two animated ribbons while Flow is ready. The base Flurry of
Blows sends a short forward pressure wake from each alternating fist within
its existing cone. Focused Flurry keeps its rectangular lane. Stunning Strike
pulls the striking palm in close and shifts the Monk's weight forward into the
hit. Flow preserves the immediate interrupt and longer reach.

[Banked Momentum](images/barbarian-momentum-embers-phone.png) ·
[Enhanced Leap landing](images/barbarian-momentum-leap-phone.png) ·
[Flow ribbons after Step of the Wind](images/monk-flow-ribbons-phone.png) ·
[Flurry of Blows forward punch](images/monk-flurry-forward-phone.png) ·
[Stunning Strike preparation and contact](images/monk-palm-prepare-impact-phone.png)

### Monk material and parry follow-up

A bounded high-effort design review traced the Monk’s three guard sources and
checked the Rogue’s native and grand delivery paths. The resulting pass keeps
attack geometry authoritative while changing how each material moves.

Focused Flurry keeps its rectangular lane and sends streaks down that lane
on each punch. Wave Palm carries animated water and spray through the resolved
cone. Returning Tide runs the water inward and pulls both palms back. Shadow
Strike drops into a low cut, holds the contact pose longer, and sheds smoke
and fine pressure fragments. Unerring Ambush shows the grand's longer reach
and an extra trail. The other Monk wakes, including preparations, travel and
deflection cues, use smaller tapered streams in place of solid crescents.

Cloud of Shadow previously used animated vector crescents above a flat purple
circle. It now combines two animated smoke textures with a few drifting grains.
Creeping Shadow changes the drift when the field attaches to a damaged foe.
Field placement, damage, control and attachment timing use the existing rules.

Flowguard, Wind Step and Guarded Arrival prepare a parry for three seconds.
The next exposed hit uses the shared 40% reduction. Each source refreshes its
own preparation, and one parry is spent per hit. Wind Step still cleanses the
first ally crossed. Guarded Arrival still heals on arrival and earns its 30%
stronger melee counter on a successful parry. Sheltered Crossing keeps its
absorption. The Monk braces with the forearm, recoils on contact and relaxes
back into stance. This fits the reactive deflection style of the
[2024 Monk's Deflect Attacks](https://www.dndbeyond.com/sources/dnd/free-rules/character-classes#Monk).

[Focused Flurry, Wave Palm and Returning Tide](images/monk-pressure-water-phone.png) ·
[Creeping Shadow at contact](images/monk-creeping-smoke-desktop.png) ·
[Shadow Strike, Unerring Ambush and Guarded Arrival](images/monk-ambush-parry-phone.png)

### Rogue starting specials

- **Backstab (Q)** drives the main dagger forward with pressure streaks and
  sparks on actual contact. **Assassinate** warms the heavier cut and shows a
  recovery cue only when the damage restores HP.
- **Shadowstep (E)** sheds smoke at departure and draws it in at arrival.
  **Death from Shadow** gives the longer step a broader fold and a warm tint.
  Prepared precision keeps its live weapon cue and the grand heal uses the
  existing recovery indicator.
- **Poison Vial (R)** sends a rotating bottle from the throwing gesture to the
  resolved field. Splintered glass gives way to the settling vapor. **Grand
  Venom** has a larger, warmer cloud and keeps rising poison droplets on
  affected enemies while their venom remains, even outside the field.

[Assassinate, Death from Shadow and Grand Venom](images/rogue-specials-grands-phone.png) ·
[Base and grand vial in flight](images/rogue-vial-travel-phone.png)

[Rogue Assassin and Arcane Trickster visual review](ROGUE_SUBCLASS_VISUALS.md)

### Flowguard redirection and Flowing Water readiness

An Open Hand Monk still takes 60% of an exposed projectile hit when a parry
triggers. If the hit uses a parry, Flowguard redirects the projectile along
the bearing to its living sender. When that sender is gone, the shot reverses
its incoming course. This applies to a parry granted by an ally as well as
the Open Hand passive's own parry. A dodge, full block, or another reflection
can prevent a parry from spending. Ground and melee hits retain the ordinary
parry reduction. The return has a fresh bounded travel leg, respects cover,
and deals borrowed damage without triggering a new cast's on-hit effects. Jade
streaks point along the actual return direction. This builds on the Monk's
reactive deflection fantasy.
[D&D Deflect Attacks](https://www.dndbeyond.com/sources/dnd/free-rules/character-classes#Monk)

Flowing Water activates only when a special actually spends Flow. Before a
cast, the HUD and touch controls mark all eligible off-cooldown specials while
Flow is ready and travel is possible. The arena draws no predicted attack area
at idle. The committed cast shows its own footprint and travel direction. A
buffered press keeps its own slot cue during a preparer's movement, and the
host rechecks Flow when that press is dispatched. With no charge the special
uses its normal stationary delivery. A rooted Monk can still use a stationary
special, including its other applicable Flow effects.

[Flowguard brace and redirection](images/monk-flowguard-deflect-phone.png) ·
[Flowing Water ready slots](images/monk-flowing-water-ready.png) ·
[Committed Flowing Water footprint](images/monk-flowing-water-commit.png)

### Moving Monk effects and Rogue follow-through

Flowing Water now samples the glide and the character position together. The
cast uses its own material during travel, and a continuous wake shows where
the Monk actually moved. Frost uses a translucent animated surface and vapor
sized to the target. Concurrent hits use the same spacing rule across event
batches, and each active poison has its own marker.

See [Monk and Rogue follow-through](MONK_ROGUE_FOLLOWTHROUGH.md) for the return
range, rules for independent poisons, visual checks, and captures.

### Bard starting specials

**Inspiration (Q)** uses a deliberate lute chord and sends notes to the
allies who actually received the buff. **Sheltering Cadence** adds a visible
guard to the granted absorption. Hero’s Ballad and Battle Rhapsody keep
their existing delivery and get separate chorus and rally visuals.

**Healing Word (E)** uses a plucked motif and a mint-colored arrival on the
healed ally. **Song of Rebirth** has a separate rising contact for a revived
ally. Both effects begin when the game applies the result.

**Dissonant Whispers (R)** sends a visible sound front out to its radius.
**Thunderous Crescendo** folds the front inward and points the contact cues
along the movement actually applied to each foe.

[Sheltering Cadence on phone](images/bard-sheltering-cadence-phone.png) ·
[Song of Rebirth on desktop](images/bard-song-of-rebirth-desktop.png) ·
[Thunderous Crescendo in motion](images/bard-crescendo-motion-phone.gif)

Sol 6.2 High handled the Bard delivery pass and its gameplay-to-animation
regression checks. The pressure effect was refined after reviewing the first
phone sequence.

Next are the Bard’s Valor and Whispers subclass kits, including their
identities, grands and upgrades. Check Soul-Rending Insult against the
existing Vicious Mockery animation during that review. The arena and
encounter pass follows the remaining class visuals.

### Bard support and Mantle follow-up

**Vicious Mockery's Soul-Rending Insult grand** fires a braided wave with a
bright core and contact pulses on the foes it pierces. **Sheltering Cadence**
places wide, pulsing gold and mauve waves around the recipient while the
barrier is active.

**Healing Word's Song of Rebirth grand** can place its recovery grove at
a downed ally in the Bard's aim. The grove starts one three-second rescue
per Bard per encounter without spending the shared stock. A grove placed by
a heal can also watch for one downed ally inside it. After the rescue is
claimed, the grove continues healing for the rest of its own duration.

Battle Hymn and Bolster show who received the chorus. Steadfast Hymn shows
the control resistance, and Resounding Courage shows when its close-range
burst is ready and when it lands. Healing Refrain shows who was healed and
Shared Refrain traces the relay to the second recipient. Mantle of Whispers
shows the departure echo and its remaining charges, including the extra
charge from Lingering Performance.
Astra 6.3 Medium handled the motion and effect design for this group.
The next group covers Blade Flourish's grand, Shatter, Words of Terror,
Psychic Blade, and the remaining subclass identity and passive tells.

[Soul-Rending Insult in flight](images/bard-soul-rending-insult-phone.png) ·
[Rebirth rescue on phone](images/bard-song-of-rebirth-rescue-phone.png) ·
[Sheltering Cadence's barrier](images/bard-sheltering-cadence-followup-phone.png) ·
[Shared Refrain's healing relay](images/bard-shared-refrain-phone.png) ·
[Resounding Courage burst](images/bard-resounding-courage-phone.png)

### Bard playtest corrections

| Kit                          | Playtest coverage                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bard starting specials       | **Sheltering Cadence** shows animated luminous threads for the live barrier. **Song of Rebirth** keeps an accepted rescue going after the grove expires, even if the ally had little time left while downed.                                                                                                                                                     |
| Valor passive and identities | **Rallying Chorus** gives each recipient a five-second **Rallying Beat**. Their next special starts up to 1.5s closer to ready, respecting its minimum recharge. **Hero's Ballad** keeps its melee counter when the Bard takes damage during the utility window. **Battle Rhapsody** has an animated ground material and back-mounted wings that follow the rig. |
| Whispers passive and Mantle  | **Private Nightmare** reaches hostile bosses and summons within 240u of the marked foe, with up to 2.4s of retreat or 3.6s for field casts. The timer shows when fear is queued behind a committed attack. **Mantle of Whispers** leaves an illusion of the Bard that turns and performs the echo, with 260u base reach and a soft footprint.                    |

A shield would duplicate Sheltering Cadence, while another cleanse would repeat
Bolster. Rallying Beat gives the Bard a way to set the party's tempo. Basic
attacks preserve the beat, and an ally can hold it briefly for a special
they need sooner. The ready cue and expiry use the actual recipient status.

Astra 6.3 High handled the Shelter and Rally materials, the articulated
flight, and the Mantle illusion. Review these together with the host-owned
timing and charge changes. The next visual pass finishes Valor's offensive
skills, **Sweeping Flourish** and **Shatter / Shattering Retort**. Whispers'
**Words of Terror / Pursuing Dread**, **Psychic Blade / Shattering Secret**
and outstanding identity cues follow as a separate, named group.

[Cadence barrier](images/bard-shelter-material-phone.png) ·
[Rhapsody wings](images/bard-rhapsody-wingbeat-phone.png) ·
[Mantle echo](images/bard-mantle-illusion-phone.png) ·
[Private Nightmare on a boss and summon](images/bard-private-nightmare-phone.png)

### Bard subclass finish

**College of Valor.** Rallying Chorus gives each recipient a warm pulse and
a persistent **Next special** cue while Rallying Beat is ready. Blade
Flourish retains its drawn short blade. Sweeping Flourish adds a textured
brass wake that spreads across the attack cone. Shatter releases a
percussive wave, with an armed glow and a second impact wave for Shattering
Retort. The retort follows its actual damage event whether triggered by
incoming damage or an outgoing hit.

**College of Whispers.** Words of Terror sends a moving wisp to the field,
then fills its actual footprint with drifting textured mist. Pursuing
Dread uses a brighter, faster-moving field that follows its victim.
Psychic Blade has a narrow, textured wake. Shattering Secret has a wider
wake and a separate burst at its actual impact. Voice of Madness shows
the origin of its directed fear. Unheard Dirge shares one stationary
illusion with the marked foe and eligible hostile summons within 240u
of it. Each affected enemy commits its own distraction attack. When the
same blink creates both Mantle and a false quarry, they share the same
visible body while the quarry keeps its label and Mantle keeps its charge notes.

Mantle of Whispers now faces the nearest eligible foe within reach. A
positive direct hit in the departure radius still triggers the echo and
sets its damage. The stationary copy strums on that event and sends the
echo toward the foe it faces. When the last charge fires, the copy stays
visible through the release and then fades. Target ties use entity ID so
the preview and host combat agree.

The next milestone starts with the arena floor, cover and hazard readability
review, then pairs boss attack visuals with encounter mechanics so cues are
authored against the updated attacks.

[Rallying Beat](images/bard-rallying-beat-phone.png) ·
[Swept resonance from Shatter](images/bard-shattering-retort-phone.png) ·
[Pursuing Dread](images/bard-pursuing-dread-desktop.png) ·
[Mantle echo](images/bard-autonomous-mantle-phone.png) ·
[False Quarry](images/bard-false-quarry-phone.png)

### Bard Valor finishing effects

Blade Flourish’s short blade now leaves a moving, textured cut that travels
with the swing. Sweeping Flourish layers an outward pressure wake through
the same resolved cone. Both use their own material path in place of the
generic melee wedge. Resounding Courage’s burst starts around the Bard when the triggering hit
lands and dissipates as an uneven wave with drifting motes. The 90-unit
damage footprint and release timing are unchanged.

This closes the current class visuals patch. The arena and hostile summon
work and the dedicated sound pass are tracked in the [development roadmap](DEVELOPMENT_STATUS.md).

[Blade Flourish](images/bard-blade-flourish-desktop.png) ·
[Sweeping Flourish](images/bard-sweeping-flourish-desktop.png) ·
[Resounding Courage’s burst](images/bard-courage-pressure-phone.png)

### Arena readability pilot

Start with the Lich crypt to compare two problems that color alone did
not solve. Ice shows fine, stationary cracks under a quiet boundary.
Death Fog has moving wisps and a broken edge with short teeth. Apply
the same smooth-versus-toothed edge grammar to the existing slowing
and damaging terrain families. Preserve the Abyss's separate inner
boundary, which marks instant death.

Replace the checkerboard and decorative pillars with subdued, boss-tinted
flagstones. The repeat is aligned to the wrapped world on both axes. Solid
cover has a footing that reaches its actual radius, including narrow
monoliths. Pillars show a raised cap and shaft, while rocks and stumps
retain their low silhouettes. The pause legend describes why a pillar
can stop blockable waves and beams in addition to ordinary projectiles.

Validate the pilot at desktop and touch zoom before expanding the material
pass. Check that narrow gaps, dark projectiles, and temporary boss warnings
stay readable over the new floor. Next, prototype Ancient Dragon as one
encounter with matching breath coverage, flight and re-entry tells, safe
routes, and any summon roles the fight needs. Compare the same seeded fight
before changing other layouts or tuning difficulty.

[Crypt with Life Drain on desktop](images/arena-crypt-desktop.png) ·
[Crypt with Life Drain on phone](images/arena-crypt-phone.png)

### Authored Lich crypt

The Lich's Life Drain rewards breaking a line of sight, Void Zone pressures the
ground players want to stand on, and skeleton waves pressure escape routes.
The crypt groups its sarcophagi and piers in side bays and keeps a wide nave
through the center. Long rime shelves frame alternate routes and a fog bank
drifts along one side aisle, opening and closing that route over time. Prioritize
visible material edges over circular warning lines for these authored hazards.
Cover still has a precise physical footprint, including the joined sarcophagus
sections. The encounter uses its existing attacks while we judge this layout.

The lead boss owns the environment. A secondary boss gets a compact terrain
accent in its own bay. The crypt art belongs to Lich-led fights. Bossless scenes
use a separate expedition ground treatment, and other fights use transitional
surfaces until their individual passes. Build each next environment from the
boss's attack sequence, mobility, summons, and the routes players need to read.

Keep the shared wrapped dimensions for this pilot. A camera-local regeneration
rule could change ground under a remote player or redirect a projectile that
is still in flight. Test larger dimensions separately across torus math,
prediction, projectile budgets, phone zoom, and split-party encounters. If
regeneration earns a prototype, start with world-anchored cosmetic dressing.
Any later gameplay change should have a shared trigger and a readable warning.

Destructible infrastructure is a candidate for the encounter pilot. A useful
first case is breakable cover that visibly reopens a route after a boss strike,
with a warning and a predictable result for every class. Test that choice with
the attack that breaks it, the line of sight it opens, and the nearby recovery
space. Ancient Dragon remains a good follow-up for a complete encounter pass
after reviewing the crypt's layout and contrast.

[Authored crypt on desktop](images/arena-authored-crypt-desktop.png) ·
[Side aisle on phone](images/arena-authored-crypt-phone.png) ·
[Expedition clearing floor](images/arena-expedition-clearing.png)

### Expedition camp and encounter follow-through

The opening camp groups the twelve playable rigs around their own training,
scouting, performance, and study supplies. Use the four landmarks for host,
join, fitting, and controls. A local particle cue confirms walk-up selections.
The next terrain and pre-run room work, including Dragon event candidates and
the separate arena-size prototype, is tracked in the [implementation sequence](ARENA_AND_CAMP_SEQUENCE.md).

[Camp recruits and landmarks](images/expedition-recruits-desktop.png) ·
[Mage selection on phone](images/expedition-mage-selection-phone.png)

### Camp access and irregular crypt terrain

Use Hide menu and Show menu to keep the desktop walking space clear in
the opening camp and Muster Hall. The Return to Camp gate in the hall
leaves the current room after a deliberate dwell. It works through the
same session path as Leave.

The crypt's frost shelves have individually authored outlines. The fog
changes its contour as it drifts. The host uses those edges for terrain
contact and bot navigation, and clients interpolate the position and
edge together. Materials follow those footprints so the visual edge
gives players a useful cue for where to step.

[Crypt hazards on desktop](images/arena-crypt-contours-desktop.png) ·
[Crypt hazards on phone](images/arena-crypt-contours-phone.png)

Sarcophagus and pier collision follows as a separate change to shared
cover queries. See the [camp and encounter sequence](ARENA_AND_CAMP_SEQUENCE.md).

### Seeded Lich crypt and collapsed room menus

The opening camp and Muster Hall now start with the left menu closed. Both
guides point to Show menu, and the Muster Hall guide explains Return to Camp.

The crypt varies the count and placement of frost and cover within the side
aisles. Fog moves within its assigned bay, mixed encounters reserve one bay for
the secondary boss, and the stone palette varies with the seed. The central
route and opening approach stay clear. Try different seeds to compare layouts,
and replay a seed to compare the same encounter. See the
[camp and encounter sequence](ARENA_AND_CAMP_SEQUENCE.md#seeded-crypt-layouts-and-room-menus).

[Seeded crypt example on desktop](images/arena-crypt-seeded-desktop.png)

### Roaming crypt fog and solid masonry

Lich-led fights roll one or two fog banks and scatter frost across clear floor.
The fog takes seeded routes through the room, changes shape as it travels, and
steers around the masonry and away from the seam. Secondary bosses each add a
hazard. The floor palette and normal starting sites still follow the crypt plan.

Sarcophagi use one chamfered base and piers use a stepped octagonal plinth.
Try walking close to a tomb's long edge, firing past the end, and taking cover
behind it. Movement, shots and cover queries read the same base the renderer draws.
See the [camp and encounter sequence](ARENA_AND_CAMP_SEQUENCE.md).

[Roaming fog and masonry example](images/arena-crypt-roaming-desktop.png)

### Muster Hall recruiting and departure

Look for the recruiting benches across the hall, the gathering banner just to
the right of spawn, and the departure arch beyond it. The ready banner changes
color when the player readies up. The gate is barred while the party is waiting.
Return to Camp is still available on the left.

[Room and arena roadmap](ARENA_AND_CAMP_SEQUENCE.md)

[Muster Hall with the band ready](images/muster-hall-departure-desktop.png)

### Muster Hall recruit spaces

Recruits gather around the sparring floor, star chart, scouting table, and
remedy station. Short labels identify each class. After recruitment the bot
appears beside the assembled band in its class rig with a travel pack and bedroll.
The banner, gate, and recruits use a short progress bar when approached rather
than a persistent circular outline.

[Size and camera comparison plan](ARENA_AND_CAMP_SEQUENCE.md#arena-proportions)

[Muster Hall facilities and assembled recruits](images/muster-recruit-spaces-desktop.png)

### Muster Yard sign and recruit activities

The sign above the yard identifies the recruiting space. Recruits face into
their stations and periodically rehearse class moves, check supplies, or gesture
toward the table. Assembled bots celebrate when their rig appears and
occasionally cheer while waiting. The shared departure sequence can reuse those
actors when it animates the party heading through the gate.

[Muster Yard sign and recruit stations](images/muster-yard-desktop.png)

### Room framing and Ancient Dragon landing

Camp, Choose Your Fight, and Muster Hall use a room-sized camera reference. Muster Hall
anchors the clearing under its furniture. In the lair, Heavy Landing announces
the impact radius, shows the descent and throws up a wave of grit on contact.
Grounded marks the brief recovery after impact. The tall southern refuge stones
offer alternative approaches through the added space.

[Muster Hall clearing](images/muster-aligned-clearing.png) ·
[Heavy Landing warning](images/dragon-heavy-landing.png)

### Ancient Dragon rig and combat camera

The Ancient Dragon now has an articulated skull, armored body, legs, jointed
wing membranes and a tapering tail. Review its walk, airborne silhouette and
Heavy Landing as a sequence. Every readable boss wind-up names the incoming
ability from the current attack state, including snapshots received mid-cast.
Heavy Landing still signals its footprint and the grounded recovery window.

The combat camera maintains a local-hero safety margin and shows up to about
82% of either wrap period. When group framing reaches that limit, it follows
the local hero and shows directions to living bosses, allies and downed allies
at the edge. A regroup margin prevents flicker between camera modes. Static
cover renders once using the nearest torus copy. The pre-fight rooms retain
their fixed framing.

[Heavy Landing on a phone](images/ancient-dragon-warning.png) ·
[Dragon landing poses](images/ancient-dragon-motion.png) ·
[Offscreen boss and downed ally markers](images/combat-offscreen-markers.png)

### Dragon anatomy and readiness

The Dragon and heroes use 2D articulated rigs. The Dragon now places wing roots
on the back and sorts near and far limbs by depth for its three-quarter view.
Moving wings can cover foreground limbs, and far paws recede behind the body.
The ground hit regions follow the skull, neck, body and tail base for direct
attacks and area contact. Wing tips and tail-tip motion are visual. Navigation
still uses the stable body radius.

Boss speech uses the live wind-up and reads the move's name. It keeps its own
position above the nameplate, with a side position near the edge. Dragon status
glyphs and timed strips replace torso rings. Affixes and enrage remain readable
on the nameplate.

[Dragon from multiple angles](images/ancient-dragon-depth.png) ·
[Touchdown sequence](images/ancient-dragon-touchdown.png)

[Heavy Landing speech and status readout at phone scale](images/ancient-dragon-landing-speech.png)

### Dragon introduction, collapse and readability

The party walks in and readies weapons, then the camera eases from the group
to a group-and-boss composition before the Dragon raises its wings and
acknowledges the intruders. The last hit ends combat immediately. A final
Dragon death gives its collapse and groan a beat before the band celebrates.

Freeze is a crystalline surface effect clipped to the live pixels of the
rendered body. It follows the original silhouette through posing, turning
and camera movement. The filter is shared by articulated rigs, sprites and
geometry bodies. The ground shadow of a rig stays separate.

The Controls Options menu includes **Arena text and symbols** with Standard,
Large and Extra large sizes. The preference is saved per browser and applied
to the visible scene immediately.

[Camera framing at the Dragon's greeting](images/dragon-arena-greeting.png) ·
[Frost following the live Dragon silhouette](images/dragon-silhouette-frost.png) ·
[Greeting and collapse poses](images/dragon-greeting-collapse-poses.png)

[Current freeze and stun source audit, with the held Dragon pose](FREEZE_AND_BOSS_FIELDS.md)
