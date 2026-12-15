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

The shipped Ancient Dragon cycles Take Flight and ground attacks with no
dedicated landing recovery. Ground effects miss it in flight while direct
melee can still hit where reachable. Build a readable approach and a clear
landing opportunity before adding a long displacement event.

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

The current playtest uses a single 1,600 × 1,400 arena. The previous
1,600 × 1,000 arena gave vertical shots and movement a substantially shorter
loop than horizontal ones. Adding 400 units makes the vertical lap 87.5% of
the horizontal lap at the same speed. Start positions stay at their existing
coordinates so opening engagement distance stays comparable.

Test a fixed build against the existing Lich crypt and Ancient Dragon first.
Try long shots through both seams, party regrouping, and cover routes, then
play through the Lich's fog in the added space. The Lich uses the existing hazard
and cover budget for this comparison. Develop the denser route and its encounter
event together in the Dragon revamp, using the current fight as a baseline.
The crypt's filling and encounter mechanics remain in its full encounter pass.

Use a cap on zoom-out based on readable character and tell size, especially on
phones. Once larger authored encounters make a cap necessary, use edge markers
for teammates, downed allies and engaged bosses. Use the closest wrapped
direction, stabilize it around seam ties and keep the markers inside the HUD
safe area. A later 1,600 × 1,600 comparison can test equal axes if a meaningful
difference remains. Consider a larger arena only with encounter content that
gives the extra space a purpose.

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
