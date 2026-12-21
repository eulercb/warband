/**
 * Warband — ALL tunable numbers live here (plus classes.ts / monsters.ts which
 * import from here). Everything is a starting balance point meant to be nudged.
 */

// --- Simulation ---
export const SIM_TICK_RATE = 20; // Hz
export const SIM_DT = 1 / SIM_TICK_RATE; // 0.05 s
export const SNAPSHOT_RATE = 20; // Hz (host -> clients)

// --- Pacing / weight of blows (see spawnPlayers / spawnBosses) ---
/**
 * Global slow-down for the twitchy "attack" abilities (basic + the direct-damage
 * A1/A2/A3s). Doubling their cooldowns makes each blow land less often but read
 * as a heavier hit; boss HP is reduced by BOSS_HP_SCALE to keep a fight's overall
 * length roughly the same. Sustain / mobility / heal cooldowns are untouched so
 * the slower pace doesn't quietly make the band more fragile.
 */
export const ATTACK_CD_SCALE = 2;
/** Boss max-HP multiplier that pairs with ATTACK_CD_SCALE to hold fight length. */
export const BOSS_HP_SCALE = 0.6;
/**
 * Hard lower bound on a basic attack's effective cooldown (#71). A basic's cooldown
 * is `ab.cooldown * cooldownMult`, and two grand improvements (Rogue "Thousand
 * Cuts", Monk "Hundred Hands") halve it multiplicatively while every Haste source
 * compounds another ×0.9 — with no floor, a fully-stacked basic dips under ~0.28s
 * (7+ swings/sec) and every blow loses its weight, the exact outcome the weightier-
 * combat pacing (ATTACK_CD_SCALE) exists to prevent. Clamp keeps the fastest
 * possible basic at ~3.3 swings/sec, so fire-rate rewards still feel good without
 * degenerating into a machine-gun. Non-basic abilities (mobility, heals, the big
 * A1/A2/A3 nukes) are unaffected.
 */
export const BASIC_CD_FLOOR = 0.3;

/**
 * A boss's passive regen is SUPPRESSED for this long after it takes any damage,
 * so a band that keeps up the pressure always out-DPSes the heal and the fight
 * can't drag; step away and the boss slowly knits itself back together. Also caps
 * the fraction of max HP a boss may regenerate per second so no boss out-heals
 * a committed party.
 */
export const BOSS_REGEN_LOCKOUT_S = 3.5;
export const BOSS_REGEN_MAX_FRAC = 0.006; // ≤ 0.6% max HP / s regardless of `regen`

/**
 * ACTIVE-heal damping (item 2): the fraction of a boss's deliberate healing —
 * burst self-heal (Regrow Bark), Life-Drain beams and the Vampiric affix — that
 * survives, scaled by run progression. `MIN` is the earliest/weakest floor (a
 * fresh band clearing a boss it picked too soon heals little, so a committed party
 * always out-DPSes it); damping lifts fully by `FULL_CLEARS` cleared encounters so
 * late fights keep their sustain. Passive regen is already lockout-gated, so this
 * only touches the un-gated burst/lifesteal paths that could reproduce the
 * "infinite fight". Never scales below MIN or above 1.
 */
export const BOSS_HEAL_SCALE_MIN = 0.35;
export const BOSS_HEAL_SCALE_FULL_CLEARS = 8;

/**
 * Boss temporary-invulnerability (item 5). A strong band in a harder/later fight
 * meets a brief, telegraphed immunity window at each of these descending HP
 * fractions — the first is guaranteed to fire before death, the second only for
 * the hardest fights. Each window lasts BOSS_INVULN_WINDOW_S, so total immunity is
 * hard-bounded (≤ 2 windows) and a DPS check always stays winnable.
 */
export const BOSS_INVULN_WINDOW_S = 1.6;
export const BOSS_INVULN_THRESHOLD_1 = 0.5;
export const BOSS_INVULN_THRESHOLD_2 = 0.25;
/** Band power ÷ tuned curve at/above which a fight counts as "hard" for the invuln gate. */
export const BOSS_INVULN_POWER_HARD = 1.2;

/** Class SKILL stacking cap: the same class/graft upgrade can be taken at most this many times. */
export const MAX_SKILL_STACKS = 5;

/**
 * item 9 — SLUGGISH (cast/wind-up slow) balance. A `castSlow` buff carries a
 * duration factor ≥ 1; the effective factor is the product of every source
 * (Hex + venom stack) but CLAMPED to CAST_SLOW_MAX so it can only ever stretch a
 * wind-up so far — a boss stays able to act and a Mage is never locked out of a
 * cast. A wind-up ticks down at dt / factor, so factor 1.4 ⇒ 40% longer.
 */
export const CAST_SLOW_MAX = 1.75;

/**
 * item 11 — forced movement vs ROOT/bind. A rooted target is normally immovable
 * (root/bind takes priority), but a forced-movement impulse of at least this many
 * units RIPS it free — a strong Bull Rush / Chain Pull overpowers an Entangle,
 * while a light gust does not. Keeps the two mechanics interacting rather than one
 * flatly negating the other.
 */
export const FORCE_OVERCOME_ROOT = 150;

// --- Arena ---
export const ARENA_W = 1800; // world units
export const ARENA_H = 1600;
export const ROOM_FRAME_W = 1600;
export const ROOM_FRAME_H = 1000;
export const MUSTER_DEPARTURE_MS = 2700;
export const ARENA_ENTRY_WALK_S = 0.9;
export const ARENA_ENTRY_READY_S = 0.7;
export const ARENA_ENTRY_REFRAME_S = 0.55;
export const ARENA_ENTRY_GREETING_S = 0.95;
export const ARENA_ENTRY_HOLD_S =
  ARENA_ENTRY_READY_S + ARENA_ENTRY_REFRAME_S + ARENA_ENTRY_GREETING_S;
export const DRAGON_COLLAPSE_S = 1.35;

export const PLAYER_SPAWN_Y = 780;
export const PLAYER_RADIUS = 16;

// --- Input / netcode ---
export const DEAD_ZONE = 0.15;
/**
 * Larger dead-zone for the AIM stick than for movement. Aim is normalized to a
 * full-strength unit vector regardless of magnitude, so a worn/drifting stick (or
 * an involuntary finger tremor on a touch stick) that leaks past the movement
 * dead-zone would otherwise snap the reticle to a noisy heading — the "aim
 * changes for no reason" bug. A deeper aim dead-zone rejects that idle noise.
 */
export const AIM_DEAD_ZONE = 0.28;
export const INTERP_DELAY_MS = 100;
export const INPUT_SEND_RATE = 30; // Hz (client -> host)

// --- Boss AI ---
export const BOSS_DECISION_MIN = 1.2; // s between ability decisions when idle
export const BOSS_RECOVER_TIME = 0.4; // s after an ability resolves

// --- Downed / revive ---
export const DOWNED_BLEEDOUT = 20; // s
export const REVIVE_RANGE = 60; // u
export const REVIVE_TIME = 3; // s continuous hold (a single reviver)
export const REVIVE_HP_FRAC = 0.4;
// Co-revive (item 10): when MORE than one ally revives the same downed hero at once,
// each ADDITIONAL reviver speeds the revive up — but with diminishing returns so it
// never stacks out of hand, and clamped to a hard minimum time so it can NEVER be
// instant. The k-th extra reviver adds REVIVE_COREVIVE_BONUS·FALLOFF^(k-1) to the
// revive rate; the effective time is floored at REVIVE_MIN_TIME (see coReviveSpeed).
// With these numbers: 1 reviver = 3.0s, 2 = ~1.67s, 3+ = 1.5s (the floor).
export const REVIVE_COREVIVE_BONUS = 0.8; // first extra reviver: +80% revive rate
export const REVIVE_COREVIVE_FALLOFF = 0.5; // each further reviver contributes half as much
export const REVIVE_MIN_TIME = 1.5; // s — hard floor, no matter how many revive at once

// --- Critical hits + backstab (item 5) ---
/** Base crit chance every hero carries before any Deadeye boons stack on top. */
export const CRIT_CHANCE_BASE = 0.05;
/** Outgoing-damage multiplier on a critical hit. */
export const CRIT_MULT_BASE = 1.5;
/** Deadeye boon: crit chance added per stack (generic upgrade, item 5). */
export const CRIT_CHANCE_PER_DEADEYE = 0.08;
/** Backstab: bonus damage multiplier for a MELEE hit from a target's rear arc. */
export const BACKSTAB_MULT = 1.4;
/** Total width (degrees) of the rear arc that counts as "behind" for a backstab. */
export const BACKSTAB_REAR_ARC_DEG = 120;

// --- Threat ---
export const THREAT_DECAY = 0.05; // fraction/s
export const HEAL_THREAT_FACTOR = 0.5; // heal * this * classThreatMult
export const TAUNT_THREAT_MARGIN = 100; // added on top of current max threat

// --- Ground zones ---
// The spec says zones tick "each sim tick"; a per-half-second tick keeps the
// listed per-tick numbers legible and fair (a full sim-tick cadence would be
// 20x and instantly lethal). Tunable.
export const ZONE_TICK_INTERVAL = 0.5; // s
// Purely visual: zones ease IN over their first `ZONE_FADE_IN` seconds and ease
// OUT over their last `ZONE_FADE_OUT` seconds so they clearly appear and then
// disappear after a while instead of popping in/out. The simulation still uses
// the zone's full duration for ticks/hit-tests; only the drawn opacity fades.
export const ZONE_FADE_IN = 0.2; // s
export const ZONE_FADE_OUT = 0.6; // s
// item 12 — a ranged/at-a-distance AoE ARMS before it lands: an indicator travels
// from the caster to the target over a brief window (distance ÷ speed, clamped),
// so players see it coming and where it will hit. A centered/self cast never arms.
export const ZONE_ARM_MARKER_SPEED = 950; // u/s the telegraph indicator flies
export const ZONE_ARM_MIN = 0.22; // s — the shortest arming window (close casts)
export const ZONE_ARM_MAX = 0.7; // s — the longest (a far cross-arena cast)

// --- Terrain (static per-run environmental hazards) ---
// Terrain patches are generated once at fight start from the run seed (so host
// and clients agree) and themed by the boss. They slow and/or damage players
// who stand in them. Damage ticks at this cadence (matches ground zones).
export const TERRAIN_TICK_INTERVAL = 0.5; // s
export const TERRAIN_MIN_PATCHES = 3;
/** Hard cap across every layout archetype (rivers/rings use many small blobs). */
export const TERRAIN_MAX_PATCHES = 9;
export const TERRAIN_MIN_RADIUS = 90; // world units
export const TERRAIN_MAX_RADIUS = 180;
/** Keep terrain away from the party's spawn strip and the boss's opening spot. */
export const TERRAIN_SPAWN_CLEARANCE = 220; // u around player spawn / boss center

// --- Obstacles (static per-run cover that blocks ranged attacks) ---
// Solid rubble/pillars generated once from the run seed. Projectiles crossing
// one are absorbed, so players can break line of sight and take cover. They do
// not block movement.
export const OBSTACLE_MIN_COUNT = 2;
export const OBSTACLE_MAX_COUNT = 4;
export const OBSTACLE_MIN_RADIUS = 40; // world units
export const OBSTACLE_MAX_RADIUS = 74;
/** Keep obstacles clear of the spawn strip and the boss's opening spot. */
export const OBSTACLE_SPAWN_CLEARANCE = 170; // u

// --- Gauntlet (sequence run) ---
// A "run" is a curated 5-boss sequence assembled by difficulty tier (see
// monsters.ts `buildRun`/`buildRunSlots`), continuing into Endless cycles after
// the fifth boss falls.

/** Bosses in a single run (a full run = this many bosses, then Victory/Endless). */
export const RUN_LENGTH = 5;

/**
 * Endless mode: after clearing a full run the party may press on into escalating
 * cycles. Each cycle multiplies boss HP and outgoing damage and applies an
 * elemental "type" to every boss (Frost Dragon, Dark Troll, …). Carried upgrades
 * and the accumulated score persist across cycles.
 */
export const ENDLESS_HP_PER_CYCLE = 0.35; // +35% boss HP per completed cycle
export const ENDLESS_DMG_PER_CYCLE = 0.18; // +18% boss damage per completed cycle

/**
 * Seconds the victory interstitial lingers before the next fight. It is no longer
 * an auto-advance timer — the run only proceeds once every player has marked
 * themselves ready for the next boss (mirrors the lobby ready-gate). Kept as the
 * cosmetic elapsed counter shown on the upgrade screen.
 */
export const GAUNTLET_INTERSTITIAL_S = 12;

// --- Match balance engine (adaptive difficulty; see content/balance.ts) ---
// Two signals bend each encounter's boss HP / damage scaling so a run FEELS
// steadily challenging: the band's smoothed KILL PACE across the fights so far
// (feedback — converges fight length toward a target), and the band's realized
// POWER at spawn measured against the growth curve the run is tuned for
// (feed-forward — answers over-stacked rewards one fight before pace could).
// Everything is hard-capped so the adaptation can never wall a struggling band
// or trivialize a boss, and it never touches any RNG stream — the boss set,
// affixes, terrain and reward offers stay purely seed-derived.
/** Target seconds to fell a lone boss (shares HARDCORE_TIME_BUDGET's anchor). */
export const BALANCE_TARGET_TTK = 75;
/** The TTK target stretches this much per EXTRA boss in a shared-arena pack. */
export const BALANCE_PACK_TTK_BONUS = 0.25;
/** Kill times are clamped up to this before pace math (a cheese kill isn't 20×). */
export const BALANCE_TTK_FLOOR = 10; // s
/** EMA weight of the newest encounter in the smoothed pace signal. */
export const BALANCE_PACE_ALPHA = 0.5;
/** A single encounter's pace sample is clamped into this band. */
export const BALANCE_PACE_SAMPLE_MIN = 0.55;
export const BALANCE_PACE_SAMPLE_MAX = 2.2;
/** A wipe records this fixed "struggling" pace sample (eases the retry). */
export const BALANCE_DEFEAT_PACE = 0.7;
/** Band-power growth per cleared encounter the run is TUNED for (~1 generic +
 *  1 class boon per hero); only deviation from this curve is compensated, so
 *  ordinary progression keeps feeling rewarding. */
export const BALANCE_EXPECTED_GROWTH = 0.09;
/** Power deviation (band power ÷ expected curve) is clamped into this band. */
export const BALANCE_POWER_EXCESS_MIN = 0.5;
export const BALANCE_POWER_EXCESS_MAX = 3;
/** Compensation exponents: firm on over-stacked power, gentle slack under it. */
export const BALANCE_POWER_COMP_UP = 0.8;
export const BALANCE_POWER_COMP_DOWN = 0.35;
/** Fraction (as an exponent) of the power compensation applied to boss DAMAGE —
 *  extra damage punishes harder than extra HP, so it moves half as far. */
export const BALANCE_POWER_DMG_FRAC = 0.5;
/** Pace response exponents (HP soaks most of the adjustment, damage less). */
export const BALANCE_PACE_HP_EXP = 0.6;
export const BALANCE_PACE_DMG_EXP = 0.3;
/** Hard caps on the final adjustment — the run can drift, never run away. */
export const BALANCE_HP_MIN = 0.8;
export const BALANCE_HP_MAX = 1.75;
export const BALANCE_DMG_MIN = 0.85;
export const BALANCE_DMG_MAX = 1.4;
/** Hero-power blend weights (exponents; offense dominates kill pace). */
export const BALANCE_W_OFFENSE = 0.6;
export const BALANCE_W_DURABILITY = 0.3;
export const BALANCE_W_MOBILITY = 0.1;
/** Seconds of regen/heal output valued as effective HP in the durability score. */
export const BALANCE_SUSTAIN_HORIZON_S = 10;
/** Ground-zone damage/heal is discounted (targets don't stand in zones all day). */
export const BALANCE_ZONE_COMMIT = 0.5;
/** Floor on an ability's estimated use cycle (cd + cast), for rate math. */
export const BALANCE_MIN_CYCLE_S = 0.25;
/** Flat multiplicative power bonus per EXTRA owned class (multiclass flexibility). */
export const BALANCE_EXTRA_CLASS_BONUS = 0.1;

// --- Player score (participation, accumulates across a run / endless) ---
export const SCORE_HEAL_FACTOR = 1.0; // effective healing counts 1:1 with damage
export const SCORE_PER_REVIVE = 250; // each revive
export const SCORE_PER_DEATH = 60; // subtracted per death (never below 0 overall)
export const SCORE_BOSS_CLEAR = 500; // flat bonus banked when a boss falls

// --- Ranged attacks: hard travel cap so no shot laps the torus forever ---
/**
 * Default maximum distance (world units) a ranged projectile may travel before it
 * fizzles, independent of its lifetime. Kept below a full arena lap so a shot can
 * never wrap all the way around the torus and strike the caster from behind.
 * Individual abilities may specify a shorter `range`.
 */
export const PROJECTILE_MAX_RANGE = 820;

// --- Pause / resume ---
/** Countdown (seconds) shown to everyone before the shared sim resumes. */
export const RESUME_COUNTDOWN_S = 3;

// --- Bots (host-simulated AI party members) ---
export const BOT_NAME_PREFIX = 'Bot';
/** Ranged bots try to hold roughly this distance from the boss. */
export const BOT_RANGED_STANDOFF = 340; // u
/** Melee (knight) bots close to within this distance of the boss. */
export const BOT_MELEE_RANGE = 120; // u
/** A bot reacts to a downed ally within this distance to res them. */
export const BOT_REVIVE_RANGE = 340; // u

// --- Attack-pattern fairness governor (see world/grammar.ts) ---
// A twitch fight must stay dodgeable: a boss won't START a big telegraphed attack
// aimed at a spot another hostile telegraph (a twin's cast, a corruption strike)
// is already threatening within this gap — unless it is ENRAGED, when composing
// telegraphs into a wall is a deliberate pressure beat. Inert for a lone boss.
export const FAIR_TELEGRAPH_GAP = 175; // world units between overlapping impacts

// --- Stalemate breaker ---
export const SOFT_ENRAGE_TIME = 300; // s — after this, escalating boss damage
export const SOFT_ENRAGE_RAMP = 0.05; // +5%/s boss outgoing damage past the threshold

// --- Stun diminishing returns (applies to players, bosses AND adds) ---
// Chain-stunning the same target gets weaker each time, but the falloff is
// MAGNITUDE-RELATIVE, not a raw count. Each landed stun banks its requested
// seconds onto the target's rolling stun-`load`; an incoming stun keeps only
// STUN_DR_FACTOR raised to `load / seconds` — i.e. the load already banked
// measured in units of THIS stun's own duration. So a stream of short, frequent
// stuns (a cheap basic-attack freeze rider) banks little load and barely dents a
// rare, long stun (Deep Freeze), which divides that small load by its big
// duration and lands almost full — while repeats of the SAME duration still keep
// only 50% of the last (load/seconds === the chain length), so nothing changes
// for a uniform chain. Once the effective duration would drop below STUN_DR_FLOOR
// the stun is fully resisted (a `stunResist` event fires so the resist is
// readable). The load resets after STUN_DR_WINDOW seconds without any new stun
// landing. Keeps Daze/Shield Bash/Deep Freeze strong openers, stops a frequent
// weak stun from starving a strong one, and never lets a rotation lock a target.
export const STUN_DR_FACTOR = 0.5; // a same-duration chained stun keeps 50% of the last
export const STUN_DR_WINDOW = 14; // s without stuns before the falloff resets
export const STUN_DR_FLOOR = 0.2; // s — anything shorter is resisted outright

// --- Twin (shared-arena) boss encounters ---
// A twin encounter splits the danger budget: each boss spawns with a fraction
// of its solo HP and deals a fraction of its solo damage, so two-at-once stays
// chaotic but survivable.
export const TWIN_HP_FRAC = 0.62;
export const TWIN_DMG_FRAC = 0.8;
/**
 * Multi-boss packs are eased against PARTY PROGRESSION (item 10). The party grows
 * a boss's worth of upgrades per slot, so a pack that lands early in a run — when
 * the band is barely kitted — hits at this fraction of its damage, ramping to full
 * (1.0) by the run's end. Endless cycles (a fully-built party) always pay full.
 */
export const PACK_EARLY_DMG_EASE = 0.78;
/** Chance a mid-run slot rolls a MULTI-boss encounter (scales up in endless). */
export const TWIN_BASE_CHANCE = 0.38;
export const TWIN_CHANCE_PER_CYCLE = 0.14;
export const TWIN_CHANCE_MAX = 0.75;
/**
 * Once a slot has rolled into a multi-boss fight, each EXTRA co-boss beyond the
 * second is added with this probability (so triplets — and, rarely, quads —
 * become possible), tapering by TWIN_EXTRA_FALLOFF per additional boss and rising
 * with the endless cycle. Capped at TWIN_MAX_BOSSES total. Each boss in an N-pack
 * is weakened further (see spawnBosses) so a swarm stays chaotic, not lethal.
 */
export const TWIN_EXTRA_CHANCE = 0.3;
export const TWIN_EXTRA_FALLOFF = 0.45; // each further boss is much less likely
export const TWIN_EXTRA_PER_CYCLE = 0.06;
export const TWIN_MAX_BOSSES = 4;

// --- Boss-vs-boss synergy (twin / N-boss packs; see world.updateBossSynergy) ---
// While two or more bosses share the arena they stop ignoring each other: on a
// seeded cadence the healthiest boss forms a telegraphed BOND to a wounded
// partner and, if BOTH survive the wind-up, empowers (harder hits) or wards
// (tankier) it. The bond only resolves while both are alive, so killing the
// caster mid wind-up cancels the pulse — a duo becomes more than two solos, but
// it stays readable and interruptible. Host-authoritative + seeded; composes
// with affixes (distinct buff sources). Inert for a lone boss.
export const SYNERGY_FIRST_DELAY = 7; // s before the first pack bond can form
export const SYNERGY_INTERVAL = 10; // s between bond pulses
export const SYNERGY_WINDUP = 1.6; // s telegraphed, interruptible wind-up
export const SYNERGY_BUFF_DURATION = 6; // s the granted bond buff lasts
export const SYNERGY_EMPOWER_MULT = 1.35; // partner's outgoing-damage mult while bonded
export const SYNERGY_WARD_MULT = 0.6; // partner's incoming-damage mult while bonded

// --- Terrain surge (abyss void + Kraken tide; see world.updateTerrainSurge) ---
// The signature hazards stop being pure damage-over-time and become positioning
// threats. On a seeded cadence a surge telegraphs (a filling ring the band can
// flee) then PULLS every hero still inside toward the hazard's heart. The abyss
// has a bottomless CORE — a hero dragged into it plunges to an environmental
// death (Furi/Hades pit); the tide only hauls you deeper into the drowning water.
export const TERRAIN_ABYSS_CORE_FRAC = 0.5; // lethal core radius as a frac of the patch
export const TERRAIN_SURGE_INTERVAL = 7.5; // s between surges
export const TERRAIN_SURGE_FUSE = 1.5; // s telegraphed wind-up before the pull
export const ABYSS_SURGE_PULL = 210; // u a caught hero is dragged toward the core
export const ABYSS_SURGE_DAMAGE = 10; // surge contact damage (scaled), on top of the pull
export const ABYSS_PLUNGE_DAMAGE = 100000; // effectively lethal — a plunge into the void
export const TIDE_SURGE_PULL = 150; // u the tide hauls a hero deeper (never lethal)
export const TIDE_SURGE_DAMAGE = 9; // extra drowning damage from a tide surge
// The vampire's blood-mire and the demon's brimstone fissures surge too (item 28
// follow-up): a telegraphed, non-lethal drag toward the hazard's heart, so more
// marquee bosses fight on ground that threatens position, not just chip damage.
export const BLOODMIRE_SURGE_PULL = 140; // u the mire drags a hero toward the pool
export const BLOODMIRE_SURGE_DAMAGE = 10; // extra exsanguination damage on a surge
export const BRIMSTONE_SURGE_PULL = 160; // u the fissure sucks a hero toward the vent
export const BRIMSTONE_SURGE_DAMAGE = 12; // extra scorch damage on a surge

// --- Boss affixes (rolled at fight-gen; see content/affixes.ts + world.ts) ---
// Each affix bends the same boss into a different fight. All numbers are starting
// balance points. Cadence timers accumulate in `boss.affixTimers`.
/** Vampiric: boss heals this fraction of the damage its attacks deal to players. */
export const AFFIX_VAMPIRIC_FRAC = 0.35;
/** Frenzied: attacks up to this much faster, ramping in as HP falls below half. */
export const AFFIX_FRENZY_MAX_CDR = 0.45; // 0.45 => cooldowns as low as 55%
/** Splitting: seconds between the bonus add waves it calls on top of its kit. */
export const AFFIX_SPLIT_INTERVAL = 11;
/** Volatile: a lingering pool dropped at each telegraphed impact. */
export const AFFIX_VOLATILE_IMPACT_MULT = 1.08;
export const AFFIX_VOLATILE_ARM_TIME = 0.75;
export const AFFIX_VOLATILE_ZONE_DURATION = 5;
export const AFFIX_VOLATILE_TICK = 11; // per-0.5s tick damage inside the pool
export const AFFIX_VOLATILE_RADIUS = 95;
/** Molten: a short-lived burning patch trailed as the boss walks. */
export const AFFIX_MOLTEN_INTERVAL = 0.85; // s between trail drops
export const AFFIX_MOLTEN_ARM_TIME = 0.3;
export const AFFIX_MOLTEN_ZONE_DURATION = 4;
export const AFFIX_MOLTEN_TICK = 9;
export const AFFIX_MOLTEN_RADIUS = 100;
/** Warding: a periodic damage-absorbing ward (a damage-taken buff). */
export const AFFIX_WARD_INTERVAL = 12; // s between wards
export const AFFIX_WARD_DEF_MULT = 0.55; // incoming-damage mult while warded
export const AFFIX_WARD_DURATION = 4;
/** Accelerating: move speed ramps the longer the fight drags on. */
export const AFFIX_ACCEL_RAMP = 0.012; // +1.2%/s of base move speed
export const AFFIX_ACCEL_MAX = 1.6; // capped at +60%
/** Overcharged: telegraph + hit radius/range swell by this factor. */
export const AFFIX_OVERCHARGE_SCALE = 1.4;
/** Barbed: a retaliation pulse whose damage scales with recently-soaked damage. */
export const AFFIX_BARBED_INTERVAL = 3; // s between thorn pulses
export const AFFIX_BARBED_RADIUS = 210;
export const AFFIX_BARBED_FRAC = 0.5; // pulse dmg = this × recent damage soaked
export const AFFIX_BARBED_MAX = 55; // cap per pulse (before scaling)
export const AFFIX_BARBED_MEMORY = 2; // s half-life-ish window for "recent" damage
/** Teleporting: a synthetic blink granted even to bosses that can't normally. */
export const AFFIX_TELEPORT_CD = 4.5; // internal cooldown (s)
export const AFFIX_TELEPORT_RANGE = 300;
export const AFFIX_TELEPORT_THREATEN = 130; // blink when a hero is this close
export const AFFIX_TELEPORT_CD_MULT = 0.6; // shortens an existing blinker's cd too

// --- Mid-fight corruption events (see world/corruption.ts) ---
// Seeded beats that fire during a fight to keep a familiar boss unpredictable.
// Normal hosted fights enable these with `corruption: true`.
/** Grace period (s) before the first corruption beat can fire. */
export const CORRUPTION_FIRST_DELAY = 22;
/** Baseline seconds between beats (randomised ±CORRUPTION_INTERVAL_JITTER). */
export const CORRUPTION_INTERVAL = 26;
export const CORRUPTION_INTERVAL_JITTER = 8;
/** Each endless cycle shortens the gap between beats by this fraction (capped). */
export const CORRUPTION_CYCLE_SPEEDUP = 0.12;
export const CORRUPTION_MIN_INTERVAL = 12; // s — the fastest the cadence gets
/** Telegraph-rain: strike count + per-strike geometry / fuse / damage. */
export const CORRUPTION_RAIN_COUNT = 10;
export const CORRUPTION_RAIN_RADIUS = 105;
export const CORRUPTION_RAIN_FUSE = 1.5;
export const CORRUPTION_RAIN_DAMAGE = 34;
/** Vent eruption: erupting hazard count + lingering pool profile. */
export const CORRUPTION_VENT_COUNT = 6;
export const CORRUPTION_VENT_FUSE = 1.7;
export const CORRUPTION_VENT_DAMAGE = 26;
export const CORRUPTION_VENT_POOL_DURATION = 8.5;
export const CORRUPTION_VENT_HOT_DURATION = 4;
export const VENT_OVERFLOW_SCALE = 1.4;
export const RIFT_WAKE_SCALE = 1.45;
export const CORRUPTION_VENT_POOL_TICK = 12;
/** Collapsing arena: ring radius, strike count and fuse. */
export const CORRUPTION_COLLAPSE_COUNT = 8;
export const CORRUPTION_COLLAPSE_FUSE = 2.2;
export const CORRUPTION_COLLAPSE_DAMAGE = 40;
/** Enrage surge: temporary boss empower window. */
export const CORRUPTION_SURGE_DURATION = 9;
export const CORRUPTION_SURGE_WINDUP = 1.4;
export const VENT_CRUST_TRANSITION = 1.45;
export const CORRUPTION_SURGE_DMG_MULT = 1.4;
export const CORRUPTION_SURGE_MOVE_MULT = 1.25;
/** Healing rift: the benevolent beat — a player-side heal pool. */
export const CORRUPTION_RIFT_RADIUS = 120;
export const CORRUPTION_RIFT_DURATION = 8;
export const CORRUPTION_RIFT_TICK_HEAL = 22;
/** Add swarm: how many extra minions boil up (before player-count scaling). */
export const CORRUPTION_SWARM_COUNT = 3;
export const SWARM_EMERGENCE_TIME = 0.32;

// --- Hardcore mode (item 11) ---
// A deadlier run for aggressive players. There's an EXPECTED kill time per boss;
// corruption beats already come more often, and ACCELERATE the longer a fight
// drags past that budget, so a party that can't close the kill drowns in beats.
// That death spiral is the WARNING; a hard kill-DEADLINE is the wall — let the
// clock run out with a boss still standing and the band wipes to defeat.
// Revives are limited per fight and a wipe has no free retry (the run ends).
/** Baseline corruption cadence multiplier in hardcore (< 1 = more frequent). */
export const HARDCORE_CORRUPTION_MULT = 0.55;
/** Expected seconds to fell a boss; beats accelerate once the fight runs longer. */
export const HARDCORE_TIME_BUDGET = 75;
/** Seconds-over-budget that halves the gap between beats (the death spiral). */
export const HARDCORE_RAMP_TAU = 45;
/** Floor on the beat interval in hardcore, so it stays dodgeable, never instant. */
export const HARDCORE_MIN_INTERVAL = 3.5;
/** Revives a hardcore band gets per fight before a downed hero is lost for good. */
export const HARDCORE_REVIVES_PER_FIGHT = 2;
// Hard kill-DEADLINE. Multiples of the expected-kill budget above: a lone boss
// must fall within HARDCORE_DEADLINE_MULT × budget, and a shared-arena pack earns
// HARDCORE_DEADLINE_PACK_BONUS × budget for each EXTRA boss (more health bars to
// chew through). The budget is a flat time (party DPS already scales with the
// boss-HP knobs — player count, tier, endless cycle), so the deadline stays flat
// too rather than double-counting HP. Single boss ⇒ 75·2.4 = 180 s; twin ⇒ 225 s.
export const HARDCORE_DEADLINE_MULT = 2.4;
export const HARDCORE_DEADLINE_PACK_BONUS = 0.6;
/** Seconds-remaining under which the HUD countdown flips to its urgent (red) state. */
export const HARDCORE_DEADLINE_WARN = 30;
/**
 * The deadline is no longer a ticking visual timer (item 24): instead the band
 * gets escalating spoken-banner warnings at these seconds-remaining marks.
 */
export const HARDCORE_DEADLINE_WARN_TIMES = [30, 15, 5];
// When the clock runs out (item 21/27) the boss doesn't instant-wipe the band —
// a bottomless CHASM opens and closes in a shrinking ring around them, and
// corruption redoubles, so everyone is swallowed within a few desperate seconds.
/** Starting safe-circle radius (u) when the chasm opens around the party. */
export const DEADLINE_CHASM_START = 560;
/** How fast the safe circle closes inward (u/s). */
export const DEADLINE_CHASM_CLOSE_RATE = 95;
/** Safe radius (u) at which the band is fully swallowed (everyone left dies). */
export const DEADLINE_CHASM_MIN = 54;
/** Damage/s dealt to a hero standing OUTSIDE the safe circle, as a fraction of max HP. */
export const DEADLINE_CHASM_DPS_FRAC = 0.6;
/** Seconds between the chasm's telegraphed edge pulses (the closing ring of strikes). */
export const DEADLINE_CHASM_PULSE = 1.6;
/** Strikes spread around the ring each pulse (telegraphs the closing edge for clients). */
export const DEADLINE_CHASM_RING_COUNT = 12;
/** Maximum wait for the next Corruption beat when the chasm opens. */
export const DEADLINE_CORRUPTION_INTERVAL = 4;

// --- Adds (skeletons) ---
export const ADD_HP = 60;
export const ADD_MOVE_SPEED = 160;
export const ADD_RADIUS = 12;
export const ADD_DAMAGE = 10;
export const ADD_ATTACK_CD = 1.0; // s
export const ADD_ATTACK_RANGE = 26; // u reach beyond radii

// --- Physics ---
export const SEPARATION_ITERATIONS = 2;

// item 2 — forced movement (knockback / pull / grab) travels over a few ticks as an
// authoritative slide instead of an instant pos write, so a push reads as a push and
// not a teleport. Because the authoritative `pos` advances each tick (world.stepShoves),
// the slide replicates + interpolates to peers through the normal snapshot pipeline —
// heroes, bosses AND adds all slide identically with no client-side work. The travel
// SPEED sets how long a given distance takes; a 90–240u shove resolves over ~0.14–0.34s
// (≈3–7 ticks at 20Hz), clamped so a tiny nudge still eases and a big fling doesn't
// crawl. Magnitudes/endpoints are unchanged — only the instantaneous jump becomes travel.
export const SHOVE_SPEED = 850; // world units / s
export const SHOVE_MIN_TIME = 0.12; // s — floor (a short shove still eases in)
export const SHOVE_MAX_TIME = 0.34; // s — ceiling (a huge fling doesn't crawl)
/** Below this a shove isn't worth animating — it snaps instantly (imperceptible). */
export const SHOVE_MIN = 24; // world units

// --- Class colors (PixiJS hex) ---
export const CLASS_COLORS: Record<string, number> = {
  knight: 0x4a90d9, // steel blue
  ranger: 0x4caf50, // green
  mage: 0x9c5cf0, // violet
  cleric: 0xf2c14e, // gold
  barbarian: 0xd9713e, // burnt orange
  rogue: 0x8a8f98, // slate grey
  paladin: 0xe8d36a, // radiant gold-white
  druid: 0x5bbf7a, // moss green
  bard: 0xe083c8, // orchid
  monk: 0x2fb8a6, // teal
  sorcerer: 0xff7043, // deep orange
  warlock: 0x6d3fa0, // indigo-violet
};

// --- Player-count scaling coefficients (see scaling.ts) ---
export const SCALE_HP_PER_PLAYER = 0.75;
export const SCALE_DMG_PER_PLAYER = 0.12;
// item 67: this scales the regen of EVERY regenerating boss (troll, zombie,
// mudGolem, treant, kraken, dummy) — not just the troll it was first named for.
export const SCALE_REGEN_PER_PLAYER = 0.5;

export const MAX_PLAYERS = 4;
