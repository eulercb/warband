# Events during a fight

## Shared Corruption events

Normal hosted fights, including solo fights, the first fight of a run and
later gauntlet or Endless fights, enable the shared Corruption scheduler. Time
starts after the entrance. It rolls once per beat from a seeded weighted pool.
A defeat or victory ends the schedule.

| Event                          | Weight | First roll, standard / Hardcore | What happens and why                                                                                                                                                                                                                                                                                                                             |
| ------------------------------ | -----: | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Enrage Surge                   |      3 | 20% / 23.08%                    | Living bosses gather power for 1.4 seconds. Then each deals 40% more damage and moves 25% faster for 9 seconds. The glow follows each empowered boss and fades with the buff.                                                                                                                                                                    |
| Riftshard Rain                 |      3 | 20% / 23.08%                    | Up to ten shards land in sequence around the party and across farther lanes. Each impact deals 34 base damage. The first local impact near each separated hero can open an afterlight seam. It warns for 1.8 seconds, then pulls heroes toward it across a footprint 45% wider than the damaging strike.                                         |
| Vent Eruption                  |      3 | 20% / 23.08%                    | Up to six staggered fissures rupture across nearby and distant lanes. Each eruption hits for 26 base damage. Overflow expands the molten footprint by up to 40% over four seconds. It burns for 12 base damage per half-second, then cools into slowing embers for four and a half seconds.                                                      |
| Brood Awakens / Reinforcements |      2 | 13.33% / 15.38%                 | Up to four announced entrances open in succession around the party. Five enemies emerge in one- or two-hero fights and six in three- or four-hero fights. Faster, frailer runners arrive first. Slower, sturdier creatures come through the last opening. The Dragon raises hatchlings. The Lich raises skeletons under the name Crypt Uprising. |
| Collapsing Arena               |      2 | 13.33% / 15.38%                 | Up to eight floor spans fall in succession. Each deals 40 base damage to grounded heroes and leaves seven seconds of traversable rubble that reduces movement speed by 32%. The first local fractures can warn again, then kick heroes outward in a smaller damaging aftershock.                                                                 |
| Healing Rift                   |      2 | 13.33% / 0%                     | An eight-second recovery source opens near the party. Separated heroes can get separate sources with room between the healing footprints. Each source heals for 22 every half-second and sends visible energy to heroes who receive healing.                                                                                                     |

Impact and pool damage in the table are before the encounter's damage scaling
and player mitigation. The previous event is removed from the next roll.
Divide an available event's weight by the remaining total. For example,
after Riftshard Rain in a standard fight, Vent Eruption is 3/12 (25%),
Healing Rift is 2/12 (16.67%), and Riftshard Rain is 0%.

- **Standard.** First beat at 22–30 seconds. At cycle 0 the next beats are
  18–34 seconds apart. Later cycles shorten the 26-second baseline by 12% of
  that baseline per cycle, up to a 70% reduction. The scheduler applies
  ±8 seconds of jitter and floors intervals at 12 seconds.
- **Hardcore.** First beat at 12.1–16.5 seconds. Subsequent intervals start at
  55% of the standard result, or 9.9–18.7 seconds on cycle 0. Past 75 seconds
  of combat another multiplier, `45 / (45 + seconds past 75)`, accelerates
  them further. Intervals have a 3.5-second floor. Healing Rift is excluded.

The shared pool adds a changing positional or target-priority problem to a
fight whose boss moves become familiar over time. Riftshard Rain is the player-facing name for the previously named Telegraph Rain.

## Force an event for playtesting

Open **Event Lab** from the camp sidebar. Choose a boss and its arena under
**Encounter**, choose a shared event or affix under **Scenario**, and press
**Run**. Click the **Event Lab** header to collapse the controls while you
play. Switching encounters starts a fresh fight on the same seed and keeps
your scenario selection. **Reset** replays the layout and **New layout**
advances the seed. Use the independent **Terrain surge** picker to sample
any named boss terrain alongside a **Scenario**. **None** runs just the
terrain. **Arena terrain** uses the ordinary layout for the selected boss.
**Run** starts a fresh seeded sample and advances its pulse pattern. **Reset**
restarts the pattern. With **Ancient Dragon** selected, **The Hoard Breaks**
stages the normal recovery trigger on the seeded layout. Any explicitly
selected terrain sample is added to the existing banks for this scenario.

Normal movement, damage, terrain, and event logic apply. For **Molten** the boss
follows you so you can see the trail. **Volatile** runs one of the selected
boss's eligible impacts. **Warding** raises the ward immediately. **Vampiric**
starts the boss at 70% health and queues one attack, so you can see the
drain if the attack actually damages you. **Frenzied** starts the boss at 28%
health with its normal attack AI, while **Accelerating** starts 25 seconds
into the ramp so the movement wake is visible right away. **Teleporting** is ready
as soon as you crowd the boss. **Overcharged** queues an eligible attack so
you can inspect the enlarged warning. **Barbed** starts with recent damage
banked, so the first discharge fires automatically. The random scheduler is
off and the lab writes no run progress. Existing links such as `?eventLab=splitting&boss=spider` still open and run a scenario
directly.

The shared scheduler holds a due Corruption roll while these events still
have announced impacts or entrances, including aftershocks or afterlight.
Residual terrain can remain during a later roll. A live run keeps its normal weighted table.

## Other sources of encounter events

- **Boss moves.** Summons, void pools and phase attacks belong to individual
  boss move sets. They depend on each boss's decisions, cooldowns and phases
  and can happen alongside Corruption.
- **Rolled affixes.** Affixes are chosen once when the fight is generated.
  Splitting announces 2 or 3 entrances again every 11 seconds. The calling
  boss determines the recruits. Dragons call hatchlings, liches and Death Knights
  raise skeletons, and the other bosses create miniature echoes. Openings close
  if their caller falls. Molten leaves an irregular bed of embers every 0.85
  seconds. It ignites after 0.3 seconds and burns for 4 seconds. A bed along
  the movement path tapers into the wake, and the bed scales up for larger
  bosses. A nearby bed from the same boss is refreshed in place.
  Volatile makes eligible impacts deal 8% more damage and fracture a jagged
  crater. The crater warns for 0.75 seconds, then vents for 5 seconds. Bosses
  without qualifying attacks, such as the Lich, cannot roll Volatile.
  Warding reduces incoming damage by 45% for 4 seconds every 12. Its blue
  sheen wraps the animated body through the active window.
  Vampiric draws a return plume from heroes who took HP damage from the boss
  and contributed to its healing, including direct boss projectiles. Barbed can retaliate every
  3 seconds using recent damage taken. Its immediate thorn burst is visible
  even when everyone is out of range. Teleporting opens paired rifts when
  pressured, subject to its cooldown, and checks nearby angles for a clear exit. Frenzied pulses when attack cooldowns shorten
  below half health. Accelerating's movement speed ramps by 1.2% per second
  up to 60%, and its wake trails the moving boss. Overcharged increases applicable attack dimensions by 40% and marks their
  warning geometry with charged sparks. Availability and roll weights depend on the boss tier, run slot
  and cycle.
- **Terrain surges.** Four signature ground types periodically catch and pull
  heroes who stay within the warning. See the [terrain surge rules](#terrain-surge-rules)
  for the timing, damage, counterplay, and limits.
- **Boss bonds.** With at least two bosses alive, the healthiest starts
  a bond to the most wounded after 7 seconds. Each bond roll is 50% Empower
  and 50% Ward, with a 1.6-second tell. If it finishes, the partner gets
  +35% damage or takes 40% less damage for 6 seconds. After a completed or
  cancelled bond, the next begins after 10 seconds.
- **Hardcore deadline.** If the party runs out of time, a closing chasm forces
  everyone inward. The deadline starts at 180 seconds for one boss and adds
  45 seconds per extra boss. When the chasm opens it advances the next
  Corruption beat to within 4 seconds. Later beats follow the accelerated
  Hardcore scheduler.
- **The Hoard Breaks.** The Dragon-led lair triggers once in a clear grounded
  recovery after 12 seconds, at or below 60% Dragon health. The 18-second event
  sends two successive molten fronts from separate permanent banks. The first
  favors a safe channel near a living hero. The second prioritizes heroes far
  from that first channel. Offscreen warnings and active fronts get a directional
  flame marker and a wave readout. Each
  has a 3-second warning. Molten ground slows grounded heroes and deals 22
  base terrain damage per half-second tick. The sluice can divert the first
  front if its latch is hit before the first warning ends.

[Corruption scheduler](../src/engine/world/corruption.ts) ·
[Tuning constants](../src/engine/core/constants.ts) ·
[Affix rolls](../src/engine/content/affixes.ts) ·
[Dragon lair notes](ARENA_AND_CAMP_SEQUENCE.md#the-hoard-breaks)

## Cinderwash · Ancient Dragon

A permanent magma bank can throw a local sheet of hot ash toward the nearest
living hero within 390 units. The first warning becomes available at 13 seconds,
and the next becomes available 13 seconds after the previous warning. One bank
commits a two-second fan. A grounded hero caught by the fan takes 14 base damage
and is pushed 72 units outward from the bank. The side exits and the back of the
bank remain free of the surge. Flight avoids the hit. Invulnerability avoids
the hit and push, and Steadfast prevents the push.

Cinderwash keeps the Ancient Dragon's Medium difficulty in view. It adds a
local route choice and avoids overlapping a running Hoard Breaks. Banks
stay in place and the ash leaves no new terrain. Temporary lava fields
from other events cannot become sources.

## Terrain surge rules

The original purpose was to make a boss's signature ground a positioning
threat. Ordinary ground taxes time spent inside it. A surge asks the party
to move before the pull commits. Tide appeared with Kraken and Abyss with
Archlich. Bloodmire and Brimstone extended the same mechanic to Vampire
and Demon. Each arena can roll other terrain, and mixed encounters can
bring several signature patches.

- The four Hard-tier patches persist for the fight and reuse their existing
  locations. Each starts a warning every 7.5 seconds of active combat. The first
  warning is staggered by 0.9 seconds for each position in the terrain list.
  The warning lasts 1.5 seconds. Corruption has an independent scheduler.
- The resting terrain stays in place. Its pulse leans toward a new seeded
  bearing and varies its edge each time. The boundary locks when the warning
  starts and is used for contact and bot escape until release. The widest
  lobe can reach roughly 27% past the resting edge. A living
  hero's body can overlap the boundary even if their center is outside it.
- On release, a caught hero takes the listed base burst and is dragged
  toward the original patch center. The listed distance is the requested
  maximum for one pull. A single pull stops at the center. Steadfast blocks
  forced movement. Invulnerability at contact avoids both the damage and
  the pull. Flight avoids ambient ground damage and slow, and can still
  be caught by a surge.
- Abyss checks the hero's settled position against a core half the resting
  patch radius. A landing in the core applies 100,000 base plunge damage.
  Other surge materials have no lethal core. Terrain resistance applies
  to the ambient tick and slow. Burst damage uses ordinary damage rules.

| Terrain   | Common home arena | Resting damage per 0.5s | Resting move speed | Surge damage | Pull                          |
| --------- | ----------------- | ----------------------- | ------------------ | ------------ | ----------------------------- |
| Tide      | Kraken            | 3                       | 40%                | 9            | 150 units                     |
| Bloodmire | Vampire           | 6                       | 40%                | 10           | 140 units                     |
| Brimstone | Demon             | 12                      | 70%                | 12           | 160 units                     |
| Abyss     | Archlich          | 11                      | 70%                | 10           | 210 units plus the core check |

### Revisit with each boss encounter

- Tide could sweep as a moving current, giving the party a choice between
  leaving through the nearest shore and crossing behind the advancing front.
- Bloodmire could briefly tether heroes it catches. Crossing a dry bank could
  sever a tether and reward a deliberate escape route.
- Brimstone could vent in stages and leave hot channels that cool from the
  edges inward, changing the safe route for several seconds.
- Abyss could expose a clearly marked refuge or stable lip during the tell.
  That gives the party a visible alternative to outrunning a lethal pull.

Keep these ideas for the Kraken, Vampire Lord, Demon Lord, and Archlich
revamps, respectively. Those Hard-tier encounters can support more
menacing tells and effects with readable escapes. The current version
still uses a single release per warning, anchored to its patch, with no
player-controlled phase or lingering terrain change from the surge itself.
