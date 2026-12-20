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
bank. Other hazards and the lava banks used by Fault Vents stay active.

Test one reusable kinetic prop separately, such as a loose blaststone
that can roll after a hit, announce its release and lose danger as it settles.
Any effect on allies needs a readable cue and a safe default in co-op. The host
owns state, break and reward claims, including simultaneous actions.

## Replace Fault Vents with The Hoard Breaks

Prototype a 15–20-second event where the Dragon ruptures the roost on a clear
recovery. Warn along a seeded channel, send a broad visible front of molten
gold and broken stone down it, then cool that lane and announce a second front
along a different channel. The sequence changes which crossing takes the
party to the Dragon or tall refuge. A dry bypass stays open. A solo player can
walk it while fighting and skip the optional interactions. A co-op party can
split boss pressure, crossing and the sluice. The sluice can divert one
announced front into a visible catch trench. A revealed tribute cache can
offer a single shared opportunity. End with a grounded opening for melee.

Use one footprint per front for warning, traversal, contact, persistence,
navigation and peer playback. Show material travelling, breaking, cooling
and withdrawing. Test dry routes for separated heroes at ordinary walking
speed, including around the seam and at mobile camera scale. Reserve short
commitment windows around announced threats so shared events can still run in
Hardcore. Cancel uncommitted beats on Dragon death. Test catch-up snapshots
and simultaneous prop use. Keep the current Fault Vents pilot until this
replacement is playable.

## Shared encounter effects before the next boss

| System            | Presentation and mechanics to validate                                                                                                                                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Telegraph Rain    | Give the warning a visible falling source and successive impact cues. Spread warning clusters across occupied lanes and account for isolated heroes.                                                                                                                                                                                             |
| Vent Eruption     | Use irregular fissure banks and material that bursts, runs and cools. Keep damage and residual pools tied to the evolving footprint.                                                                                                                                                                                                             |
| Collapsing Arena  | Break distinct spans of floor into a temporary collapsed zone with visible debris and a defined traversal cost. Keep exits open, show where the floor will fail, and visibly restore the route.                                                                                                                                                  |
| Add Swarm         | Announce distinct emergence sites and let the adds spawn from them. Distribute sites so the event creates flanking and target choices.                                                                                                                                                                                                           |
| Enrage Surge      | Show buildup, movement and dissipation on the actual empowered bosses. Match the cue to the buff lifetime.                                                                                                                                                                                                                                       |
| Healing Rift      | Give it a persistent visual source and readable edges while allowing scattered teammates to reach it. Match the effect to healing ticks.                                                                                                                                                                                                         |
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
