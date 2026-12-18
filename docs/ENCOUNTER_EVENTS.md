# Events during a fight

## Shared Corruption events

Normal hosted fights, including solo fights, the first fight of a run and
later gauntlet or Endless fights, enable the shared Corruption scheduler. Time
starts after the entrance. It rolls once per beat from a seeded weighted pool.
A defeat or victory ends the schedule.

| Event            | Weight | First roll, standard / Hardcore | What happens and why                                                                                                                                                                                                                                                                             |
| ---------------- | -----: | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Enrage Surge     |      3 | 20% / 23.08%                    | Every living boss deals 40% more damage and moves 25% faster for 9 seconds. Save defensive resources or create distance for the pressure window.                                                                                                                                                 |
| Telegraph Rain   |      3 | 20% / 23.08%                    | Five 105-unit circles appear around randomly chosen living heroes, with offsets up to 300 units per axis. Each hits for 34 base damage after an independently rolled 1.5–2.1 seconds. The circles are warnings for falling impacts. Staggering them rewards changing direction as the gaps open. |
| Vent Eruption    |      3 | 20% / 23.08%                    | Four 96-unit vents appear at random arena positions. After 1.7 seconds they hit for 26 base damage and leave 6-second pools that deal 12 base damage every 0.5 seconds. The pools temporarily change which routes are safe.                                                                      |
| Add Swarm        |      2 | 13.33% / 15.38%                 | Spawns 5 standard adds for one or two heroes, or 6 for three or four. Each has 48 HP and spawns 300–520 units from the arena centre. Decide whether to clear them or press the boss.                                                                                                             |
| Collapsing Arena |      2 | 13.33% / 15.38%                 | Ten 120-unit blasts form a ring roughly 430 units around the living party's centre. After 2.2 seconds each hits for 40 base damage and slows movement by 40% for 1.5 seconds. Take an open gap or move inward. The terrain itself stays in place.                                                |
| Healing Rift     |      2 | 13.33% / 0%                     | A 120-unit healing zone appears 120–240 units from the living party's centre before edge adjustment. It lasts 8 seconds and heals allies within it for 22 every 0.5 seconds. The party can choose to regroup around the recovery window.                                                         |

Impact and pool damage in the table are before the encounter's damage scaling
and player mitigation. The previous event is removed from the next roll.
Divide an available event's weight by the remaining total. For example,
after Telegraph Rain in a standard fight, Vent Eruption is 3/12 (25%),
Healing Rift is 2/12 (16.67%), and Telegraph Rain is 0%.

- **Standard.** First beat at 22–30 seconds. At cycle 0 the next beats are
  18–34 seconds apart. Later cycles shorten the 26-second baseline by 12% of
  that baseline per cycle, up to a 70% reduction. The scheduler applies
  ±8 seconds of jitter and floors intervals at 12 seconds.
- **Hardcore.** First beat at 12.1–16.5 seconds. Subsequent intervals start at
  55% of the standard result, or 9.9–18.7 seconds on cycle 0. Past 75 seconds
  of combat another multiplier, `45 / (45 + seconds past 75)`, accelerates
  them further. Intervals have a 3.5-second floor. Healing Rift is excluded.

The shared pool adds a changing positional or target-priority problem to a
fight whose boss moves become familiar over time. Telegraph Rain is the current
banner label. It names the warning circles rather than what is falling.

## Other sources of encounter events

- **Boss moves.** Summons, void pools and phase attacks belong to individual
  boss move sets. They depend on each boss's decisions, cooldowns and phases
  and can happen alongside Corruption.
- **Rolled affixes.** Affixes are chosen once when the fight is generated.
  Splitting calls 2 or 3 adds every 11 seconds near the boss. Molten drops
  burning ground every 0.85 seconds. Warding applies a recurring shield every
  12 seconds. Barbed retaliates every 3 seconds using recent damage taken.
  Teleporting reacts when pressured, subject to its cooldown. Volatile leaves
  hazards when attacks land. Vampiric heals on hits, Frenzied increases pace at
  low health, Accelerating ramps with time, and Overcharged enlarges hits and
  telegraphs. Availability and roll weights depend on the boss tier, run slot
  and cycle.
- **Terrain surges.** Tide, Bloodmire, Brimstone and Abyss patches each surge
  every 7.5 seconds, with their first warnings staggered by terrain placement
  index. They give a 1.5-second warning and pull caught heroes inward. The
  Abyss core can be lethal. Their cadence comes from terrain, separate from the
  Corruption roll.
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
- **Fault Vents.** The Dragon-led lair has a separate event. After 12 seconds
  of combat, at or below 60% Dragon health, it waits for a recovery window and
  room in the encounter schedule. Two separate lava banks near the party show
  amber fissures, then erupt after 2 and 2.55 seconds for 32 base damage each.
  The eruptions leave no new pools and occur once per fight. The two tells
  leave a gap between them, and each unfinished vent fizzles if the Dragon
  dies. Seeded terrain and party positions govern where they appear.

[Corruption scheduler](../src/engine/world/corruption.ts) ·
[Tuning constants](../src/engine/core/constants.ts) ·
[Affix rolls](../src/engine/content/affixes.ts) ·
[Dragon lair notes](ARENA_AND_CAMP_SEQUENCE.md#fault-vents)
