# Boss and encounter revamp

Encounter production follows the shared visual pilot. Each encounter slice
designs its mechanics and visual presentation together, using the shared
language for shapes, motion, impacts, danger zones and combat states. This plan covers
bosses, summons and encounter rules as parts of the same fight.

1. **Audit the roster by player decisions.** Record how players read attacks,
   reposition, interrupt or protect allies, recover from mistakes, and react
   to phase transitions. Identify encounters that repeat a decision with
   different numbers and encounters where attack overlap makes decisions
   unreadable. Include arena terrain, cover, summons, flight and party size.
2. **Prototype one existing encounter.** Ancient Dragon is a candidate for
   testing flight, breath angles, knockback and re-entry. Keep its current
   version as a comparison. Test tells and safe routes with melee and ranged
   kits, solo and co-op, on desktop and phone. Then consider new mechanics
   such as changing routes between phases or coordinating roles to open a
   recovery window, based on where the prototype lacks decisions.
3. **Check encounter combinations.** Replay a seeded multi-boss fight with
   affixes or corruption. Evaluate concurrent tells, overlapping hazards,
   available escape paths and what players can reasonably read and act on.
   Use class mobility, control, recovery and protection as meaningful options
   while keeping multiple valid responses available.
4. **Expand in cohorts.** Start with bosses that have the least distinct
   decisions or poorest tell readability. Use playtest feedback and matched
   runs to check whether revisions improve fight variety and fairness before
   extending them to the rest of the roster.

Prototype with readable effects and representative silhouettes first. Finish
boss models, summons, arena art and attack effects once phases, safe routes
and hit geometry hold up in playtesting. Test multi-boss and modifier overlap
before rolling the treatment out in cohorts. Resume whole-game tuning once the
revised fights provide stable targets. See the [development roadmap](DEVELOPMENT_STATUS.md).

### Hostile summons and arena reinforcements

Inventory boss-spawned and arena-spawned enemies by their role in each fight.
Give each cohort a recognizable silhouette, movement, attack windup and hit
reaction while designing the behavior it communicates. Look for decisions
beyond pursuing the nearest player and attacking. For example, a ritualist
could sustain a boss buff until interrupted, while a burrower could force a
route change with an announced emergence. Integrate spawn timing, the
counterplay window, and the summon’s interaction with boss attacks in each
encounter slice. Test that multiple summons and concurrent boss attacks
remain readable in solo and party play before rolling out the cohort.

### Projected cover in enemy visuals

The Knight’s Unbroken Champion marks protected ground during blockable cone,
radial wave and tracking beam windups. When replacing the attack art, sample
the same finite, one-sided shield face and tall-cover geometry at emission,
before the pulse spends its charges. Clip the visible wave or beam at contact
and leave its intercepted footprint clear. For multi-pulse or channeled
attacks, resolve this at each pulse or tick so the art resumes when protection
runs out or moves away. Include edge coverage, overlapping protection and the
wrap seam in encounter acceptance.

### Environment brief for each encounter

Start from the shipped boss's attacks, phase transitions, movement, summons,
and existing terrain effects. Identify where the party can stand safely,
break cover or line of sight, handle a summon, and regroup. Choose a dominant
visual identity and a layout that gives those decisions room. In a mixed
fight, use the lead encounter for the main route and architecture. Give a
secondary boss a bounded accent where it adds a readable decision.

Author the traversal footprint with its art. Moving hazards use shared
simulation time and snapshots. Preserve a readable entrance, a fallback
route, and enough space to recover between attacks. The
[authored crypt pilot](VISUAL_REVAMP.md#authored-lich-crypt) is the first test
of this approach. Pair future destructible cover and other terrain
interactions with the attacks that trigger them.
