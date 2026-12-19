# Camp, crypt, and encounter sequence

## Opening camp

The first patch uses the shipped rigs for the recruits. Martial classes
gather by the training gear, scouts and performers use the middle clearing,
and spellcasters gather by their supplies and books. Four walk-up landmarks
remain separate from the recruit bays. The dungeon entrance hosts a game,
the signal beacon joins a party, the fitting tent changes hero, and the
instruction stand opens controls. The practice dummy belongs near the lane
between recruiting and departure. The same rigs can also represent recruits
in the pre-run room.

## Next review and implementation order

| Step                      | Work and acceptance                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Muster Hall and departure | Arrange recruits around a signposted recruiting area. Use a shared gathering point for ready and a distinct departure gate for starting a run. Preserve host-only start, required readiness, and keyboard/touch shortcuts. Animate the party locally after the start is confirmed. A reconnect or slow peer should join the current phase cleanly. An entrance cinematic should hold encounter timing until movement and targeting are available to everyone.  |
| Dimension prototype       | First establish encounter dimensions as authoritative match data through snapshots, wrapping, interpolation, prediction, collision, camera fitting, and bot navigation. Try a fixed larger map with two authored districts. Check routes and legibility on phone, both seams, split parties, and active shots crossing a seam. Combat ranges and camera zoom use separate settings, so a zoom change can improve framing without affecting the world boundary. |
| Ancient Dragon            | Prototype breath, announced landing, cover, and melee openings at the current size to get a comparison. Then run the same fight in the larger lair and evaluate the room it creates for an arena event.                                                                                                                                                                                                                                                        |
| Further arenas            | Review the boss and variant roster by what decisions an event adds. Use the lead boss for routes and overall theme. Add secondary motifs or mechanics where they stay readable in a mixed fight. Introductory encounters can have one simple event or none.                                                                                                                                                                                                    |

For future arena geometry, check walking, swept projectiles, tall cover,
relocation and placement against one footprint. Playtest narrow gaps and both
seams. Match the material edge to the area that affects combat.

## Candidate encounter events

The first Ancient Dragon pass adds Heavy Landing after Take Flight. The impact
has a circular warning and a stationary grounded recovery window for melee.
Seeded basalt refuges give the party cover and leave approach lanes open. Try
moving between the refuges while keeping a route back to the Dragon. The next pass can develop Fire Breath and fault
vents around those routes.

- **Fault vents.** Pressure builds along rock seams before selected vents
  erupt. Their gaps form a walking route, with a close route back to the
  landing perch. Compare this as the first short event at current size.
- **Basalt collapse.** A marked breath scorches weakened cover and opens an
  alternate path after the next impact. The warning shows which refuge will
  close and where the party can recover.
- **Lava advance.** Test a rare finite front only once the larger two-district
  layout has a safe exit and refuge. The front burns over time, pauses for
  recovery, and cannot wrap ahead of fleeing players. A brief Dragon retreat
  should end in a telegraphed landing. Give melee a nearby task, such as
  clearing ash-spawned creatures or opening the next route, then a reliable
  attack window. If testing secondary-boss interaction, signal which boss is
  vulnerable before allowing environmental damage.
- **Crypt bells.** A later Lich encounter pass can announce a skeleton march
  from one burial aisle. A visible route and a way to interrupt a bell make
  responding to the event a party decision.

A camera-local rule cannot safely regenerate the world in co-op. A player
outside the host's view may be fighting there, and hazards, targets, and
projectiles can persist across a wrap. Prototype cosmetic variation first.
A later gameplay prototype should advance shared, seeded districts on an
authoritative trigger with a warning and protected routes for spread players.

## Camp access and crypt contour follow-through

The opening camp and Muster Hall have desktop Hide menu and Show menu controls.
The hall's Return to Camp gate uses the same leave-room action as the panel.
It requires a deliberate dwell and is available to both the host and guests.

The first crypt geometry slice gives the host responsibility for the fog and
frost contours, including the fog's shape changes. The browser should show
the same terrain edge used for movement slow, damage, and bot avoidance.
Piers and sarcophagi now use single, convex foundations for movement and cover.
The next room pass covers recruiting, gathering to ready up, and departure.

### Seeded crypt layouts and room menus

A Lich-led run places two or three masonry fixtures in the side aisles. It rolls
one or two frost patches and one or two roaming fog banks across open floor,
keeping the initial spawn approaches clear. Every secondary boss adds a hazard
without using the Lich's hazard budget. The seed reproduces the initial layout,
fog routes and one of three flagstone palettes. Additional floor plans and
entrances belong with the arena-size prototype, which can verify spawn, seam
and camera behavior together.

The opening camp and Muster Hall start with their left panels closed on desktop.
Both guides point to Show menu, and Muster Hall names the walk-up return gate.
Use this default for future walkable rooms when their key actions are reachable
in the scene. Make the menu toggle visible for actions such as copying an invite.

## Revisiting the full Lich encounter

The current crypt establishes the floor, terrain and cover language. The full
encounter pass should make a lap of the room worth exploring. Use a throne or
ritual dais, grimoire shelves, and burial furnishings to make distinct places.
Keep decorative props legible beside solid cover. Try harmless breakables and
optional discoveries before adding a combat interaction. A bell or ward
contraption should change a readable encounter beat and leave clear routes and a
reason for the party to engage it. Use the same review for future bosses, with
themes and prop density appropriate to each location.

## Arena proportions

The current playtest uses a single 1,800 × 1,600 arena. A vertical lap now takes
about 89% of a horizontal lap at the same speed. Compare the added space with
the prior 1,600 × 1,400 layout, especially cover access, regrouping distance,
and wrapped projectiles.

Combat camera fitting uses the larger world dimensions. Its relative zoom
multipliers are the same, so the same viewport can show more world space at
the same multiplier. Camp, Choose Your Fight, and Muster Hall use the 1,600 × 1,000
room framing reference and their established landmarks. Muster Hall centers
the floor clearing under the recruiting yard.

Keep phone readability in the playtest. Future offscreen indicators should show
the closest wrapped direction to teammates, downed allies and engaged bosses,
with room inside the HUD safe area.

## Muster Hall room pass

The recruiting benches group the class stations. The banner marks where to
gather and ready up. The host's departure gate opens when the lobby permits
start, and the camp gate leads back. The menu controls still use the same ready
and start rules. Stage the shared party entrance animation with the encounter
transition work, where it can be tested with delayed and reconnecting clients.

The follow-up replaces the recruit line with a sparring floor, star chart,
scouting table and remedy station. Selected bots appear in their own class rigs
with travel gear. Keep those rigs and their peer identity available to animate
the assembled party toward the gate when the shared departure sequence lands.

## Shared departures and encounter presentation

The muster departure now starts from a host-confirmed lobby state. Heroes and
recruited bots move toward the gate. The host then starts the fight with a short
entrance walk published through ordinary snapshots. During the walk combat time,
boss AI and input stay on hold, and clients use authoritative positions. Each new
fight uses the same entrance, including retries and gauntlet advances.

The next Dragon pass is Fire Breath and the first lair event. First review the
new body, grounded walk, air pose and Heavy Landing at gameplay zoom. The lair
now generates two to four irregular basalt refuges from a separate seeded roll
that checks obstacles, hazards and spawn clearances. These have shared polygonal
collision and visual footings. Their layouts and distribution vary across runs.

For camera design, the group composition stays within a bounded world extent,
then prioritizes the local subject when the group outgrows that extent. This
uses the same framing concepts as Cinemachine's target-group framing, zoom
limits, and composition zones. The local fallback and edge markers are specific
to the needs of Warband's wrapping arena.

[Group framing](https://github.com/Unity-Technologies/com.unity.cinemachine/blob/main/com.unity.cinemachine/Documentation~/CinemachineGroupFraming.md)
· [Position Composer and screen zones](https://github.com/Unity-Technologies/com.unity.cinemachine/blob/main/com.unity.cinemachine/Documentation~/CinemachinePositionComposer.md)

### Dragon lair work after the rig and entrance

The gate now forms a spaced queue, fades each arrival into the doorway and holds
the dark transition briefly. Arena entrances fade in over the approach and give
the band and boss a preparation beat before encounter timers start.

The **next lair pass** pairs Fire Breath with the cover and hazard geometry it
needs. Replace leftover round-based cover with seeded volcanic structures whose
footprints match the art, and replace circular lava patches with irregular
channels or pools with readable edges. Verify multiple seeds, cover shadows and
dry routes together. Then add the first lair event and its landmarks, filling
empty stretches with volcanic debris and other themed dressing while leaving
approach and retreat corridors open. Keep dominant terrain tied to the lead boss
in mixed encounters.

The introduction and result presentation now have separate camera and action
beats. Reuse these beats for later boss-specific greetings and defeats. Bots
keep their previous detour heading as a preference while a route is blocked
and require a short run of clear probes before straightening. Movement probes
share the real cover footprints and distinguish harmful terrain from slows.
Immediate escape and revive decisions retain priority.

The next pass remains Fire Breath paired with legacy cover and lava hazard
footprints. Keeping this pass focused on the encounter transitions makes the
camera, controls, and defeat timing possible to test in isolation.

### Fire Breath and refuge shadows

Fire Breath uses one committed cone for the warning and impact. Tall cover and
projected shields clip both the floor warning and the textured fire. The
authoritative host captures the visible shadow at release before a shield charge
is spent, so allies see the same interception in the impact as they did in the
warning. Individual hits still use exact cover geometry and the existing shield
rules. Low rubble still blocks projectiles only. The Dragon opens and heats its
jaw during wind-up while the floor shows the areas currently exposed.

The next pass is volcanic terrain. Replace legacy cover and round lava
footprints with seeded formations and readable hazards. Follow that with the
first lair event once cover, hazards, and dry routes work together across seeds.

[Warning capture](images/dragon-breath-warning.webp) ·
[Release capture](images/dragon-breath-impact.webp)

### Volcanic terrain and dry routes

A Dragon-led encounter now draws from a seeded set of candidate sites with
jittered placement, variable counts, and separate clearances for hazards,
cover, and the opening party walk. Molten flows and cooling crust use irregular,
rotated footprints. The rendered banks follow the polygons used for movement
slows, damage, and bot avoidance. Magma burns and slows. Cooling crust slows
without dealing damage. The same seed reproduces the same layout.

Tall basalt refuges block Fire Breath. Fallen slabs block movement and
projectiles while leaving the party exposed to broad attacks. Mixed fights
retain the Dragon's floor and cover, and add hazards from the other bosses.
Route tests sample solo-boss and mixed layouts, including the approach to all
starting positions.

The first lair event comes next. Use the new landmarks and keep dry approaches
readable before adding any further environmental pressure.

[Desktop capture](images/volcanic-lair-desktop.webp) ·
[Phone capture](images/volcanic-lair-phone.webp)

### Fault Vents

The Ancient Dragon's first lair event draws from its seeded magma banks.
During the first clear recovery after 12 seconds and at or below 60% health,
two distinct banks crack and vent. Their separate fuses and spacing preserve
a dry gap. The vent remains committed to its ground position and its warning
matches the radius of the impact. Bots read the same pending strike geometry
as the player-facing tell. Fault Vents uses the lair's health trigger, with
separate scheduling from the shared Corruption roll.

[Encounter event reference](ENCOUNTER_EVENTS.md)

[Warning capture](images/fault-vents-warning.webp) ·
[Impact capture](images/fault-vents-impact.webp)

Live feedback rejected the two-vent pilot as too brief. The
[Ancient Dragon encounter plan](ANCIENT_DRAGON_ENCOUNTER_PLAN.md) replaces it
with a multi-stage event and keeps the full lair and shared-event work ahead of
the next encounter.
