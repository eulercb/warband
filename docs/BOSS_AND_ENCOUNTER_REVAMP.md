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
2. **Use the Ancient Dragon pilot as a reference.** It exercised flight, breath
   angles, knockback, re-entry and seeded terrain interaction. In future
   encounters, test tells and escape routes with melee and ranged kits, solo
   and co-op, at desktop and phone sizes. Add phase or route mechanics where
   the existing fight leaves an opportunity for a distinct decision.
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

### Production gates from the Dragon pilot

Use the [Dragon encounter plan](ANCIENT_DRAGON_ENCOUNTER_PLAN.md) as the
worked example. Carry forward its design checks. Give each encounter its own
fantasy, interactions, and difficulty budget.

1. **Define the fight before polishing it.** List the boss's existing kit,
   phases, summons, cover needs, affixes, and shared events. Describe what a
   solo hero and a split party should choose differently through the fight.
   Fit the lead arena and its signature surge to the boss's tier.
2. **Build routes and reasons to use them.** Seed the layout around readable
   entrances, open crossings, safe fallback lanes, memorable landmarks, and at
   least one interaction with a concrete combat payoff. Check several seeds,
   the room edges, the wrap seam, and a mixed encounter. A remote hero should
   have a meaningful decision during an encounter-wide event. A directional
   marker supports that decision when the hazard is offscreen.
3. **Redesign the boss rig and presentation first.** Establish the boss
   silhouette, hit geometry, anchors, locomotion, turns and baseline poses at
   combat zoom. Validate the rig in motion before reworking the current
   abilities. Use the existing move set to check how the new body telegraphs,
   delivers and recovers before introducing new boss moves. Plan the arena
   and encounter interactions alongside that work so their layout and meaning
   support the boss, its abilities and the party's escape routes.
4. **Ship the sequence together.** Verify the actor's silhouette and anchors,
   then inspect warning, release, travel, arrival, any persistence, and recovery.
   Use the same committed origin, destination, and footprint for gameplay,
   bot avoidance, and visual timing. At contact, the visible head or impact
   should match the hit. Distinguish a live effect from its warning and spent
   state by material, movement, and silhouette. Keep repeated texture scale
   stable as effects change size.
5. **Test decisions as well as assets.** Stage each important phase and one
   plausible overlap in Event Lab. Watch the real sequence at desktop and
   phone scale. Test grouped and separated parties, safe crossings, and the
   full lifetime of an interaction. For temporary hazards, verify both the
   moment damage ends and the visual settling that communicates safety.
6. **Close the encounter with a short review.** Record accepted results and
   remaining decisions in the encounter notes. Carry only meaningful open
   issues into the next batch. Revisit roster-wide tuning after the encounters
   stabilize.

The Dragon pilot demonstrated these gates with seeded lair landmarks,
grounded and airborne attacks, offscreen wave cues, reusable sluices, and a
moving-to-settled-to-cooled terrain sequence. Future encounters can offer
different kinds of interactivity, such as protecting a refuge or interrupting
an arena mechanism, when those choices fit the boss.
