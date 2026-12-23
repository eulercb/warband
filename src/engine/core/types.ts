import type { CurseStyle } from './curses';
/**
 * Warband — shared engine types.
 *
 * PURE TypeScript. No React, no DOM, no external libraries.
 * These types are the single source of truth for game data shapes and are
 * imported by the engine, the networking protocol, the renderer and the UI.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number;
  y: number;
}

export type EntityId = number;

export type ClassId =
  | 'knight'
  | 'ranger'
  | 'mage'
  | 'cleric'
  | 'barbarian'
  | 'rogue'
  | 'paladin'
  | 'druid'
  // Expansion — the remaining DnD base classes.
  | 'bard'
  | 'monk'
  | 'sorcerer'
  | 'warlock';

export type MonsterId =
  // Originals
  | 'dragon'
  | 'troll'
  | 'lich'
  // Practice target (menu playground only; hidden from run pools)
  | 'dummy'
  // Easy tier
  | 'goblin'
  | 'spider'
  | 'bandit'
  | 'kobold'
  | 'direwolf'
  | 'animatedArmor'
  | 'harpy'
  | 'gnoll'
  | 'mudGolem'
  | 'zombie'
  // Medium tier
  | 'orc'
  | 'manticore'
  | 'wraith'
  | 'basilisk'
  | 'owlbear'
  | 'cyclops'
  | 'gargoyle'
  | 'ettin'
  | 'wisp'
  | 'minotaur'
  // Hard tier
  | 'beholder'
  | 'vampire'
  | 'frostGiant'
  | 'mindflayer'
  | 'deathknight'
  | 'demon'
  | 'treant'
  | 'kraken'
  | 'archlich'
  | 'fae';

export type AbilitySlot = 'basic' | 'a1' | 'a2' | 'a3';

/** The two extra ability slots a hero unlocks from a subclass (item 13). */
export type SubSlot = 'sub1' | 'sub2';

/** Any slot an ability can be cast from — the base kit plus subclass slots. */
export type ExtSlot = AbilitySlot | SubSlot;

/** Coarse difficulty tier used to assemble a run (see monsters.ts `buildRun`). */
export type BossTier = 'easy' | 'medium' | 'hard';

/** Silhouette archetype the renderer draws for a boss (see entityView.drawBoss). */
export type BossBodyShape =
  | 'star'
  | 'blob'
  | 'diamond'
  | 'beast'
  | 'humanoid'
  | 'construct'
  | 'orb'
  | 'insect'
  | 'serpent'
  | 'tree';

export type PlayerState = 'alive' | 'downed' | 'dead';
export type BossPhase = 'normal' | 'enraged';
export type Side = 'player' | 'boss';

/**
 * Boss AFFIXES — modifiers rolled onto a boss at fight-gen (see content/affixes.ts).
 * Each one bends the SAME boss into a different fight (Diablo/PoE map-mod style):
 * a Vampiric Dragon sustains through your burst, a Splitting one buries you in
 * adds, a Volatile one salts the floor with pools. They compose — a boss can
 * carry several at once. Behaviour is host-authoritative (world.ts); the ids
 * ride to clients on `BossView.affixes` purely to drive the aura + HUD chips.
 */
export type AffixId =
  | 'vampiric' // heals for a fraction of the damage its attacks deal
  | 'frenzied' // attacks faster and faster as its health falls
  | 'splitting' // periodically calls a fresh wave of adds, on top of its kit
  | 'volatile' // its telegraphed impacts leave a lingering damage pool
  | 'molten' // trails burning ground wherever it walks
  | 'warding' // periodically raises a damage-absorbing ward
  | 'accelerating' // grows faster the longer the fight drags on
  | 'teleporting' // blinks away from anyone who crowds it (even non-casters)
  | 'overcharged' // its telegraphs — and the hits — swell larger
  | 'barbed'; // retaliates with a thorn burst scaled by the damage it soaks

/**
 * Mid-fight CORRUPTION events — seeded random beats that fire during a fight to
 * keep even a familiar boss unpredictable (Hades encounters / RoR2 void seeds).
 * Some punish (rain, vents), some reward (a healing rift), one just herds you
 * (collapsing arena). Host-scheduled; announced to everyone via a `corruption`
 * GameEvent. See world/corruption.ts.
 */
export type CorruptionKind =
  | 'enrageSurge' // every boss briefly roars: +damage, +speed for a few seconds
  | 'telegraphRain' // a scatter of delayed circle strikes rains across the arena
  | 'healingRift' // a benevolent rift blooms — stand in it to be healed
  | 'addSwarm' // a seeded wave of adds boils up around the arena's edges
  | 'ventEruption' // hazard vents erupt, leaving lingering pools (dynamic terrain)
  | 'collapsingArena'; // a ring of strikes closes in, herding the band to the centre

// ---------------------------------------------------------------------------
// Buffs / debuffs
// ---------------------------------------------------------------------------

/**
 * A timed modifier. `mult` is interpreted per kind:
 *  - damageDealt: multiplies outgoing damage
 *  - damageTaken: multiplies incoming damage (values < 1 = mitigation)
 *  - moveSpeed:   multiplies movement speed
 *  - stun / invuln: `mult` unused; presence for the duration is what matters
 */
/** Prepared close-range burst; copied skills remain useful without Moon Aspect. */
export interface CloseBurst {
  damage: number;
  radius: number;
  range: number;
  duration: number;
  slowMult: number;
  slowDuration: number;
}

export type BuffKind =
  | 'damageDealt'
  | 'damageTaken'
  | 'moveSpeed'
  /** Rooted (item 9): immobilised in place — base movement AND blink / charge /
   * teleport abilities (incl. the Teleporting affix) are disabled while it holds.
   * `mult` is unused (presence is what matters); the entity can still turn + cast. */
  | 'root'
  | 'stun'
  | 'invuln'
  /** Silenced (item 28): all abilities except the basic attack are disabled. */
  | 'silence'
  /**
   * item 7 — FLIGHT (timed): the entity is airborne for the buff's duration.
   * `mult` is unused (presence is what matters). A flyer ignores GROUND effects —
   * ground hazards + non-airborne ground zones pass under it (world) — but direct
   * attacks still connect. Complements the static `MonsterDef.flying` (constant
   * flyers); a player only ever flies via this buff (Sorcerer Dragon Wings, forged
   * skills). Surfaced by the 🕊️ glyph + a hover/shadow in the render. */
  | 'flight'
  /**
   * item 9 — SLUGGISH: stretches the target's wind-up / cast time. `mult` is a
   * DURATION factor ≥ 1 (1.4 = wind-ups take 40% longer); it slows the countdown
   * of a player's cast bar AND a boss's telegraphed wind-up, so a curse/venom can
   * buy the band reaction time without paralysing the target. Never affects a
   * boss's active channel (that would prolong a beam) — wind-up only. Stacked
   * factors are capped (combat.castTimeFactor) so it can't lock a caster out. */
  | 'castSlow'
  | 'mirrorImages' // mult is remaining images; each softens one direct hit by 60%
  | 'frontGuard' // mult is remaining directional blocks
  | 'steadfast' // rejects new root/stun and forced movement
  | 'guard' // one guarded hit may prepare a counter
  | 'counter' // one stronger connecting melee hit
  | 'auraBulwark'
  | 'covenantCounter'
  | 'armamentLeech'
  | 'oathStrike'
  | 'auraStrike'
  | 'auraRenewal'
  | 'absorption' // mult is remaining temporary protection HP
  | 'bloodRage' // leech direct damage while paying a nonlethal life cost
  | 'wolfHunt' // walking replaces melee momentum generation
  | 'rageRhythm' // melee hits may generate bounded momentum
  | 'momentum' // up to three finisher stacks; mult = count
  | 'momentumBeat' // hidden 0.4s anti-multi-target stack gate
  | 'flow' // next marked special is instant and wider/longer
  | 'harmony' // effective healing verse, readied for a Bard chorus
  | 'discord' // disruptive special verse, readied for a Bard chorus
  | 'rallyingBeat' // next special starts a shorter recharge
  | 'rallyPassage' // pass through hostile bodies after entering a Valor rally
  | 'forethoughtRecovery' // shared quiet interval after a boss read
  | 'thoughtBreakRecovery' // global boss recovery from committed-action cancellation
  | 'spellSurge' // one enhanced special spell
  | 'moonRest' // public remaining recovery before another Moon transformation
  | 'moonForm' // temporary Moon bear shape; abilities and health remain intact
  | 'packBond' // next successful spirit bite shields the dedicated heal recipient
  | 'rampage' // Berserker: next basic cast; mult = Momentum spent
  | 'wildWeave' // next positive direct hit recycles the recorded preparation utility
  | 'fortune' // deterministic next-hit luck, payload host-only
  | 'luckExposure' // owner-only later-cast vulnerability
  | 'rescueStrike' // next connecting direct hit, granted by a successful rescue
  | 'radiantCharge' // Light: next direct hit empowered and slows wind-ups
  | 'refrainEcho' // legacy snapshots only
  | 'secretReady'
  | 'secretMark'
  | 'nightmare'
  | 'beguiling'
  | 'whisperRefrain' // accepted stationary departure afterimage
  | 'grandOpening' // owner-only next direct-hit vulnerability; host cast token prevents self-consumption
  | 'grandCadence' // legacy snapshot compatibility; no current producer
  | 'spellblade' // one empowered melee hit from Arcane Trickster
  | 'precision' // one prepared critical strike; mult unused
  | 'curse' // owner-only vulnerability; source = curse:<owner>[:<style>:<zone>], mult = factor
  | 'evocation' // next nonbasic damaging spell gets damage and cast-speed payoff
  | 'challengeReady' // next successful melee cast readies a counter
  | 'venomReady' // prepared single-target poison
  | 'venom' // target-bound poison; owner and tick state remain host-only
  | 'brambleReady' // next positive nearby direct hit or Moon claw releases a burst
  | 'parryReady' // one incoming damage reduction, consumed on contact
  | 'rebuke'; // one counterburst; mult = damage, payload host-only

export type AbsorptionVisual =
  | 'scaleArmor'
  | 'arcaneShield'
  | 'arcaneWard'
  | 'transferBarrier'
  | 'natureBarrier'
  | 'lifeBarrier'
  | 'lightBarrier'
  | 'bulwarkCall'
  | 'fiendBarrier'
  | 'soulBastion'
  | 'bearReserve'
  | 'spiritReserve'
  | 'spiritShelter'
  | 'shelteredCrossing'
  | 'wholeInSpirit'
  | 'bardShelter';

export type BardSupportArt =
  | 'inspiration'
  | 'chorus'
  | 'shelter'
  | 'healingWord'
  | 'rebirth'
  | 'rallyBeat'
  | 'rally'
  | 'hymn'
  | 'bolster'
  | 'refrain'
  | 'refrainRelay'
  | 'whisperEcho';

export type TotemSpirit = 'totemBear' | 'totemWolf' | 'totemMend';
export type RogueBuffArt =
  'rogueCunning' | 'rogueSleightSpeed' | 'rogueWeb' | 'rogueSmokeSpeed' | 'rogueWebSpeed';

export interface Buff {
  duration?: number;
  rogueVisual?: RogueBuffArt;
  /** Keeps independent damage contributions separate while refreshing the same origin. */
  damageOrigin?: string;
  draconicFlight?: boolean;
  absorptionVisual?: AbsorptionVisual;
  natureWard?: boolean;
  blessingVisual?: 'darkBlessing' | 'eternalPact';
  rageVisual?: 'barbarianRage' | 'undyingRage' | 'berserkerFrenzy';
  galeVisual?: 'galeSpeed' | 'galeWard';
  parryCounter?: number;
  monkVisual?:
    | 'shadowPrecision'
    | 'shadowCounter'
    | 'shadowRhythm'
    | 'flowguard'
    | 'crossingWard'
    | 'shadowGuard';
  totemSpirit?: TotemSpirit;
  frontGuardArt?:
    | 'propheticWard'
    | 'lightFlareguard'
    | 'lifeVigil'
    | 'crossingWard'
    | 'flowguard'
    | 'shadowGuard'
    | 'knightWall'
    | 'rogueSpellShield'
    | 'rogueSleight'
    | 'totemGuard';
  kind: BuffKind;
  mult: number;
  remaining: number; // seconds
  /** Source label, used for de-duping refreshable buffs (e.g. 'shieldWall'). */
  source: string;
  /** Host-only extension already spent from this Flow preparation. */
  flowExtended?: number;
  /** Host-only originating cast token for one-hit grand exposure. */
  openingCast?: DirectCastToken;
  weaveSlot?: ExtSlot;
  fortune?: {
    castSlowMult: number;
    damageMult: number;
    debuffDuration: number;
    markBonus?: number;
  };
  retaliation?: {
    radius: number;
    lifesteal: number;
    curseBonus?: number;
    direct?: boolean;
    sculpted?: boolean;
    molten?: boolean;
    bard?: boolean;
    infernal?: 'hellishRetort' | 'infernalRetort';
    invuln?: number;
  };
  closeBurst?: CloseBurst & { nature?: boolean; valor?: boolean };
  whisperRefrainState?: {
    anchor: Vec2;
    radius: number;
    fraction: number;
    slot: ExtSlot;
    /** Host-only identity tokens: late interleaved projectiles cannot spend twice. */
    usedCasts: { spent: boolean }[];
  };
  blockCounter?: number;
  projectedGuard?: { reach: number; halfWidth: number };
  projectedGuardClass?: ClassId;
  coating?: { damage: number; duration: number };
  venom?: { ownerId: number; accum: number; ticks: number; field?: boolean };
}

/**
 * item 2 — an in-progress forced-move slide shared by players, bosses and adds. A
 * knockback / pull / grab sets this instead of writing `pos` instantly, and the sim
 * advances `pos` along `(vx, vy)` each tick until `remaining` hits 0, landing exactly
 * at the same endpoint the old instant write produced. Host-authoritative + never
 * serialized — peers see the slide through the ordinary snapshot + interpolation path.
 */
export interface Shove {
  /** Slide velocity (world units / second). */
  vx: number;
  vy: number;
  /** Seconds of travel left before the shove lands and clears. */
  remaining: number;
}

/**
 * Stun diminishing-returns bookkeeping, shared by players, bosses and adds.
 * The falloff is magnitude-relative: each landed stun banks its requested seconds
 * onto `load`, and an incoming stun keeps only STUN_DR_FACTOR^(load/seconds) — so a
 * rare long stun shrugs off the small load banked by frequent short ones, while a
 * same-duration chain still halves each time. Past the floor the target is briefly
 * immune. The load resets once no stun has landed for STUN_DR_WINDOW seconds. See
 * combat.applyStun.
 */
export interface StunDr {
  /** Recent stun-seconds banked on this target (drives the magnitude-relative falloff). */
  load: number;
  /** Seconds left before the falloff resets (refreshed on every LANDED stun). */
  window: number;
  /** A "RESIST" cue already fired this window (dedupes rider-spam floaters). */
  announced?: boolean;
}

/**
 * Wire/render projection of a buff. `mult` is carried so the renderer can tell a
 * slow (moveSpeed < 1) from a haste, or mitigation (damageTaken < 1) from a
 * vulnerability, and pick the matching glow color per effect (§ visual-cues).
 */
export interface BuffView {
  duration?: number;
  /** Host-confirmed exposure to an armed, applicable silence zone. */
  sustainedSilence?: boolean;
  projectedGuard?: { reach: number; halfWidth: number };
  whisperRefrain?: { anchor: Vec2; radius: number; charges: number };
  visual?:
    | 'divineShield'
    | 'bossWarding'
    | 'bossAccelerating'
    | 'ice'
    | 'sculptedRetort'
    | 'bardShatteringRetort'
    | 'phaseShift'
    | 'dragonWings'
    | 'celestialWings'
    | 'rallyFlight'
    | 'moltenRetort'
    | 'hellishRetort'
    | 'infernalRetort'
    | 'infernalPhase'
    | 'propheticWard'
    | 'lightFlareguard'
    | 'lifeVigil'
    | 'crossingWard'
    | 'flowguard'
    | 'shadowGuard'
    | NonNullable<Buff['monkVisual']>
    | 'knightWall'
    | 'mindWindup'
    | 'darkBlessing'
    | 'eternalPact'
    | 'barbarianRage'
    | 'undyingRage'
    | 'berserkerFrenzy'
    | 'galeSpeed'
    | 'galeWard'
    | TotemSpirit
    | 'totemGuard'
    | AbsorptionVisual
    | 'fieldProtection'
    | 'natureWard'
    | 'natureRoot'
    | 'natureBramble'
    | 'valorCourage'
    | 'rogueMirrorPhase'
    | 'rogueSpellShield'
    | 'rogueSleight'
    | RogueBuffArt;
  /** Optional public curse owner; old snapshots omit it. */
  ownerId?: EntityId;
  kind: BuffKind;
  remaining: number;
  mult: number;
}

// ---------------------------------------------------------------------------
// Cooldowns
// ---------------------------------------------------------------------------

export interface Cooldowns {
  basic: number;
  a1: number;
  a2: number;
  a3: number;
  /** Subclass skill cooldowns (present only once the hero has that skill). */
  sub1?: number;
  sub2?: number;
}

// ---------------------------------------------------------------------------
// Running per-player statistics (for the result screen)
// ---------------------------------------------------------------------------

export interface PlayerStats {
  damageDealt: number;
  healingDone: number;
  revives: number;
  deaths: number;
}

// ---------------------------------------------------------------------------
// Full authoritative entities (host-only `World` state)
// ---------------------------------------------------------------------------

/** Host-only companion orders; clients receive only the visual pose. */
export interface FieldTransplantCast {
  ownerClass: ClassId;
  ownerId: EntityId;
  epoch: number;
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  createdTick: number;
  used: boolean;
  zoneId?: EntityId;
}
export interface FieldTransplantView {
  reach: number;
  slot: ExtSlot;
  zoneId: EntityId;
  from: Vec2;
  to: Vec2;
  radius: number;
  remaining: number;
  blocked: string | null;
}
export interface CompanionCommandCast {
  /** Held basics can start an idle hunt, never replace an active quarry. */
  idleOnly?: boolean;
  ownerId: EntityId;
  ownerClass: ClassId;
  epoch: number;
  slot: ExtSlot;
  source: import('../content/classes').PlayerAbilityDef;
  spent: boolean;
}
export interface CompanionHunt {
  targetId: EntityId;
  kind: 'boss' | 'add';
  remaining: number;
  approach: number;
  cast: CompanionCommandCast;
}
export interface CompanionBody {
  pos: Vec2;
  facing: number;
  order?: { targetId: EntityId; kind: 'boss' | 'add'; windup: number; remaining: number };
}
export interface SpiritCompanion extends CompanionBody {
  hunt?: CompanionHunt;
  flankers?: CompanionBody[];
  wardTargetId?: EntityId;
}
export interface SpiritCompanionView {
  alpha?: boolean;
  flankers?: { pos: Vec2; facing: number; attacking: boolean }[];
  quarry?: { targetId: EntityId; pos: Vec2; radius: number; remaining: number; duration: number };
  pos: Vec2;
  facing: number;
  attacking: boolean;
  bondReady: boolean;
}

export interface ThoughtBreakCast {
  spent: boolean;
  ownerClass: ClassId;
}

export interface WhisperCast {
  ownerClass: ClassId;
  spent: boolean;
  payloadSpent?: boolean;
  targetId?: EntityId;
  source: Vec2;
  discord: boolean;
  apparition?: { mode: 'charm'; duration: number };
}
export interface EnemyPerception {
  ownerClass: ClassId;
  ownerId: EntityId;
  requiresPassive?: boolean;
  directed?: boolean;
  mode: 'fear' | 'lure';
  pos: Vec2;
  remaining: number;
  pending: number;
  active: boolean;
  travel: number;
  radius: number;
}
export interface ApparitionView {
  directed?: boolean;
  enemyId: EntityId;
  ownerId: EntityId;
  mode: 'fear' | 'lure';
  pos: Vec2;
  remaining: number;
  pending: boolean;
}
export interface ManeuverEffect {
  mode: 'push' | 'step';
  distance: number;
  portable?: boolean;
}
/** Host-only positive-hit provenance, shared by every recipient/projectile of a cast. */
export interface ManeuverCast {
  epoch: number;
  ownerClass: ClassId;
  move: Vec2;
  effect?: ManeuverEffect;
  fresh: boolean;
  spent: boolean;
  steeredTargets?: Set<EntityId>;
}
export interface ManeuverMotion {
  ownerEpoch: number;
  ownerId: EntityId;
  ownerClass: ClassId;
  dir: Vec2;
  remaining: number;
  phase: 'queued' | 'travel';
}
export interface AncestralCast {
  ownerClass: ClassId;
  epoch: number;
  kind: 'seed' | 'relay';
  origin: Vec2;
  next: Vec2;
  remote: boolean;
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  spent: boolean;
}
export interface AncestralView {
  station?: Vec2;
  origin: Vec2;
  next?: Vec2;
  remote: boolean;
  radius: number;
  range: number;
  casting: boolean;
  slot: ExtSlot;
  seedSlot?: ExtSlot;
  authoredWindup?: boolean;
}
export interface PalmSweepCast {
  aim: Vec2;
  ownerClass: ClassId;
  epoch: number;
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  dir: Vec2;
}
export interface PalmSweepView {
  monkDelivery?:
    | 'monkStrike'
    | 'paralyzingBlow'
    | 'monkBurst'
    | 'deathTouch'
    | 'barrage'
    | 'partingBarrage'
    | 'wavePalm'
    | 'returningTide'
    | 'shadowStrike'
    | 'unerringAmbush';
  progress?: number;
  beatProgress?: number;
  hand?: 0 | 1;
  shape?: import('../content/classes').AbilityKind;
  angle?: number;
  halfAngle?: number;
  range?: number;
  dir: Vec2;
  radius: number;
  distance: number;
  active: boolean;
  casting: boolean;
  ready: boolean;
  blocked: string | null;
  slot: ExtSlot;
  origin: Vec2;
}
export type FontFamily = 'sanctuary' | 'bloom' | 'rebirth';
export interface RefugeSource {
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  ownerClass: ClassId;
  epoch: number;
  remaining: number;
}
export interface RefugeView {
  id: EntityId;
  pos: Vec2;
  radius: number;
  remaining: number;
}
export interface FontSource {
  targetId?: EntityId;
  family: FontFamily;
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  ownerClass: ClassId;
  epoch: number;
}
export interface FontRescue {
  ownerId: EntityId;
  targetId: EntityId;
  source: FontSource;
  pos: Vec2;
  radius: number;
  remaining: number;
}
export interface Player {
  fontEpoch?: number;
  reflectionWard?: {
    remaining: number;
    ownerId: EntityId;
    ownerClass: ClassId;
    epoch: number;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
  };
  palmEpoch?: number;
  flowQueue?: {
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
    ownerClass: ClassId;
    epoch: number;
    move: Vec2;
    aim: Vec2;
  };
  ancestralStation?: { pos: Vec2; ownerClass: ClassId; epoch: number };
  ancestralEpoch?: number;
  maneuverEpoch?: number;
  maneuverMove?: Vec2;
  maneuverLast?: { effect: ManeuverEffect; ownerClass: ClassId; targetId?: EntityId };
  maneuverStep?: { dir: Vec2; distance: number; ownerClass: ClassId };
  maneuverRecovery?: number;
  infernalAperture?: {
    conduitReady?: boolean;
    bulwark?: { pos: Vec2; radius: number };
    entry: Vec2;
    exit: Vec2;
    direction: Vec2;
    remaining: number;
    radius: number;
    emberDamage: number;
    emberReady: boolean;
    createdTick: number;
    slot: ExtSlot;
    classId: ClassId;
    source: import('../content/classes').PlayerAbilityDef;
    setupCast: NonNullable<import('../content/classes').PlayerAbilityDef['pilotCast']>;
  };
  directCastSequence?: number;
  /** Host-only: exact equipped source and cast provenance never enter snapshots. */
  shadowReprise?: {
    anchor: Vec2;
    classId: ClassId;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
    cast: NonNullable<import('../content/classes').PlayerAbilityDef['pilotCast']>;
    remaining: number;
    window: number;
    returnRemaining: number;
    range: number;
    prepared: boolean;
    armedTick?: number;
  };
  whisperSecret?: { targetId: EntityId; remaining: number };
  whisperRecovery?: number;
  spiritCompanion?: SpiritCompanion;
  companionEpoch?: number;
  transplantEpoch?: number;
  castEpoch?: number;
  weaponWindup?: import('../combat/abilities').PendingWeaponSwing;
  guidance?: GuidanceCast;
  aimPoint?: Vec2;
  phaseOrigin?: {
    pos: Vec2;
    remaining: number;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
    epoch: number;
  };
  fieldTransplants?: Partial<Record<ExtSlot, FieldTransplantCast>>;
  companionPresses?: Partial<Record<ExtSlot, CompanionCommandCast>>;
  id: EntityId;
  peerId: string; // network identity ('' allowed but host uses its own selfId)
  name: string;
  classId: ClassId;

  paladinAura?: {
    id: number;
    kind: 'bulwark' | 'pursuit' | 'renewal' | 'armament';
    radius: number;
    duration: number;
    remaining: number;
    classId: ClassId;
    spent: number[];
    /** Host-only, one Vengeance extension per aura activation. */
    passiveExtended?: boolean;
    faithReady?: boolean;
    counterOnDodge?: boolean;
  };
  faithWound?: { amount: number; remaining: number };
  pos: Vec2;
  aim: Vec2; // unit vector
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;

  state: PlayerState;
  downedTimer: number; // counts DOWN from DOWNED_BLEEDOUT while downed
  reviveProgress: number; // 0..REVIVE_TIME, accumulated hold from allies
  reviverId: EntityId | null;

  ordinaryCooldownBase?: number;
  rechargeLocks?: Partial<Record<ClassId, Partial<Record<ExtSlot, number>>>>;
  upgradeRefundRemaining?: number;
  cooldowns: Cooldowns;
  castTimer: number; // > 0 while rooted mid-cast (e.g. Fireball)
  castTimerMax: number; // the cast's full duration (castTime × castMult); drives the cast bar
  castSlot: ExtSlot | null;
  buffs: Buff[];
  /** Host-only ordinary walking distance toward a Wolf Hunt momentum beat. */
  huntDistance?: number;

  // Persistent per-run upgrade modifiers (see engine/upgrades.ts). Applied once
  // at spawn; all default to their neutral value for an un-upgraded hero.
  cooldownMult: number; // ability cooldown multiplier (1 = normal, <1 = faster)
  castMult: number; // cast-time multiplier (1 = normal, <1 = faster)
  damageMult: number; // outgoing damage multiplier (1 = normal)
  damageTakenMult: number; // incoming damage multiplier (1 = normal, <1 = tankier)
  terrainResist: number; // 0 = full terrain effect, 1 = immune to slow + burn
  regenPerSec: number; // passive HP regenerated per second while alive
  critChance: number; // item 5: chance [0,1) a hit crits (base + Deadeye boons)
  critMult: number; // item 5: outgoing-damage multiplier on a crit (e.g. 1.5)

  threat: number; // cached threat contribution (mirror of boss table)
  stats: PlayerStats;

  /**
   * Per-player resolved ability table. A deep clone of the class defaults made at
   * spawn so character upgrades (engine/charUpgrades.ts) can mutate this hero's
   * ability numbers/mechanics without touching the shared class data. Optional so
   * lightweight test fixtures can omit it (host resolution falls back to the class
   * defaults). Typed via a type-only import to avoid a runtime import cycle.
   */
  abilities?: Record<AbilitySlot, import('../content/classes').PlayerAbilityDef>;
  /**
   * Subclass skills bound to the sub1/sub2 buttons (item 13). 0-2 entries; each is
   * a resolved ability def (with its own accumulated boons). Absent = no subclass.
   */
  subAbilities?: Partial<Record<SubSlot, import('../content/classes').PlayerAbilityDef>>;
  /** The chosen subclass-skill ids (serialized to PlayerView so clients label the buttons). */
  subSkillIds?: string[];
  /** Reserved spell definition while a wind-up is running (host only). */
  castAbility?: import('../content/classes').PlayerAbilityDef;
  shadowCommits?: ShadowCommitCast[];
  shadowCommitEpoch?: number;
  /** Active authored passive and per-passive host cooldowns (persist across swaps). */
  subclassPassiveId?: string;
  subclassPassiveCooldowns?: Record<string, number>;
  monkLeadHand?: 0 | 1;
  moonClaws?: { at: number; range: number }[];
  /**
   * The hero's chosen character-upgrade ids (item 17), stashed host-side at spawn so
   * the subclass grands among them can be re-applied to the bound sub-abilities on
   * every rebind (spawn + class swap) — see charUpgrades.applySubclassGrands. Not
   * serialized (host-only bookkeeping; the base kit is resolved into `abilities`).
   */
  charUpgradeIds?: string[];
  /** Full ordinary/legacy history, retained while charUpgradeIds follows the active selection. */
  earnedCharUpgradeIds?: string[];
  grandLoadout?: import('../content/grandSelections').GrandLoadout;
  classGrandStats?: Partial<Record<ClassId, import('../content/charUpgrades').PreviewedStats>>;

  // --- Multiclass (item 14). All absent for a single-class hero. ---
  /** Every class this hero can swap between (index 0 = primary); `classId` is the ACTIVE one. */
  classes?: ClassId[];
  /** Resolved ability table per owned class (built at spawn), swapped in on class change. */
  classTables?: Record<string, Record<AbilitySlot, import('../content/classes').PlayerAbilityDef>>;
  /** Per-class cooldown state, saved/restored across swaps so each class's cds are respected. */
  classCooldowns?: Record<string, Cooldowns>;
  /** Global-ish cooldown gate on swapping classes (seconds). */
  swapCd?: number;

  // --- Ephemeral shop consumables (item 21). Bought between bosses with coins,
  // last only this fight. Passive perks (speed/damage/defence) are folded into
  // the stat multipliers at spawn and leave no field behind. ---
  /** Healing vials carried into this fight (spent with the item button). */
  potions?: number;
  /** Phoenix charms — each auto-revives once when this hero would fall this fight. */
  selfRevives?: number;

  /** Score carried in from prior bosses this run (endless accumulates it). */
  baseScore?: number;

  /** Stun diminishing-returns state (see combat.applyStun). Lazily created. */
  stunDr?: StunDr;

  /**
   * item 2 — an in-progress forced-move SLIDE (knockback / pull / grab). Unlike a
   * dash glide, this is not self-willed: the authoritative `pos` advances along the
   * shove each tick (world.stepShoves) so a push/pull visibly travels instead of
   * teleporting, and replicates + interpolates to peers for free. Absent/null when
   * not being shoved. Set by combat.applyImpulse; see the `Shove` type.
   */
  shove?: Shove | null;

  vengeancePursuitReadyAt?: number;

  /**
   * item 2 — an in-progress dash / roll / charge / leap GLIDE. A dash-nature mover
   * no longer teleports: the host advances the hero along `dir` at a fixed speed over
   * a few ticks (so it replicates through the normal snapshot + interpolation pipeline
   * and stays collision-authoritative), stopping at cover per its nature. Host-only,
   * never serialized — clients interpolate the intermediate positions for free.
   * Absent/null when not mid-dash. Teleports (blink) move instantly and never set it.
   */
  glide?: {
    vengeancePursuit?: { targetId: number; epoch: number; started: number };
    palmSweep?: {
      cast: PalmSweepCast;
      hitIds: number[];
      origin: Vec2;
      barrage?: import('../combat/abilities').GlidingBarrage;
    };
    speed?: number;
    maneuverClass?: ClassId;
    /** Unit travel direction (locked at dash start). */
    dir: Vec2;
    /** World units left to travel before touchdown. */
    remaining: number;
    /** true → a leap that clears LOW cover and stops only at TALL silhouettes;
     *  false → a roll/dash/charge that ends at the first blocking obstacle. */
    leap: boolean;
    /** The mover's ability def, so the landing slam (landingDamage) fires on touchdown. */
    ab: import('../content/classes').PlayerAbilityDef;
    supportedAlly?: boolean;
  } | null;

  /** Host-side edge-detection of the previous button state for this player. */
  prevButtons: ButtonState;
  lastSeq: number;
}

/** Boss action state machine. */
export type BossActionKind = 'idle' | 'windup' | 'channel' | 'recover';

export interface BossAction {
  /** Body-relative committed charge path; ordinary ground targets stay world-fixed. */
  chargeOffset?: Vec2;
  /** Original reader and bounded ordinal, carried until this action ends. */
  forethoughtRead?: { ownerId: EntityId; ownerClass: ClassId; index: 1 | 2 };
  /** Attack exposed by Forethought; remains visible through wind-up/channel. */
  forethought?: boolean;
  illusionPos?: Vec2;
  illusionOwnerId?: EntityId;
  kind: BossActionKind;
  abilityId: string | null;
  remaining: number; // seconds left in current phase
  total: number; // full duration of current phase
  targetId: EntityId | null;
  targetPos: Vec2 | null;
  aimAngle: number; // radians, locked at wind-up start for cones/lines
  channelAccum: number; // accumulates time for channel ticks
}

export interface Boss {
  /** Take Flight has resolved and the dragon owes a landing. */
  dragonLandingPending?: boolean;
  maneuverMotion?: ManeuverMotion;
  maneuverRecovery?: number;
  /** Host-only next intention and its reserved targeting. */
  forethought?: {
    index: 1 | 2;
    ownerId: EntityId;
    ownerClass: ClassId;
    remaining: number;
    abilityId?: string;
    plan?: BossAction;
    tauntId?: EntityId;
    perception?: EnemyPerception;
  };
  perception?: EnemyPerception;
  perceptionRecovery?: number;
  venomExitGates?: Map<number, number>;
  id: EntityId;
  monsterId: MonsterId;

  pos: Vec2;
  facing: number; // radians
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;

  phase: BossPhase;
  action: BossAction;
  cooldowns: Record<string, number>; // per ability id
  decisionTimer: number;

  // monster-specific
  regen: number; // HP/s (troll); 0 otherwise
  /**
   * Host-only regen suppression timer (s). Set whenever the boss takes damage
   * (combat.damageBoss) and counted down each tick; passive regen only applies
   * while it is <= 0, so an actively-DPSed boss never heals. Never serialized.
   */
  regenLockout?: number;
  blinkTimer: number; // internal cooldown for Lich blink

  buffs: Buff[];

  /** Stun diminishing-returns state (see combat.applyStun). Lazily created. */
  stunDr?: StunDr;

  /** item 2 — in-progress forced-move slide (knockback / pull). See `Shove`. */
  shove?: Shove | null;

  /**
   * Damage scale for shared arenas: a twin boss deals a fraction of its solo
   * damage so a duo isn't simply twice as lethal. 1 (or absent) = solo boss.
   */
  dmgScale?: number;

  /** Host bookkeeping: this boss's death event has been emitted (twin fights). */
  deathAnnounced?: boolean;

  // Endless "type" modifier (Frost Dragon, Dark Troll, …). All optional / absent
  // for a plain (cycle-0) boss.
  /** Elemental aura behaviour ('frost' | 'shadow' | 'ember' | 'venom' | 'storm'). */
  modAura?: string;
  /** Accent colour for the modifier glow. */
  modColor?: number;
  /** Timer accumulator driving the modifier's periodic aura effect. */
  modAuraTimer?: number;

  // Boss AFFIXES (Vampiric, Frenzied, Splitting…). All optional / absent for a
  // plain boss. Behaviour is applied host-side in world.ts; `affixes` is the
  // only part that crosses the wire (via BossView) to drive visuals + HUD.
  /** Affixes rolled onto this boss at fight-gen (empty / absent = none). */
  affixes?: AffixId[];
  /** Per-affix cadence accumulators (splitting/molten/warding/barbed timers). */
  affixTimers?: Record<string, number>;
  /**
   * Damage soaked since the last `barbed` retaliation pulse, so a Barbed boss's
   * thorn burst scales with how hard the band is hitting it. Decays each tick;
   * recorded in combat.damageBoss. Absent = 0.
   */
  recentDamageTaken?: number;

  /**
   * Item 2 — the fraction of this boss's ACTIVE healing (burst self-heal,
   * Life-Drain, Vampiric) that survives, set at spawn from run progression
   * (balance.bossHealScale). Absent / 1 = full sustain. Host-only, never serialized.
   */
  healScale?: number;
  /**
   * Item 5 — descending HP fractions at which this boss turns briefly invulnerable
   * (balance.bossInvulnThresholds). Absent / empty on non-qualifying bosses (weak
   * band or easy/early fight). Host-only.
   */
  invulnThresholds?: number[];
  /** Item 5 — index of the next invuln window to fire from `invulnThresholds`. */
  invulnNextIdx?: number;
}

export interface Add {
  appearance?: 'skeleton' | 'hatchling';
  echoOf?: MonsterId;
  swarmRole?: 'runner' | 'brute';
  swarmEmergence?: number;
  skeletonMotion?: { distance: number; swing: number; facing: number; moving: boolean };
  maneuverMotion?: ManeuverMotion;
  maneuverRecovery?: number;
  perception?: EnemyPerception;
  perceptionRecovery?: number;
  charm?: { ownerId: EntityId; ownerClass: ClassId; remaining: number };
  venomExitGates?: Map<number, number>;
  id: EntityId;
  pos: Vec2;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  targetId: EntityId | null;
  attackCd: number;
  buffs: Buff[];
  /** Stun diminishing-returns state (see combat.applyStun). Lazily created. */
  stunDr?: StunDr;
  /** item 2 — in-progress forced-move slide (knockback / pull). See `Shove`. */
  shove?: Shove | null;
}

/**
 * All projectile visual kinds, as a runtime list so both the render color tables
 * and the sprite manifest can enumerate them (item 58/64). The v1 five plus the
 * expansion casters' signature bolts — eldritch (Warlock), chaos (Sorcerer),
 * sonic (Bard), thorn (Druid) — so newer casters no longer all fire green arrows.
 */
export const PROJECTILE_KINDS = [
  'arrow',
  'arcaneBolt',
  'fireball',
  'shadowBolt',
  'smite',
  'eldritch',
  'chaos',
  'sonic',
  'thorn',
] as const;
export type ProjectileKind = (typeof PROJECTILE_KINDS)[number];

/**
 * Chaos Forge (docs/CHAOS_FORGE.md) — a buff a synthesized zone refreshes on
 * allied players standing inside it (the flagship's "area that grants a
 * resistance buff to allies"). Present only on procedurally-fused zones; a value
 * < 1 on `defMult` is mitigation, > 1 on dmg/move is a boost. `mult`-style.
 */
export interface ZoneAllyBuff {
  damageOrigin?: string;
  defMult?: number;
  dmgMult?: number;
  moveMult?: number;
  duration: number;
}

/**
 * Chaos Forge — the on-impact payload a synthesized projectile carries: a ground
 * zone (optionally an ally-buff zone) spawned where the shot lands. This is the
 * new primitive that unlocks a projectile → area → ally-buff fusion. Present only
 * on fused projectiles; canonical shots never set it, so world.updateProjectiles
 * stays byte-identical when Forge is off.
 */
export type NatureFieldArt =
  | 'fieldAid'
  | 'earthTotem'
  | 'berserkerFault'
  | 'vines'
  | 'briar'
  | 'spring'
  | 'grove'
  | 'snare'
  | 'consecration'
  | 'consecrationBastion'
  | 'lifeBloom';

export interface ProjectileImpact {
  natureArt?: NatureFieldArt;
  wildWard?: boolean;
  mageBind?: boolean;
  prison?: boolean;
  fieldTransplantCast?: FieldTransplantCast;
  zonePoison?: { share: number; onExit: boolean; damageMult?: number };
  zoneFollow?: number;
  kind: ZoneKind;
  radius: number;
  duration: number;
  tickDamage?: number;
  tickHeal?: number;
  slowMult?: number;
  slowDuration?: number;
  roots?: boolean;
  /** Extra owner-only damage on enemies marked by the bloomed zone. */
  curseBonus?: number;
  curseStyle?: CurseStyle;
  /** item 9 — a wind-up-slow factor (≥ 1) the bloomed zone applies to enemies inside. */
  castSlow?: number;
  /** item 8 — the bloomed zone reaches airborne targets too (see GroundZone.airborne). */
  airborne?: boolean;
  allyBuff?: ZoneAllyBuff;
  overflowShield?: boolean;
}

/** Shared by every direct contact from one cast; never serialized. */
export interface DirectCastToken {
  spent: boolean;
  sequence?: number;
  utilitySpent?: boolean;
  luckExposure?: Map<EntityId, number>;
  echoSpent?: boolean;
  ownerId?: EntityId;
  ownerClass?: ClassId;
  epoch?: number;
  source?: import('../content/classes').PlayerAbilityDef;
  slot?: ExtSlot;
  fortune?:
    | false
    | {
        ownerId: EntityId;
        ownerClass: ClassId;
        epoch: number;
        luck: NonNullable<Buff['fortune']>;
        targets: Set<EntityId>;
      };
}
export interface GuidanceCast {
  origin?: Vec2;
  ownerEpoch: number;
  burst?: {
    id: EntityId;
    pos: Vec2;
    travelLeft: number;
    payload: import('../content/classes').PlayerAbilityDef;
    age: number;
    requested: boolean;
  };
  ownerId: EntityId;
  ownerClass: ClassId;
  source: import('../content/classes').PlayerAbilityDef;
  slot: ExtSlot;
  remaining: number;
  angle: number;
  activeTick: number;
}
export interface Projectile {
  unboundThread?: boolean;
  stun?: number;
  meteorSalvo?: { control: Map<EntityId, number>; freeze: Set<EntityId> };
  impactStyle?:
    | 'fireball'
    | 'druidEarth'
    | 'mageSupernova'
    | 'sorcererMeteor'
    | 'sorcererExtinction'
    | 'hellfireMeteor'
    | 'quarryShatter'
    | 'shadowSplinters'
    | 'bardSecretBreak';
  presentation?:
    | 'arcaneBolt'
    | 'arcaneBarrage'
    | 'frostArrow'
    | 'railshot'
    | 'soulRendingInsult'
    | 'bardPsychicBlade'
    | 'bardShatteringSecret'
    | 'battleBlade'
    | 'pinningBlade'
    | 'brambleSpear'
    | 'druidEarth'
    | 'sorcererMeteor'
    | 'chaosLance'
    | 'chaosSurge'
    | 'focusedChaos'
    | 'chromaticBolt'
    | 'chromaticHindrance'
    | 'eldritchBlast'
    | 'fiendPactBolt'
    | 'hurlFlame'
    | 'mindBlast'
    | 'rendingThought'
    | 'quarryArrow'
    | 'shatteringQuarry'
    | 'clericJudgment'
    | 'lightGuiding'
    | 'lightLance'
    | 'lightDawnSmite'
    | 'hunterVolley'
    | 'concentratedVolley'
    | 'shadowDart'
    | 'splinteringDart'
    | 'rogueDeadlyThrow'
    | 'rogueSeekingBlade'
    | 'rogueMageHand'
    | 'rogueThreadingBolt'
    | 'hellfireMeteor';
  reflected?: boolean;
  guidance?: GuidanceCast;
  aimPoint?: Vec2;
  phaseOrigin?: {
    pos: Vec2;
    remaining: number;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
    epoch: number;
  };
  companionCommand?: CompanionCommandCast;
  returningShot?: {
    phase: 'out' | 'back';
    outward: number;
    backRange: number;
    backSpeed: number;
    backLifetime: number;
    shotPos: Vec2;
    ownerPos: Vec2;
    lastOwner: Vec2;
    turnFlash: number;
    outLeft: number;
    hitsLeft: number;
    hitsPerLeg: number;
    ownerClass: ClassId;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
  };
  maneuverCast?: ManeuverCast;
  thoughtBreakCast?: ThoughtBreakCast;
  forethoughtHit?: { ownerClass: ClassId; requiresCurse: boolean };
  /** Host-only conduit state; projectiles in transit are omitted from snapshots. */
  apertureTransit?: {
    remaining: number;
    exit: Vec2;
    velocity: Vec2;
    classId: ClassId;
    slot: ExtSlot;
    source: import('../content/classes').PlayerAbilityDef;
  };
  apertureUsed?: boolean;
  /** Authored fan offset, kept when a conduit changes the central firing direction. */
  spreadOffset?: number;
  whisperCast?: WhisperCast;
  id: EntityId;
  kind: ProjectileKind;
  pos: Vec2;
  vel: Vec2;
  ownerId: EntityId;
  side: Side;
  damage: number;
  impactRadius: number; // > 0 = AoE on impact
  hitRadius: number; // collision radius
  lifetime: number; // remaining seconds
  /** Remaining travel budget (world units). Fizzles at <= 0 so no shot laps the
   * torus forever and strikes from behind (see world.updateProjectiles). */
  rangeLeft: number;
  /** Slow applied to whatever a projectile strikes (frost shots); 1 = none. */
  slowMult?: number;
  slowDuration?: number;
  /** Stun/"freeze" seconds applied to whatever the projectile strikes. */
  freeze?: number;
  /** item 9 — wind-up-slow factor (≥ 1) applied to whatever the projectile strikes
   * (a forged cursed bolt); with `castSlowDuration`. Absent = none. */
  castSlow?: number;
  castSlowDuration?: number;
  /** item 13 — this shot's own crit lean, added to the owner's base crit on hit (a
   * deadly/aimed shot). See PlayerAbilityDef.critChanceBonus. Absent = plain crit. */
  critChanceBonus?: number;
  critMultBonus?: number;
  controlDamageBonus?: number;
  cursePayoff?: number;
  consumesPrecision?: boolean;
  precisionOnHit?: number;
  preparedInvulnOnHit?: number;
  echoFraction?: number;
  markOnPreparedHit?: number;
  pilotCast?: DirectCastToken;
  mark?: { bonus: number; cast: { spent: boolean } };
  preparedRefund?: number;
  refundCast?: { spent: boolean };
  controlOnHit?: 'slow' | 'stun';
  /** Host-only piercing budget and distinct bodies already hit. */
  pierceLeft?: number;
  hitIds?: EntityId[];
  /** Fraction of dealt damage healed back to the owner (Vampiric shots). */
  lifesteal?: number;
  /**
   * Chaos Forge — on-impact payload (spawn a zone / ally-buff area where this
   * shot lands). Absent on canonical shots; see ProjectileImpact. */
  onImpact?: ProjectileImpact;
  /** Body/trail tint override (item 58): boss bolts carry their monster's colour
   * so two bosses' volleys are distinguishable; falls back to the per-kind palette. */
  color?: number;
}

export type ZoneKind =
  | 'smoke'
  | 'voidZone'
  | 'rainOfArrows'
  | 'sanctuary'
  | 'poison'
  | 'entangle'
  | 'consecration'
  /** Antimagic pool (item 28 follow-up): a standable SILENCE zone — casters who
   * stand in it are silenced tick-by-tick (Beholder / Mind Flayer signature). */
  | 'antimagic';

// ---------------------------------------------------------------------------
// Terrain (per-run environmental hazards)
// ---------------------------------------------------------------------------

/**
 * A themed environmental hazard. The host lays out permanent patches at
 * fight start and can also move their footprints or place temporary hazards.
 */
export type TerrainKind =
  | 'magma' // dragon: burns (damage) + brief scorch slow
  | 'ember' // dragon: light heat slow, no damage (cosmetic-ish)
  | 'swamp' // troll: heavy slow + light poison
  | 'bog' // troll: heavy slow, no damage
  | 'ice' // lich: strong slow, no damage (slippery)
  | 'deathfog' // lich: creeping damage + mild slow
  // Signature terrains (item 28) — a boss's arena reads as its home.
  | 'tide' // kraken: surging ocean — very heavy slow, light drowning damage
  | 'abyss' // bandit/void: a black chasm — heavy damage, strong pull-to-edge slow
  // Signature terrains (item 28 follow-up) — more marquee bosses fight on themed,
  // mechanically-relevant ground (both surge with a telegraphed, non-lethal pull).
  | 'bloodmire' // vampire: a mire of blood — heavy slow + drain damage, drags you in
  | 'rubble' // a temporary shelf of fallen stone
  | 'brimstone'; // demon: molten fissures — heavy burn + light slow, drags you in

export interface TerrainPatch {
  dragonBank?: 'hot' | 'cool';
  dragonFlow?: {
    angle: number;
    length: number;
    cooling?: number;
    warning?: number;
    rising?: boolean;
    spillLength?: number;
  };
  expiresAt?: number;
  vent?: { hotUntil: number; radius: number; contour: Vec2[] };
  /** Vertical radius divided by the horizontal radius. Omitted for circles. */
  aspect?: number;
  /** Clockwise boundary offsets from pos. Stable vertex order for moving contours. */
  contour?: Vec2[];
  /** Host-only waypoint state, with the current position and boundary published in snapshots. */
  roam?: {
    random: import('./math').Rng;
    target: Vec2;
    phase: number;
    speed: number;
    side: number;
    retargetAt: number;
  };
  id: EntityId;
  kind: TerrainKind;
  pos: Vec2;
  radius: number;
  damagePerTick: number; // applied to players inside, per TERRAIN_TICK_INTERVAL
  slowMult: number; // moveSpeed multiplier while inside (1 = no slow)
  slowDuration: number; // s the slow lingers after leaving
  tickAccum: number; // accumulates toward TERRAIN_TICK_INTERVAL
  /** Seed for the renderer's procedural blob outline (visual only). */
  variant?: number;
  /**
   * Bottomless-core radius for a lethal hazard (the abyss). A hero dragged
   * within this of the patch centre by a surge plunges to an environmental death
   * (item 28). Absent / 0 = no lethal core (ordinary terrain, or the tide).
   */
  lethalRadius?: number;
  /**
   * Host-only surge cadence accumulator for a surging hazard (abyss / tide).
   * Counts up each tick; a surge fires and it resets. Never serialized. Absent
   * for terrain that never surges.
   */
  surgeAccum?: number;
  /** Number of warnings already started by this patch. */
  surgeCount?: number;
}

/** Wire/render view of a terrain patch and its current footprint. */
export interface TerrainView {
  dragonFlow?: TerrainPatch['dragonFlow'];
  ventFlow?: number;
  ventCooling?: number;
  remaining?: number;
  aspect?: number;
  /** Clockwise boundary offsets from pos, sampled by the host. */
  contour?: Vec2[];
  id: EntityId;
  kind: TerrainKind;
  pos: Vec2;
  radius: number;
  /** Seed for the renderer's procedural blob outline (visual only). */
  variant?: number;
  /** Lethal bottomless-core radius (the abyss); drives the darker void ring. */
  lethalRadius?: number;
}

/**
 * Silhouette the renderer draws for a cover obstacle. Ordinary layouts compose
 * circles. Authored masonry uses the footprint associated with its cover art.
 */
export type ObstacleKind = 'rock' | 'pillar' | 'crystal' | 'stump' | 'monolith' | 'totem';

/**
 * A solid cover obstacle (rubble / pillar / crystal / stump…) laid out once per
 * run (seeded). It blocks ranged attacks — projectiles crossing it are absorbed
 * — AND movement (world.separateAndClamp ejects movers), so players can break
 * line of sight and body-block.
 */
export interface Obstacle {
  coverArt?: ObstacleView['coverArt'];
  id: EntityId;
  pos: Vec2;
  radius: number;
  /** Visual silhouette. Defaults to 'rock'. */
  kind?: ObstacleKind;
  /** Seed for the renderer's procedural shape jitter (visual only). */
  variant?: number;
}

/** Wire/render view of a cover obstacle (static; carried verbatim). */
export interface ObstacleView {
  coverArt?: 'sarcophagus' | 'pier' | 'basalt' | 'basaltSlab';
  id: EntityId;
  pos: Vec2;
  radius: number;
  kind?: ObstacleKind;
  variant?: number;
}

// ---------------------------------------------------------------------------
// Totems (menu-playground interaction pillars; local practice worlds only)
// ---------------------------------------------------------------------------

export type TotemKind = 'host' | 'join' | 'class' | 'controls';

export interface Totem {
  id: EntityId;
  kind: TotemKind;
  pos: Vec2;
  radius: number; // solid body (blocks movement like an obstacle)
  triggerRadius: number; // walking inside this ring activates the totem's UI
}

/** Render view of a playground totem (local only; never crosses the wire). */
export interface TotemView {
  id: EntityId;
  kind: TotemKind;
  pos: Vec2;
  radius: number;
  triggerRadius: number;
  /** True while the local hero stands inside the trigger ring (drives glow). */
  active?: boolean;
}

// ---------------------------------------------------------------------------
// Reward room (diegetic between-boss upgrade scene; local scene worlds only)
// ---------------------------------------------------------------------------

/**
 * A relic pickup lying on the floor of the between-boss reward room. The hero
 * walks OVER it (non-solid) to claim the boon it carries. `kind` groups it into
 * the generic-boon or class-boon set (one claim per set, mirroring the flat
 * upgrade screen's one-generic-one-character rule). Content-agnostic by design:
 * the engine only knows position/geometry, the UI maps it to a rolled offer.
 */
export type LootKind = 'generic' | 'char' | 'shop';

/** Render view of a reward-room relic (local only; never crosses the wire). */
export interface LootView {
  id: EntityId;
  kind: LootKind;
  pos: Vec2;
  radius: number;
  /** Walking within this radius of the relic claims it (walk-over pickup). */
  pickupRadius: number;
  /** This relic has been claimed (drives the pop/afterglow). */
  claimed?: boolean;
  /** Locked because another relic of the same kind was already claimed. */
  locked?: boolean;
  /** The hero is close enough to read/claim it (drives the inspector glow). */
  active?: boolean;
  /** Short caption drawn under the relic (icon + name); set by the UI. */
  label?: string;
}

/**
 * The descent vortex at the far end of the reward room. It only OPENS once the
 * hero has claimed their boons; walking into an open vortex readies the hero for
 * the next boss (steps out to un-ready). Local-only, like totems.
 */
export interface VortexView {
  id: EntityId;
  pos: Vec2;
  radius: number;
  /** Walking within this radius of an OPEN vortex descends (readies up). */
  activeRadius: number;
  /** 0..1 spin-up as the room's boons get claimed (1 = fully open). */
  charge: number;
  /** True once every boon is claimed and the vortex accepts a descent. */
  open?: boolean;
  /** True while the hero stands inside an open vortex (drives the pull FX). */
  standing?: boolean;
}

// ---------------------------------------------------------------------------
// Stations (diegetic menu interaction objects; local menu/lobby scenes only)
// ---------------------------------------------------------------------------

/**
 * A walkable menu station — the diegetic replacement for a flat menu control.
 * `class`/`boss` are selection effigies (walk onto to pick a hero / run opener),
 * `tier` filters the boss gallery, and the `portal` kinds are actions you walk
 * INTO (host a run, join, open controls, ready up, start). Local-only, like
 * totems: content-agnostic geometry the UI harness maps to a selection/action.
 */
export type StationKind =
  | 'class' // pick a hero class (refId = ClassId)
  | 'boss' // pick the run's opening boss (refId = MonsterId)
  | 'tier' // filter the boss gallery to a difficulty tier (refId = BossTier)
  | 'single' // run mode: a single boss fight
  | 'gauntlet' // run mode: a full gauntlet run
  // War-room run-mode MODIFIER toggles (walk-onto ON/OFF pedestals). Hardcore +
  // dailyseed only apply to a gauntlet (greyed out for a single fight); chaosforge
  // + chaosdraft compose with any run, so they are always active.
  | 'hardcore' // toggle Hardcore (store: hardcore) — gauntlet only
  | 'chaosforge' // toggle Chaos Forge (store: chaosForge)
  | 'daily' // toggle Run of the Day (store: seedMode 'daily' ↔ 'random') — gauntlet only
  | 'chaosdraft' // toggle Chaos Draft (store: randomKits)
  | 'host' // commit: raise your banner (host a room)
  | 'join' // walk into the join portal
  | 'controls' // open the controls/rebinding overlay
  | 'campExit' // lobby: leave the room and return to camp
  | 'muster' // lobby: step on to ready up
  | 'start' // lobby: host steps on to start the fight
  | 'addbot' // lobby: host steps on a class effigy to add a bot of that class (item 1, refId = ClassId)
  | 'removebot'; // lobby: host steps on a band marker to remove that bot (refId = bot peerId)

/** Render view of a menu station (local scene worlds only; never crosses the wire). */
export interface StationView {
  id: EntityId;
  kind: StationKind;
  pos: Vec2;
  radius: number;
  /** Walking within this radius selects/activates the station. */
  triggerRadius: number;
  /** Class id / monster id / tier the station refers to (selection stations). */
  refId?: string;
  /** Local hall actor displayed at a recruit or roster station. */
  actor?: {
    classId: ClassId;
    departureAlpha?: number;
    activity: 'sparring' | 'remedies' | 'scouting' | 'observatory' | 'prepare' | 'depart';
    facing: number;
  };
  /** Caption drawn under/over the station. */
  label?: string;
  /** This station is the current selection (drives the lit/chosen look). */
  selected?: boolean;
  /** Greyed-out and non-interactive (e.g. host gate before a boss is chosen). */
  disabled?: boolean;
  /** The hero is inside the trigger ring (drives the glow / channel). */
  active?: boolean;
  /** Channel progress 0..1 while the hero dwells to commit (0 if not dwelling). */
  channel?: number;
  /** Draw as a swirling portal (walk-into action) rather than a pedestal. */
  portal?: boolean;
  /** Accent colour (class colour / boss colour / tier colour). */
  color?: number;
}

/**
 * A telegraphed DELAYED strike not tied to a boss action — the primitive behind
 * mid-fight corruption beats (telegraph rain, hazard vents, a collapsing arena).
 * It shows a countdown telegraph while `fuse` burns down, then detonates once:
 * damages everyone inside `radius`, optionally applies a slow, and optionally
 * leaves a lingering ground zone (an erupted vent). Host-only world state; each
 * one is serialized into `Snapshot.telegraphs` so clients can dodge it too.
 */
export type TerrainSurgeKind = 'tide' | 'bloodmire' | 'brimstone' | 'abyss';
export type TerrainSurgeMaterial = TerrainSurgeKind | 'cinderwash';

export interface ArenaStrikeMark {
  terrainSurge?: { material: TerrainSurgeMaterial; lethalRadius: number; flowAngle?: number };
  kind: 'collapse' | 'riftshard' | 'aftershock' | 'riftwake' | 'vent' | 'burrow' | 'terrainSurge';
  contour: Vec2[];
  followup?: true;
  emergence?: {
    count: number;
    role: NonNullable<Add['swarmRole']>;
    appearance?: Add['appearance'];
    echoOf?: MonsterId;
  };
}

export interface PendingStrike {
  splitSource?: EntityId;
  arenaMark?: ArenaStrikeMark;
  dragonFireball?: { sourceId: EntityId; origin: Vec2; action: BossAction; overcharged?: boolean };
  id: EntityId;
  pos: Vec2;
  radius: number;
  fuse: number; // seconds remaining until detonation
  totalFuse: number; // full fuse length (drives the telegraph countdown fill)
  damage: number; // dealt to each player inside at detonation
  slowMult?: number; // on-detonation slow (1 / absent = none)
  slowDuration?: number;
  /** Accent colour hint for the telegraph (matches the corruption theme). */
  color?: number;
  /** Leave a lingering hazard zone at the impact point (vent eruptions). */
  leaveZone?: {
    kind: ZoneKind;
    duration: number;
    tickDamage: number;
    slowMult?: number;
    slowDuration?: number;
  };
  /**
   * A positional PULL on detonation (terrain surges): every hero still inside
   * `radius` is dragged toward `pos` by `strength` (never overshooting the
   * centre). If the drag lands them within `lethalRadius` of the centre they take
   * `lethalDamage` — a plunge into the void (item 28). `lethalRadius` 0 = a
   * non-lethal haul (the tide). Absent = a plain damage strike (no pull).
   */
  pull?: {
    strength: number;
    lethalRadius: number;
    lethalDamage: number;
  };
}

export interface GroundZone {
  affixHazard?: 'molten' | 'volatile';
  /** Local damage footprint, relative to the zone center. */
  contour?: Vec2[];
  healingRift?: true;
  shadowCloud?: { creeping: boolean; flow: boolean };
  rogueVial?: 'base' | 'grand';
  rogueField?: 'smoke' | 'cover' | 'snare' | 'livingSnare';
  wildWard?: boolean;
  prison?: boolean;
  mageBind?: boolean;
  natureArt?: NatureFieldArt;
  naturePaths?: boolean;
  rally?: { visitors: number[]; epoch: number };
  bardField?: 'rebirth' | 'terror' | 'pursuingDread';
  refuge?: RefugeSource;
  revivalFont?: FontSource;
  whisperCast?: WhisperCast;
  zonePoison?: { share: number; onExit: boolean; damageMult?: number };
  zoneFollow?: number;
  followId?: number;
  followAcquired?: boolean;
  /** Effective contact only; bounded by current enemies, released on exit/expiry. */
  poisonContacts?: Map<number, number>;
  id: EntityId;
  kind: ZoneKind;
  pos: Vec2;
  radius: number;
  side: Side; // whose side placed it (determines who it affects)
  ownerId: EntityId;
  damagePerTick: number; // applied to the opposing side
  overflowShield?: boolean; // unused healing can build bounded absorption
  healPerTick: number; // applied to the owning side
  /** Host-only: a healing skill may keep only one recovery grove per owner. */
  recovery?: boolean;
  /** Move-speed multiplier applied to enemies standing inside (1 = none). */
  slowMult: number;
  slowDuration: number; // s the slow lingers after leaving
  /** item 9 — a true ROOT zone: enemies inside are immobilised (movement + blink /
   * charge / teleport disabled), re-applied each tick so it clears after leaving. */
  roots?: boolean;
  /**
   * SILENCE zone (item 28 follow-up): seconds of silence re-applied every tick to
   * an opposing-side creature standing inside, so an antimagic pool is a standable
   * silence zone — not just an on-hit rider. Refreshed per tick (source
   * 'zoneSilence'), so it lingers ~this long after the caster steps out. Absent /
   * 0 = a plain hazard. Boss-side zones only (players don't silence bosses).
   */
  silence?: number;
  /**
   * item 9 — SLUGGISH zone: a wind-up-time factor (≥ 1) re-applied each tick to an
   * opposing-side creature standing inside, stretching its cast / wind-up (Warlock
   * Hex, Rogue Poison Vial). Lingers ~slowDuration after leaving (source
   * 'zoneCastSlow'). Absent / ≤ 1 = a plain hazard.
   */
  castSlow?: number;
  /** Owner-only vulnerability refreshed on enemies inside. */
  curseBonus?: number;
  curseStyle?: CurseStyle;
  /**
   * item 8 — AIRBORNE reach: true = this zone affects flyers too (arrows raining
   * from above, a floating force cage) — Ranger Rain of Arrows, Mage Otiluke Bind.
   * false / absent = a GROUND effect (plants, holy ground, pools) that a flyer
   * hovers over. Defaults per ZoneKind (see combat.isAirborneZoneKind) when unset,
   * so canonical zones classify without per-instance wiring. Drives the flight
   * bypass (world.applyZoneTick) for both bosses and grounded players.
   */
  airborne?: boolean;
  /**
   * Chaos Forge — a buff this zone refreshes each tick on allied players standing
   * inside it (a synthesized "sanctuary of resistance"). Player-side zones only;
   * absent on canonical zones, so applyZoneTick stays byte-identical off-Forge.
   * Re-applied per tick (source 'zoneAllyBuff'), so it lingers ~this long after
   * the ally steps out. See ZoneAllyBuff. */
  allyBuff?: ZoneAllyBuff;
  duration: number; // seconds — full lifetime, used for the render fade envelope
  remaining: number; // seconds — counts down; zone is removed at <= 0
  tickAccum: number; // accumulates toward ZONE_TICK_INTERVAL
  /**
   * item 12 — a ranged/at-a-distance zone ARMS before it bites: for `armRemaining`
   * seconds the zone is INERT (no ticks) while a telegraph indicator travels from
   * `armFrom` (the caster) to `pos`, so players read where the AoE will land. Counts
   * down each tick; the zone activates (ticks) at <= 0. Absent / 0 = an already-live
   * zone (centered casts, boss/affix hazards). `armTotal` is the full window (render
   * fill); `armFrom` is the travel origin. Serialized so clients draw the telegraph.
   */
  armRemaining?: number;
  armTotal?: number;
  armFrom?: Vec2;
  /** Themed tint override (affix/corruption hazards); falls back to the per-kind palette. */
  color?: number;
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export interface ButtonState {
  basic: boolean;
  a1: boolean;
  a2: boolean;
  a3: boolean;
  revive: boolean;
  // Expansion buttons — optional so every existing neutral-literal stays valid;
  // producers set them and consumers read `?? false`.
  /** Fire subclass skill 1 / 2 (item 13). */
  sub1?: boolean;
  sub2?: boolean;
  /** Swap active multiclass (tap) / open the class radial (hold) (item 14). */
  swap?: boolean;
  /** Spend the selected ephemeral shop item (item 21). */
  item?: boolean;
}

/** Per-frame unified input produced by keyboard/gamepad. Buttons are HELD state;
 * edges are detected host-side per sim tick. */
export interface InputState {
  pointerDistance?: number;
  move: Vec2; // magnitude 0..1
  aim: Vec2; // unit vector
  buttons: ButtonState;
}

/** Networked input command (client -> host). */
export interface InputCommand {
  aimPoint?: Vec2;
  seq: number;
  move: Vec2;
  aim: Vec2;
  buttons: ButtonState;
  /**
   * Auto-fire ("hold to repeat") preference. When true, the host treats a HELD
   * ability button as a repeated press (firing whenever the ability is off
   * cooldown) instead of requiring a fresh press each time. Absent/false keeps
   * the classic edge-triggered behavior. Only affects ability slots, not revive.
   */
  autofire?: boolean;
}

// ---------------------------------------------------------------------------
// Events (one-shot, for VFX / SFX only)
// ---------------------------------------------------------------------------

/**
 * Geometry of a player/boss ability's effect area, emitted with a `skillArea`
 * event so the renderer can flash the exact region an ability just affected
 * (the Knight's cleave cone, the Cleric's heal range, etc.). Purely cosmetic.
 */
export type BladeAreaStyle =
  | 'cleave'
  | 'holyStrike'
  | 'daggerSlash'
  | 'monkPalm'
  | 'axeSwing'
  | 'bardFlourish'
  | 'bardSweepingFlourish'
  | 'savageBite'
  | 'lifeReproach'
  | 'lifeReproving'
  | 'divineSmite'
  | 'magneticOath'
  | 'wrathfulSmite'
  | 'exilingJudgment'
  | 'knightBash'
  | 'thunderclap'
  | 'championEarth'
  | 'turningEarth'
  | 'championRiposte'
  | 'battleTrip'
  | 'exploitFooting';

export interface WeaponWindupView {
  style: BladeAreaStyle;
  angle: number;
  halfAngle: number;
  progress: number;
}

export type DruidGesture =
  'plant' | 'mend' | 'wind' | 'maul' | 'pounce' | 'land' | 'roar' | 'earth';
export type DruidDelivery = 'maul' | 'pounce' | 'roar' | 'earth' | 'gust';

export type SkillAreaKind = 'cone' | 'circle' | 'line';

export interface SkillArea {
  arenaMark?: ArenaStrikeMark;
  /** Fractions of cone range visible between its two edges, including both endpoints. */
  waveReach?: number[];
  /** Search reach, not an area-wide application. Draw an unfilled, subdued outline. */
  reach?: boolean;
  kind: SkillAreaKind;
  style?:
    | BladeAreaStyle
    | 'moonClaw'
    | 'lightning'
    | 'frostNova'
    | 'magePolarVortex'
    | 'mageSupernova'
    | 'sorcererMeteor'
    | 'sorcererExtinction'
    | 'chaosTides'
    | 'graviticTides'
    | 'dragonBreath'
    | 'drivingBreath'
    | 'dragonLanding'
    | 'hoardBreak'
    | 'terrainSurge'
    | 'affixRiftDepart'
    | 'affixRiftArrive'
    | 'affixBarbed'
    | 'draconicScales'
    | 'fiendSiphon'
    | 'deepTentacle'
    | 'beastBond'
    | 'clericHeal'
    | 'clericMiracle'
    | 'bardWhispers'
    | 'bardCrescendo'
    | 'bardShatter'
    | 'bardShatteringRetort'
    | 'bardSecretBreak'
    | 'bardDiscordContact'
    | 'soulInsultContact'
    | 'bardPullContact'
    | 'bardLeech'
    | 'bardHarmony'
    | 'bardCourage'
    | 'lightRadiance'
    | 'lightReversal'
    | 'paladinHands'
    | 'paladinChain'
    | 'paladinGather'
    | 'paladinCharge'
    | 'paladinBless'
    | 'knightTaunt'
    | 'paladinWard'
    | 'paladinAnoint'
    | 'knightAegis'
    | 'knightWallSet'
    | 'barbarianRage'
    | 'undyingRage'
    | 'berserkerFrenzy'
    | 'leapTakeoff'
    | 'barbarianLeap'
    | 'thunderousLeap'
    | 'barbarianWhirlwind'
    | 'cyclonicFury'
    | TotemSpirit
    | 'totemGuardContact'
    | 'spiritShelter'
    | 'measuredMadness'
    | 'berserkerSlam'
    | 'lingeringFault'
    | 'berserkerChain'
    | 'bindingChain'
    | 'monkStrike'
    | 'paralyzingBlow'
    | 'monkWindDepart'
    | 'monkWindLand'
    | 'momentumRelease'
    | 'monkBurst'
    | 'deathTouch'
    | 'monkControlContact'
    | 'monkPullContact'
    | 'wavePalm'
    | 'returningTide'
    | 'palmPush'
    | 'palmPull'
    | 'partingBarrage'
    | 'wholeness'
    | 'wholeInSpirit'
    | 'shadowStrike'
    | 'rogueBackstab'
    | 'rogueAssassinate'
    | 'rogueLeech'
    | 'rogueContact'
    | 'rogueDeathStrike'
    | 'rogueMirrorCut'
    | 'rogueEchoingCut'
    | 'rogueBladeContact'
    | 'rogueBoltContact'
    | 'rogueEchoContact'
    | 'rogueCoatContact'
    | 'rogueShieldContact'
    | 'rogueExecution'
    | 'rogueSpellbladeContact'
    | 'unerringAmbush'
    | 'shadowDartContact'
    | 'shadowSplinters'
    | 'shadowDepart'
    | 'shadowArrive'
    | 'shadowRhythm'
    | 'shadowPrecision'
    | 'shadowLeech'
    | 'monkGuardContact'
    | 'flowDeflect'
    | 'championRush'
    | 'championWind'
    | 'battleRally'
    | 'battleRoar'
    | 'battleSteer'
    | 'battleStep'
    | 'paladinRescue'
    | 'lightFlash'
    | 'lightRescue'
    | 'clericBlessing'
    | 'rescuingBond'
    | 'apexContact'
    | 'thornHail'
    | 'drivingHail'
    | 'quarryShatter'
    | 'beastPounce'
    | 'dreadReach'
    | 'entropyFold'
    | 'entropyUnfold'
    | 'thoughtBreak'
    | 'fiendClaim'
    | 'hellfireMeteor'
    | 'moltenReprisal'
    | 'hellishRebuke'
    | 'infernalCataclysm'
    | 'hellishRetort'
    | 'infernalRetort'
    | 'darkBlessing'
    | 'eternalPact'
    | 'mageBlinkWard'
    | 'mageCold'
    | 'mageSculpt'
    | 'mageRetort'
    | 'mageShield'
    | 'mageWard'
    | 'mageReversal'
    | 'fireball'
    | 'rollBurst'
    | 'druidCyclone'
    | 'druidTempest'
    | 'druidBloom'
    | 'druidEarth'
    | 'druidPounce'
    | 'druidMaul'
    | 'druidGust'
    | 'druidWinterGale'
    | 'druidFrostContact'
    | 'druidBramble'
    | 'druidTransplant'
    | 'druidUproot'
    | 'moonFormShift'
    | 'druidRoar'
    | 'phaseDepart'
    | 'phaseArrive'
    | 'phaseVeil'
    | 'mirrorShatter'
    | 'doorDepart'
    | 'doorArrive'
    | 'blinkDepart'
    | 'blinkArrive';
  contacts?: { id: EntityId; pos: Vec2; radius: number; angle?: number }[];
  remoteRelease?: boolean;
  flowUsed?: boolean;
  gale?: boolean;
  crossing?: boolean;
  barrage?: boolean;
  amplified?: boolean;
  heavyAxe?: boolean;
  momentumSpent?: number;
  flurryPunch?: boolean;
  stoppedByCover?: boolean;
  crystalline?: boolean;
  daggerHand?: 0 | 1;
  daggerDuration?: number;
  /** The live PalmSweepView draws the footprint for a travelling barrage beat. */
  travellingBarrage?: boolean;
  sweepDuration?: number;
  origin: Vec2; // cone/line emanation point, or circle center
  angle: number; // radians — cone/line facing (unused for circle)
  range: number; // cone range / line length
  radius: number; // circle radius / line half-width
  halfAngle: number; // cone half-angle (radians)
}

export type SupportCueKind = 'heal' | 'empower' | 'protect' | 'haste' | 'absorb';

export type GameEvent =
  | {
      t: 'support';
      sourceId: EntityId;
      targetId: EntityId;
      from: Vec2;
      pos: Vec2;
      kind: SupportCueKind;
      natureRelay?: boolean;
      radiant?: boolean;
      rage?: boolean;
      mageTransfer?: boolean;
      bardArt?: BardSupportArt;
      spellWeave?: boolean;
      defenseContact?: 'block' | 'parry';
      preparedContact?: boolean;
    }
  | {
      t: 'hit';
      pos: Vec2;
      amount: number;
      targetId: EntityId;
      side: Side;
      /** item 5: a critical hit — the floating combat text reads it for emphasis. */
      crit?: boolean;
      /** item 5: a backstab (rear-arc melee bonus) — also styled distinctly. */
      backstab?: boolean;
      shadowContact?: boolean;
      echoingCut?: boolean;
      poisonTick?: boolean;
    }
  | {
      t: 'heal';
      pos: Vec2;
      amount: number;
      targetId: EntityId;
      bardReceipt?: boolean;
      riftOrigin?: Vec2;
      vampiricFrom?: Vec2[];
    }
  | {
      t: 'cast';
      silentAnnouncement?: boolean;
      ability: string;
      visualStyle?: import('../content/classes').PlayerAbilityDef['visualStyle'];
      echoOrigin?: { pos: Vec2; angle: number };
      rangedRelease?: 'projectile' | 'arrowRain' | 'arcaneBarrage';
      druidGesture?: DruidGesture;
      sourceId: EntityId;
      pos: Vec2;
      side: Side;
      /** Slot the cast came from (players); absent for boss casts. */
      slot?: ExtSlot;
      /** Boss casts carry their ability's telegraph shape + damage (item 63) so the
       * FX layer can decide screen-shake weight from data instead of a hand-kept id
       * list; absent for player casts. */
      shape?: string;
      damage?: number;
    }
  | {
      // A player/boss ability resolved — carries its effect geometry so the
      // renderer can flash the exact area (§ visual-cues). Cosmetic only.
      t: 'skillArea';
      sourceId: EntityId;
      side: Side;
      color: number; // packed 0xRRGGBB (class color / boss red)
      area: SkillArea;
    }
  | { t: 'death'; id: EntityId; kind: 'player' | 'add' | 'boss'; pos: Vec2; dragon?: boolean }
  | { t: 'spawn'; id: EntityId; kind: 'add'; pos: Vec2 }
  | { t: 'revive'; id: EntityId; pos: Vec2 }
  | { t: 'downed'; id: EntityId; pos: Vec2 }
  | { t: 'dodge'; id: EntityId; pos: Vec2; leap?: boolean; monkWind?: boolean }
  | { t: 'fontRescue'; pos: Vec2 }
  | { t: 'reflection'; pos: Vec2; parryAngle?: number }
  | { t: 'mirrorShatter'; pos: Vec2; angle: number; targetId?: EntityId }
  | { t: 'phaseOrigin'; from: Vec2; to: Vec2 }
  | { t: 'spellGuidance'; pos: Vec2 }
  | { t: 'silenceBreak'; pos: Vec2 }
  | { t: 'fieldDispel'; pos: Vec2; radius: number }
  | { t: 'animalStrike'; sourceId: EntityId; animal: 'bear' | 'wolf'; slot: number; angle: number }
  | {
      t: 'blink';
      id: EntityId;
      from: Vec2;
      to: Vec2;
      presentation?:
        | 'mage'
        | 'door'
        | 'doorRelocation'
        | 'phase'
        | 'entropy'
        | 'shadow'
        | 'rogueShadow'
        | 'rogueDeath'
        | 'affixRift';
      bodyRadius?: number;
      warded?: boolean;
      phased?: boolean;
    }
  | { t: 'telegraph'; pos: Vec2; shape: TelegraphKind }
  | { t: 'enrage'; id: EntityId; pos: Vec2 }
  | { t: 'projectile'; kind: ProjectileKind; pos: Vec2 }
  // A stun failed to land because the target's diminishing returns hit the
  // immunity floor (see combat.applyStun). Renderer flashes "Resisted".
  | { t: 'stunResist'; id: EntityId; pos: Vec2 }
  // A fight just BEGAN (item: fight-start transition) — emitted on the World's first
  // step of a real boss fight (not the reward room / muster hall / practice). Drives a
  // boss-name "Get ready" banner + a camera beat so a fight opens with intent.
  | { t: 'fightStart'; pos: Vec2 }
  // The fight was just won — heroes cheer and fireworks fly (victory lap).
  | { t: 'victory'; pos: Vec2; delay?: number }
  // The party just WIPED (item: party-wipe transition) — the boss won. Drives a somber
  // collapse + a "The warband falls" banner, mirroring the victory lap. Distinct from
  // the hardcore `deadline` cue (which still fires for a closing-chasm timeout too).
  | { t: 'defeat'; pos: Vec2 }
  // Hardcore kill-deadline expired (item 11) — the clock ran out with a boss
  // still up and the band wiped. Drives a "time's up" cue on the final frame.
  | { t: 'deadline'; pos: Vec2 }
  // Hardcore deadline WARNING / escalation banner (items 24/21/27): the countdown
  // is no longer a visual timer — instead the band is warned at 30/15/5s, and told
  // when the chasm opens and closes. Drives a transient center-screen banner.
  | { t: 'deadlineWarn'; pos: Vec2; text: string; good?: boolean }
  // A mid-fight corruption beat just fired (enrage surge, telegraph rain, a
  // healing rift…). Drives a center-screen banner + a world-anchored burst.
  | { t: 'lairEvent'; name: string; pos: Vec2 }
  | { t: 'corruption'; kind: CorruptionKind; name: string; pos: Vec2; good?: boolean }
  // A practice dummy fell and respawned (menu playground only).
  | { t: 'dummyReset'; id: EntityId; pos: Vec2 };

// ---------------------------------------------------------------------------
// Telegraphs
// ---------------------------------------------------------------------------

export type TelegraphKind = 'cone' | 'circle' | 'line';

export interface HoardProp {
  id: EntityId;
  kind: 'vault' | 'coins' | 'urn' | 'wreck';
  pos: Vec2;
  variant: number;
  angle: number;
  state: 'sealed' | 'open' | 'spent';
}

export interface HoardFrontView {
  id: EntityId;
  origin: Vec2;
  angle: number;
  length: number;
  index: 0 | 1;
  phase: 'warning' | 'molten' | 'cooling';
  spill?: boolean;
  age: number;
  contour: Vec2[];
}

export interface DragonSluice {
  pos: Vec2;
  angle: number;
  status: 'ready' | 'armed' | 'draining' | 'recharging';
  remaining: number;
}

export interface DragonWaveView {
  id: EntityId;
  sourceId: EntityId;
  kind: 'breath' | 'gust' | 'landing' | 'tail';
  origin: Vec2;
  angle: number;
  halfAngle: number;
  radius: number;
  progress: number;
  /** Maximum unobstructed distance for each angular sample. */
  reach: number[];
}

export interface Telegraph {
  overcharged?: boolean;
  arenaMark?: ArenaStrikeMark;
  dragonWarning?: 'tail' | 'landing' | 'gust';
  dragonLandingCore?: number;
  dragonFireball?: boolean;
  /** Fractions of cone range visible between its two edges, including both endpoints. */
  waveReach?: number[];
  /** Attack shape whose rays can be intercepted by a projected guard. */
  coverShape?: 'cone' | 'pbaoe' | 'beam';
  /** Which target coordinates move with the displayed caster or live victim. */
  anchor?: 'self' | 'path' | 'tracking';
  targetId?: EntityId;
  kind: TelegraphKind;
  origin: Vec2; // emanation point (boss position for cones/lines)
  angle: number; // radians (cone/line facing)
  range: number; // cone range / line length / circle center distance
  radius: number; // circle radius / half-width proxy
  halfAngle: number; // radians (cone half-angle)
  width: number; // line width
  target: Vec2; // circle center / line end
  remainingWindup: number;
  totalWindup: number;
}

// ---------------------------------------------------------------------------
// Serializable "views" (network + render). A view is the minimal per-entity
// data a remote client needs to draw and interpolate.
// ---------------------------------------------------------------------------

export interface ShadowCommitView {
  id: EntityId;
  slot: ExtSlot;
  origin: Vec2;
  angle: number;
  kind: 'meleeCone' | 'pbaoe';
  range: number;
  radius: number;
  halfAngle: number;
  remaining: number;
  duration: number;
}
export interface ShadowCommitCast {
  id: EntityId;
  slot: ExtSlot;
  origin: Vec2;
  aim: Vec2;
  source: import('../content/classes').PlayerAbilityDef;
  ab: import('../content/classes').PlayerAbilityDef;
  ownerClass: ClassId;
  epoch: number;
  remaining: number;
}

export interface PlayerView {
  departureAlpha?: number;
  weaponWindup?: WeaponWindupView;
  faithProtected?: boolean;
  faithWound?: { amount: number; remaining: number };
  vengeancePursuit?: { target: Vec2; end: Vec2; blocked: boolean };
  fontRecovery?: { progress: number; family?: FontFamily };
  reflectionWard?: { remaining: number };
  shadowCommits?: ShadowCommitView[];
  ancestralRelay?: AncestralView;
  maneuver?: {
    mode: 'push' | 'step';
    portable?: boolean;
    targetId?: EntityId;
    remaining: number;
    dir: Vec2;
    distance: number;
    phase: 'ready' | 'queued' | 'travel' | 'recovery';
  };
  /** Active emitted attacks currently occluded; positional preview, not immunity. */
  waveCover?: EntityId[];
  infernalAperture?: {
    conduitReady?: boolean;
    bulwark?: { pos: Vec2; radius: number };
    entry: Vec2;
    exit: Vec2;
    direction: Vec2;
    remaining: number;
    radius: number;
    emberReady: boolean;
    slot: ExtSlot;
    blocked: string | null;
  };
  guidance?: { remaining: number; slot: ExtSlot; angle: number; name: string };
  guidedBursts?: { slot: ExtSlot; remaining: number; queued: boolean; blocked: string | null }[];
  guidanceOrigin?: { pos: Vec2; target: Vec2; remaining: number; slot: ExtSlot };
  wardingSlots?: ExtSlot[];
  dispelFields?: { id: EntityId; pos: Vec2; radius: number }[];
  fieldTransplants?: FieldTransplantView[];
  palmSweep?: PalmSweepView;
  flowingReadySlots?: ExtSlot[];
  flowingQueuedSlot?: ExtSlot;
  shadowReprise?: {
    anchor: Vec2;
    slot: ExtSlot;
    remaining: number;
    returnRemaining: number;
    prepared: boolean;
    armed: boolean;
    blocked: string | null;
  };
  form?: 'moonBear';
  spiritCompanion?: SpiritCompanionView;
  id: EntityId;
  peerId: string;
  name: string;
  classId: ClassId;
  paladinAura?: {
    kind: 'bulwark' | 'pursuit' | 'renewal' | 'armament';
    radius: number;
    remaining: number;
  };
  pos: Vec2;
  aim: Vec2;
  hp: number;
  maxHp: number;
  /** Authoritative base move speed (class + persistent upgrades); the client
   * predicts its own position with this so upgraded heroes don't rubber-band. */
  moveSpeed: number;
  state: PlayerState;
  cooldowns: Cooldowns;
  buffs: BuffView[];
  /** Authoritative Claim target by active slot; null means no eligible aimed foe.
   * Absent slots do not carry Infernal Claim. Shared by host/peer HUD and renderer. */
  infernalClaimTargets?: Partial<Record<ExtSlot, EntityId | null>>;
  downedTimer: number;
  reviveProgress: number;
  castSlot: ExtSlot | null;
  castTimer: number;
  sculpting?: boolean;
  meteorCharge?: number;
  echoWindup?: { pos: Vec2; angle: number };
  mobileRelease?: import('../content/classes').PlayerAbilityDef['visualStyle'];
  tentacleWindup?: { radius: number; grand: boolean };
  /** The current cast's full duration (castTime × castMult) so the render can show an
   * accurate progress ring even under Focus; 0 when not casting. */
  castTimerMax: number;
  drawingProjectile?: boolean;
  drawProjectileCount?: number;
  druidPounce?: { angle: number; progress: number };
  barbarianLeap?: { angle: number; progress: number };
  monkWind?: { angle: number; progress: number; gale: boolean; crossing?: boolean };
  monkBurstWindup?: { origin: Vec2; progress: number; radius: number; pulling: boolean };
  whirlwindWindup?: { origin: Vec2; radius: number; pulling?: boolean; progress: number };
  rangerPounce?: boolean;
  rangerRoll?: { dir: Vec2; remaining: number; range: number };
  /** Live participation score (prior bosses + this fight), for HUD / pause menu. */
  score: number;
  /** Chosen subclass-skill ids (so clients render + label the sub1/sub2 buttons). */
  subSkills?: string[];
  /** Owned classes for a multiclass hero (index 0 primary; `classId` is active). */
  classes?: ClassId[];
  /** Remaining class-swap gate (seconds); 0/absent = a swap is ready (item 14). */
  swapCd?: number;
  /** Healing vials carried this fight (item 21) — drives the HUD item pip. */
  potions?: number;
}

export interface ForesightView {
  index?: 1 | 2;
  abilityId: string;
  mode: 'fixed' | 'tracking' | 'self' | 'hazards' | 'utility' | 'volley';
  rays?: number;
  shape?: Telegraph;
  targetId?: EntityId;
  range?: number;
}

export interface BossView {
  affixWardRemaining?: number;
  /** Effective cooldown multiplier below half health, from Frenzied alone. */
  affixFrenzyCooldown?: number;
  /** Current movement multiplier from Accelerating alone. */
  affixMoveSpeed?: number;
  corruptionSurge?: { warming: boolean; remaining: number };
  prisonWeakened?: boolean;
  maneuver?: { ownerId: EntityId; dir: Vec2; remaining: number; phase: 'queued' | 'travel' };
  revealed?: ForesightView;
  forethought?: { remaining: number; abilityId?: string; preview?: ForesightView; index?: 1 | 2 };
  taunt?: { targetId: EntityId; remaining: number };
  id: EntityId;
  monsterId: MonsterId;
  pos: Vec2;
  facing: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  telegraph: Telegraph | null;
  buffs: BuffView[];
  /** Endless "type" name prefix (e.g. "Frost") and accent colour, if modified. */
  modName?: string;
  modColor?: number;
  /**
   * Affixes on this boss (Vampiric, Frenzied…). Display-only over the wire: the
   * renderer maps them to an aura colour and the HUD to name chips. Behaviour is
   * resolved host-side. Absent / empty for a plain boss.
   */
  affixes?: AffixId[];
  // Presentation-only: drives boss animation clip selection (see render/sprites).
  // Carried verbatim over the wire (JSON) and never interpolated.
  action: BossActionKind; // 'idle' | 'windup' | 'channel' | 'recover'
  actionProgress?: number; // Dragon skeleton pose during wind-up and recovery.
  abilityId: string | null; // e.g. 'groundSlam', 'fireBreath'; null when idle
}

export interface AddView {
  prisonWeakened?: boolean;
  appearance?: 'skeleton' | 'hatchling';
  echoOf?: MonsterId;
  swarmRole?: 'runner' | 'brute';
  swarmEmergence?: number;
  skeletonMotion?: { distance: number; swing: number; facing: number; moving: boolean };
  maneuver?: { ownerId: EntityId; dir: Vec2; remaining: number; phase: 'queued' | 'travel' };
  id: EntityId;
  pos: Vec2;
  hp: number;
  maxHp: number;
  buffs: BuffView[];
}

export interface GuidedBurstView {
  id: EntityId;
  ownerId: EntityId;
  pos: Vec2;
  radius: number;
  remaining: number;
  angle: number;
  queued: boolean;
  guided: boolean;
}
export interface ProjectileView {
  /** Visual height above the projectile’s ground track. */
  loft?: number;
  unboundThread?: boolean;
  presentation?: Projectile['presentation'];
  reflected?: boolean;
  guidance?: { remaining: number; angle: number };
  returnPhase?: 'out' | 'back';
  returnTurn?: boolean;
  id: EntityId;
  kind: ProjectileKind;
  side: Side;
  pos: Vec2;
  vel: Vec2;
  /** Tint override (item 58); falls back to the per-kind palette when absent. */
  color?: number;
}

export interface ZoneView {
  affixHazard?: GroundZone['affixHazard'];
  contour?: Vec2[];
  healingRift?: true;
  shadowCloud?: GroundZone['shadowCloud'];
  rogueVial?: GroundZone['rogueVial'];
  rogueField?: GroundZone['rogueField'];
  wildWard?: boolean;
  prison?: boolean;
  mageBind?: boolean;
  natureArt?: GroundZone['natureArt'];
  naturePaths?: boolean;
  natureCanopy?: boolean;
  natureFollowing?: boolean;
  followsTarget?: boolean;
  rally?: boolean;
  bardField?: GroundZone['bardField'];
  revivalFont?: FontFamily;
  side?: Side;
  curseStyle?: CurseStyle;
  /** Actual friendly payloads, for color-independent ground markers. */
  supportKinds?: SupportCueKind[];
  id: EntityId;
  kind: ZoneKind;
  pos: Vec2;
  radius: number;
  duration: number;
  remaining: number;
  /** item 12 — while > 0 the zone is ARMING: the renderer draws a telegraph
   * indicator travelling from `armFrom` to `pos` (a filling target ring) instead of
   * the live zone. `armTotal` is the full window for the fill fraction. */
  armRemaining?: number;
  armTotal?: number;
  armFrom?: Vec2;
  /** Themed tint override (affix/corruption hazards); falls back to the palette. */
  color?: number;
}

/** The over-the-wire fight snapshot (host -> clients). */
export interface FontRescueView {
  ownerId: EntityId;
  targetId: EntityId;
  pos: Vec2;
  radius: number;
}
export interface DoorPassageView {
  id: number;
  from: Vec2;
  to: Vec2;
  remaining: number;
  radius: number;
  usedBy?: EntityId[];
}

export interface Snapshot {
  entering?: boolean;
  entryReady?: number;
  entryReveal?: number;
  entryGreeting?: number;
  doorPassages?: DoorPassageView[];

  refuges?: RefugeView[];
  fontRescues?: FontRescueView[];
  tick: number;
  players: PlayerView[];
  /** Every living-or-dying boss in the arena (twin encounters ship several). */
  bosses: BossView[];
  adds: AddView[];
  guidedBursts?: GuidedBurstView[];
  projectiles: ProjectileView[];
  groundZones: ZoneView[];
  apparitions?: ApparitionView[];
  /** Terrain hazards with their current positions and footprints. */
  terrain: TerrainView[];
  /** Static per-run cover obstacles that block ranged attacks. */
  obstacles: ObstacleView[];
  /**
   * World-level telegraphs NOT owned by a boss action — the incoming corruption
   * strikes (rain, vents, a collapsing ring). Carried so clients can dodge them.
   * Absent / empty when nothing is pending.
   */
  telegraphs?: Telegraph[];
  dragonWaves?: DragonWaveView[];
  dragonHoard?: HoardProp[];
  dragonSluices?: DragonSluice[];
  hoardFront?: HoardFrontView;
  events: GameEvent[];
  /** Run seed — drives the renderer's procedural ground tiling (visual only). */
  seed: number;
}

/**
 * What the renderer consumes each frame. Produced by the host directly from
 * `World`, or by the client from interpolated snapshots. A superset of
 * `Snapshot` with local context.
 */
export interface RenderState {
  entering?: boolean;
  entryReady?: number;
  entryReveal?: number;
  entryGreeting?: number;
  transitionShade?: number;
  /** Local walk-up selection cue, anchored to the camp object or changed hero. */
  campSelection?: { pos: Vec2; color: number; age: number };
  doorPassages?: DoorPassageView[];
  refuges?: RefugeView[];
  fontRescues?: FontRescueView[];
  tick: number;
  players: PlayerView[];
  bosses: BossView[];
  adds: AddView[];
  guidedBursts?: GuidedBurstView[];
  projectiles: ProjectileView[];
  groundZones: ZoneView[];
  apparitions?: ApparitionView[];
  terrain: TerrainView[];
  obstacles: ObstacleView[];
  /** World-level corruption telegraphs (see Snapshot.telegraphs). */
  telegraphs?: Telegraph[];
  dragonWaves?: DragonWaveView[];
  dragonHoard?: HoardProp[];
  dragonSluices?: DragonSluice[];
  hoardFront?: HoardFrontView;
  events: GameEvent[];
  seed: number;
  localPlayerId: EntityId | null;
  arena: { w: number; h: number };
  /** Playground totems (local practice world only). */
  totems?: TotemView[];
  /** Reward-room relic pickups (local scene world only). */
  loot?: LootView[];
  /** Reward-room descent vortex (local scene world only), or null/absent. */
  vortex?: VortexView | null;
  /** Diegetic menu stations (local menu/lobby scene only). */
  stations?: StationView[];
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

export type Outcome = 'victory' | 'defeat';

export interface ResultPlayerStat {
  peerId: string;
  name: string;
  classId: ClassId;
  damageDealt: number;
  healingDone: number;
  revives: number;
  deaths: number;
  /** Cumulative participation score across the run (endless keeps accumulating). */
  score: number;
  /**
   * Ephemeral-shop coins earned in THIS fight, ranked by performance (item 21):
   * the top performer banks the most, the tail banks none. 0 on a defeat (a lost
   * boss pays nothing). Clients add their own row's coins to the shop balance.
   */
  coins?: number;
}

export interface FightResult {
  outcome: Outcome;
  timeMs: number;
  stats: ResultPlayerStat[];
  /** Which boss this result is for (the encounter's lead boss). */
  monsterId: MonsterId;
  /** Every boss of the encounter (twin fights list two). Absent = solo. */
  monsterIds?: MonsterId[];
  /**
   * Gauntlet/run context. When a gauntlet fight is won and another boss
   * remains, `nextMonsterId` names it (the host auto-advances). `runIndex` /
   * `runTotal` describe progress through the run (0-based). All null/absent for
   * a plain single-boss fight.
   */
  nextMonsterId?: MonsterId | null;
  /** All bosses of the NEXT encounter (twin fights list two). */
  nextMonsterIds?: MonsterId[] | null;
  runIndex?: number;
  runTotal?: number;
  /**
   * Endless context. `cycle` is the 0-based run cycle (0 = the first run). When a
   * full run is cleared, `endlessAvailable` is true so the victory screen can
   * offer "Continue (Endless)". `modName` names the current elemental type prefix.
   */
  cycle?: number;
  endlessAvailable?: boolean;
  modName?: string;
  /**
   * Hardcore only (items 11 + 21): a wipe is normally terminal, but if the band
   * banked a Second Chance from the ephemeral shop the host can still retry. True
   * = show the Retry button on a hardcore defeat.
   */
  hardcoreRetryAvailable?: boolean;
  /**
   * Deterministic seed for THIS interstitial's reward offers, derived host-side
   * from the master run seed. Every client seeds its own offer roll from it so a
   * shared seed reproduces the same boons between the same bosses (seed mode).
   */
  rewardSeed?: number;
  /** The session's master seed (for display / sharing on the result screen). */
  runSeed?: number;
}
