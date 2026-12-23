# Warband development preferences

Read `docs/UPGRADE_REVIEW_GATE.md` before class/skill design and review. The owner
wants the agent to originate designs and handle routine implementation, with
short concrete checkpoints for changes to a class's core loop. Do not ask the
owner to direct every detail.

The owner's 2026-10-31 correction is a persistent design requirement: fantasy
themes must be explored through actual behavior and interactions, not repeatedly
translated into bonus damage, damage reduction or another differently named
slow. Fear can change approach/avoidance; illusion can change perceived targets;
charm can change allegiance. These are examples, not a requirement to add all
three. Simple numerical growth remains useful but is not proof of a new identity.
Apply this criterion across future class work, not only Whispers.
Information mechanics need actionable, salient in-arena cues and clearly distinct
pending/forecast/active states; a short-lived text label alone is insufficient.
Give disruptive control markers a dedicated readable arena lane; keep them clear
of name, HP and ordinary buff rows, avoid duplicate glyphs in that row, and check
crowded simultaneous statuses on desktop and phone.
Defensive escape movement must work without connecting a hit or approaching the
threat first. Prefer one clear activation; distinguish fresh presses from held
autofire, capture direction consistently, and attach charged-block rewards to the
actual charges rather than a separate short-lived, one-use window.
Owner-approved Battlemaster steering starts during active attacks and applies once
per enemy per cast. Do not restore the old one-foe or wait-until-action-finishes gate.
Keep body-bound attacks distinct from placed ground targets, with moving telegraphs
matching hit geometry and ongoing attack timers.
Owner feedback on Battle Rhapsody: preserve the ordinary two-verse party buffs
on cast. An optional pickup should reward the detour with an additional
capability and leave the caster’s existing positioning decision intact.
Check actual targeting semantics before promising a safe area or fixed aim. Do not add
complexity to every skill or discard functioning simple skills merely for novelty.

Owner feedback, 2026-11-08: skill readouts must describe the actual receiving
geometry and active resource mode. Do not list cone reach on a field, promise
projectile reach for Flow, or advertise melee generation while walking replaces
it. Check native, upgraded and Forge readouts together. Reuse the combat resource
calculation for prepared previews rather than duplicating its geometry rules.
Owner follow-up: preparers state preparation/duration without repeating receiver
payoffs. Do not advertise removal of absent windup or geometry/control bonuses
already met or capped; inspect native, upgraded and composed descriptions.
If pruning exposes a spender with no actual attack payoff, fix its resource
interaction rather than restoring an inactive claim. Check resolved prepared
versus unprepared payloads through Honed, grands and retained Forge components.

When auditing vague readouts, name the affected skill or status and give its
actual change and duration where they affect a pick. Trace overlapping sources
in one build and check what is lost, including on refresh and on a multi-hit
cast. Inspect class identities, grands, upgrades and Forge variants even when
feedback names only one ability. Put shared rules in the receiving skill tooltip
and keep the choice summary short.

For class visual work, finish and report coherent subclass groups. Put a
playtest checklist in Visual Revamp that labels each covered ability, grand and
identity, with remaining items named explicitly. Review representative effects
in motion at native phone zoom. Static contours can support readability, but
texture and material motion must carry the main effect.

For motion feedback, capture consecutive rendered frames through release, travel,
contact and recovery. Verify host and delayed client position and pose together,
including prediction overrides. When multiple hits can affect one actor, use
the shared floating-number layout and test across batches. Give stacked statuses
an explicit per-instance cue. For long-lived material effects such as freeze,
verify that the authored texture loads and is visible in the browser.

For Momentum, review generation and spendable stack lifetimes separately.
One qualifying gain refreshes the whole bank, even at the cap. A source that
starts while another is active must preserve banked stacks and the other
source's eligible generation. Verify the HUD at zero, after spending and
with a held bank after generation ends.

Owner feedback, 2026-11-13: converting immediate damage into delayed, returning
or poison portions carries a real delivery cost. Budget a modest explicit damage
premium for the extra exposure, evasion and interruption risk; inspect each case
rather than treating equal eventual totals as equal power. Readouts must show the
fraction/rate of each portion and any combined potential honestly. Distinguish
converted damage from already-additive poison, echoes and retorts; do not blanket
buff every damage-over-time effect. Apply this review to future conversions too.

Owner follow-up: Pack Tactics keeps three idle followers. Its 600u range gates
activation, not continuation of the chosen 6s hunt. Preserve new-press command intent through ordinary input gates. Held basics may
start another hunt once the pack is idle; they never retarget or extend an active
hunt, including when an older projectile arrives after a new hunt starts. Held
specials retain the fresh-press rule. Return flankers follow the lead wolf's
route rather than choosing independent owner images. Test actual
autofire repetition, not merely repeated held input with autofire disabled.

Owner follow-up: Grand Warding dispels airborne fields and fields at departure,
with one removal per Blink. Actual departure threats take priority over arrival.
Only the retained dispelling Blink can break silence, adding 2s recharge on an
actual successful break; no continuing immunity or free boss interruption.
Keep the host capability, keyboard HUD and touch silence exception consistent.

Owner feedback, 2026-11-14: mobility interactions must fit actual escape timing
and direction. Catching short-lived friendly shots with a teleport failed live
playtesting despite passing engine checks. Phase now prepares a departure origin
for a later spell. Remote origins must use a world reticle for both launch and
steering; forwarding the player's unit aim creates misleading parallel shots
after sideways escapes. A ready escape always takes priority over a cooldown
recast/cancel action. Test retreat-first use with real pointer/stick controls.

Owner feedback, 2026-11-14: an eligible reflection cast arms/refreshes one 4s
ward even at capped absorption; protection gains and passive rewards still require
a real barrier increase. Reflection starts a new bounded 900u return leg with
enough lifetime for that travel, rather than inheriting a nearly exhausted
incoming budget. Preserve captured damage and borrowed-hit provenance. Give
independent graphics paths explicit starts; an arc can otherwise connect to the
previous/default point and draw a spurious line toward the screen origin.

Owner feedback: Font rescues do not require or spend shared manual revive stock.
Sanctuary has one area-rescue attempt per owner/encounter; Blessed Bloom has its
own single-ally attempt. Capture the cohort when consuming the field, excluding
already rescued bodies and later entrants. Copies/Forge retain the original
rescue family across slots/classes and share its charge, not a fresh copy budget.
A valid Font channel completes free even with manual help or zero stock; manual
stock exhaustion must not skip other Font recoveries in that update.

Owner follow-up: Fortune belongs to the whole spending cast, including its fan,
pierces and direct explosion recipients, once per living foe. Preserve the shared
cast snapshot after readiness is consumed; never spend a later preparation on the
same cast or let it consume its own Loaded Fate marks. Supplemental damage stays
ineligible. New movement/steering behavior must preserve the original cast's
remaining lifetime, travel, hit history and ownership across native and Forge kits.

Owner feedback: randomized skill baselines invalidate fixed resulting totals in
ordinary upgrade prose. State the actual per-rank addition; let resolved native,
graft and Forge previews show the resulting count/damage/geometry and caps.
Check repeat ranks and different procedural seeds before claiming a fixed result.

Before presenting a redesign, describe what a player or enemy actually does
differently, compare it with existing mechanics, and show a useful solo-boss
route as well as co-op behavior. If bosses need limits, preserve the mechanic's
behavioral identity instead of silently substituting damage/mitigation. Test the
risks and telegraph rules; do not reject the idea solely because it requires new
engine work. Resolve routine technical choices autonomously; ask only about
material unresolved player-experience choices.

The owner authorizes one bounded GPT-6.2 Sol high review by default for substantial
design, planning or class-identity reviews; do not ask them to request it again.
Skip delegation for routine fixes, formatting and straightforward implementation.
Respect quota: use one reviewer at a time and no subdelegation. GPT-6.2 Sol
high is the default for difficult planning. A bounded GPT-6.3 Astra review
is authorized when a difficult visual or animation problem benefits from a
second approach. Use both only when the comparison can inform a decision.
The fixed visual-review rotation is complete. Use Sol 6.2 High for substantial
implementation planning, mechanics-to-animation alignment, and regression review.
Use Astra 6.3 Medium for visual or sound work beyond Sol 6.2 High. Reserve
Astra 6.3 High for difficult cases where the extra effort can change the result.
Give visual reviewers matched native-size captures when available. Compare both
on the same narrow case only when the choice remains consequential. Name the
reviewer and decision in the delivery notes.
Never select GPT-6 Sol (Sol 6). GPT-6.1 Terra medium/high can be considered
where appropriate. Present a short checkpoint only for unresolved material
gameplay choices.

Treat feedback followed by “go on” as direction to investigate the cause,
compare practical options, choose a scoped batch, implement it, and verify it.
The owner does not need to restate this workflow. Explain the choice and its
limits in the delivery. For visual deliveries, include a few actual in-game
captures when they help show the result. For a rendered design comparison, use
matched camera, viewport, inputs and effect age wherever practical.

When the review supports a coherent plan and remaining choices are routine, the
owner authorizes proceeding to implementation, validation and a reviewable result.

Run `npm run preflight` on Node 22 after final edits and before pushing. It runs
the local equivalents of the GitHub quality job, starting with the generated
content audits. When the authored ability or upgrade data changes, run
`npm run audit:refresh`, review the generated diffs and commit the updates.
Verify coverage from a single completed run on the final tree.

After pushing a fix, stop once local verification is complete and only GitHub
checks remain. Do not poll/watch CI or hold the conversation open unless the
owner explicitly requests monitoring. The existing GitHub CI-completion action
reports whether to merge or return for help. Inspect failed checks when asked.
Browser smoke cohorts/selectors should use stable IDs and derive display labels
from the game registry; do not duplicate renamed skill/passive names in CI.
When changing a skill contract, search existing browser scripts for its text and
status expectations and run the affected old smoke alongside the new mechanic smoke.
Production effect smokes must control RAF/timer time: freeze combat during setup
and readback, and advance deliberately for real input and required incoming damage.
Do not let slow browser setup kill the tested hero or expire its effect. Preserve
real production input and game rules rather than patching HP or granting effects.
Transient HUD assertions must start observing before sending cast input and retain
positive rendered evidence; a cooldown or silenced button alone does not prove
an effect. Keep real input, bounded amounts and actual effect assertions. Run both
production defense/recovery cohorts when changing their shared observer or roster;
shared support/HUD changes require reviewing these cohorts even if the new feature
belongs to another class. The fast defensive-smoke contracts check registry labels,
authored wording and short-lived effect observation before browser jobs. They run
automatically before `npm test` and `npm run test:coverage`; when invoking Vitest
directly, run `npm run test:smoke-contracts` first.
Dev-browser fixtures import React through the shared Vite-served entry; never
hardcode generated dependency-cache URLs. Verify startup with an empty cache,
not only a long-running development server. Initialize the actual renderer after
UI/network imports; a React-only mount does not exercise lazy Pixi chunks. Keep
registry readers on private caches and verify dependency versions stay stable.

For balance batches, check that the controller actually exercises the mechanic,
measure the relevant events alongside outcomes, and rerun matched cases after a
confirmed fix. Apply clear fixes without a separate checkpoint. Leave weak or
policy-dependent findings in the delivery notes with a concrete discriminating
test. Bundle adjacent, verifiable work into larger batches and size it so the
implementation and local validation can finish within the available session.

At each delivery, name the next development step after live playtesting and the
following roadmap stages. Record accepted player feedback and distinguish review
completed, mechanics implemented and identities accepted; do not count unresolved
identity findings as finished merely because tests pass.
Keep `docs/DEVELOPMENT_STATUS.md` current as the concise entry point to that sequence.

Keep chat and PR summaries brief, and include direct GitHub links to the fuller
delivery/review notes and development plan when those documents exist. Use the
same verified URLs in both places, not plain repository paths. Prefer immutable
commit permalinks for delivery notes and unmerged plans so links survive branch
deletion; a living roadmap may link to main once merged. Carry this documentation
handoff forward without asking the owner to repeat the preference.

For each visual production batch, apply the pilot acceptance criteria in
`docs/VISUAL_REVAMP.md`. Check the complete pose, attack delivery, hit geometry
and readable recovery, including linked grands with a changed shape or payoff.
Use authored effects to show friendly hit reach without generic outline strokes.
Check actual casts at desktop and phone sizes. Separate simultaneous motions as
needed and record any deliberate combat-timing change.

For the character visual revamp, establish a class's silhouette, hand and prop
anchors, locomotion, turn and downed poses before producing its full skill
animation set. Verify a real basic and linked grand with the production rig.
At each actual impact, align authoritative gameplay delivery, the contact pose,
and the visible reach or hit effect. Use a separate clearly identifiable
telegraph when advance notice is part of the mechanic.

Treat damage before the visible swing or hit as a delivery defect. Check three
moments on every authored attack: preparation without contact, the first
damage tick with its matching pose and effect, and recovery. For changed
timings, use normal input and record health and the visual cue on both sides
of the release. Test the resolved grand and retained Forge delivery when they
change reach, timing or riders. Flag any deliberate exception in playtest notes.

When reporting a named mechanic for playtesting, identify the class, subclass
when applicable, and whether it is a basic, special, passive, skill grand or
identity grand. State how to equip or trigger it when that is easy to miss.

For changes meant to improve visual readability, compare rest, anticipation,
contact and recovery at normal gameplay zoom before delivery. Include phone
and desktop, crowded labels, and at least a side and a near-vertical aim when
the effect rotates. Check the silhouette and contrast in the rendered frame,
not only internal wrist displacement, event receipt or a zoomed crop. Show
matched in-game frames or a brief clip when motion is the subject of feedback.

Before closing a class visual pass, review the basic and each basic grand,
starting specials, every subclass skill and its grand, relevant passives and
identity grands, and ordinary upgrades that change combat behavior. Check the
resolved payload and whether its effect actually applied. Carry open rows in
the visual roadmap through the next class review and before encounter work.

At the start of a visual batch, inventory the resolved basic and its grand,
starting specials and their grands, plus the subclass skills, skill grands
and identities in scope. Use stable IDs. Verify a meaningful base-to-grand
difference from actual cast or hit evidence, including a projectile or
persistent rider when the grand changes delivery. Any grand outside the
batch stays an explicit open row in the visual roadmap with a named
follow-up. Verify this inventory before calling a class's basics or kit
complete.

Treat reusable mechanics as options. Before adding a generic shield,
frontal block or numerical mitigation, check what the receiving spell's
fantasy should let the player or recipient do. Prefer a distinct action
or risk when it fits. A mirror spell can grant real expendable images
and a phase spell can pass through threats. Document where existing
mechanics genuinely match the spell, and give special state changes
visual cues that follow their actual recipients, timing and expiry.

For airborne visuals, follow the live flight status through extension, expiry,
form changes and allies. Use back-mounted movement and a silhouette tied to
the grant's fantasy, such as draconic membrane or celestial feathers. For
defensive fields, show both the field and who actually has protection. Color
accents alone are insufficient. For materials like flame, compare textured,
advected or flipbook motion against geometric particles at gameplay zoom.
Check the moment of contact, the silhouette, and the readable fade.

When reusing a material renderer for different spells, give each delivery its
own origin, motion, silhouettes and aftermath. A projectile impact, sustained
jet and eruption should read differently. Inspect tight and wide angles for
UV distortion and compare multiple frames on the actual cast; a wider mesh
alone can still expose long interpolation seams. Preserve actionable hit reach,
cast timing and visible status duration while iterating on the material.

At the start of a material-art pass, inventory the base delivery, linked grands,
identity grants, passives and ranks that visibly change delivery or state.
Track each as improved, retained for a concrete readability reason, or deferred
to a named batch. Compare texture and accents together at gameplay zoom.
Keep secondary geometry only when it adds readable structure, direction,
contact, protection or timing. Confirm that temporary art follows the actual
recipient and expires with the state, including ordinary upgrade extensions.

For a new material, compare the before and after at normal zoom during
preparation, contact and fade. Check at least two advancing frames to see that
the material changes internally and reads apart from its footprint. Turn off
the secondary accents for one inspection. If the main layer becomes
indistinguishable, fix its motion and contrast before restoring accents. If
the accents dominate the combined result, reduce or remove them. Provide
representative captures for materials introduced by a class pass.

For ranged field formation, audit targeting, in-flight delivery, and active
state as one sequence. Give each authored payload a suitable travel cue and
show the real footprint from commitment to activation. Broken landmarks
should still communicate placement promptly. Keep readable enemy warnings
and follow the short wrapped path for travel markers.

Before reporting a class visual pass complete, link the kit inventory and
record what changed or was retained across the base kit, both subclasses,
and alternate forms. Check locomotion, preparation, contact, recovery and
victory for alternate forms as well as their spell effects. Leave any
unverified family as an explicit roadmap item with a follow-up.

When removing a field's old outline, inspect the full render stack, including
aim, ownership, identity recast and off-screen cues. Mark the live source
compactly and keep the intended destination readable. When a strike is a
traveling sweep, use the same phase for contact, the weapon or paw, and its
trail. Check both early and late targets and the complete follow-through.

Close visual passes with an identity-overlay check in the live renderer. Equip
each relevant identity and walk its idle, armed, steering, committed, consumed,
cancelled and expired states. Inspect aim, target badges, zone ownership,
recast, guidance, persistent origin and off-screen layers together with the
new spell art. Record each changed or retained overlay with a reason. Add a
regression check where a retired ring, line or generic substitute had been
drawn in a separate layer.

For a visual pass, inspect preparation, contact and recovery at gameplay speed
and zoom on desktop and phone. Capture at least two phases for animated
silhouettes and check that they deform or articulate as intended. For a bow or
weapon, check the draw or wind-up, grip, travel through the hit area, and
follow-through. Verify that damage and riders happen at visible contact and
that identity or grand overlays use the same delivery. Review whether a new
defensive payoff fits the class before reusing a directional block.

Before closing a visual pass, check the full delivery for each base skill and
grand. Inspect caster preparation, release, travel or recipient cue, impact,
and persistent state. Run the authored visual alongside the generic overlay
and remove superseded connectors, outlines or duplicate tells. When a new
material replaces a generic draw path, verify it owns the actual release
frame for both the base skill and grand. Add a regression check for that
exclusivity when both paths can consume the same event. Check that
base and grand outcomes are visibly distinct at phone zoom. When adding
anticipation, preserve the ability's movement contract. For mobile delivery,
exercise movement through preparation and check that the real effect starts
on release.

For support effects, verify an actual second character receives each result.
Trace direct cast, recipient effect, triggered relay or overheal, and any
independent charge such as reflection at full absorption. Check the emitted
support events as well as persistent buffs, and observe the inherited
renderer path in the browser. Keep helpful support symbols. The generic
support fallback uses discrete particles, so an unstyled route cannot
reintroduce a straight caster-to-recipient line.

Match attacks to the implement. A mace blow should have a lift, overhead
descent and impact at contact, with effects that show its actual damage reach.
For each frontal block source, verify equipped shield or off-hand posture,
the first and final charge, projected and body contacts, and recovery. Parry
uses its own weapon or arm posture and contact recoil. Show one-hit readiness
on the weapon or hand and use the authoritative spend for impact emphasis.
Check immunity art at multiple facing angles and ages. Give it motion linked
to the character and avoid stationary backplates or costume-shaped overlays.
Review parry opportunities for Barbarian, Monk and Rogue during their class
passes. Choose contexts that fit their weapon or stance and existing loop.

For steerable melee windups, follow live aim during preparation and sample it
on the exact host tick that applies contact, including input received on that
tick. Lock aim only for mechanics whose commitment is explicit, such as an
already fired projectile or a dedicated target-locked pursuit.

A class visual review needs a baseline and grand comparison for every changed
skill. Inspect the live cast, hit and recipient separately. Render the actual
pull, push, ward, immunity and enchantment outcome with textures or animated
material where appropriate. A different event style or palette alone does
not establish that the skill is visually distinct. When two picks touch the
same ability, exercise their combined runtime payoff before delivery and
check that both still contribute.

When a skill introduces a positive timed damage buff or prepared hit, retain
its grant identity and send the eligible bonus through shared outgoing damage
resolution. Test the skill alone, on the same recipient with another player’s
buff, on recast, and with another prepared hit. Leave absorption, incoming
parry, identical aura coverage and target-specific mechanics on their own
rules unless the requested design changes them.

For encounter revamps, validate the boss silhouette, locomotion, idle and attack
poses at live camera scale before remaking its attacks. A warning is present
through the active wind-up and names the move before damage. Keep encounter
layouts seed-driven, with authored placement rules for safe spawns and usable
routes. Reproduce a seed and compare several others. For new cover, use one
footprint for collision, line of sight and rendered footing, with no old circular
ring under the prop. Check all these gates before expanding the encounter kit.

Before leaving an encounter, account for the boss move set, lair routes and
dressing, interactions, summons, and any shared events or affixes players can
see there. Start event design with the decision it changes while active.
Review ordinary walking routes for solo players and separated allies. Match the
material and motion to the source, then verify forecast, travel, contact,
persistence, and recovery at gameplay camera scale. A simple boundary can
support readability while the moving material carries the presentation.
Use a sustained sequence when an event is meant to reshape the fight. Record
unresolved parts on the roadmap before scheduling the next boss.

For creature rigs, verify front, side, and rear poses at the combat camera's
scale. Check that roots attach to the body and that near and far appendages
occlude correctly throughout movement, takeoff, and touchdown. A combat
footprint should follow the creature's readable core. Keep incidental extremity
motion cosmetic. Render the cast announcement in its own lane during the
wind-up, and keep names and status timers readable under it.

For reusable encounter cinematics, verify the camera frames the actors before
the gesture starts and play the defeat follow-through before the shared toast,
fireworks and celebration. Test the whole sequence with a real renderer at
phone size. Persistent body conditions should coat the actual visible silhouette
so rig updates do not require a new condition outline.

When adding hard control, choose its presentation from the attack source.
Reserve frozen poses and ice material for cold. Physical impacts, pressure and
non-cold magic use the stun presentation, including projectiles and grafts.
Include boss-generated fields in bot route tests alongside permanent terrain.

### Shared encounter event review

Check both a grouped party and an isolated hero. An arena event needs a
readable sequence in occupied lanes and enough reach to affect route choices
farther out. Test the follow-up mechanic and a walkable exit as well as the
first impact. Use the actual warning footprint for contact and AI. Review
several in-motion frames at desktop and phone scale. Use textured material
and movement that express the event; use boundary geometry to communicate
contact. Keep a repeatable Event Lab trigger and document where to find it.

When revamping an encounter, review the creatures that its shared
reinforcement event brings in. Match their names, bodies, movement and
entrances to the lead encounter. Apply the same review per boss when
revamping the Splitting affix so the spawn fits the boss that summons it.

Use the production gates in `docs/BOSS_AND_ENCOUNTER_REVAMP.md` when opening
each encounter slice and before its playtest handoff. In particular, inspect
committed destinations, separated-player decisions, and aging hazards in
motion. Prefer authored material motion to texture rescaling as a footprint
advances. Preserve the distinction between forecast, contact and spent art.
