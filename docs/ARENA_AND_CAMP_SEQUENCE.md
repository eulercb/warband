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
| Crypt geometry            | Give the fog a deliberately irregular footprint that deforms as it drifts. The host samples one ordered contour for overlap, bot escape, and drawing. Interpolate that contour and center together. Frost uses separate authored silhouettes such as cracked shelves, narrow tongues, and broad patches. Give each sarcophagus a single capsule or oriented footprint and each pier its own shaped plinth based on its visible masonry.                        |
| Muster Hall and departure | Arrange recruits around a signposted recruiting area. Use a shared gathering point for ready and a distinct departure gate for starting a run. Preserve host-only start, required readiness, and keyboard/touch shortcuts. Animate the party locally after the start is confirmed. A reconnect or slow peer should join the current phase cleanly. An entrance cinematic should hold encounter timing until movement and targeting are available to everyone.  |
| Dimension prototype       | First establish encounter dimensions as authoritative match data through snapshots, wrapping, interpolation, prediction, collision, camera fitting, and bot navigation. Try a fixed larger map with two authored districts. Check routes and legibility on phone, both seams, split parties, and active shots crossing a seam. Combat ranges and camera zoom use separate settings, so a zoom change can improve framing without affecting the world boundary. |
| Ancient Dragon            | Prototype breath, announced landing, cover, and melee openings at the current size to get a comparison. Then run the same fight in the larger lair and evaluate the room it creates for an arena event.                                                                                                                                                                                                                                                        |
| Further arenas            | Review the boss and variant roster by what decisions an event adds. Use the lead boss for routes and overall theme. Add secondary motifs or mechanics where they stay readable in a mixed fight. Introductory encounters can have one simple event or none.                                                                                                                                                                                                    |

For crypt footprints, migrate walking, swept projectile contact, low and tall
cover, leaps and relocation, and placement through the same geometry queries.
Check skinny safe gaps and wrapped corners. Render the true occupied area as
the material edge. Use interior turbulence and soft ragged wisps for the fog,
and choose distinct outlines for related patches in the same arena.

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
The next geometry slice is solid cover. Move sarcophagi and piers to shared
footprint queries before removing the visible collision bases. Then continue
with the planned recruiting area and departure redesign.

### Seeded crypt layouts and room menus

Each Lich-led run shuffles six side bays using its run seed. It places one
drifting fog bank, one or two frost patches, and two or three cover fixtures.
A secondary boss can take one bay for its own hazard. The fixture bounds keep
the central aisle and both starting approaches clear, and a seed picks one of
three flagstone palettes. The same seed replays the same layout. Additional
floor plans and changed entrances belong with the arena-size prototype, which
can verify spawn, seam, and camera behavior together.

The opening camp and Muster Hall start with their left panels closed on desktop.
Both guides point to Show menu, and Muster Hall names the walk-up return gate.
Use this default for future walkable rooms when their key actions are reachable
in the scene. Make the menu toggle visible for actions such as copying an invite.
