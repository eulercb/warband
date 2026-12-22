# Ancient Dragon encounter plan

## Existing moves

Fireball locks a target area, launches an arcing shot from the mouth and
explodes only when it arrives. It is a lob over intervening cover and retains
the existing ground impact radius. The warning stays through flight, Overcharged
still widens the impact, and Vampiric and Volatile resolve at contact. Heroes
can leave the marked ground while the shot is travelling.

Take Flight uses the wind-up to crouch, spread and drive the wings downward,
followed by a gradual climb. Heavy Landing keeps its 140-unit core and
grounded punish window. Two slower crests run beyond the core to nearly
290 and 242 units at base size. Each crest can hit once. Flight avoids the
ground ripples, and tall cover stops them.

Tail Sweep commits the hips and a 270-unit rear arc during the wind-up.
The tail coils to one side, then the damage and knockback follow the lash
across the arc. The front stays open. Wing Gust gathers at the wings, releases
two visible fans with the downstroke, and deals damage and knockback as the
outward crest arrives, up to 350 units at base size.

Fire Breath advances outward and sweeps 30 degrees across its committed
heading. The head follows the active flame and recoils on release. Heroes
can be hit once per breath. The prolonged sweep creates pressure through
moving coverage, and the first pass keeps the existing total damage per
hero. Tall cover and projected shields clip the active flame. A shield that
spends a charge holds its shadow for the emitted wave, so allies farther
behind it are still protected when the flame reaches their distance.
Battlemaster displacement can move the Dragon during the tell. The direction
stays committed and the released wave keeps its world-space origin.
The ground footprint starts at the committed jaw and extends 390 units
from there, with a 46-degree live flame cone and a 76-degree total sweep.
Positions behind the jaw are outside the breath. The sculpted flame jet opens
progressively into the advancing front. The warning lights the full reachable
sweep, emphasizes the first side to ignite, and leaves readable cover shadows.

Bots use the rear and outward warnings and look ahead of active fronts.
Peers receive current phase, reach, heading and obstruction distances so
they can display an attack already in progress.

**Move-pool review.** The current kit covers ranged relocation with Fireball,
directional escape and shelter with Fire Breath, rear positioning with Tail
Sweep, spacing with Wing Gust, and a sustained melee opening after Heavy
Landing. The gap is a reason to use a landmark or change routes while fighting.
Build that into the hoard and its lair event first. The move pool can expand
if playtesting the new routes exposes a missing response, such as a readable
way to dislodge prolonged occupation of one refuge.

## Build the lair around routes and the hoard

Add a broken basalt causeway, ash deposits, cooled lava shelves and seams,
and a roost with ruined vault stone, coins, tribute and the remains of earlier
expeditions. Seed the roost, vault pockets and crossings as connected features.
Dress empty stretches with clusters at different scales. Reserve the approach,
cover shadows and dry loops first, and keep wall-height and cosmetic objects
visually distinct.

The first hoard batch scatters up to four seeded pockets of low vault
masonry, coin heaps and painted urns on dry ground, preserving existing
routes. Ordinary attack contact can smash an urn. A nearby wounded hero
can claim its draught once for 12% of maximum health.

Introduce further themed interactions in layers. Small urns and tribute crates can break
from ordinary attack contact. A shared seeded reward table can reveal a modest
temporary bonus, nothing, or an optional encounter creature with an entrance
tell. The first chained sluice is fitted beside a seeded ember bank. Hit
the brass latch from dry ground to raise the shutter. The embers and slow
footprint recede together over 0.85 seconds, uncovering a basalt crossing
that stays dry for the rest of the fight. This only drains its linked ember
bank. Two other magma banks feed the lair event.

Test one reusable kinetic prop separately, such as a loose blaststone
that can roll after a hit, announce its release and lose danger as it settles.
Any effect on allies needs a readable cue and a safe default in co-op. The host
owns state, break and reward claims, including simultaneous actions.

## The Hoard Breaks

The Dragon ruptures two seeded magma channels over 18 seconds. The event
starts once during a clear grounded recovery, after 12 seconds of combat
and at or below 60% health. Each lane warns for 3 seconds, then the molten
front advances for 2.2 seconds, lingers for 2 seconds, and cools. The event
ends with a 2-second grounded opening for melee. Each 438-unit lane has at
least one dry side exit at the tested cross-sections. Bots read the same
polygon shown to players and use it for avoidance.

A basic or special attack on the brass latch releases the sluice. Release it
before the first warning finishes to route that surge through the drain
into its masonry catch trench. The diverted flow stays contained, and the
second channel activates on schedule. Active molten ground deals 22 base
terrain damage per half-second tick and briefly slows grounded heroes.
Cool ground is safe again. The Dragon's death clears the active event,
and shared Corruption skips the two short commitment windows.

Sol 6.2 High reviewed the route, peer and timing design. We adopted a shared
terrain footprint, early bot avoidance, a one-way host diversion and short
Corruption reservations. Lane placement checks side exits at three
cross-sections and rejects intersections with cover and other terrain.

[Warning](images/hoard-breaks-warning.webp) ·
[Molten front](images/hoard-breaks-molten.webp) ·
[Diverted first surge](images/hoard-breaks-diverted.webp)

A tribute cache, kinetic prop and further route dressing remain candidates
for a later lair pass.

## Shared encounter effects before the next boss

| System            | Presentation and mechanics to validate                                                                                                                                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Telegraph Rain    | Riftshard Rain now shows descending shards and staggered, irregular impact footprints near separated heroes.                                                                                                                                                                                                                                     |
| Vent Eruption     | Staggered fissures fill their warning footprints with magma, then keep overflowing. The full footprint cools into slowing embers.                                                                                                                                                                                                                |
| Collapsing Arena  | Collapsing spans now leave seven seconds of visible, traversable rubble with a movement cost and a checked short-side exit.                                                                                                                                                                                                                      |
| Reinforcements    | Announced mouths release fast runners followed by a tougher pack. Seeded placement finds flanking approaches and stays clear of cover and existing hazards.                                                                                                                                                                                      |
| Enrage Surge      | Every living boss gathers energy before the surge. The aura travels with the boss and dissipates with its buff.                                                                                                                                                                                                                                  |
| Healing Rift      | An animated recovery source reaches each separated group through distinct placements. Actual heal ticks carry energy to their recipients.                                                                                                                                                                                                        |
| Affixes           | Cover Vampiric, Frenzied, Splitting, Volatile, Molten, Warding, Accelerating, Teleporting, Overcharged and Barbed. Use actual state and delivery. For instance, draw Vampiric on healing, Volatile on contact, Molten from movement, Warding for the live mitigation window and Barbed as an immediate discharge unless it gains a real buildup. |
| Terrain surges    | Give Tide, Bloodmire, Brimstone and Abyss their own inward motion and consequences. Keep the visible pull footprint, lethal core, safe edge and bot response in agreement.                                                                                                                                                                       |
| Other shared cues | Verify mixed-boss bonds and the Hardcore deadline in the layered presentation, including which part of the floor is safe and how long it stays safe.                                                                                                                                                                                             |

Scale each effect to the decision it creates. Distributed hazards should use
occupied routes across the full arena and retain walkable gaps, rather than
painting the whole room. Test the most demanding overlaps in solo, four-player
and mixed-boss fights with phone framing and a delayed peer before moving to
another arena.

## Repeat for later encounters

Audit the rig, move delivery, terrain, interactions, adds and shared events
together. Start from the boss's behavior and lair fantasy, and identify what
the players will do differently. Check warning, delivery, contact, persistence
and recovery in motion. Verify each stage with the actual game and a
device-scale capture. Reuse geometry and scheduling rules where they help
readability. Give effects a material and motion appropriate to their source.

[Existing lair tests and notes](ARENA_AND_CAMP_SEQUENCE.md) ·
[Encounter event inventory](ENCOUNTER_EVENTS.md)

[Fireball in flight](images/dragon-moves-flight.webp) ·
[Fireball impact](images/dragon-moves-impact.webp) ·
[Take Flight](images/dragon-moves-takeoff.webp)

[Fire Breath and cover](images/dragon-wave-breath.webp) ·
[Rear Tail Sweep](images/dragon-wave-tail.webp) ·
[Wing Gust crest](images/dragon-wave-gust.webp) ·
[Heavy Landing ripples](images/dragon-wave-landing.webp)

[Wing Gust in motion](images/dragon-gust-motion.webp)

[Full Fire Breath warning](images/dragon-breath-envelope.webp) ·
[Flame at the Dragon’s jaw](images/dragon-breath-mouth.webp)

[Jaw-based warning and refuge shadow](images/dragon-hoard-warning.webp) ·
[Full Fire Breath](images/dragon-hoard-flame.webp) ·
[An opened hoard urn](images/dragon-hoard-pocket.webp)

[Brass latch](images/dragon-sluice-latched.webp) ·
[Embers draining](images/dragon-sluice-flow.webp) ·
[Open basalt crossing](images/dragon-sluice-dry.webp)

### Collapsing Arena and Riftshard Rain playtest

Sol 6.2 High reviewed contact geometry, dry-route checks, and delayed peer
playback. The floor interaction, bot avoidance and boss overlap checks now
use the same footprint. Peer impact cues follow the buffered transition
from warning to contact so rubble and its dust arrive together.

[Collapsing floor](images/shared-collapse-warning.webp) ·
[Traversable rubble](images/shared-collapse-rubble.webp) ·
[Riftshard Rain](images/shared-riftshard-rain.webp)

### Shared event depth and test access

The follow-up adds more near and far sites, a short sequence of nearby
threats for separated players, and two floor interactions. Collapse
aftershocks knock grounded heroes away. Afterlight seams pull heroes
toward the shard landing point and then close. Astra 6.3 Medium reviewed
the rendered first pass. We used its recommendation to replace the
arrowhead-and-bar rain artwork with textured, faceted crystals and a
sky tear, and to give collapsed ground a continuous broken stone bed.

Use the [Event Lab](ENCOUNTER_EVENTS.md#force-an-event-for-playtesting) to
repeat either beat in an offline arena.

[Event Lab and fracture warning](images/shared-depth-fractures.webp) ·
[Broken stone bed](images/shared-depth-rubble.webp) ·
[Textured riftshards](images/shared-depth-rain.webp) ·
[Afterlight seam](images/shared-depth-wake.webp)

### Vent Eruption and Brood Awakens

Vent Eruption now opens irregular fissures near occupied lanes and farther
out. Repeated jets spread molten ground outward before its expanded
footprint cools. Brood Awakens gives the Dragon two hatchling roles and
warns at each entrance. Other lead bosses can supply their own creatures
and event names as their encounters are revamped. Astra 6.3 Medium reviewed the materials
and entrance timing. The implementation uses molten crust and volcanic
dust for vents, and worn stone and rising grit for swarm mouths.

Both are available in [Event Lab](ENCOUNTER_EVENTS.md#force-an-event-for-playtesting).

[Fissure warning](images/shared-vents-warning.webp) ·
[Molten vents](images/shared-vents-live.webp) ·
[Cooling embers](images/shared-vents-cooling.webp) ·
[Swarm mouths](images/shared-swarm-warning.webp) ·
[Swarm emergence](images/shared-swarm-arrival.webp)

Astra 6.3 Medium reviewed the hatchling silhouette and the vent edge.
The hatchlings use folded wings, horns, alternating footfalls and a jaw
strike. The hot edge follows the actual evolving contour.

[Hatchlings](images/brood-hatchlings-detail.webp) ·
[Brood in the arena](images/brood-brood.webp) ·
[Overflowing fissures](images/brood-overflow.webp) ·
[Cooled embers](images/brood-embers.webp)

Riftshard Rain uses a wider afterlight footprint than its damaging impact.
Before revamping Splitting, review what each boss would summon. A dragon
could raise its brood, while a necromancer could raise its own dead.
Give those creatures fitting silhouettes, movement and arrival cues.

### Surge, recovery and encounter follow-up

Enrage Surge now telegraphs its pressure window. Healing Rift splits into
separate recovery sources when the party spreads out. Astra 6.3 Medium
reviewed the material reuse for the buildup, vent steam and healing
transfer. The vent keeps its full overflow footprint through the cooldown.
Hatchlings use the heading of their real ground travel and turn through a
continuous arc on delayed peers.

[Surge buildup](images/shared-surge-rift-windup.webp) ·
[Empowered Dragon](images/shared-surge-rift-active.webp) ·
[Healing Rift](images/shared-surge-rift-healing.webp) ·
[Cooling vents](images/shared-surge-rift-steam.webp) ·
[Hatchlings turning](images/shared-surge-rift-turn.webp)

### Splitting affix

Splitting gives each caller its own entrances. A Dragon calls hatchlings,
lich and Death Knight encounters raise skeletons, and other bosses use a
small echo driven by their existing rig. Hosts reserve dry positions and
publish them before arrival. If the boss falls, its unopened entrances
close. Sol 6.2 High reviewed caller identity, safe placement, and the
interaction with the shared Corruption scheduler.

Use [Event Lab](ENCOUNTER_EVENTS.md#force-an-event-for-playtesting) with
`?eventLab=splitting&boss=spider` to preview a different caller.

### Molten and Volatile

Molten presses the boss's movement path with tapered, overlapping beds of
coals. They widen with the boss's footprint and burn for four seconds.
Volatile gives qualifying impacts 8% more direct damage, then cracks open a
jagged crater. Charge craters open where the charge stops, including at
cover. The host uses the same contours for damage, bot avoidance, and the
visible hazard. The warning and burning state keep the same footprint.

### Warding and Vampiric

Warding uses the live animated body's silhouette, including wings and tail,
and lasts exactly as long as its mitigation. Vampiric shows a crimson plume flowing from the actual HP
damage recipient toward the healing boss. Blocked damage that costs no HP,
full boss health, and dead casters produce no drain. Direct boss projectile
contacts now use the same healing rule as other eligible attacks.

Test all four under **Boss affixes** in [Event Lab](ENCOUNTER_EVENTS.md#force-an-event-for-playtesting).

### Frenzied and Accelerating

Frenzied shows rising heat on the body as the boss falls below half health
and its attack cooldowns shorten. Accelerating leaves a directional wake
when the boss moves. Its intensity follows the actual movement-speed ramp.
Both effects use the same rendered silhouette as Warding and play alongside
other active statuses. Frenzied and Accelerating keep their existing combat
rules and are selectable in Event Lab.

### Teleporting, Overcharged and Barbed

Teleporting folds a rift shut at departure and opens its counterpart at the
actual arrival. If cover blocks the straight landing, the boss tries angles
near its escape direction. Overcharged draws filaments inside the enlarged
attack warning. Dragon Fireball keeps them through projectile flight.
Barbed kicks splintered thorns and dust out across its retaliation footprint,
including when the party dodges the pulse. These complete the shared affix
pass. All three use the existing Event Lab picker.

### Shared terrain surges

Tide, Bloodmire, Brimstone, and Abyss broadcast a new seeded footprint at
the start of each pulse. The underlying terrain stays fixed. Tide folds foam inward, Bloodmire draws tendrils, Brimstone jets
fire from the fissure, and Abyss shows the pull into its lethal core. The
warning, host hit test and bot retreat share one contour. The cadence and
material-specific damage and pull values still come from the terrain. The
**Terrain surges** group in Event Lab runs a seeded sample of any material
without waiting for it to roll in a fight. See the [rules and mechanics
review candidates](ENCOUNTER_EVENTS.md#terrain-surge-rules).

### Cinderwash

The Dragon now has a Medium-tier terrain surge attached to its seeded magma
banks. Nearby heroes see a two-second directional warning, then an outward
ash wash (14 base damage and a 72-unit push to grounded heroes). It affects
one bank at a time, every 13 seconds at most, with dry exits beside and behind
the bank. It pauses during Hoard Breaks and never comes from temporary
lava. This keeps the recurring terrain surge local and gives the larger lair
phase room to reshape the fight. [Event Lab and rules](ENCOUNTER_EVENTS.md#cinderwash--ancient-dragon)

Future encounters should pair their terrain surge design with their own
boss revamp. Scale warning, coverage, timing, and escape routes to the
boss's encounter tier. Preserve the more ambitious Tide, Bloodmire,
Brimstone, and Abyss concepts for their respective Hard-tier bosses.

## Dragon lair checkpoint before moving to the next encounter

The shared-event and Cinderwash revisions have been playtested. This follow-up
targets the remaining empty stretches and the difficulty of seeing both Hoard
Breaks waves from another part of the map.

- Up to six low supply wrecks fill the largest usable gaps in the seeded layout.
  They sit clear of spawn reservations, cover, and hazardous ground. They
  give the party landmarks without introducing collision, rewards, or damage.
- The Hoard Breaks ranks safe channels by their distance to living heroes.
  For the second wave it favors heroes separated from the first channel.
  Both paths lock at the start of the event. They still use separate permanent
  banks and leave walkable side exits. The first wave still supports the sluice.
- When a warning or flowing front is entirely offscreen, a flame marker points
  toward its bank and a short readout identifies the wave. Once the lane becomes
  visible, the in-world effect takes over. Cooling and diverted fronts have no
  offscreen danger cue.

Try **Ancient Dragon → The Hoard Breaks → Run** in Event Lab. Use **New layout**
for another seed. In a regular fight, compare an approach near the banks with a
retreat into the previously empty lanes. Check whether both waves are readable,
whether the wrecks help with orientation, and whether the approach still has
room for escape. Then decide whether a joint Hoard Breaks and Cinderwash
follow-up is useful before selecting the next encounter.
