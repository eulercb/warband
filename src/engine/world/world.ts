import { queueSplitting } from './splitting';
import { applyImpulse } from '../combat/abilities';
import { collectHoardDraughts, generateDragonHoard } from './dragonHoard';
import { placeDragonSluices, strikeDragonProps } from './dragonSluice';
import {
  DRAGON_BREATH_SWEEP,
  DRAGON_BREATH_DURATION,
  DRAGON_BREATH_ADVANCE,
  DRAGON_LANDING_REACH,
  dragonAttackSector,
  dragonBreathOrigin,
} from '../content/dragonAttacks';
import { startDragonWaves, stepDragonWave, dragonWaveView, type DragonWave } from './dragonWaves';
import { bossHurtVolumes, bossOverlapsCircle } from '../combat/bossHurtVolumes';
import { clamp } from '../core/math';
import {
  ARENA_ENTRY_WALK_S,
  ARENA_ENTRY_READY_S,
  ARENA_ENTRY_HOLD_S,
  ARENA_ENTRY_GREETING_S,
  ARENA_ENTRY_REFRAME_S,
  DRAGON_COLLAPSE_S,
} from '../core/constants';
import { CINDERWASH_INTERVAL, CINDERWASH_PUSH, tickCinderwash } from './cinderwash';
import { coverClearance, coverEntry, ejectCover, segmentHitsCover } from './coverGeometry';
import { mobileReleaseTime } from '../content/rangerRelease';
import { advanceDoorPassages, type DoorPassage } from '../combat/dimensionDoor';
import { isPhased, isSteadfast } from '../combat/defense';
import { weaponStyle, weaponWindup } from '../content/weaponTiming';
import { advanceMeleeSequences, type MeleeSequence } from '../combat/abilities';
import { visitRhapsodyRallies } from '../combat/support';
import {
  advanceFaithWound,
  deferFaithDamage,
  faithProtector,
  payFaithWound,
} from '../combat/unyieldingFaith';
import { tickRefuges, refugeViews, clipRefugeStep, expelRefugeOccupants } from '../combat/refuge';
import {
  claimFonts,
  advanceFonts,
  fontAvailable,
  fontForTarget,
  fontCanSaveWipe,
  fontRecoveryView,
  fontRescueViews,
} from '../combat/revivalFont';
import {
  advanceReflection,
  reflectContact,
  redirectParriedProjectile,
  reflectionView,
  resolveReflected,
} from '../combat/reflection';
import {
  advanceGuidance,
  steerProjectile,
  guidanceView,
  guidedProjectileView,
  burstControls,
  burstViews,
  originView,
  takeGuidanceOrigin,
  tryDiscardOrigin,
  tryDetonateBurst,
} from '../combat/guidance';
import { wardingViews, wardingSlots, carriesDispel } from '../combat/warding';
import {
  reserveFieldTransplant,
  tryFieldTransplant,
  fieldTransplantViews,
  maintainFieldTransplants,
} from '../combat/fieldTransplant';
import { poisonAllocation } from '../content/delayedRules';
import {
  prepareCompanionInputs,
  reserveCompanionCommand,
  companionHuntView,
} from '../combat/companions';
import {
  prepareReturningStep,
  returningCaught,
  advanceReturningPosition,
  finishReturningStep,
} from '../combat/returningShot';
import { tickShadowCommits, shadowCommitViews } from '../combat/shadowCommit';
import { monkSubclassCue } from '../combat/monkSubclass';
import { rogueContactCue } from '../combat/roguePresentation';
import { resolvedShadowCommit } from '../content/classes';
import { resolvedPalmSweep } from '../content/classes';
import {
  reservePalmSweep,
  palmSweepView,
  flowingReadySlots,
  bufferFlowAction,
  maintainFlowQueue,
} from '../combat/palmSweep';
import {
  reserveAncestralCast,
  tickAncestralRelay,
  invalidateAncestralRelay,
  ancestralRelayView,
  ancestralOrigin,
} from '../combat/ancestralRelay';
import {
  maneuverCast,
  onManeuverHit,
  tickManeuvers,
  maneuverView,
  invalidateManeuvers,
} from '../combat/battleManeuvers';
import {
  sweepProjectedGuard,
  blockBossPulse,
  bossPulseTargets,
  waveConeReach,
} from '../combat/projectedGuard';
import {
  firstObstacleStop,
  bossChargeTarget,
  vengeancePursuit,
  startVengeancePursuit,
} from '../combat/abilities';
import {
  armForethought,
  closeForethought,
  finishForethought,
  tickForethought,
  forethoughtView,
  forethoughtLegal,
} from '../combat/forethought';
import { walkAroundBulwarks, clipBulwarkStep } from '../combat/apertureMovement';
import {
  onWhisperHit,
  tickWhispers,
  stepFear,
  moveToQuarry,
  takeQuarry,
  zoneWhisperHit,
  stepCharmedAdd,
  hostileAdd,
  apparitionViews,
} from '../combat/whispers';
import { buildGrandStats, activateGrandStats } from '../content/grandStats';
import {
  tickShadowReprise,
  onShadowRepriseHit,
  tryShadowReturn,
  shadowRepriseView,
} from '../combat/shadowReprise';
import {
  tickInfernalApertures,
  tryApertureEmber,
  stepApertureProjectile,
  apertureView,
  apertureBulwarks,
  circleEntry,
  dissolveOverlappedBulwarks,
} from '../combat/infernalAperture';
import { onWhisperRefrainHit, ownsWhisperRefrain } from '../combat/whisperRefrain';
import { grandHistory, type GrandLoadout } from '../content/grandSelections';
import {
  boundedAbility,
  effectiveRecharge,
  rechargeFloor,
  refundRecharge,
  persistentDuration,
} from '../content/abilityLimits';
import {
  applyCoating,
  ownsCoating,
  tickVenoms,
  updateUpgradeZone,
  onUpgradeZoneDamage,
} from '../combat/skillRetouches';
import { maintainMoonForms, inMoonForm, resolveMoonClaws } from '../combat/moonForm';
import { updateCompanions, PACK_BOND } from '../combat/companions';
import { curseDuration, DREAD_DAMAGE_MULT } from '../core/curses';
import { buffView } from '../core/buffView';
import { zoneSupportKinds } from '../combat/visualCues';
import { updatePaladinAuras } from '../combat/paladinAuras';
import { grantAbsorption, maintainAbsorption, OVERFLOW_SECONDS } from '../combat/absorption';
import { onGrandDirectHit } from '../combat/grandCoherence';
/**
 * Warband — authoritative world state + fixed-timestep `step`. PURE TS.
 * Only the host runs a World; clients render interpolated snapshots.
 */
import type {
  Player,
  Buff,
  Boss,
  Add,
  Projectile,
  GroundZone,
  TerrainPatch,
  Obstacle,
  Totem,
  TotemView,
  InputCommand,
  GameEvent,
  Snapshot,
  RenderState,
  PlayerView,
  BossView,
  Telegraph,
  PendingStrike,
  BossAction,
  EntityId,
  ClassId,
  MonsterId,
  AffixId,
  Outcome,
  FightResult,
  AbilitySlot,
  SubSlot,
  ExtSlot,
  Cooldowns,
  TerrainKind,
  Vec2,
} from '../core/types';
import {
  SIM_DT,
  ARENA_W,
  ARENA_H,
  PLAYER_SPAWN_Y,
  ROOM_FRAME_W,
  BACKSTAB_MULT,
  BACKSTAB_REAR_ARC_DEG,
  CRIT_CHANCE_BASE,
  CRIT_MULT_BASE,
  BOSS_DECISION_MIN,
  BOSS_RECOVER_TIME,
  DOWNED_BLEEDOUT,
  REVIVE_RANGE,
  REVIVE_TIME,
  REVIVE_HP_FRAC,
  ZONE_TICK_INTERVAL,
  TERRAIN_TICK_INTERVAL,
  SOFT_ENRAGE_TIME,
  SOFT_ENRAGE_RAMP,
  ADD_DAMAGE,
  ADD_ATTACK_CD,
  SEPARATION_ITERATIONS,
  PLAYER_RADIUS,
  SCORE_HEAL_FACTOR,
  SCORE_PER_REVIVE,
  SCORE_PER_DEATH,
  TWIN_HP_FRAC,
  PACK_EARLY_DMG_EASE,
  TWIN_DMG_FRAC,
  BOSS_HP_SCALE,
  BOSS_REGEN_MAX_FRAC,
  BOSS_INVULN_WINDOW_S,
  HARDCORE_REVIVES_PER_FIGHT,
  HARDCORE_TIME_BUDGET,
  HARDCORE_DEADLINE_MULT,
  HARDCORE_DEADLINE_PACK_BONUS,
  HARDCORE_DEADLINE_WARN_TIMES,
  DEADLINE_CHASM_START,
  DEADLINE_CHASM_CLOSE_RATE,
  DEADLINE_CHASM_MIN,
  DEADLINE_CHASM_DPS_FRAC,
  DEADLINE_CHASM_PULSE,
  DEADLINE_CHASM_RING_COUNT,
  DEADLINE_CORRUPTION_INTERVAL,
  CORRUPTION_COLLAPSE_DAMAGE,
  CORRUPTION_VENT_POOL_DURATION,
  CORRUPTION_VENT_HOT_DURATION,
  CORRUPTION_VENT_POOL_TICK,
  VENT_OVERFLOW_SCALE,
  RIFT_WAKE_SCALE,
  SWARM_EMERGENCE_TIME,
  ADD_HP,
  ADD_MOVE_SPEED,
  ADD_RADIUS,
  AFFIX_VAMPIRIC_FRAC,
  AFFIX_FRENZY_MAX_CDR,
  AFFIX_SPLIT_INTERVAL,
  AFFIX_VOLATILE_ARM_TIME,
  AFFIX_VOLATILE_IMPACT_MULT,
  AFFIX_VOLATILE_ZONE_DURATION,
  AFFIX_VOLATILE_TICK,
  AFFIX_VOLATILE_RADIUS,
  AFFIX_MOLTEN_ARM_TIME,
  AFFIX_MOLTEN_INTERVAL,
  AFFIX_MOLTEN_ZONE_DURATION,
  AFFIX_MOLTEN_TICK,
  AFFIX_MOLTEN_RADIUS,
  AFFIX_WARD_INTERVAL,
  AFFIX_WARD_DEF_MULT,
  AFFIX_WARD_DURATION,
  AFFIX_ACCEL_RAMP,
  AFFIX_ACCEL_MAX,
  AFFIX_OVERCHARGE_SCALE,
  AFFIX_BARBED_INTERVAL,
  AFFIX_BARBED_RADIUS,
  AFFIX_BARBED_FRAC,
  AFFIX_BARBED_MAX,
  AFFIX_BARBED_MEMORY,
  AFFIX_TELEPORT_CD,
  AFFIX_TELEPORT_RANGE,
  AFFIX_TELEPORT_THREATEN,
  AFFIX_TELEPORT_CD_MULT,
  SYNERGY_FIRST_DELAY,
  SYNERGY_INTERVAL,
  SYNERGY_WINDUP,
  SYNERGY_BUFF_DURATION,
  SYNERGY_EMPOWER_MULT,
  SYNERGY_WARD_MULT,
  TERRAIN_SURGE_INTERVAL,
  TERRAIN_SURGE_FUSE,
  ABYSS_SURGE_PULL,
  ABYSS_SURGE_DAMAGE,
  ABYSS_PLUNGE_DAMAGE,
  TIDE_SURGE_PULL,
  TIDE_SURGE_DAMAGE,
  BLOODMIRE_SURGE_PULL,
  BLOODMIRE_SURGE_DAMAGE,
  BRIMSTONE_SURGE_PULL,
  BRIMSTONE_SURGE_DAMAGE,
} from '../core/constants';
import {
  generateCryptTerrain,
  generateDragonTerrain,
  generateTerrain,
  moveCryptFog,
  terrainOverlaps,
  terrainSurgePulse,
} from './terrain';
import { cryptLayout } from './cryptLayout';
import { generateDragonCover, generateCryptCover, generateObstacles } from './obstacles';
import {
  Rng,
  mixSeed,
  vec,
  add as vadd,
  scale as vscale,
  normalize,
  clampLength,
  fromAngle,
  angleOf,
  inRearArc,
} from '../core/math';
// Toroidal (wrap-around) geometry — drop-in replacements for the Euclidean
// sub/dist/distSq so combat measures the shortest path on the
// torus. `wrapPos` canonicalises positions after they move (see §infinite-map).
import { sub, dist, distSq, pointInSegment, wrapPos } from '../core/torus';
import { getClass, cloneAbilities, slowAttackCooldowns } from '../content/classes';
import type { PlayerAbilityDef } from '../content/classes';
import { applyUpgrades } from '../content/upgrades';
import type { UpgradeId } from '../content/upgrades';
import {
  CHAR_UPGRADES,
  previewPlayerStats,
  applyCharUpgrades,
  applySubclassGrands,
  applySubSkillUpgrades,
  previewAbilityTable,
  grandCount,
} from '../content/charUpgrades';
import { consumeMartialFinishers, tickBloodPrice, onHuntWalk } from '../combat/martial';
import {
  consumeSpellSurge,
  consumeEvocation,
  controlledSpellMultiplier,
} from '../combat/spellCombos';
import {
  setSubclassPassive,
  tickSubclassPassives,
  preparedSubclassCritBonus,
} from '../combat/subclassPassives';
import {
  getSubSkill,
  subclassOfSkill,
  subSkillsForClass,
  activeSubclassPassive,
} from '../content/subclasses';
import { coinsForRank } from '../content/ephemeral';
import type { EphemeralStock } from '../content/ephemeral';
import { getMonster, abilityById } from '../content/monsters';
import type { MonsterDef, BossModifier } from '../content/monsters';
import { hasAffix, AFFIXES, triggersVolatile } from '../content/affixes';
import { footprintRadius, moltenFootprint, volatileFootprint } from './affixFootprints';
import { computeScaling } from '../content/scaling';
import type { ScalingResult } from '../content/scaling';
import {
  balanceAdjust,
  bandPowerRatio,
  runClears,
  bossHealScale,
  bossInvulnThresholds,
  NEUTRAL_BALANCE,
} from '../content/balance';
import type { BalanceAdjust } from '../content/balance';
import {
  tickBuffs,
  tickStunDr,
  buffMult,
  hasBuff,
  applyBuff,
  applyStun,
  makeBuff,
  damageBoss,
  damageEcho,
  damageAdd,
  damagePlayer,
  healPlayer,
  coReviveSpeed,
  isRooted,
  cleanseControl,
  castTimeFactor,
  isFlying,
  zoneReachesAir,
  BOSS_INVULN_SOURCE,
  type HitMods,
  type CombatObserver,
} from '../combat/combat';
import {
  clipBoundDestination,
  enforceBoundEnemies,
  prisonDamageFactor,
  recordBoundEnemies,
} from '../combat/otilukeBind';
import { decayThreat, nthThreatTarget } from '../combat/threat';
import {
  resolvePlayerAbility,
  advanceWeaponSwing,
  queueWeaponSwing,
  weaponWindupView,
  findInfernalClaimTarget,
  resolveBossAbility,
  beamTick,
  spawnZone,
  abilityForSlot,
  pullToward,
  stepPlayerGlide,
  stepShove,
} from '../combat/abilities';
import type { BossAbilityDef } from '../content/monsters';
import { advanceCorruptionSurge, stepCorruption, firstCorruptionDelay } from './corruption';
import {
  hoardReservesCorruption,
  hoardFront,
  RIVER_COOL_TIME,
  advanceDragonSluices,
  type HoardRiver,
  type HoardDrain,
  startHoardBreaks,
  stepHoardBreaks,
  type HoardBreaks,
} from './dragonLair';
import { WALLING_SHAPES, overlapsActiveTelegraph } from './grammar';
import { FAIR_TELEGRAPH_GAP } from '../core/constants';

const SLOTS: AbilitySlot[] = ['basic', 'a1', 'a2', 'a3'];
const SUB_SLOTS: SubSlot[] = ['sub1', 'sub2'];

/**
 * Whether a hero's sub-slot skill is usable with their ACTIVE class (item 14). A
 * subclass skill belongs to exactly one class; a multiclass hero who swaps to a
 * different class should not be able to cast (or see) it. A single-class hero — or
 * a skill whose owning class we can't resolve — always passes, so nothing regresses.
 */
function subSlotForActiveClass(p: Player, slot: SubSlot): boolean {
  const idx = slot === 'sub1' ? 0 : 1;
  const id = activeSubSkillIds(p)[idx];
  if (!id) return false;
  const owner = subclassOfSkill(id)?.classId;
  return owner == null || owner === p.classId;
}

/** The (≤2) subclass-skill ids belonging to the hero's ACTIVE class (item 15): a
 *  multiclass hero can hold a full subclass per class, but only wields one at a
 *  time. Drives which two skills bind to sub1/sub2 and what the client is told. */
function activeSubSkillIds(p: Player): string[] {
  return (p.subSkillIds ?? [])
    .filter((id) => subclassOfSkill(id)?.classId === p.classId)
    .slice(0, 2);
}
/**
 * A multiclass swap is INSTANT (item 7) — the gesture never silently rejects, so a
 * rapid A→B→A registers on the fast second press. The anti-exploit lever moved off
 * the swap gesture and onto the kit it hands you: swapping in floors each DAMAGING
 * slot's cooldown to `SWAP_CAST_FLOOR` seconds, so you still can't pump two fresh
 * offensive kits by ping-ponging classes. Utility/mobility slots (dash, blink, heal,
 * buffs, taunt) keep their real cooldown, so a quick defensive dip stays snappy.
 */
const SWAP_CAST_FLOOR = 1.0;
/** Brief cosmetic "just swapped" timer (s) — drives HUD feedback only; never gates. */
const SWAP_FX_CD = 0.3;
// Ephemeral shop consumables (item 21).
/** Healing-vial restore, as a fraction of max HP. */
const EPHEMERAL_POTION_HEAL = 0.4;
/** Phoenix-charm auto-revive HP, as a fraction of max HP. */
const EPHEMERAL_SELFREVIVE_HP = 0.5;
/** Brief invulnerability after a self-revive so you don't instantly re-fall. */
const EPHEMERAL_SELFREVIVE_GRACE = 1.5;
// Passive next-fight perk magnitudes (folded into the stat multipliers at spawn).
const EPHEMERAL_SPEED_MULT = 1.3;
const EPHEMERAL_DAMAGE_MULT = 1.25;
const EPHEMERAL_DEFENSE_MULT = 0.75;

/** Blast-flash color for projectiles that detonate in an area on impact. */
const PROJECTILE_IMPACT_COLOR: Partial<Record<import('../core/types').ProjectileKind, number>> = {
  fireball: 0xff8a3d,
};

const ZERO_INPUT: InputCommand = {
  seq: 0,
  move: { x: 0, y: 0 },
  aim: { x: 1, y: 0 },
  buttons: { basic: false, a1: false, a2: false, a3: false, revive: false },
};

export interface WorldPlayerInit {
  peerId: string;
  name: string;
  classId: ClassId;
  /** Persistent generic upgrades this hero has earned this run (applied at spawn). */
  upgrades?: UpgradeId[];
  /** Persistent character (class) upgrades this hero has earned this run. */
  charUpgrades?: string[];
  grandLoadout?: GrandLoadout;
  /** Chosen subclass-skill ids bound to sub1/sub2 (item 13; up to two). */
  subSkills?: string[];
  /** Additional classes this hero can swap to (item 14). `classId` stays primary. */
  extraClasses?: ClassId[];
  /** Ephemeral-shop perks bought for THIS fight (item 21). Consumed on spawn. */
  ephemeral?: EphemeralStock;
  /** Score carried in from prior bosses this run (endless accumulates it). */
  baseScore?: number;
}

export interface WorldInit {
  monsterId: MonsterId;
  seed: number;
  players: WorldPlayerInit[];
  entrance?: boolean;
  /** Endless cycle (0 = first run) — scales boss HP/damage (scaling.ts). */
  cycle?: number;
  /**
   * MATCH BALANCE (adaptive difficulty): the host's smoothed kill-pace signal
   * across the encounters fought so far (1 = on target, >1 = the band has been
   * killing fast — see content/balance.ts). When provided, the World measures
   * the band's realized power off the freshly-spawned roster and multiplies the
   * resulting hard-capped adjustment into this fight's boss HP / damage
   * scaling. Omitted (tests, playground, menu scenes) = fully neutral.
   */
  pace?: number;
  /** Slot within the current run (0-based) and the run's length, so a multi-boss
   *  pack can be eased against party progression early on (item 10). Default 0/1. */
  runIndex?: number;
  runTotal?: number;
  /** Endless "type" modifier layered on the boss (Frost, Dark, …). */
  modifier?: BossModifier | null;
  /**
   * Extra bosses sharing the arena (twin encounters). Every boss — lead
   * included — then spawns with TWIN_HP_FRAC of its HP and TWIN_DMG_FRAC of its
   * damage so the duo stays survivable.
   */
  coBosses?: MonsterId[];
  /**
   * Boss AFFIXES per boss, aligned with `[monsterId, ...coBosses]`. Rolled by the
   * host (content/affixes.rollAffixes) and applied at spawn. Absent = none, so
   * plain fights and the vast majority of tests are unaffected.
   */
  bossAffixes?: AffixId[][];
  /**
   * Enable mid-fight Corruption events (world/corruption.ts). The host opts in
   * for normal fights, including single fights and the opener.
   */
  corruption?: boolean;
  /**
   * Hardcore run (item 11): corruption beats come far more often and accelerate
   * the longer a fight drags past the expected kill time, revives are limited per
   * fight, and a wipe has no free retry. A deadlier mode for aggressive players.
   */
  hardcore?: boolean;
  /**
   * Practice mode (the walkable menu playground): the dummy respawns instead of
   * granting victory, the party can never wipe to defeat, and interaction
   * totems are placed around the arena.
   */
  practice?: boolean;
  /**
   * Scene mode — a calm, non-combat local world used for diegetic menus:
   * `'reward'` (the between-boss chamber) or `'war'` (the boss-selection war
   * room). In any scene it is heroes only — no boss, no hazards, no totems,
   * abilities are inert, and the sim never "finishes". The scene's interaction
   * objects (relics, vortex, effigies, portals) are owned by the UI harness, not
   * the World (they are non-solid, so the World needs no knowledge of them).
   */
  scene?: 'reward' | 'war';
}

/** Interval (s) at which an endless "type" modifier's aura fires. */
const MOD_AURA_INTERVAL = 3.5;

/**
 * Per-kind terrain SURGE behaviour (item 28). A surging hazard periodically drags
 * every hero caught inside toward its heart; the abyss's bottomless core makes the
 * drag lethal, the Kraken's tide only hauls you deeper into the drowning water.
 * Terrain kinds absent from this table never surge. `color` tints the telegraph.
 */
const ARENA_ENTRY_TRAVEL = 76;

const TERRAIN_SURGE: Partial<
  Record<
    TerrainKind,
    {
      material: import('../core/types').TerrainSurgeKind;
      pull: number;
      surgeDamage: number;
      plunge: number;
      color: number;
    }
  >
> = {
  abyss: {
    material: 'abyss',
    pull: ABYSS_SURGE_PULL,
    surgeDamage: ABYSS_SURGE_DAMAGE,
    plunge: ABYSS_PLUNGE_DAMAGE,
    color: 0x7b5cff,
  },
  tide: {
    material: 'tide',
    pull: TIDE_SURGE_PULL,
    surgeDamage: TIDE_SURGE_DAMAGE,
    plunge: 0,
    color: 0x6cc6ff,
  },
  bloodmire: {
    material: 'bloodmire',
    pull: BLOODMIRE_SURGE_PULL,
    surgeDamage: BLOODMIRE_SURGE_DAMAGE,
    plunge: 0,
    color: 0xd0466a,
  },
  brimstone: {
    material: 'brimstone',
    pull: BRIMSTONE_SURGE_PULL,
    surgeDamage: BRIMSTONE_SURGE_DAMAGE,
    plunge: 0,
    color: 0xff7a3d,
  },
};

/**
 * An in-flight boss-vs-boss BOND (twin/N-boss packs, item 28): the healthiest
 * boss (`casterId`) is winding up a gift to a wounded partner (`partnerId`). If
 * BOTH survive the wind-up the partner is empowered (harder hits) or warded
 * (tankier); killing either mid wind-up cancels it. Host-only; the forming bond
 * is serialized as a line telegraph so the band can read and interrupt it.
 */
interface BossBond {
  casterId: EntityId;
  partnerId: EntityId;
  kind: 'empower' | 'ward';
  fuse: number; // s remaining in the wind-up
  total: number; // full wind-up (drives the telegraph fill)
}

export class World {
  /** Optional host-side combat instrumentation. */
  combatObserver?: CombatObserver;
  players: Player[] = [];
  /** Every boss in the arena. Solo fights have one; twin encounters have two. */
  bosses: Boss[] = [];
  adds: Add[] = [];
  projectiles: Projectile[] = [];
  guidedBursts: import('../core/types').GuidanceCast[] = [];
  groundZones: GroundZone[] = [];
  doorPassages: DoorPassage[] = [];
  /** Telegraphed delayed strikes not tied to a boss (corruption rain / vents). */
  pendingStrikes: PendingStrike[] = [];
  meleeSequences: MeleeSequence[] = [];
  terrain: TerrainPatch[] = [];
  obstacles: Obstacle[] = [];
  /** Playground interaction pillars (practice worlds only; block movement). */
  totems: Totem[] = [];
  events: GameEvent[] = [];

  rng: Rng;
  /**
   * item 5 — a dedicated seeded stream for crit rolls, kept SEPARATE from the main
   * `rng` (boss AI / blinks) so how often the band crits can never perturb boss
   * behaviour. Host-only and deterministic, so a seeded run replays identically.
   */
  private critRng: Rng;
  arena = { w: ARENA_W, h: ARENA_H };
  tick = 0;
  private entranceRemaining = 0;
  victoryDelay = 0;

  get entering(): boolean {
    return this.entranceRemaining > 0;
  }
  elapsed = 0; // seconds
  seed: number;

  scaling: ScalingResult;
  /**
   * MATCH BALANCE adjustment applied to this fight (content/balance.ts): the
   * band's kill pace + measured power, folded into `scaling` at construction.
   * NEUTRAL_BALANCE unless the host fed a pace signal (real hosted fights).
   */
  readonly balance: BalanceAdjust;
  /** Endless cycle + this encounter's slot in the run, for progression-aware pack
   *  easing (item 10). Default cycle 0, slot 0 of a length-1 run. */
  private readonly cycle: number;
  private readonly runIndex: number;
  private readonly runTotal: number;
  /** Def of the encounter's LEAD boss (terrain theme, legacy single-boss paths). */
  monsterDef: MonsterDef;
  modifier: BossModifier | null;
  /** Practice playground: dummy respawns, party can't wipe. */
  practice: boolean;
  /** Scene mode (calm diegetic menu world): no boss, no combat, never ends. */
  scene: 'reward' | 'war' | null;

  /** Mid-fight corruption events enabled for this fight (host-gated). */
  corruptionEnabled: boolean;
  /** Hardcore run: deadlier corruption cadence + limited revives (see item 11). */
  hardcore = false;
  /** Revives remaining this fight (hardcore only; Infinity otherwise). */
  fontSpent = new Set<string>();
  fontRescues: import('../core/types').FontRescue[] = [];
  reviveBudget = Infinity;
  /**
   * Hardcore kill-DEADLINE (item 11): the `elapsed` second at which the band
   * wipes to defeat if any boss still stands. `Infinity` outside hardcore, so a
   * standard fight never times out. Fixed at spawn from the boss count.
   */
  hardcoreDeadline = Infinity;
  /** Seconds until the next corruption beat fires (see world/corruption.ts). */
  corruptionTimer = 0;
  corruptionSurgeWindup = 0;
  /** How many corruption beats have fired (drives variety / anti-repeat). */
  corruptionCount = 0;
  dragonWaves: DragonWave[] = [];
  dragonHoard: NonNullable<Snapshot['dragonHoard']> = [];
  dragonSluices: NonNullable<Snapshot['dragonSluices']> = [];
  hoardRivers: HoardRiver[] = [];
  hoardDrain?: HoardDrain;
  hoardReadyAt = 12;
  cinderwashReadyAt = Infinity;
  cinderwashHit = new Set<number>();
  hoardBreaks?: HoardBreaks;
  /** The last corruption kind fired, so a beat doesn't immediately repeat. */
  lastCorruption: string | null = null;
  /** Deadline warning marks already announced (seconds-remaining) — each fires once. */
  private deadlineWarned = new Set<number>();
  /** Closing-chasm escalation once the deadline passes (items 21/27), or null. */
  get deadlineActive(): boolean {
    return this.deadlineChasm !== null;
  }
  private deadlineChasm: { center: Vec2; radius: number; pulse: number } | null = null;

  tauntTargetId: EntityId | null = null;
  tauntTimer = 0;

  /** Seconds until the next boss-vs-boss bond can form (twin/N-boss packs only). */
  synergyTimer = 0;
  /** The in-flight pack bond winding up, or null (see updateBossSynergy). */
  bond: BossBond | null = null;

  finished = false;
  outcome: Outcome | null = null;
  endMs = 0;

  private nextId = 1;

  constructor(init: WorldInit) {
    this.rng = new Rng(init.seed);
    this.critRng = new Rng(mixSeed(init.seed, 0xc217)); // item 5: isolated crit stream
    this.seed = init.seed;
    this.scaling = computeScaling(init.players.length, init.cycle ?? 0);
    this.cycle = init.cycle ?? 0;
    this.runIndex = init.runIndex ?? 0;
    this.runTotal = init.runTotal ?? 1;
    this.monsterDef = getMonster(init.monsterId);
    this.modifier = init.modifier ?? null;
    this.practice = init.practice ?? false;
    this.scene = init.scene ?? null;
    // Hardcore only bites in a real fight; set it BEFORE the first corruption
    // delay is computed so the opening beat already lands on the deadlier cadence.
    this.hardcore = (init.hardcore ?? false) && !this.practice && this.scene === null;
    this.reviveBudget = this.hardcore ? HARDCORE_REVIVES_PER_FIGHT : Infinity;
    // Corruption only runs in a real fight (never in the menu scenes / playground).
    this.corruptionEnabled = (init.corruption ?? false) && !this.practice && this.scene === null;
    this.corruptionTimer = this.corruptionEnabled ? firstCorruptionDelay(this) : 0;
    this.spawnPlayers(init.players);
    if (init.entrance) {
      this.entranceRemaining = ARENA_ENTRY_WALK_S + ARENA_ENTRY_HOLD_S;
      for (const p of this.players) {
        p.pos.y += ARENA_ENTRY_TRAVEL;
        p.aim = { x: 0, y: -1 };
      }
    }
    // MATCH BALANCE (adaptive difficulty): only a real hosted fight feeds a
    // pace signal. Measure the band as it actually spawned — every reward is
    // applied by now — and turn this encounter's pressure knobs (bounded) so
    // the run stays steadily challenging. Practice / menu scenes stay neutral.
    const pace = this.practice || this.scene !== null ? null : (init.pace ?? null);
    this.balance =
      pace === null
        ? NEUTRAL_BALANCE
        : balanceAdjust(
            pace,
            bandPowerRatio(this.players),
            runClears(this.cycle, this.runIndex, this.runTotal),
          );
    this.scaling.hpMultiplier *= this.balance.hpMult;
    this.scaling.bossDamageMult *= this.balance.dmgMult;
    // A menu scene (reward chamber / war room) is heroes-only: no boss, no
    // hazards, no cover, no totems — only the harness's interaction objects.
    if (this.scene === null) {
      const ids: MonsterId[] = [init.monsterId, ...(init.coBosses ?? [])];
      this.spawnBosses(ids, init.bossAffixes);
      // A shared-arena pack stops ignoring each other after a grace period (item
      // 28): the first cross-boss bond can form once the fight has settled.
      if (this.bosses.length > 1) this.synergyTimer = SYNERGY_FIRST_DELAY;
      const crypt = init.monsterId === 'lich' ? cryptLayout(init.seed, ids.length - 1) : null;
      const dragonLair = init.monsterId === 'dragon';
      if (dragonLair && !this.practice) this.cinderwashReadyAt = CINDERWASH_INTERVAL;
      const spawns = [...this.players, ...this.bosses].map(({ pos, radius }) => ({ pos, radius }));
      if (dragonLair && init.entrance) {
        for (const { pos, radius } of this.players) {
          spawns.push({ pos: { x: pos.x, y: pos.y - ARENA_ENTRY_TRAVEL }, radius });
        }
      }
      this.terrain = this.practice
        ? []
        : crypt
          ? generateCryptTerrain(crypt, ids, init.seed, () => this.allocId())
          : dragonLair
            ? generateDragonTerrain(ids, init.seed, spawns, () => this.allocId())
            : generateTerrain(ids, init.seed, () => this.allocId());
      // Cover obstacles avoid the terrain patches so cover stays readable.
      this.obstacles = this.practice
        ? []
        : crypt
          ? generateCryptCover(crypt.cover, () => this.allocId())
          : dragonLair
            ? generateDragonCover(init.seed, this.terrain, spawns, () => this.allocId())
            : generateObstacles(init.seed, () => this.allocId(), this.terrain);
      if (!this.practice && dragonLair) {
        const avoid = [...spawns, ...this.terrain, ...this.obstacles];
        this.dragonSluices = placeDragonSluices(this.terrain, avoid);
        for (const sluice of this.dragonSluices) avoid.push({ pos: sluice.pos, radius: 38 });
        this.dragonHoard = generateDragonHoard(init.seed, avoid, () => this.allocId());
      }
      if (this.practice) this.spawnTotems();
    }
    // Fix the hardcore kill-deadline now that the pack size is known (item 11).
    this.hardcoreDeadline = this.computeHardcoreDeadline();
  }

  /**
   * The `elapsed` second a hardcore fight is lost on the clock (item 11), or
   * `Infinity` for any non-hardcore fight. A flat budget per boss (party DPS
   * already tracks the boss-HP knobs) plus a bonus per EXTRA boss in a pack.
   */
  private computeHardcoreDeadline(): number {
    if (!this.hardcore || this.bosses.length === 0) return Infinity;
    const extra = this.bosses.length - 1;
    return HARDCORE_TIME_BUDGET * (HARDCORE_DEADLINE_MULT + HARDCORE_DEADLINE_PACK_BONUS * extra);
  }

  /**
   * Seconds left before the hardcore kill-deadline fails the fight (item 11), or
   * `Infinity` outside hardcore. Drives the HUD countdown; clamped at 0.
   */
  deadlineRemaining(): number {
    if (!Number.isFinite(this.hardcoreDeadline)) return Infinity;
    return Math.max(0, this.hardcoreDeadline - this.elapsed);
  }

  /**
   * Hardcore kill-deadline (items 21/24/27). The deadline is neither a visual
   * timer nor an instant wipe: the band gets escalating spoken-banner WARNINGS as
   * it nears (30/15/5s), and when it passes a bottomless CHASM opens and closes in
   * a shrinking ring around the party while corruption redoubles — so everyone is
   * swallowed within a few desperate seconds. No-op outside a hardcore fight, and
   * a kill (no boss alive) stops the clock so victory still wins on the wire.
   */
  private stepDeadline(dt: number): void {
    if (!Number.isFinite(this.hardcoreDeadline)) return;
    if (!this.bosses.some((b) => b.hp > 0)) return;
    const remaining = this.deadlineRemaining();

    // Before the deadline: spoken warnings at 30 / 15 / 5s (item 24, no visual timer).
    if (remaining > 0) {
      const center = { x: this.arena.w / 2, y: this.arena.h / 2 };
      for (const mark of HARDCORE_DEADLINE_WARN_TIMES) {
        if (remaining <= mark && !this.deadlineWarned.has(mark)) {
          this.deadlineWarned.add(mark);
          this.events.push({
            t: 'deadlineWarn',
            pos: center,
            text: `${mark}s — fell it or the Abyss opens`,
          });
        }
      }
      return;
    }

    // Deadline passed: open + close the chasm (items 21/27).
    if (!this.deadlineChasm) {
      this.deadlineChasm = { center: this.aliveCentroid(), radius: DEADLINE_CHASM_START, pulse: 0 };
      this.events.push({
        t: 'deadlineWarn',
        pos: { ...this.deadlineChasm.center },
        text: 'The Abyss opens — flee to the centre!',
      });
      // Bring the next Corruption beat forward as the chasm opens.
      this.corruptionTimer = Math.min(this.corruptionTimer, DEADLINE_CORRUPTION_INTERVAL);
    }
    const chasm = this.deadlineChasm;
    chasm.radius = Math.max(DEADLINE_CHASM_MIN, chasm.radius - DEADLINE_CHASM_CLOSE_RATE * dt);
    const closed = chasm.radius <= DEADLINE_CHASM_MIN + 0.5;

    // Plunge a hero into the void — killed outright (swallowed, not merely downed),
    // so the escalation is truly terminal. The wipe check emits the time's-up cue.
    const swallow = (p: Player): void => {
      if (p.state === 'dead') return;
      if (p.state === 'alive') p.stats.deaths += 1;
      p.state = 'dead';
      p.hp = 0;
      this.events.push({ t: 'death', id: p.id, kind: 'player', pos: { ...p.pos } });
    };

    if (closed) {
      // The ring has bottomed out: the band is fully swallowed, centred stragglers
      // and all. checkEndConditions then ends the run as a defeat + deadline cue.
      for (const p of this.players) swallow(p);
      return;
    }

    // Telegraphed ring of strikes at the closing edge so clients see it squeeze in.
    chasm.pulse -= dt;
    if (chasm.pulse <= 0) {
      chasm.pulse = DEADLINE_CHASM_PULSE;
      this.spawnChasmRing(chasm.center, chasm.radius);
    }

    // Anyone OUTSIDE the shrinking safe circle is being devoured — a heavy fraction
    // of max HP per second (ignores mitigation), killed outright once it bites deep.
    for (const p of this.players) {
      if (p.state === 'dead') continue;
      if (dist(p.pos, chasm.center) > chasm.radius + p.radius) {
        p.hp -= p.maxHp * DEADLINE_CHASM_DPS_FRAC * dt;
        this.events.push({
          t: 'hit',
          pos: { ...p.pos },
          amount: p.maxHp * DEADLINE_CHASM_DPS_FRAC * dt,
          targetId: p.id,
          side: 'player',
        });
        if (p.hp <= 0) swallow(p);
      }
    }
  }

  /** Average position of the still-standing heroes (chasm centre), arena mid if none. */
  private aliveCentroid(): Vec2 {
    const alive = this.players.filter((p) => p.state === 'alive');
    if (alive.length === 0) return { x: this.arena.w / 2, y: this.arena.h / 2 };
    let x = 0;
    let y = 0;
    for (const p of alive) {
      x += p.pos.x;
      y += p.pos.y;
    }
    return { x: x / alive.length, y: y / alive.length };
  }

  /** A telegraphed ring of strikes marking the chasm's closing edge (item 21/27). */
  private spawnChasmRing(center: Vec2, radius: number): void {
    const n = DEADLINE_CHASM_RING_COUNT;
    const dmg = CORRUPTION_COLLAPSE_DAMAGE * this.bossDamageScalar();
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      this.addPendingStrike({
        pos: { x: center.x + Math.cos(ang) * radius, y: center.y + Math.sin(ang) * radius },
        radius: 92,
        fuse: 0.9,
        damage: dmg,
        color: 0x6a2fa0, // void purple
        slowMult: 0.5,
        slowDuration: 1,
      });
    }
  }

  /**
   * Back-compat accessor for the single-boss era: the encounter's first boss.
   * Prefer iterating `bosses` — this exists for tests and single-target logic.
   */
  get boss(): Boss | null {
    return this.bosses[0] ?? null;
  }

  set boss(b: Boss | null) {
    this.bosses = b ? [b] : [];
  }

  /** The MonsterDef a given boss acts by (twin bosses differ from the lead). */
  defOf(boss: Boss): MonsterDef {
    return boss.monsterId === this.monsterDef.id ? this.monsterDef : getMonster(boss.monsterId);
  }

  /**
   * item 7 — is this boss AIRBORNE right now? True for a constant flyer (its def's
   * static `flying`) OR while a timed flight buff is up (a boss that takes off
   * periodically, e.g. the Dragon). The single source of truth for the ground-effect
   * bypass, so both flight kinds behave identically.
   */
  bossFlying(boss: Boss): boolean {
    return this.defOf(boss).flying === true || isFlying(boss);
  }

  /** All bosses still fighting (hp > 0). */
  aliveBosses(): Boss[] {
    return this.bosses.filter((b) => b.hp > 0);
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  allocId(): EntityId {
    return this.nextId++;
  }

  private spawnPlayers(inits: WorldPlayerInit[]): void {
    const n = inits.length;
    const spacing = 90;
    const centerX = this.practice || this.scene !== null ? ROOM_FRAME_W / 2 : this.arena.w / 2;
    const startX = centerX - ((n - 1) * spacing) / 2;
    const y = PLAYER_SPAWN_Y;
    inits.forEach((pi, i) => {
      const cls = getClass(pi.classId);
      const player: Player = {
        id: this.allocId(),
        peerId: pi.peerId,
        name: pi.name,
        classId: pi.classId,
        pos: { x: startX + i * spacing, y },
        aim: { x: 0, y: -1 },
        hp: cls.maxHp,
        maxHp: cls.maxHp,
        moveSpeed: cls.moveSpeed,
        radius: cls.radius,
        state: 'alive',
        downedTimer: 0,
        reviveProgress: 0,
        reviverId: null,
        cooldowns: { basic: 0, a1: 0, a2: 0, a3: 0 },
        castTimer: 0,
        castTimerMax: 0,
        castSlot: null,
        buffs: [],
        cooldownMult: 1,
        castMult: 1,
        damageMult: 1,
        damageTakenMult: 1,
        terrainResist: 0,
        regenPerSec: 0,
        critChance: CRIT_CHANCE_BASE, // item 5: base crit; Deadeye boons stack on top
        critMult: CRIT_MULT_BASE,
        threat: 0,
        stats: { damageDealt: 0, healingDone: 0, revives: 0, deaths: 0 },
        // Private ability table so character upgrades can retune this hero's kit
        // without mutating the shared class data.
        abilities: cloneAbilities(cls.abilities),
        baseScore: pi.baseScore ?? 0,
        prevButtons: { basic: false, a1: false, a2: false, a3: false, revive: false },
        lastSeq: -1,
      };
      // Apply this hero's accumulated run upgrades (may raise maxHp, so do it
      // before the player is considered "at full health"). Generic first, then
      // the class-specific character upgrades that retune the ability table.
      applyUpgrades(player, pi.upgrades);
      player.grandLoadout = pi.grandLoadout;
      const liveHistory = grandHistory(
        pi.classId,
        pi.charUpgrades ?? [],
        pi.grandLoadout,
        pi.subSkills,
      );
      const ordinary = liveHistory.filter((id) => !CHAR_UPGRADES[id]?.grand);
      const neutralGrandStats = pi.grandLoadout
        ? previewPlayerStats(pi.classId, pi.upgrades ?? [], ordinary)
        : undefined;
      applyCharUpgrades(player, liveHistory);
      // Stash the picked char upgrades so subclass grands (item 17) among them can be
      // re-applied to the bound sub-abilities on every rebind (here + on a class swap).
      player.earnedCharUpgradeIds = pi.charUpgrades ?? [];
      player.charUpgradeIds = grandHistory(
        pi.classId,
        pi.charUpgrades ?? [],
        pi.grandLoadout,
        pi.subSkills,
      );
      // Global attack slow-down last, so character cooldown-reduction upgrades
      // still shave a proportional slice off the (doubled) base.
      if (player.abilities) {
        slowAttackCooldowns(player.abilities);
        for (const slot of ['basic', 'a1', 'a2', 'a3'] as const)
          player.abilities[slot] = boundedAbility(player.abilities[slot]);
      }
      // Subclass skills (item 13) — bind up to two to the sub1/sub2 slots.
      this.bindSubSkills(player, pi.subSkills);
      // Multiclass (item 14) — build a resolved kit for each owned class so a swap
      // is instant, and seed per-class cooldown state.
      this.buildMulticlass(player, pi);
      // Ephemeral shop perks bought for THIS fight (item 21): passive combat
      // bursts fold into the stat multipliers; potions/self-revives become
      // in-fight resources. All gone next fight (a fresh World is built each boss).
      this.applyEphemeral(player, pi.ephemeral);
      if (pi.grandLoadout && neutralGrandStats)
        player.classGrandStats = buildGrandStats(
          neutralGrandStats,
          [pi.classId, ...(pi.extraClasses ?? [])],
          pi.charUpgrades ?? [],
          pi.grandLoadout,
          pi.subSkills ?? [],
          (stub) => this.applyEphemeral(stub, pi.ephemeral),
        );
      player.hp = player.maxHp;
      this.players.push(player);
    });
  }

  /**
   * Record the hero's chosen subclass skills and bind the ACTIVE class's two to the
   * sub1/sub2 slots (items 13/15). A multiclass hero can hold a full subclass per
   * class; only the class they're currently wielding contributes usable sub skills,
   * and a class swap re-binds via `rebindActiveSubs`.
   */
  private bindSubSkills(p: Player, ids?: string[]): void {
    if (!ids || ids.length === 0) return;
    const valid = ids.filter((id) => getSubSkill(id));
    if (valid.length === 0) return;
    p.subSkillIds = valid;
    p.cooldowns.sub1 = 0;
    p.cooldowns.sub2 = 0;
    this.rebindActiveSubs(p);
  }

  /** Rebuild sub1/sub2 from the sub skills belonging to the hero's ACTIVE class. */
  private rebindActiveSubs(p: Player): void {
    const active = activeSubSkillIds(p);
    setSubclassPassive(p, activeSubclassPassive(p.classId, active)?.id);
    p.subAbilities = {};
    active.forEach((id, i) => {
      const skill = getSubSkill(id);
      if (!skill) return;
      const slot: SubSlot = i === 0 ? 'sub1' : 'sub2';
      p.subAbilities![slot] = { ...skill.ability, slot, rechargeBase: skill.ability.cooldown };
    });
    // Re-apply any owned SUBCLASS grands (item 17) to the freshly-bound sub-abilities
    // — the sub skills are rebuilt from scratch each rebind, so this stays idempotent.
    applySubclassGrands(
      p,
      grandHistory(
        p.classId,
        p.earnedCharUpgradeIds ?? p.charUpgradeIds ?? [],
        p.grandLoadout,
        p.subSkillIds,
      ),
    );
    // …then any owned per-sub-skill upgrades (item 6), keyed to the exact bound skill.
    applySubSkillUpgrades(p, p.charUpgradeIds);
    for (const slot of ['sub1', 'sub2'] as const)
      if (p.subAbilities[slot]) p.subAbilities[slot] = boundedAbility(p.subAbilities[slot]);
  }

  /**
   * Build a ready-to-swap kit for each of a multiclass hero's classes (item 14).
   * Each extra class's table is resolved (clone + that class's ability upgrades +
   * the global attack slow-down) via previewAbilityTable, so a swap is instant and
   * each class keeps its own cooldown bank.
   */
  private buildMulticlass(p: Player, pi: WorldPlayerInit): void {
    const extra = [...new Set((pi.extraClasses ?? []).filter((c) => c !== pi.classId))];
    if (extra.length === 0) return;
    const zero = (): Cooldowns => ({ basic: 0, a1: 0, a2: 0, a3: 0 });
    p.classes = [pi.classId, ...extra];
    p.classTables = { [pi.classId]: p.abilities! };
    p.classCooldowns = { [pi.classId]: zero() };
    p.swapCd = 0;
    for (const cid of extra) {
      p.classTables[cid] = previewAbilityTable(
        cid,
        grandHistory(cid, pi.charUpgrades ?? [], pi.grandLoadout, pi.subSkills),
      );
      p.classCooldowns[cid] = zero();
    }
  }

  /**
   * Apply a hero's ephemeral-shop purchases for this fight (item 21). Passive
   * perks fold straight into the persistent stat multipliers (so they compose
   * with class upgrades and are predicted correctly on clients via `moveSpeed`);
   * potions and self-revives become live in-fight resources.
   */
  private applyEphemeral(p: Player, stock?: EphemeralStock): void {
    if (!stock) return;
    if (stock.speed) p.moveSpeed *= EPHEMERAL_SPEED_MULT;
    if (stock.damage) p.damageMult *= EPHEMERAL_DAMAGE_MULT;
    if (stock.defense) p.damageTakenMult *= EPHEMERAL_DEFENSE_MULT;
    if (stock.potions && stock.potions > 0) p.potions = stock.potions;
    if (stock.revives && stock.revives > 0) p.selfRevives = stock.revives;
  }

  /** Quaff a carried healing vial (item 21): heal a chunk of max HP, one charge. */
  private tryUsePotion(p: Player): void {
    if ((p.potions ?? 0) <= 0) return;
    if (p.hp >= p.maxHp && !p.faithWound) return;
    p.potions = (p.potions ?? 0) - 1;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + payFaithWound(p, p.maxHp * EPHEMERAL_POTION_HEAL));
    const healed = p.hp - before;
    p.stats.healingDone += healed;
    this.events.push({ t: 'heal', pos: { ...p.pos }, amount: healed, targetId: p.id });
  }

  /** Damage ease for a multi-boss pack, tied to party progression (item 10): full
   *  (1) in endless or by the run's end; softer for an early first-run pack. */
  private packDamageEase(): number {
    if (this.cycle > 0) return 1; // a built endless party takes packs at full strength
    const progress = this.runTotal > 1 ? this.runIndex / (this.runTotal - 1) : 1;
    const p = Math.max(0, Math.min(1, progress));
    return PACK_EARLY_DMG_EASE + (1 - PACK_EARLY_DMG_EASE) * p;
  }

  private spawnBosses(ids: MonsterId[], bossAffixes?: AffixId[][]): void {
    const n = ids.length;
    const twin = n > 1;
    // A shared-arena pack splits its danger budget: each boss is weaker the more
    // of them share the floor (twin ≈ 0.62 HP / 0.8 dmg; a triplet/quad even
    // less), so N-at-once stays chaotic rather than simply N× lethal.
    const hpFrac = twin ? TWIN_HP_FRAC * Math.sqrt(2 / n) : 1;
    // Ease a pack's damage against party progression (item 10): a multi-boss event
    // early in the FIRST run (cycle 0), when the band has barely any upgrades, hits
    // softer, ramping to full by the run's end. Endless cycles pay full (built party).
    const dmgFrac = twin ? TWIN_DMG_FRAC * Math.pow(2 / n, 0.35) * this.packDamageEase() : 1;
    // Progression-aware sustain (item 2) + temp-invuln gate (item 5), measured off
    // the realized band and this fight's difficulty. The practice dummy opts out so
    // sparring keeps its brisk, uncapped self-heal and never turns immune.
    const clears = runClears(this.cycle, this.runIndex, this.runTotal);
    const healScale = bossHealScale(clears, this.balance.powerExcess);
    const strongParty = this.bandIsStrong();
    ids.forEach((id, i) => {
      const def = getMonster(id);
      // The practice dummy is a UI/training target, not a balance target — it
      // keeps its full HP (and its brisk self-heal) so sparring stays smooth.
      const hpScale = def.id === 'dummy' ? 1 : BOSS_HP_SCALE;
      const maxHp = Math.round(def.baseHp * hpScale * this.scaling.hpMultiplier * hpFrac);
      const cooldowns: Record<string, number> = {};
      for (const ab of def.abilities) cooldowns[ab.id] = 0;
      // Spread a duo along the top of the arena so they don't spawn stacked.
      const width = this.practice ? ROOM_FRAME_W : this.arena.w;
      const x = (width * (i + 1)) / (ids.length + 1);
      const affixes = bossAffixes?.[i]?.length ? bossAffixes[i] : undefined;
      // A Teleporting boss that can't normally blink gets a synthetic blink cd so
      // it starts on cooldown like a real blinker rather than vanishing on tick 1.
      const teleports = affixes?.includes('teleporting') ?? false;
      const blinkTimer = def.blink ? def.blink.internalCd : teleports ? AFFIX_TELEPORT_CD : 0;
      this.bosses.push({
        id: this.allocId(),
        monsterId: def.id,
        pos: { x, y: 300 },
        facing: Math.PI / 2,
        hp: maxHp,
        maxHp,
        moveSpeed: def.moveSpeed,
        radius: def.radius,
        phase: 'normal',
        action: {
          kind: 'idle',
          abilityId: null,
          remaining: 0,
          total: 0,
          targetId: null,
          targetPos: null,
          aimAngle: Math.PI / 2,
          channelAccum: 0,
        },
        cooldowns,
        // Stagger pack decisions so their openers don't land the same tick.
        decisionTimer: BOSS_DECISION_MIN * (1 + i * 0.5),
        regen: def.regen,
        regenLockout: 0,
        blinkTimer,
        buffs: [],
        dmgScale: dmgFrac,
        modAura: this.modifier?.aura,
        modColor: this.modifier?.color,
        modAuraTimer: 0,
        affixes,
        // Stagger affix cadences per boss so a duo's waves/pools don't sync up.
        affixTimers: affixes ? this.initialAffixTimers(i) : undefined,
        recentDamageTaken: 0,
        ...this.bossProgressionFields(def, healScale, strongParty),
      });
    });
  }

  /**
   * Item 2 + 5 boss fields: the active-heal damping scale and (for a strong band
   * in a harder/later fight) the descending invuln thresholds. The practice dummy
   * opts out entirely — it keeps full sustain and never turns immune.
   */
  private bossProgressionFields(
    def: MonsterDef,
    healScale: number,
    strongParty: boolean,
  ): { healScale?: number; invulnThresholds?: number[]; invulnNextIdx?: number } {
    if (this.practice || def.id === 'dummy') return {};
    const thresholds = bossInvulnThresholds(
      strongParty,
      def.tier,
      this.cycle,
      this.balance.powerExcess,
    );
    return {
      healScale,
      invulnThresholds: thresholds.length ? thresholds : undefined,
      invulnNextIdx: thresholds.length ? 0 : undefined,
    };
  }

  /**
   * Item 5 — does ANY hero clear the "strong party" bar: a completed multiclass
   * (an extra class carrying its two subclass skills) OR ≥3 grand improvements?
   * Bots count, since they earn upgrades too. Gates the boss invuln mechanic.
   */
  private bandIsStrong(): boolean {
    return this.players.some((p) => {
      if (grandCount(p.charUpgradeIds) >= 3) return true;
      const primary = p.classes?.[0];
      return (p.classes ?? []).some(
        (c) => c !== primary && subSkillsForClass(c, p.subSkillIds ?? []).length >= 2,
      );
    });
  }

  /**
   * Seed each affix's cadence accumulator with a small per-boss offset so a twin
   * pair's molten trails / add waves / wards don't all fire on the same tick, and
   * so the first wave/pool doesn't land the instant the fight opens.
   */
  private initialAffixTimers(index: number): Record<string, number> {
    const jitter = index * 0.9;
    return {
      splitting: -3 + jitter, // first bonus wave lands a few seconds later
      molten: jitter * 0.2,
      warding: -2 + jitter,
      barbed: jitter * 0.3,
    };
  }

  /** Playground interaction pillars: Host / Join / Class / Controls totems. */
  private spawnTotems(): void {
    const w = ROOM_FRAME_W;
    const mk = (kind: Totem['kind'], x: number, y: number): Totem => ({
      id: this.allocId(),
      kind,
      pos: { x, y },
      radius: 34,
      triggerRadius: 76,
    });
    this.totems = [
      mk('host', w * 0.38, 350),
      mk('join', w * 0.62, 350),
      mk('class', w * 0.24, PLAYER_SPAWN_Y),
      mk('controls', w * 0.76, PLAYER_SPAWN_Y),
    ];
  }

  playerIdByPeer(peerId: string): EntityId | null {
    const p = this.players.find((x) => x.peerId === peerId);
    return p ? p.id : null;
  }

  /** Remove a disconnected player mid-fight. Boss is NOT rescaled (per spec). */
  removePlayerByPeer(peerId: string): void {
    const p = this.players.find((x) => x.peerId === peerId);
    if (!p) return;
    if (this.tauntTargetId === p.id) {
      this.tauntTargetId = null;
      this.tauntTimer = 0;
    }
    this.players = this.players.filter((x) => x.peerId !== peerId);
    // Do not trigger defeat purely from a disconnect: only wipe when remaining
    // players are all non-alive (checkEndConditions guards players.length > 0).
    this.checkEndConditions();
  }

  bossDamageScalar(): number {
    const soft =
      this.elapsed > SOFT_ENRAGE_TIME
        ? 1 + SOFT_ENRAGE_RAMP * (this.elapsed - SOFT_ENRAGE_TIME)
        : 1;
    return this.scaling.bossDamageMult * soft;
  }

  // -------------------------------------------------------------------------
  // Main step
  // -------------------------------------------------------------------------

  step(dt: number, inputs: Map<string, InputCommand>): void {
    if (this.finished) {
      advanceGuidance(this, 0);
      return;
    }
    this.events = [];
    this.huntWalks.clear();
    if (this.entering) {
      const step = Math.min(dt, Math.max(0, this.entranceRemaining - ARENA_ENTRY_HOLD_S));
      for (const p of this.players) {
        p.pos.y -= (ARENA_ENTRY_TRAVEL / ARENA_ENTRY_WALK_S) * step;
        const boss = this.bosses[0];
        if (boss && this.entranceRemaining <= ARENA_ENTRY_HOLD_S) {
          p.aim = normalize(sub(boss.pos, p.pos));
          boss.facing = Math.atan2(-p.aim.y, -p.aim.x);
        }
      }
      if (this.tick === 0 && this.bosses[0])
        this.events.push({ t: 'fightStart', pos: { ...this.bosses[0].pos } });
      this.entranceRemaining = Math.max(0, this.entranceRemaining - dt - 1e-10);
      this.tick++;
      return;
    }
    this.elapsed += dt;

    // item: fight-start transition — on the very first step of a REAL boss fight (not
    // the reward room / muster hall / practice), announce the fight so it opens with a
    // boss-name banner + camera beat instead of a hard cut. Peer-synced via the snapshot.
    if (this.tick === 0 && this.scene === null && !this.practice && this.bosses.length > 0) {
      this.events.push({ t: 'fightStart', pos: { ...this.bosses[0].pos } });
    }

    tickVenoms(this, dt);
    let faithDowned = false;
    for (const p of this.players) if (advanceFaithWound(this, p, dt)) faithDowned = true;
    if (faithDowned) this.checkDownedTransitions();
    this.tickTimers(dt);
    maintainMoonForms(this);
    tickWhispers(this, dt);
    tickShadowReprise(this, dt);
    tickShadowCommits(this, dt);
    tickAncestralRelay(this);
    tickInfernalApertures(this, dt);
    tickRefuges(this, dt);
    maintainFieldTransplants(this);
    this.maintainCloseBursts();
    for (const p of this.players) advanceWeaponSwing(this, p, inputs.get(p.peerId)?.aim);
    const boundEnemies = new Map<Boss | Add, GroundZone>();
    recordBoundEnemies(this, boundEnemies);
    const doorWalkOrigins = this.doorPassages.length
      ? new Map(this.players.map((p) => [p.id, { ...p.pos }]))
      : undefined;
    this.applyInputs(dt, inputs);
    advanceDoorPassages(this, dt, inputs, doorWalkOrigins);
    this.stepGlides(dt); // item 2: advance in-progress dash/leap glides host-side
    this.stepShoves(dt); // Hero slides advance here; enemy impulses combine after hits.
    this.checkDownedTransitions();
    this.auraClock = updatePaladinAuras(this, dt, this.auraClock);
    maintainFieldTransplants(this);
    this.updateRevive(dt, inputs);
    advanceFonts(this, dt);
    dissolveOverlappedBulwarks(this);
    visitRhapsodyRallies(this);
    resolveMoonClaws(this);
    advanceMeleeSequences(this);
    this.updateProjectiles(dt);
    collectHoardDraughts(this);
    this.updateZones(dt);
    updateCompanions(this, dt);
    this.updatePendingStrikes(dt);
    advanceDragonSluices(this, dt);
    if (this.hoardBreaks && !stepHoardBreaks(this, this.hoardBreaks, dt))
      this.hoardBreaks = undefined;
    this.updateTerrain(dt);
    this.checkDownedTransitions();
    expelRefugeOccupants(this);
    enforceBoundEnemies(this, boundEnemies);
    recordBoundEnemies(this, boundEnemies);
    tickManeuvers(this, dt);
    enforceBoundEnemies(this, boundEnemies);
    this.dragonWaves = this.dragonWaves.filter((wave) => {
      const firstHit = this.events.length;
      this.applyVampiric(wave.boss, stepDragonWave(this, wave, dt), firstHit);
      return wave.boss.hp > 0 && wave.age < wave.duration + 0.14;
    });
    advanceCorruptionSurge(this, dt);
    this.updateBosses(dt);
    // Boss-vs-boss synergy (twin/N-boss packs): a telegraphed bond that empowers
    // or wards a wounded partner. Inert for a lone boss (guards on pack size).
    this.updateBossSynergy(dt);
    this.updateAdds(dt);
    // Mid-fight corruption beats (host-gated) — may add pending strikes, zones,
    // adds or boss buffs that resolve on subsequent ticks.
    if (this.corruptionEnabled && (!this.hoardBreaks || !hoardReservesCorruption(this.hoardBreaks)))
      stepCorruption(this, dt);
    if (!this.hoardBreaks && this.elapsed >= this.hoardReadyAt && this.monsterDef.id === 'dragon') {
      this.hoardBreaks = startHoardBreaks(this);
      if (this.hoardBreaks) this.hoardReadyAt = this.elapsed + 34;
    }
    tickCinderwash(this);
    // Hardcore kill-deadline warnings + closing-chasm escalation (items 21/24/27).
    this.stepDeadline(dt);
    decayThreat(this.players, dt);
    this.tauntTimer = Math.max(0, this.tauntTimer - dt);
    dissolveOverlappedBulwarks(this);
    this.separateAndClamp();
    enforceBoundEnemies(this, boundEnemies);
    dissolveOverlappedBulwarks(this);
    for (const [p, walk] of this.huntWalks) {
      if (p.glide || p.shove || this.events.some((e) => e.t === 'blink' && e.id === p.id)) continue;
      const intended = Math.hypot(walk.move.x, walk.move.y);
      const delta = sub(p.pos, walk.from);
      if (intended <= 0 || Math.hypot(delta.x, delta.y) > intended + 0.001) continue;
      const forward = (delta.x * walk.move.x + delta.y * walk.move.y) / intended;
      onHuntWalk(p, Math.max(0, Math.min(intended, forward)));
    }
    this.checkDownedTransitions();
    updatePaladinAuras(this, 0, 0);
    updateCompanions(this, 0);
    maintainMoonForms(this);
    this.maintainCloseBursts();
    this.checkEndConditions();

    this.tick++;
  }

  private auraClock = 0;
  private huntWalks = new Map<Player, { from: Vec2; move: Vec2 }>();

  private tickTimers(dt: number): void {
    for (const p of this.players) {
      if (p.paladinAura) p.paladinAura.remaining -= dt;
      maintainAbsorption(p);
      tickBloodPrice(p, dt);
      tickBuffs(p, dt);
      tickSubclassPassives(p, dt);
      tickStunDr(p, dt);
      // Passive regeneration (Renewal upgrade) — only while up and fighting.
      if (p.regenPerSec > 0 && p.state === 'alive' && p.hp > 0) {
        p.hp = Math.min(p.maxHp, p.hp + payFaithWound(p, p.regenPerSec * dt));
      }
      for (const locks of Object.values(p.rechargeLocks ?? {}))
        for (const slot of Object.keys(locks) as ExtSlot[])
          locks[slot] = Math.max(0, (locks[slot] ?? 0) - dt);
      p.upgradeRefundRemaining = Math.max(0, (p.upgradeRefundRemaining ?? 0) - dt);
      p.cooldowns.basic = Math.max(0, p.cooldowns.basic - dt);
      p.cooldowns.a1 = Math.max(0, p.cooldowns.a1 - dt);
      p.cooldowns.a2 = Math.max(0, p.cooldowns.a2 - dt);
      p.cooldowns.a3 = Math.max(0, p.cooldowns.a3 - dt);
      // Subclass-skill cooldowns (present only when a skill is bound).
      if (p.cooldowns.sub1 != null) p.cooldowns.sub1 = Math.max(0, p.cooldowns.sub1 - dt);
      if (p.cooldowns.sub2 != null) p.cooldowns.sub2 = Math.max(0, p.cooldowns.sub2 - dt);
      // Multiclass swap gate + per-class cooldown decay for the INACTIVE classes,
      // so a swapped-away kit keeps recovering while you fight with another.
      if (p.swapCd != null && p.swapCd > 0) p.swapCd = Math.max(0, p.swapCd - dt);
      this.tickInactiveClassCooldowns(p, dt);

      if (p.castTimer > 0) {
        const was = p.castTimer;
        // item 9 — a SLUGGISH hero's cast bar advances slower (dt / factor), so a
        // boss curse / venom that catches a caster mid-spell delays the payoff.
        p.castTimer = Math.max(
          0,
          p.castTimer - dt / (mobileReleaseTime(p.castAbility) ? 1 : castTimeFactor(p)),
        );
        if (was > 0 && p.castTimer === 0 && p.castSlot) {
          const slot = p.castSlot;
          const reserved = p.castAbility;
          p.castAbility = undefined;
          p.castSlot = null;
          p.castTimerMax = 0; // cast finished; the bar clears
          if (p.state === 'alive' && !hasBuff(p, 'stun')) {
            resolvePlayerAbility(this, p, slot, { x: 0, y: 0 }, reserved);
            if (reserved && persistentDuration(reserved) > 0) {
              const recovery = rechargeFloor({ ...reserved, castTime: 0 }, slot, p.castMult);
              p.cooldowns[slot] = Math.max(p.cooldowns[slot] ?? 0, recovery);
              p.rechargeLocks ??= {};
              p.rechargeLocks[p.classId] ??= {};
              p.rechargeLocks[p.classId]![slot] = Math.max(
                p.rechargeLocks[p.classId]![slot] ?? 0,
                recovery,
              );
            }
          }
        }
      }

      if (p.state === 'downed') {
        if (fontForTarget(this, p)?.source.family !== 'rebirth') p.downedTimer -= dt;
        if (p.downedTimer <= 0) {
          p.state = 'dead';
          this.events.push({ t: 'death', id: p.id, kind: 'player', pos: { ...p.pos } });
        }
      }
    }
  }

  private applyInputs(dt: number, inputs: Map<string, InputCommand>): void {
    for (const p of this.players) {
      const cmd = inputs.get(p.peerId) ?? ZERO_INPUT;
      prepareCompanionInputs(this, p, cmd.buttons);
      maintainFlowQueue(this, p);
      if (p.state !== 'alive') {
        p.prevButtons = { ...cmd.buttons };
        continue;
      }

      p.maneuverMove = normalize(cmd.move);
      // aim (always allowed)
      if (cmd.aim.x !== 0 || cmd.aim.y !== 0) p.aim = normalize(cmd.aim);

      p.aimPoint =
        cmd.aimPoint &&
        Number.isFinite(cmd.aimPoint.x) &&
        Number.isFinite(cmd.aimPoint.y) &&
        dist(p.pos, cmd.aimPoint) <= 1200
          ? { ...cmd.aimPoint }
          : undefined;

      // Ephemeral healing vial (item 21) — quaffed with the item button. A
      // consumable, not an ability, so it works even while stunned or mid-cast
      // (a clutch escape). Edge-triggered; inert in the calm reward scene.
      if (this.scene === null && (cmd.buttons.item ?? false) && !(p.prevButtons.item ?? false)) {
        this.tryUsePotion(p);
      }

      const stunned = hasBuff(p, 'stun');
      const casting = p.castTimer > 0 && !mobileReleaseTime(p.castAbility);
      // item 2: a committed dash/leap owns the hero for its brief glide — normal
      // walking and firing another ability are held until it lands (like a cast).
      const gliding = p.glide != null;
      // item 2: while a forced-move slide carries the hero (knockback / pull), the
      // shove owns their position — input movement + abilities hold until it lands,
      // so the push travels its full distance rather than being walked out of.
      const shoved = p.shove != null;
      if (gliding && !stunned && !shoved && this.scene === null) {
        for (const slot of [...SLOTS, ...SUB_SLOTS]) {
          if (
            cmd.buttons[slot] &&
            !p.prevButtons[slot] &&
            bufferFlowAction(this, p, slot, normalize(cmd.move), p.aim)
          )
            break;
        }
      }

      if (!stunned && !casting && !gliding && !shoved) {
        const move = clampLength(cmd.move, 1);
        const speed = p.moveSpeed * buffMult(p, 'moveSpeed');
        const walk = vscale(move, speed * dt);
        if (
          this.scene === null &&
          !isRooted(p) &&
          p.buffs.some((b) => b.kind === 'wolfHunt' && b.remaining > 0)
        )
          this.huntWalks.set(p, { from: { ...p.pos }, move: walk });
        p.pos = vadd(p.pos, walk);

        // The reward chamber is a calm, no-combat scene: the hero walks freely
        // but abilities are inert (no stray projectiles, and no cast-time root
        // locking the hero mid-stride while they walk to a relic or the vortex).
        if (this.scene === null) {
          const moveDir = normalize(move);
          for (const slot of SLOTS) {
            // Edge-triggered by default; with auto-fire, a held button repeats
            // (tryUseAbility still gates on cooldown, so it fires at cadence).
            const held = cmd.buttons[slot];
            const fired = cmd.autofire ? held : held && !p.prevButtons[slot];
            if (p.glide || p.castTimer > 0) break;
            if (fired) this.tryUseAbility(p, slot, moveDir, !p.prevButtons[slot]);
          }
          // Subclass skills (item 13) — same edge / autofire rules, but only while
          // wielding the class the skill belongs to (item 14: a multiclass hero's
          // sub skills go dormant when they swap to a class that doesn't own them).
          for (const slot of SUB_SLOTS) {
            if (!p.subAbilities?.[slot]) continue;
            if (!subSlotForActiveClass(p, slot)) continue;
            const held = cmd.buttons[slot] ?? false;
            const fired = cmd.autofire ? held : held && !(p.prevButtons[slot] ?? false);
            if (p.glide || p.castTimer > 0) break;
            if (fired) this.tryUseAbility(p, slot, moveDir, !p.prevButtons[slot]);
          }
          if (!gliding && p.glide) {
            const launched = p.glide.palmSweep?.cast.slot ?? p.glide.ab.slot;
            for (const slot of [...SLOTS, ...SUB_SLOTS]) {
              if (
                slot !== launched &&
                cmd.buttons[slot] &&
                !p.prevButtons[slot] &&
                bufferFlowAction(this, p, slot, moveDir, p.aim)
              )
                break;
            }
          }
          // Multiclass swap (item 14) is no longer driven off the raw button here:
          // the client owns the tap-vs-hold gesture (a quick tap cycles, a hold
          // opens the class radial) and drives it through `requestClassSwap` so a
          // hold can't accidentally cycle on the initial press. See net protocol
          // `swap` + `requestClassSwap` below.
        }
      }

      p.prevButtons = { ...cmd.buttons };
    }
  }

  /** item 2 — advance every hero's in-progress dash/leap glide one tick, so the
   *  travel is host-authoritative and replicates through the snapshot pipeline. */
  private stepGlides(dt: number): void {
    for (const p of this.players) {
      if (p.glide) stepPlayerGlide(this, p, dt);
      maintainFlowQueue(this, p);
      if (!p.glide && p.flowQueue) {
        const queued = p.flowQueue;
        delete p.flowQueue;
        this.tryUseAbility(p, queued.slot, queued.move, true, queued.aim);
      }
    }
  }

  /**
   * item 2 — advance every in-progress forced-move slide (knockback / pull / grab)
   * one tick for heroes, so a push/pull visibly travels to
   * its endpoint instead of teleporting. Host-authoritative; the intermediate
   * positions replicate + interpolate to peers through the snapshot pipeline.
   * Enemy impulses advance in tickManeuvers after all hits, including projectile
   * hits that start steering, so existing knockback is never integrated twice. A
   * felled hero drops its shove (no ghost-sliding a corpse).
   */
  private stepShoves(dt: number): void {
    for (const p of this.players) {
      if (p.state !== 'alive') p.shove = null;
      else stepShove(this, p, dt);
    }
  }

  private tryUseAbility(
    p: Player,
    slot: ExtSlot,
    moveDir: Vec2,
    fresh = false,
    capturedAim?: Vec2,
  ): void {
    const original = abilityForSlot(p, slot);
    if (!original) return; // sub slot with no bound skill
    if (tryDetonateBurst(this, p, slot, fresh)) return;
    if (tryApertureEmber(this, p, slot, fresh)) return;
    if (tryFieldTransplant(this, p, slot, fresh)) return;
    if (tryShadowReturn(this, p, slot, fresh)) return;
    if (tryDiscardOrigin(this, p, slot, fresh)) return;
    if ((p.cooldowns[slot] ?? 0) > 0 || (p.weaponWindup && weaponWindup(weaponStyle(original))))
      return;
    if (hasBuff(p, 'silence') && slot !== 'basic' && !carriesDispel(original)) return;
    if (hasBuff(p, 'stun') || p.castTimer > 0) return;
    if (
      (original.kind === 'dash' || original.kind === 'blink') &&
      isRooted(p) &&
      !original.steadfastDuration
    )
      return;
    if (
      original.infernalClaim &&
      !findInfernalClaimTarget(this, p, boundedAbility(original, this.arena))
    )
      return;

    const pursuit = fresh && slot === 'basic' ? vengeancePursuit(this, p, original) : undefined;
    const ab = {
      ...consumeMartialFinishers(p, consumeSpellSurge(p, consumeEvocation(p, original), this)),
    };
    ab.guidanceOriginFresh = fresh;
    ab.fieldTransplantCast = reserveFieldTransplant(this, p, original, slot);
    ab.companionCommand = reserveCompanionCommand(p, original, slot, fresh);
    if (resolvedShadowCommit(ab)) ab.castTime = 0;
    if (capturedAim || (ab.flowUsed && resolvedPalmSweep(ab)) || resolvedShadowCommit(ab))
      ab.flowAim = { ...(capturedAim ?? p.aim) };
    ab.maneuverCast = maneuverCast(p, ab, moveDir, fresh);
    ab.palmSweepCast = reservePalmSweep(this, p, ab, slot, moveDir, ab.flowAim ?? p.aim);
    ab.ancestralCast = reserveAncestralCast(this, p, ab, slot);
    let nextCd = effectiveRecharge(ab, p.cooldownMult, p.castMult, slot);
    const beat =
      slot === 'basic'
        ? undefined
        : p.buffs.find((b) => b.kind === 'rallyingBeat' && b.remaining > 0);
    p.rechargeLocks ??= {};
    p.rechargeLocks[p.classId] ??= {};
    const lockedRecharge = rechargeFloor(ab, slot, p.castMult);
    p.rechargeLocks[p.classId]![slot] = lockedRecharge;
    if (beat && nextCd > lockedRecharge) {
      nextCd = Math.max(lockedRecharge, nextCd - beat.mult);
      p.buffs.splice(p.buffs.indexOf(beat), 1);
    }
    const mobileTime = mobileReleaseTime(ab);
    const prepareTime = mobileTime || (ab.castTime ?? 0) * p.castMult;
    if (prepareTime > 0) {
      delete p.weaponWindup;
      p.castTimer = prepareTime;
      p.castTimerMax = p.castTimer; // full duration, so the render's cast bar is accurate under Focus
      p.castSlot = slot;
      ab.guidanceOrigin = takeGuidanceOrigin(this, p, ab);
      p.castAbility = ab;
      p.cooldowns[slot] = nextCd;
      this.events.push({
        t: 'cast',
        ability: `${ab.name} (cast)`,
        ...((ab.visualStyle === 'barbarianWhirlwind' ||
          ab.visualStyle === 'monkBurst' ||
          ab.visualStyle === 'monkStrike' ||
          ab.visualStyle === 'berserkerChain') && {
          visualStyle: ab.visualStyle,
        }),
        sourceId: p.id,
        pos: { ...p.pos },
        side: 'player',
        slot,
      });
    } else {
      // Commit before instant effects: refunds earned by this cast must not be overwritten.
      p.cooldowns[slot] = nextCd;
      if (pursuit && !pursuit.blocked) startVengeancePursuit(this, p, ab, pursuit);
      else if (!queueWeaponSwing(this, p, ab, moveDir))
        resolvePlayerAbility(this, p, slot, moveDir, ab);
    }
  }

  // --- Multiclass (item 14) --------------------------------------------------

  /** Tap-swap to the NEXT owned class (per-class cooldowns preserved). */
  private cycleClass(p: Player): void {
    if (!p.classes || p.classes.length < 2) return;
    const cur = p.classes.indexOf(p.classId);
    const next = p.classes[(cur + 1) % p.classes.length];
    this.setActiveClass(p, next);
  }

  /**
   * Host-authoritative multiclass swap request for a peer (item 14). The single
   * deterministic entry point both the tap-cycle and the hold-to-open class radial
   * resolve through: with `target` it swaps directly to that class (the radial),
   * without it cycles to the next owned class (a quick tap). Validated — a target
   * the hero doesn't own is ignored, dead/downed heroes can't swap, and swaps are
   * inert outside a real fight — so a misbehaving client can't force a bad swap.
   * The swap-gate + per-class cooldowns are enforced by `setActiveClass`.
   */
  requestClassSwap(peerId: string, target?: ClassId): void {
    if (this.scene !== null) return; // only in a live fight, never a menu scene
    const p = this.players.find((x) => x.peerId === peerId);
    if (!p || p.state !== 'alive') return;
    if (target != null) {
      if (!p.classes || !p.classes.includes(target)) return; // must own the target
      this.setActiveClass(p, target);
    } else {
      this.cycleClass(p);
    }
  }

  /**
   * Swap the hero's active class. The previous kit's cooldowns are stashed and the
   * target kit's restored, so "all cooldowns are respected per class" (item 14).
   * The swap itself is INSTANT (item 7) — it never rejects on a timer, so a rapid
   * A→B→A registers immediately. Free-cast spam is instead blocked by flooring the
   * restored offensive cooldowns (see floorSwapOffensiveCooldowns). Subclass skills
   * persist across swaps.
   */
  setActiveClass(p: Player, classId: ClassId): void {
    if (p.classId === classId || !p.classTables || !p.classCooldowns) return;
    const table = p.classTables[classId];
    if (!table) return;
    // Stash the current class's base-slot AND subclass-slot cooldowns: each class
    // carries its own subclass (item 15), so sub1/sub2 are per-class too now.
    p.classCooldowns[p.classId] = {
      basic: p.cooldowns.basic,
      a1: p.cooldowns.a1,
      a2: p.cooldowns.a2,
      a3: p.cooldowns.a3,
      sub1: p.cooldowns.sub1,
      sub2: p.cooldowns.sub2,
    };
    invalidateManeuvers(this, p);
    invalidateAncestralRelay(p);
    p.palmEpoch = (p.palmEpoch ?? 0) + 1;
    p.shadowCommitEpoch = (p.shadowCommitEpoch ?? 0) + 1;
    p.transplantEpoch = (p.transplantEpoch ?? 0) + 1;
    p.castEpoch = (p.castEpoch ?? 0) + 1;
    delete p.weaponWindup;
    p.fontEpoch = (p.fontEpoch ?? 0) + 1;
    delete p.guidance;
    delete p.fieldTransplants;
    p.companionEpoch = (p.companionEpoch ?? 0) + 1;
    delete p.companionPresses;
    delete p.shadowCommits;
    delete p.flowQueue;
    if (p.glide?.palmSweep || p.glide?.vengeancePursuit) p.glide = null;
    delete p.infernalAperture;
    this.projectiles = this.projectiles.filter(
      (shot) => shot.ownerId !== p.id || (!shot.apertureTransit && !shot.returningShot),
    );
    p.classId = classId;
    if (p.grandLoadout)
      p.charUpgradeIds = grandHistory(
        classId,
        p.earnedCharUpgradeIds ?? [],
        p.grandLoadout,
        p.subSkillIds,
      );
    p.abilities = table;
    activateGrandStats(p, p.classGrandStats?.[classId]);
    const cds = p.classCooldowns[classId] ?? { basic: 0, a1: 0, a2: 0, a3: 0 };
    p.cooldowns = {
      basic: cds.basic,
      a1: cds.a1,
      a2: cds.a2,
      a3: cds.a3,
      sub1: cds.sub1 ?? 0,
      sub2: cds.sub2 ?? 0,
    };
    // Swap sub1/sub2 to the new class's subclass skills (or clear if it has none).
    this.rebindActiveSubs(p);
    // Anti-exploit (item 7): the swap is free, but the OFFENSIVE kit it hands you is
    // not hot on arrival — floor each damaging slot so ping-ponging classes can't
    // stack two fresh bursts. Runs after rebindActiveSubs so the sub slots exist.
    this.floorSwapOffensiveCooldowns(p);
    p.castTimer = 0;
    p.castTimerMax = 0;
    p.castSlot = null;
    p.castAbility = undefined;
    p.swapCd = SWAP_FX_CD; // cosmetic only — the swap already happened
  }

  /**
   * Floor every DAMAGING slot of the freshly-swapped-in kit to `SWAP_CAST_FLOOR`
   * (item 7). Only raises a cooldown, never lowers one, so a slot already deeper on
   * cooldown is untouched. Heals, buffs, taunts and pure mobility (dash/blink with
   * no landing damage) are left instant so a quick defensive dip stays responsive.
   */
  private floorSwapOffensiveCooldowns(p: Player): void {
    const isOffensive = (ab?: PlayerAbilityDef): boolean => {
      if (!ab || ab.kind === 'heal' || ab.kind === 'buffAlly') return false;
      return (ab.damage ?? 0) > 0 || (ab.zoneTickDamage ?? 0) > 0 || (ab.landingDamage ?? 0) > 0;
    };
    const table = p.abilities ?? getClass(p.classId).abilities;
    for (const slot of SLOTS) {
      if (isOffensive(table[slot])) {
        p.cooldowns[slot] = Math.max(p.cooldowns[slot], SWAP_CAST_FLOOR);
      }
    }
    for (const slot of SUB_SLOTS) {
      if (isOffensive(p.subAbilities?.[slot])) {
        p.cooldowns[slot] = Math.max(p.cooldowns[slot] ?? 0, SWAP_CAST_FLOOR);
      }
    }
  }

  /** Decay the saved cooldowns of the classes the hero is NOT currently wielding. */
  private tickInactiveClassCooldowns(p: Player, dt: number): void {
    if (!p.classCooldowns) return;
    for (const cid of Object.keys(p.classCooldowns)) {
      if (cid === p.classId) continue;
      const c: Cooldowns = p.classCooldowns[cid];
      c.basic = Math.max(0, c.basic - dt);
      c.a1 = Math.max(0, c.a1 - dt);
      c.a2 = Math.max(0, c.a2 - dt);
      c.a3 = Math.max(0, c.a3 - dt);
      if (c.sub1 != null) c.sub1 = Math.max(0, c.sub1 - dt);
      if (c.sub2 != null) c.sub2 = Math.max(0, c.sub2 - dt);
    }
  }

  private updateRevive(dt: number, inputs: Map<string, InputCommand>): void {
    for (const d of this.players) {
      if (d.state !== 'downed') continue;
      // item 10: count EVERY ally reviving this hero (not just the first), so more
      // hands make the revive faster. The first in-range ally is credited with the
      // revive for score; the tally drives the co-revive speed-up.
      let reviver: Player | null = null;
      let reviverCount = 0;
      for (const p of this.players) {
        if (p.state !== 'alive') continue;
        const cmd = inputs.get(p.peerId);
        if (!cmd || !cmd.buttons.revive) continue;
        if (dist(p.pos, d.pos) <= REVIVE_RANGE + p.radius + d.radius) {
          reviverCount += 1;
          if (!reviver) reviver = p;
        }
      }
      const font = fontForTarget(this, d);
      if (!font && this.reviveBudget <= 0) {
        d.reviveProgress = 0;
        d.reviverId = null;
        continue;
      }
      const manualSpeed = reviverCount > 0 ? coReviveSpeed(reviverCount) : 0;
      if (font && !reviver) reviver = this.players.find((p) => p.id === font.ownerId) ?? null;
      if (reviver) {
        // Each extra concurrent reviver speeds the fill (diminishing returns, floored
        // so it can never be instant — see coReviveSpeed / REVIVE_MIN_TIME).
        d.reviveProgress +=
          dt * manualSpeed +
          (font
            ? Math.min(dt, font.remaining) * (coReviveSpeed(reviverCount + 1) - manualSpeed)
            : 0);
        d.reviverId = reviver.id;
        if (d.reviveProgress + 1e-8 >= REVIVE_TIME) {
          d.state = 'alive';
          d.hp = d.maxHp * REVIVE_HP_FRAC;
          d.reviveProgress = 0;
          d.reviverId = null;
          d.downedTimer = 0;
          reviver.stats.revives += 1;
          if (!font) this.reviveBudget -= 1; // font charges are independent of manual stock
          this.events.push({ t: 'revive', id: d.id, pos: { ...d.pos } });
        }
      } else {
        d.reviveProgress = 0;
        d.reviverId = null;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Projectiles
  // -------------------------------------------------------------------------

  private updateProjectiles(dt: number): void {
    advanceReflection(this, dt);
    advanceGuidance(this, dt);
    const keep: Projectile[] = [];
    for (const proj of this.projectiles) {
      steerProjectile(this, proj);
      const returningDt = prepareReturningStep(this, proj, dt);
      if (returningDt === undefined) continue;
      const routed = stepApertureProjectile(this, proj, returningDt, (shot) =>
        this.resolvePlayerProjectile(shot),
      );
      if (routed !== null) {
        if (routed && !returningCaught(this, proj, proj.pos)) keep.push(proj);
        continue;
      }
      const prev = { x: proj.pos.x, y: proj.pos.y };
      const step = vscale(proj.vel, returningDt);
      proj.pos = vadd(proj.pos, step);
      proj.lifetime -= dt;
      // Hard travel cap: a ranged shot fizzles once its range budget is spent, so
      // no projectile can lap the torus forever and hit the caster from behind.
      proj.rangeLeft -= Math.hypot(step.x, step.y);
      advanceReturningPosition(proj, step);

      // Cover obstacles absorb any ranged attack whose path crosses them
      // (segment test avoids fast projectiles tunneling through) — no damage.
      const consumed = returningCaught(this, proj, prev)
        ? true
        : sweepProjectedGuard(this, proj, prev)
          ? true
          : this.projectileHitsObstacle(prev, proj)
            ? true
            : proj.side === 'player'
              ? this.resolvePlayerProjectile(proj, prev)
              : this.resolveBossProjectile(proj);

      if (!consumed) finishReturningStep(proj);
      if (!consumed && proj.lifetime > 0 && proj.rangeLeft > 0) {
        // Projectiles wrap around the torus too (rather than flying off-map).
        proj.pos = wrapPos(proj.pos);
        keep.push(proj);
      }
    }
    this.projectiles = keep;
  }

  /** True if this projectile's step crossed any cover obstacle (blocks ranged). */
  private projectileHitsObstacle(prev: Vec2, proj: Projectile): boolean {
    for (const o of [...this.obstacles, ...apertureBulwarks(this)]) {
      if (segmentHitsCover(o, prev, proj.pos, proj.hitRadius)) return true;
    }
    return false;
  }

  resolveLightning(proj: Projectile, dir: Vec2): void {
    const origin = proj.pos;
    const end = vadd(origin, vscale(dir, proj.rangeLeft));
    const entry = (body: { pos: Vec2; radius: number }) =>
      circleEntry(origin, end, body.pos, body.radius + proj.hitRadius) ?? Infinity;
    const cover = [...this.obstacles, ...apertureBulwarks(this)].map(
      (o) => coverEntry(o, origin, end, proj.hitRadius, () => entry(o)) ?? Infinity,
    );
    const blocked = Math.min(...cover);
    let stop = Math.min(1, blocked);
    const struck: NonNullable<import('../core/types').SkillArea['contacts']> = [];
    const contacts = [
      ...this.aliveBosses().map((boss) => ({
        boss,
        add: null,
        time: Math.min(...bossHurtVolumes(boss).map(entry)),
      })),
      ...this.adds.filter(hostileAdd).map((add) => ({ boss: null, add, time: entry(add) })),
    ].sort((a, b) => a.time - b.time);
    for (const { boss, add, time } of contacts) {
      if (time > stop || time >= blocked) break;
      proj.pos = wrapPos(vadd(origin, vscale(dir, time * proj.rangeLeft)));
      const recipient = boss ?? add;
      const before = recipient.hp;
      this.applyPlayerProjectileHit(proj, boss, add);
      if (recipient.hp < before) {
        struck.push({ id: recipient.id, pos: { ...recipient.pos }, radius: recipient.radius });
      }
      if (proj.impactRadius > 0 || proj.onImpact) {
        stop = time;
        break;
      }
    }
    this.events.push({
      t: 'skillArea',
      sourceId: proj.ownerId,
      side: 'player',
      color: 0x75aaff,
      area: {
        kind: 'line',
        style: 'lightning',
        contacts: struck,
        stoppedByCover: stop === blocked,
        origin,
        angle: Math.atan2(dir.y, dir.x),
        range: stop * proj.rangeLeft,
        radius: proj.hitRadius,
        halfAngle: 0,
      },
    });
  }

  private resolvePlayerProjectile(proj: Projectile, prev = proj.pos): boolean {
    if (proj.damage > 0)
      strikeDragonProps(this, proj.ownerId, (pos, radius) =>
        pointInSegment(pos, prev, proj.pos, radius + proj.hitRadius),
      );
    if (proj.reflected) return resolveReflected(this, proj);
    // find first collision (any boss, else an add)
    let hitBoss: Boss | null = null;
    for (const b of this.aliveBosses()) {
      if (proj.hitIds?.includes(b.id)) continue;
      if (bossOverlapsCircle(b, proj.pos, proj.hitRadius)) {
        hitBoss = b;
        break;
      }
    }
    let hitAdd: Add | null = null;
    if (!hitBoss) {
      for (const a of this.adds) {
        if (!hostileAdd(a) || proj.hitIds?.includes(a.id)) continue;
        if (dist(proj.pos, a.pos) <= proj.hitRadius + a.radius) {
          hitAdd = a;
          break;
        }
      }
    }
    if (!hitBoss && !hitAdd) return false;

    return this.applyPlayerProjectileHit(proj, hitBoss, hitAdd);
  }

  private applyPlayerProjectileHit(
    proj: Projectile,
    hitBoss: Boss | null,
    hitAdd: Add | null,
  ): boolean {
    const owner = this.players.find((p) => p.id === proj.ownerId) ?? null;
    const body = (hitBoss ?? hitAdd)!;
    const before = body.hp;
    if (proj.returningShot && proj.returningShot.hitsLeft <= 0) {
      proj.hitIds ??= [];
      proj.hitIds.push(body.id);
      return false;
    }
    let dealt = 0;
    const apex =
      owner?.charUpgradeIds?.includes('rg_hunter_g_a') &&
      controlledSpellMultiplier(body, proj.controlDamageBonus) > 1;
    const control = (target: Boss | Add): number => {
      const prior = proj.meteorSalvo?.control.get(target.id);
      if (prior !== undefined) return prior;
      const mult = controlledSpellMultiplier(target, proj.controlDamageBonus);
      proj.meteorSalvo?.control.set(target.id, mult);
      return mult;
    };
    if (proj.impactRadius > 0) {
      // AoE on impact
      const center = proj.pos;
      for (const b of this.aliveBosses()) {
        if (bossOverlapsCircle(b, center, proj.impactRadius)) {
          // item 5: ranged impacts can crit (per target); no backstab on a shot.
          dealt += Math.min(
            b.hp,
            this.applyProjDamageBoss(
              owner,
              proj.damage * control(b),
              b,
              owner
                ? this.critRoll(
                    owner,
                    hasBuff(b, 'invuln') ? { ...proj, consumesPrecision: false } : proj,
                  )
                : undefined,
            ),
          );
          this.applyProjRiders(b, proj);
        }
      }
      for (const a of this.adds) {
        if (!hostileAdd(a)) continue;
        if (dist(center, a.pos) <= proj.impactRadius + a.radius) {
          if (owner)
            dealt += Math.min(
              a.hp,
              damageAdd(this, owner, a, proj.damage * control(a), this.critRoll(owner, proj)),
            );
          else a.hp -= proj.damage * control(a);
          this.applyProjRiders(a, proj);
        }
      }
      // Flash the blast radius so the on-impact AoE is actually visible (it used
      // to emit a no-op telegraph). Colored to match the projectile (fireball).
      this.events.push({
        t: 'skillArea',
        sourceId: proj.ownerId,
        side: 'player',
        color: PROJECTILE_IMPACT_COLOR[proj.kind] ?? 0xff8a3d,
        area: {
          kind: 'circle',
          style: proj.impactStyle,
          origin: { ...center },
          angle: Math.atan2(proj.vel.y, proj.vel.x),
          range: 0,
          radius: proj.impactRadius,
          halfAngle: 0,
        },
      });
    } else if (hitBoss) {
      dealt += Math.min(
        hitBoss.hp,
        this.applyProjDamageBoss(
          owner,
          proj.damage * controlledSpellMultiplier(hitBoss, proj.controlDamageBonus),
          hitBoss,
          owner
            ? this.critRoll(
                owner,
                hasBuff(hitBoss, 'invuln') ? { ...proj, consumesPrecision: false } : proj,
              )
            : undefined,
        ),
      );
      this.applyProjRiders(hitBoss, proj);
    } else if (hitAdd) {
      if (owner)
        dealt += Math.min(
          hitAdd.hp,
          damageAdd(
            this,
            owner,
            hitAdd,
            proj.damage * controlledSpellMultiplier(hitAdd, proj.controlDamageBonus),
            this.critRoll(owner, proj),
          ),
        );
      else hitAdd.hp -= proj.damage * controlledSpellMultiplier(hitAdd, proj.controlDamageBonus);
      this.applyProjRiders(hitAdd, proj);
    }
    if (proj.presentation === 'shadowDart')
      monkSubclassCue(this, body, 'shadowDartContact', Math.atan2(proj.vel.y, proj.vel.x));
    if (dealt > 0) {
      const angle = Math.atan2(proj.vel.y, proj.vel.x);
      if (proj.presentation === 'soulRendingInsult')
        this.events.push({
          t: 'skillArea',
          sourceId: body.id,
          side: 'player',
          color: 0xffc6ed,
          area: {
            kind: 'circle',
            style: 'soulInsultContact',
            origin: { ...body.pos },
            radius: body.radius,
            range: 0,
            angle,
            halfAngle: 0,
          },
        });
      if (proj.presentation === 'rogueDeadlyThrow' || proj.presentation === 'rogueSeekingBlade')
        rogueContactCue(this, body, 'rogueBladeContact', angle, !!proj.consumesPrecision, proj.pos);
      if (proj.presentation === 'rogueMageHand' || proj.presentation === 'rogueThreadingBolt')
        rogueContactCue(
          this,
          body,
          'rogueBoltContact',
          angle,
          proj.presentation === 'rogueThreadingBolt',
          proj.pos,
        );
    }
    if (apex && dealt > 0)
      this.events.push({
        t: 'skillArea',
        sourceId: proj.ownerId,
        side: 'player',
        color: 0xffe0a2,
        area: {
          kind: 'circle',
          style: 'apexContact',
          origin: { ...body.pos },
          radius: 25,
          angle: Math.atan2(proj.vel.y, proj.vel.x),
          range: 0,
          halfAngle: 0,
        },
      });
    // Vampiric shots feed their archer (melee lifesteal lives in abilities.ts).
    // The archer is both source and target, so this scores but generates no
    // heal-threat (#60) — same as every other self-heal lever.
    if (proj.lifesteal && proj.lifesteal > 0 && dealt > 0 && owner) {
      healPlayer(this, owner, owner, dealt * proj.lifesteal);
    }
    // Chaos Forge — a synthesized shot blooms a ground zone where it lands (the
    // projectile→area→ally-buff fusion). Gated by the optional field, so
    // canonical shots never take this branch.
    if (proj.onImpact) this.spawnImpactZone(proj);
    if (proj.returningShot) {
      if (body.hp >= before) return true;
      proj.hitIds ??= [];
      proj.hitIds.push(body.id);
      proj.returningShot.hitsLeft--;
      return false;
    }
    if (
      (proj.pierceLeft ?? 0) > 0 &&
      proj.impactRadius <= 0 &&
      !proj.onImpact &&
      body.hp < before
    ) {
      proj.hitIds ??= [];
      proj.hitIds.push(body.id);
      proj.pierceLeft = proj.pierceLeft! - 1;
      return false;
    }
    return true;
  }

  /** Chaos Forge — spawn a synthesized projectile's on-impact ground zone. */
  private spawnImpactZone(proj: Projectile): void {
    const oi = proj.onImpact;
    if (!oi) return;
    spawnZone(this, {
      kind: oi.kind,
      wildWard: oi.wildWard,
      natureArt: oi.natureArt,
      mageBind: oi.mageBind,
      prison: oi.prison,
      whisperCast: proj.whisperCast,
      pos: { ...proj.pos },
      radius: oi.radius,
      side: 'player',
      ownerId: proj.ownerId,
      damagePerTick: oi.tickDamage ?? 0,
      fieldTransplantCast: oi.fieldTransplantCast,
      zonePoison: oi.zonePoison,
      zoneFollow: oi.zoneFollow,
      healPerTick: oi.tickHeal ?? 0,
      overflowShield: oi.overflowShield,
      slowMult: oi.slowMult,
      slowDuration: oi.slowDuration,
      roots: oi.roots,
      curseBonus: oi.curseBonus,
      curseStyle: oi.curseStyle,
      castSlow: oi.castSlow, // item 9
      airborne: oi.airborne, // item 8
      allyBuff: oi.allyBuff,
      duration: oi.duration,
    });
  }

  /** Apply a hostile projectile's on-hit riders (frost slow, freeze, cast-slow). */
  private applyProjRiders(target: Boss | Add, proj: Projectile): void {
    if ('charm' in target && target.charm) return;
    if (proj.slowMult != null && proj.slowMult < 1) {
      applyBuff(target, makeBuff('moveSpeed', proj.slowMult, proj.slowDuration ?? 2, 'slow'));
    }
    const frost = proj.freeze ?? 0;
    const stun = proj.stun ?? 0;
    const hardControl = Math.max(frost, stun);
    if (hardControl && !proj.meteorSalvo?.freeze.has(target.id)) {
      proj.meteorSalvo?.freeze.add(target.id);
      applyStun(this, target, hardControl, frost >= stun ? 'freeze' : 'stun');
    }
    // item 9 — a forged cursed bolt stretches the target's wind-up on hit.
    if (proj.castSlow != null && proj.castSlow > 1) {
      applyBuff(
        target,
        makeBuff('castSlow', proj.castSlow, proj.castSlowDuration ?? 3, 'castSlow'),
      );
    }
  }

  /**
   * item 5 — roll a crit for `source` on the isolated crit stream (no backstab).
   * item 13 — a `bonus` (an ability's / shot's own crit lean) adds to the hero's base
   * crit chance AND crit multiplier for THIS hit, so a signature high-crit strike
   * (the Rogue's precision kit, a forged deadly shot) crits more often / harder than
   * the hero's basic. Public so ability resolution shares the one crit stream.
   */
  critRoll(
    source: Player,
    bonus?: {
      critChanceBonus?: number;
      critMultBonus?: number;
      consumesPrecision?: boolean;
      kind?: string;
      visualStyle?: import('../content/classes').PlayerAbilityDef['visualStyle'];
      controlDamageBonus?: number;
      cursePayoff?: number;
      slowMult?: number;
      slowDuration?: number;
      stun?: number;
      freeze?: number;
      controlOnHit?: 'slow' | 'stun';
      flowExtendOnHit?: number;
      preparedRefund?: number;
      refundCast?: { spent: boolean };
      precisionOnHit?: number;
      preparedInvulnOnHit?: number;
      echoFraction?: number;
      markOnPreparedHit?: number;
      pilotCast?: { spent: boolean };
      companionCommand?: import('../core/types').CompanionCommandCast;
      maneuverCast?: import('../core/types').ManeuverCast;
      thoughtBreakCast?: import('../core/types').ThoughtBreakCast;
      forethoughtHit?: import('../content/classes').PlayerAbilityDef['forethoughtHit'];
      whisperCast?: import('../core/types').WhisperCast;
      mark?: { bonus: number; cast: { spent: boolean } };
    },
  ): HitMods {
    const ready =
      bonus?.consumesPrecision &&
      source.buffs.find((b) => b.kind === 'precision' && b.remaining > 0);
    if (ready) source.buffs.splice(source.buffs.indexOf(ready), 1);
    const chance = ready ? 1 : (source.critChance ?? 0) + (bonus?.critChanceBonus ?? 0);
    const crit = this.critRng.next() < chance;
    return {
      direct: true,
      companionCommand: bonus?.companionCommand,
      maneuverCast: bonus?.maneuverCast,
      ...(bonus?.forethoughtHit ? { forethought: bonus.forethoughtHit } : {}),
      ...(bonus?.thoughtBreakCast ? { thoughtBreak: bonus.thoughtBreakCast } : {}),
      whisperCast: bonus?.whisperCast,
      ...(bonus?.preparedRefund && bonus.refundCast
        ? { refund: { seconds: bonus.preparedRefund, cast: bonus.refundCast } }
        : {}),
      ...(bonus?.pilotCast
        ? {
            pilot: {
              precision: bonus.precisionOnHit,
              phase: bonus.preparedInvulnOnHit,
              echo: bonus.echoFraction,
              mirrorEcho: bonus.kind === 'meleeCone' && bonus.visualStyle === 'rogueMirrorCut',
              mark: bonus.markOnPreparedHit,
              cast: bonus.pilotCast,
            },
          }
        : {}),
      ...(bonus?.mark ? { mark: bonus.mark } : {}),
      cursePayoff: bonus?.cursePayoff,
      controlOnHit:
        bonus?.controlOnHit ??
        ((bonus?.slowMult ?? 1) < 1 && (bonus?.slowDuration ?? 2) > 0
          ? 'slow'
          : Math.max(bonus?.stun ?? 0, bonus?.freeze ?? 0) > 0
            ? 'stun'
            : undefined),
      ...(bonus?.flowExtendOnHit ? { flowExtend: bonus.flowExtendOnHit } : {}),
      crit,
      mult: crit
        ? (source.critMult ?? 1) +
          (bonus?.critMultBonus ?? 0) +
          (ready ? preparedSubclassCritBonus(source) : 0)
        : 1,
      ...(ready ? { prepared: true } : {}),
      ...(ready && ready.monkVisual === 'shadowPrecision' && { shadowPrecision: true }),
      ...(bonus?.kind === 'meleeCone' ? { melee: true } : {}),
    };
  }

  /**
   * item 5 — full modifiers for a MELEE player hit on a boss: a seeded crit plus a
   * backstab bonus when the attacker stands in the boss's rear arc. Adds carry no
   * facing, so they take crits only (use `critRoll` for those). item 13 — `bonus`
   * folds the ability's own crit lean into the roll.
   */
  meleeHit(
    source: Player,
    boss: Boss,
    bonus?: {
      critChanceBonus?: number;
      critMultBonus?: number;
      consumesPrecision?: boolean;
      kind?: string;
      visualStyle?: import('../content/classes').PlayerAbilityDef['visualStyle'];
      controlDamageBonus?: number;
      cursePayoff?: number;
      slowMult?: number;
      slowDuration?: number;
      stun?: number;
      freeze?: number;
      controlOnHit?: 'slow' | 'stun';
      flowExtendOnHit?: number;
      preparedRefund?: number;
      refundCast?: { spent: boolean };
      precisionOnHit?: number;
      preparedInvulnOnHit?: number;
      echoFraction?: number;
      markOnPreparedHit?: number;
      pilotCast?: { spent: boolean };
      companionCommand?: import('../core/types').CompanionCommandCast;
      maneuverCast?: import('../core/types').ManeuverCast;
      thoughtBreakCast?: import('../core/types').ThoughtBreakCast;
      forethoughtHit?: import('../content/classes').PlayerAbilityDef['forethoughtHit'];
      whisperCast?: import('../core/types').WhisperCast;
      mark?: { bonus: number; cast: { spent: boolean } };
    },
    origin: Vec2 = source.pos,
  ): HitMods {
    const hit = this.critRoll(
      source,
      hasBuff(boss, 'invuln') ? { ...bonus, consumesPrecision: false } : bonus,
    );
    const toAttacker = angleOf(sub(origin, boss.pos));
    const backstab = inRearArc(boss.facing, toAttacker, BACKSTAB_REAR_ARC_DEG);
    return {
      ...hit,
      backstab,
      mult:
        (hit.mult ?? 1) *
        (backstab ? BACKSTAB_MULT : 1) *
        controlledSpellMultiplier(boss, bonus?.controlDamageBonus),
    };
  }

  private maintainCloseBursts(): void {
    for (const p of this.players)
      p.buffs = p.buffs.filter(
        (b) =>
          ![
            'brambleReady',
            'challengeReady',
            'venomReady',
            'evocation',
            'rescueStrike',
            'whisperRefrain',
          ].includes(b.kind) ||
          (p.state === 'alive' &&
            p.hp > 0 &&
            this.scene === null &&
            (b.kind === 'whisperRefrain'
              ? ownsWhisperRefrain(p, b)
              : b.kind === 'evocation'
                ? p.subclassPassiveId === 'evoker_arcane_cadence'
                : b.kind === 'venomReady'
                  ? ownsCoating(p, b)
                  : b.source ===
                    `${b.kind === 'brambleReady' ? 'closeBurst' : b.kind}:${p.classId}`)),
      );
  }

  /** Read through direct-hit provenance without changing the active action. */
  onManeuverHit(
    source: Player,
    target: Boss | Add,
    effective: number,
    cast: import('../core/types').ManeuverCast,
  ): void {
    onManeuverHit(this, source, target, effective, cast);
  }

  onForethought(source: Player, target: Boss, hit: NonNullable<HitMods['forethought']>): void {
    armForethought(this, source, target, hit);
  }

  /** Cancel a committed action, not a stun that resumes the same telegraph. */
  onThoughtBreak(
    source: Player,
    target: Boss,
    effective: number,
    token: import('../core/types').ThoughtBreakCast,
  ): void {
    if (
      this.scene !== null ||
      source.state !== 'alive' ||
      source.hp <= 0 ||
      source.classId !== token.ownerClass ||
      token.spent ||
      effective <= 0 ||
      target.hp <= 0 ||
      hasBuff(target, 'invuln') ||
      hasBuff(target, 'thoughtBreakRecovery') ||
      !['windup', 'channel'].includes(target.action.kind) ||
      !target.action.abilityId
    )
      return;
    const def = this.defOf(target),
      ab = abilityById(def, target.action.abilityId);
    if (!ab) return;
    token.spent = true;
    target.cooldowns[ab.id] = Math.max(
      target.cooldowns[ab.id] ?? 0,
      this.bossCooldown(target, def, ab.cooldown),
    );
    applyBuff(target, makeBuff('thoughtBreakRecovery', 1, 8, 'thoughtBreakRecovery'));
    this.enterRecover(target);
    this.events.push({
      t: 'skillArea',
      sourceId: source.id,
      side: 'player',
      color: 0xf8c8ed,
      area: {
        kind: 'circle',
        style: 'thoughtBreak',
        origin: { ...target.pos },
        radius: Math.max(26, target.radius),
        angle: 0,
        range: 0,
        halfAngle: 0,
      },
    });
    this.events.push({
      t: 'cast',
      ability: 'Thought broken',
      sourceId: target.id,
      pos: { ...target.pos },
      side: 'boss',
    });
  }

  onPlayerDirectHit(
    source: Player,
    target: Boss | Add,
    effective: number,
    prepared?: boolean,
    refund?: HitMods['refund'],
    pilot?: HitMods['pilot'],
  ): void {
    onShadowRepriseHit(this, source, effective, prepared, pilot);
    onWhisperRefrainHit(this, source, target, effective, pilot);
    if (
      this.scene === null &&
      source.state === 'alive' &&
      source.hp > 0 &&
      effective > 0 &&
      prepared &&
      refund &&
      !refund.cast.spent &&
      (source.upgradeRefundRemaining ?? 0) <= 0 &&
      source.cooldowns.a2 > 0 &&
      abilityForSlot(source, 'a2')?.kind === 'blink' &&
      abilityForSlot(source, 'a2')?.prepareCrit
    ) {
      const refunded = refundRecharge(source, 'a2', refund.seconds);
      const protectedWindow = (source.rechargeLocks?.[source.classId]?.a2 ?? 0) > 0;
      if (refunded > 0 || protectedWindow) {
        if (refunded <= 0) applyBuff(source, makeBuff('moveSpeed', 1.15, 2, 'assassinateFootwork'));
        source.upgradeRefundRemaining = 4;
        refund.cast.spent = true;
      }
    }
    if (
      effective > 0 &&
      source.buffs.some((b) => b.kind === 'rebuke' && b.remaining > 0 && b.retaliation?.direct)
    )
      this.releaseRebuke(source, target.pos);
    onGrandDirectHit(
      this,
      source,
      target,
      effective,
      prepared,
      pilot?.mark && pilot.cast ? { bonus: pilot.mark, cast: pilot.cast } : undefined,
    );
    if (pilot && !pilot.cast.utilitySpent && effective > 0) {
      if (pilot.precision)
        applyBuff(source, makeBuff('precision', 1, pilot.precision, 'mageHandBolt'));
      if (prepared && pilot.phase)
        applyBuff(source, makeBuff('invuln', 0, pilot.phase, 'mirrorCut'));
      pilot.cast.utilitySpent = true;
    }
    if (pilot?.echo && (prepared || pilot.mirrorEcho) && !pilot.cast.echoSpent && effective > 0) {
      pilot.cast.echoSpent = true;
      if (
        damageEcho(this, source, target, effective * pilot.echo, pilot.mirrorEcho) > 0 &&
        pilot.mirrorEcho
      )
        rogueContactCue(this, target, 'rogueEchoContact', angleOf(source.aim));
    }
    if (effective > 0) applyCoating(this, source, target, prepared);
    this.releaseCloseBurst(source, target, effective);
  }

  releaseCloseBurst(
    source: Player,
    target: { pos: Vec2; radius: number },
    effective: number,
  ): void {
    if (this.scene !== null || source.state !== 'alive' || source.hp <= 0 || effective <= 0) return;
    const charge = source.buffs.find(
      (b) => b.kind === 'brambleReady' && b.remaining > 0 && b.closeBurst,
    );
    const burst = charge?.closeBurst;
    if (charge && charge.source !== `closeBurst:${source.classId}`) {
      source.buffs.splice(source.buffs.indexOf(charge), 1);
      return;
    }
    if (!charge || !burst || dist(source.pos, target.pos) > burst.range + target.radius) return;
    source.buffs.splice(source.buffs.indexOf(charge), 1);
    this.events.push({
      t: 'skillArea',
      sourceId: source.id,
      side: 'player',
      color: 0x89c96a,
      area: {
        kind: 'circle',
        style: burst.nature ? 'druidBramble' : burst.valor ? 'bardCourage' : undefined,
        origin: { ...source.pos },
        angle: 0,
        range: 0,
        radius: burst.radius,
        halfAngle: 0,
      },
    });
    for (const foe of [...this.aliveBosses(), ...this.adds.filter((a) => a.hp > 0 && !a.charm)]) {
      if (dist(source.pos, foe.pos) > burst.radius + foe.radius) continue;
      const before = foe.hp;
      if (this.bosses.includes(foe as Boss)) damageBoss(this, source, foe as Boss, burst.damage);
      else damageAdd(this, source, foe as Add, burst.damage);
      if (foe.hp < before)
        applyBuff(foe, makeBuff('moveSpeed', burst.slowMult, burst.slowDuration, 'brambleSlow'));
    }
  }

  /** Consume a counterburst before resolving damage, so it cannot recurse. */
  deferPlayerDamage(target: Player, damage: number): number {
    return deferFaithDamage(this, target, damage);
  }

  onPlayerDamaged(target: Player): void {
    this.releaseRebuke(target, target.pos);
  }

  private releaseRebuke(target: Player, center: Vec2): void {
    if (this.scene !== null || target.state !== 'alive' || target.hp <= 0) return;
    const ward = target.buffs.find((b) => b.kind === 'rebuke' && b.remaining > 0 && b.retaliation);
    if (!ward?.retaliation) return;
    target.buffs.splice(target.buffs.indexOf(ward), 1);
    this.events.push({
      t: 'skillArea',
      sourceId: target.id,
      side: 'player',
      color: 0xb666e8,
      area: {
        kind: 'circle',
        origin: { ...center },
        radius: ward.retaliation.radius,
        style: ward.retaliation.bard
          ? 'bardShatteringRetort'
          : ward.retaliation.sculpted
            ? 'mageRetort'
            : ward.retaliation.molten
              ? 'moltenReprisal'
              : ward.retaliation.infernal,
        range: 0,
        angle: 0,
        halfAngle: 0,
      },
    });
    let dealt = 0;
    for (const boss of this.aliveBosses()) {
      if (bossOverlapsCircle(boss, center, ward.retaliation.radius)) {
        if (ward.retaliation.curseBonus)
          applyBuff(
            boss,
            makeBuff('curse', 1 + ward.retaliation.curseBonus, 4, `curse:${target.id}:searing`),
          );
        dealt += damageBoss(this, target, boss, ward.mult);
      }
    }
    for (const add of this.adds) {
      if (add.hp > 0 && dist(center, add.pos) <= ward.retaliation.radius + add.radius) {
        if (ward.retaliation.curseBonus)
          applyBuff(
            add,
            makeBuff('curse', 1 + ward.retaliation.curseBonus, 4, `curse:${target.id}:searing`),
          );
        dealt += damageAdd(this, target, add, ward.mult);
      }
    }
    if (dealt > 0 && ward.retaliation.lifesteal > 0)
      healPlayer(this, target, target, dealt * ward.retaliation.lifesteal);
    if (dealt > 0 && ward.retaliation.invuln)
      applyBuff(target, makeBuff('invuln', 0, ward.retaliation.invuln, 'infernalCataclysm'));
  }

  private applyProjDamageBoss(
    owner: Player | null,
    base: number,
    boss?: Boss | null,
    mods?: HitMods,
  ): number {
    const target = boss ?? this.boss;
    if (!target) return 0;
    if (owner) {
      return damageBoss(this, owner, target, base, mods);
    } else {
      // Ownerless (disconnected caster): still honor the boss's mitigation buffs.
      const dealt = base * buffMult(target, 'damageTaken');
      target.hp -= dealt;
      this.events.push({
        t: 'hit',
        pos: { ...target.pos },
        amount: dealt,
        targetId: target.id,
        side: 'boss',
      });
      return dealt;
    }
  }

  /** A selected hostile body contact retains the existing damage and rider behavior. */
  resolveHostileContact(proj: Projectile, p: Player): boolean {
    if (reflectContact(this, p, proj)) return true;
    const parry =
      p.subclassPassiveId === 'openhand_flowguard' && p.classId === 'monk'
        ? p.buffs.find((buff) => buff.kind === 'parryReady' && buff.remaining > 0)
        : undefined;
    const incomingSpeed = Math.hypot(proj.vel.x, proj.vel.y) || 1;
    const firstHit = this.events.length;
    const dealt = damagePlayer(this, p, proj.damage, {
      x: p.pos.x - (proj.vel.x / incomingSpeed) * 20,
      y: p.pos.y - (proj.vel.y / incomingSpeed) * 20,
    });
    const caster = this.bosses.find((boss) => boss.id === proj.ownerId);
    if (caster) this.applyVampiric(caster, dealt, firstHit);
    // Frost bosses' bolts chill whoever they strike.
    if (proj.slowMult != null && proj.slowMult < 1) {
      applyBuff(p, makeBuff('moveSpeed', proj.slowMult, proj.slowDuration ?? 2, 'bossSlow'));
    }
    return !!parry && !p.buffs.includes(parry) && redirectParriedProjectile(this, p, proj);
  }

  private resolveBossProjectile(proj: Projectile): boolean {
    for (const p of this.players) {
      if (p.state !== 'alive' || isPhased(p)) continue;
      if (dist(proj.pos, p.pos) <= proj.hitRadius + p.radius) {
        return !this.resolveHostileContact(proj, p);
      }
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Ground zones
  // -------------------------------------------------------------------------

  private updateZones(dt: number): void {
    const keep: GroundZone[] = [];
    for (const z of this.groundZones) {
      // item 12 — while ARMING (a ranged AoE's telegraph is still travelling) the
      // zone is inert: no lifetime decay, no ticks. It activates when the arm lapses.
      if ((z.armRemaining ?? 0) > 0) {
        z.armRemaining = (z.armRemaining ?? 0) - dt;
        if ((z.armRemaining ?? 0) > 0) {
          keep.push(z);
          continue;
        }
        z.armRemaining = 0; // armed this tick — fall through to a normal live tick
      }
      updateUpgradeZone(this, z, dt);
      z.tickAccum += Math.min(dt, Math.max(0, z.remaining));
      z.remaining -= dt;
      // Ten 20 Hz steps can land just below the half-second threshold.
      while (z.tickAccum >= ZONE_TICK_INTERVAL - 1e-9) {
        z.tickAccum = Math.max(0, z.tickAccum - ZONE_TICK_INTERVAL);
        this.applyZoneTick(z);
      }
      if (z.remaining > 0) keep.push(z);
      else updateUpgradeZone(this, z, 0);
    }
    this.groundZones = keep;
  }

  private applyZoneTick(z: GroundZone): void {
    if (z.side === 'boss') {
      const slows = z.slowMult < 1;
      const silences = (z.silence ?? 0) > 0;
      for (const p of this.players) {
        if (p.state !== 'alive') continue;
        // item 7/8: a FLYING hero hovers above a GROUND zone (a boss void pool);
        // an AIRBORNE one (rain of arrows) still reaches it.
        if (isFlying(p) && !zoneReachesAir(z)) continue;
        if (
          z.contour
            ? terrainOverlaps(z, p.pos, p.radius)
            : dist(z.pos, p.pos) <= z.radius + p.radius
        ) {
          if (z.damagePerTick > 0) damagePlayer(this, p, z.damagePerTick);
          // Snare zones (Web Snare, Grasping Roots, Thorn Field…) also mire the party.
          if (slows) applyBuff(p, makeBuff('moveSpeed', z.slowMult, z.slowDuration, 'zoneSlow'));
          // Antimagic pools SILENCE casters who stand in them (item 28 follow-up):
          // a standable silence zone, re-applied each tick so leaving clears it.
          // The 🔇 buff glyph is the HUD cue; the world.step gate blocks specials.
          if (silences) applyBuff(p, makeBuff('silence', 0, z.silence!, 'zoneSilence'));
        }
      }
      return;
    }
    // player-side zone
    const owner = this.players.find((p) => p.id === z.ownerId) ?? null;
    const slows = z.slowMult < 1;
    // item 9: a true-root zone (Druid's Entangle) immobilises enemies inside — the
    // `root` buff is what world.bossMove / handleBlink / the charge resolution gate
    // on, so movement AND blink/charge/teleport stop while the boss stands in it.
    // Re-applied each tick and floored above the tick interval so it clears shortly
    // after the boss leaves (or the zone expires).
    const rootDur = z.roots ? Math.max(z.slowDuration, ZONE_TICK_INTERVAL * 1.5) : 0;
    const web = z.rogueField === 'snare' || z.rogueField === 'livingSnare';
    const smoke = z.rogueField === 'smoke' || z.rogueField === 'cover';
    const rootBuff = () => ({
      ...makeBuff('root', 0, rootDur, 'zoneRoot'),
      ...(web && { rogueVisual: 'rogueWeb' as const }),
    });
    // item 9 — a SLUGGISH zone (Hex / Poison Vial) stretches a boss's wind-up while
    // it stands inside; re-applied per tick and floored above the tick interval so
    // it clears shortly after the boss leaves (mirrors the root cadence).
    const castSlows = (z.castSlow ?? 1) > 1;
    const castSlowDur = castSlows ? Math.max(z.slowDuration, ZONE_TICK_INTERVAL * 1.5) : 0;
    if (z.damagePerTick > 0 || slows || z.roots || castSlows || z.curseBonus) {
      for (const b of this.aliveBosses()) {
        if (!bossOverlapsCircle(b, z.pos, z.radius)) continue;
        // item 7/8: a FLYING boss (constant OR timed) hovers above GROUND zones — no
        // damage, slow, root or cast-slow reaches it. An AIRBORNE zone (Rain of
        // Arrows, Otiluke Bind) still catches it; direct attacks always connect.
        if (this.bossFlying(b) && !zoneReachesAir(z)) continue;
        if (owner && z.curseBonus) this.applyZoneCurse(b, owner, z);
        if (z.damagePerTick > 0) {
          const before = b.hp;
          this.applyProjDamageBoss(
            owner,
            z.damagePerTick * poisonAllocation(z.zonePoison).ground,
            b,
          );
          onUpgradeZoneDamage(this, z, owner, b, Math.max(0, before - b.hp));
          zoneWhisperHit(
            this,
            owner,
            b,
            Math.max(0, before - b.hp),
            z.whisperCast,
            z.pos,
            z.radius,
          );
        }
        if (slows) applyBuff(b, makeBuff('moveSpeed', z.slowMult, z.slowDuration, 'zoneSlow'));
        if (z.roots) applyBuff(b, rootBuff());
        if (castSlows) applyBuff(b, makeBuff('castSlow', z.castSlow!, castSlowDur, 'zoneCastSlow'));
      }
      for (const a of this.adds) {
        if (!hostileAdd(a)) continue;
        if (isFlying(a) && !zoneReachesAir(z)) continue;
        if (dist(z.pos, a.pos) <= z.radius + a.radius) {
          if (owner && z.curseBonus) this.applyZoneCurse(a, owner, z);
          if (z.damagePerTick > 0) {
            const before = a.hp;
            if (owner)
              damageAdd(this, owner, a, z.damagePerTick * poisonAllocation(z.zonePoison).ground);
            else a.hp -= z.damagePerTick;
            onUpgradeZoneDamage(this, z, owner, a, Math.max(0, before - a.hp));
            zoneWhisperHit(
              this,
              owner,
              a,
              Math.max(0, before - a.hp),
              z.whisperCast,
              z.pos,
              z.radius,
            );
          }
          if (a.charm) continue;
          if (slows) applyBuff(a, makeBuff('moveSpeed', z.slowMult, z.slowDuration, 'zoneSlow'));
          if (z.roots) applyBuff(a, rootBuff());
          if (castSlows)
            applyBuff(a, makeBuff('castSlow', z.castSlow!, castSlowDur, 'zoneCastSlow'));
        }
      }
    }
    if (z.followId != null) z.followAcquired = true;
    if (z.healPerTick > 0) {
      for (const p of this.players) {
        if (p.state !== 'alive') continue;
        if (dist(z.pos, p.pos) <= z.radius + p.radius) {
          // heal via combat.healPlayer for stats/threat
          const missing = Math.max(0, p.maxHp - p.hp) + (p.faithWound?.amount ?? 0);
          healPlayer(this, owner, p, z.healPerTick, false, z.healingRift ? z.pos : undefined);
          if (z.overflowShield && owner?.state === 'alive')
            grantAbsorption(p, Math.max(0, z.healPerTick - missing), OVERFLOW_SECONDS, true);
        }
      }
    }
    // Chaos Forge — a synthesized "sanctuary of resistance" refreshes its buff on
    // allies standing inside, tick by tick (so it clears shortly after leaving).
    // Gated by the optional field: canonical zones never carry it.
    if (z.allyBuff) {
      const b = z.allyBuff;
      for (const p of this.players) {
        if (p.state !== 'alive') continue;
        if (dist(z.pos, p.pos) > z.radius + p.radius) continue;
        if (b.defMult != null)
          applyBuff(p, makeBuff('damageTaken', b.defMult, b.duration, 'zoneAllyDef'));
        if (b.dmgMult != null)
          applyBuff(p, {
            ...makeBuff('damageDealt', b.dmgMult, b.duration, 'zoneAllyDmg'),
            damageOrigin: b.damageOrigin ?? `${z.ownerId}:${z.kind}`,
          });
        if (b.moveMult != null)
          applyBuff(p, {
            ...makeBuff('moveSpeed', b.moveMult, b.duration, 'zoneAllyMove'),
            rogueVisual: web ? 'rogueWebSpeed' : smoke ? 'rogueSmokeSpeed' : undefined,
          });
      }
    }
  }

  /** Separate mark families coexist; equivalent dread weakness never multiplies. */
  private applyZoneCurse(target: { buffs: Buff[] }, owner: Player, z: GroundZone): void {
    const style = z.curseStyle ?? 'hex';
    const duration = curseDuration(style, z.slowDuration);
    const source = `curse:${owner.id}:${style}:${z.id}`;
    applyBuff(target, makeBuff('curse', 1 + z.curseBonus!, duration, source));
    if (style === 'dread')
      applyBuff(
        target,
        makeBuff('damageDealt', DREAD_DAMAGE_MULT, duration, `curseWeakness:${owner.id}:${z.id}`),
      );
  }

  // -------------------------------------------------------------------------
  // Terrain (per-run hazards)
  // -------------------------------------------------------------------------

  /**
   * Apply terrain effects to players: refresh the strongest slow found while
   * inside any patch (lingers `slowDuration` after leaving), and tick contact
   * damage per patch. Authored fog drifts within its lane. Boss/adds are unaffected
   * so terrain stays a clean positioning puzzle for the party.
   */
  private updateTerrain(dt: number): void {
    if (this.terrain.length === 0) return;

    if (this.terrain.some((patch) => patch.expiresAt != null && patch.expiresAt <= this.elapsed))
      this.terrain = this.terrain.filter(
        (patch) => patch.expiresAt == null || patch.expiresAt > this.elapsed,
      );
    for (const patch of this.terrain) {
      if (patch.vent && patch.kind === 'magma') {
        const progress = clamp(
          1 - (patch.vent.hotUntil - this.elapsed) / CORRUPTION_VENT_HOT_DURATION,
          0,
          1,
        );
        const scale =
          1 + (VENT_OVERFLOW_SCALE - 1) * (0.65 * progress + 0.35 * progress * progress);
        patch.radius = patch.vent.radius * scale;
        patch.contour = patch.vent.contour.map(({ x, y }) => ({ x: x * scale, y: y * scale }));
        if (progress >= 1) {
          patch.kind = 'ember';
          patch.damagePerTick = 0;
          patch.slowMult = 0.78;
        }
      }
      moveCryptFog(patch, this.elapsed, dt, this.obstacles);
    }
    // Signature hazards periodically telegraph a pull toward their heart.
    this.updateTerrainSurge(dt);

    // Slow: strongest (lowest mult) patch a player is standing in wins. The
    // Surefooted upgrade eases the slow back toward 1 (no effect at resist=1).
    for (const p of this.players) {
      if (p.state !== 'alive') continue;
      // item 7 — a FLYING hero soars over ground hazards (magma / swamp / ice): no
      // terrain slow reaches it while airborne.
      if (isFlying(p)) continue;
      let slowest = 1;
      let slowDur = 0;
      for (const t of this.terrain) {
        if (t.slowMult >= 1) continue;
        if (terrainOverlaps(t, p.pos, p.radius) && t.slowMult < slowest) {
          slowest = t.slowMult;
          slowDur = t.slowDuration;
        }
      }
      if (slowest < 1) {
        const resisted = 1 - (1 - slowest) * (1 - p.terrainResist);
        if (resisted < 1) applyBuff(p, makeBuff('moveSpeed', resisted, slowDur, 'terrain'));
      }
    }

    const currents = this.terrain.filter((patch) => patch.dragonFlow && patch.kind === 'magma');
    if (currents.length) {
      for (const p of this.players) {
        if (p.state !== 'alive' || p.shove || p.glide || isFlying(p) || isSteadfast(p)) continue;
        const flow = currents.find((patch) => terrainOverlaps(patch, p.pos, p.radius))?.dragonFlow;
        if (flow) p.pos = vadd(p.pos, fromAngle(flow.angle, 24 * dt));
      }
      for (const add of this.adds) {
        if (add.hp <= 0 || add.shove || isFlying(add) || isSteadfast(add)) continue;
        const flow = currents.find((patch) =>
          terrainOverlaps(patch, add.pos, add.radius),
        )?.dragonFlow;
        if (!flow) continue;
        const to = vadd(add.pos, fromAngle(flow.angle, 18 * dt));
        add.pos = clipBoundDestination(this, add, walkAroundBulwarks(this, add, to, dt));
      }
    }

    // Damage: per patch, on the shared ground-tick cadence (scaled by resist).
    for (const t of this.terrain) {
      if (t.damagePerTick <= 0) continue;
      t.tickAccum += dt;
      while (t.tickAccum >= TERRAIN_TICK_INTERVAL) {
        t.tickAccum -= TERRAIN_TICK_INTERVAL;
        for (const p of this.players) {
          if (p.state !== 'alive') continue;
          if (isFlying(p)) continue; // item 7 — airborne over the hazard
          if (terrainOverlaps(t, p.pos, p.radius)) {
            if (
              t.dragonBank &&
              this.terrain.some(
                (other) =>
                  other.dragonFlow &&
                  other.damagePerTick >= t.damagePerTick &&
                  terrainOverlaps(other, p.pos, p.radius),
              )
            )
              continue;
            const dmg = t.damagePerTick * (1 - p.terrainResist);
            if (dmg > 0) damagePlayer(this, p, dmg);
          }
        }
      }
    }
  }

  /** Commit a new, seeded footprint each time a signature patch winds up. */
  private updateTerrainSurge(dt: number): void {
    for (let i = 0; i < this.terrain.length; i++) {
      const t = this.terrain[i];
      const cfg = TERRAIN_SURGE[t.kind];
      if (!cfg) continue;
      t.surgeAccum = (t.surgeAccum ?? -i * 0.9) + dt;
      if (t.surgeAccum < TERRAIN_SURGE_INTERVAL) continue;
      t.surgeAccum -= TERRAIN_SURGE_INTERVAL;
      const pulse = t.surgeCount ?? 0;
      const { contour, flowAngle } = terrainSurgePulse(t, cfg.material, pulse);
      t.surgeCount = pulse + 1;
      this.addPendingStrike({
        pos: { ...t.pos },
        radius: footprintRadius(contour),
        fuse: TERRAIN_SURGE_FUSE,
        damage: cfg.surgeDamage,
        color: cfg.color,
        arenaMark: {
          kind: 'terrainSurge',
          contour,
          terrainSurge: { material: cfg.material, lethalRadius: t.lethalRadius ?? 0, flowAngle },
        },
        pull: {
          strength: cfg.pull,
          lethalRadius: t.lethalRadius ?? 0,
          lethalDamage: cfg.plunge,
        },
      });
    }
  }

  // -------------------------------------------------------------------------
  // Boss
  // -------------------------------------------------------------------------

  onWhisperHit(
    source: Player,
    target: Boss | Add,
    effective: number,
    cast?: import('../core/types').WhisperCast,
  ): void {
    onWhisperHit(this, source, target, effective, cast);
  }

  private updateBosses(dt: number): void {
    this.tickModifierAura(dt);
    // Index among the LIVING bosses, so when one twin falls the survivor slides
    // back to hunting the top threat instead of forever chasing the runner-up.
    let aliveIndex = 0;
    for (const boss of this.bosses) {
      this.updateBoss(dt, boss, boss.hp > 0 ? aliveIndex++ : 0);
    }
  }

  // -------------------------------------------------------------------------
  // Boss-vs-boss synergy (twin / N-boss packs). A pack stops ignoring each other:
  // the healthiest boss forms a telegraphed BOND to a wounded partner and, if both
  // survive the wind-up, empowers or wards it — so a duo is more than two solos.
  // Seeded + host-authoritative; composes with affixes (distinct buff sources).
  // Completely inert for a lone boss (guards on pack size), so solo fights are
  // byte-for-byte unchanged.
  // -------------------------------------------------------------------------

  private updateBossSynergy(dt: number): void {
    // Cross-boss behaviour only exists when a pack shares the arena.
    if (this.bosses.length < 2) return;

    // A bond already forming: burn its wind-up, but only while BOTH ends live.
    if (this.bond) {
      const caster = this.bosses.find((b) => b.id === this.bond!.casterId);
      const partner = this.bosses.find((b) => b.id === this.bond!.partnerId);
      if (!caster || !partner || caster.hp <= 0 || partner.hp <= 0) {
        // The combo only resolves while both are alive — a kill cancels it.
        this.bond = null;
        this.synergyTimer = SYNERGY_INTERVAL;
        return;
      }
      this.bond.fuse -= dt;
      if (this.bond.fuse <= 0) {
        this.resolveBond(caster, partner, this.bond.kind);
        this.bond = null;
        this.synergyTimer = SYNERGY_INTERVAL;
      }
      return;
    }

    // Otherwise count down to the next bond; need two live bosses to pair up.
    const alive = this.aliveBosses();
    if (alive.length < 2) return;
    this.synergyTimer -= dt;
    if (this.synergyTimer > 0) return;
    this.startBond(alive);
  }

  /** Begin a telegraphed bond: the healthiest boss lends power to the most wounded. */
  private startBond(alive: Boss[]): void {
    const sorted = [...alive].sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);
    const caster = sorted[0];
    const partner = sorted[sorted.length - 1];
    if (caster.id === partner.id) return; // degenerate (shouldn't happen with >=2)
    // Seeded gift: empower (partner hits harder) or ward (partner takes less).
    const kind: BossBond['kind'] = this.rng.next() < 0.5 ? 'empower' : 'ward';
    this.bond = {
      casterId: caster.id,
      partnerId: partner.id,
      kind,
      fuse: SYNERGY_WINDUP,
      total: SYNERGY_WINDUP,
    };
    // Flash the wind-up start; the forming bond also rides the wire as a line
    // telegraph (worldTelegraphs) so the band can read and interrupt it.
    this.events.push({ t: 'telegraph', pos: { ...partner.pos }, shape: 'line' });
  }

  /** Land a resolved bond: empower or ward the partner (composes with affixes). */
  private resolveBond(caster: Boss, partner: Boss, kind: BossBond['kind']): void {
    if (kind === 'empower') {
      applyBuff(
        partner,
        makeBuff('damageDealt', SYNERGY_EMPOWER_MULT, SYNERGY_BUFF_DURATION, 'packEmpower'),
      );
    } else {
      applyBuff(
        partner,
        makeBuff('damageTaken', SYNERGY_WARD_MULT, SYNERGY_BUFF_DURATION, 'packWard'),
      );
    }
    // Reads as a cast from the anchor + a flash on the empowered partner.
    this.events.push({
      t: 'cast',
      ability: kind === 'empower' ? 'Empower Pack' : 'Ward Pack',
      sourceId: caster.id,
      pos: { ...caster.pos },
      side: 'boss',
    });
    this.events.push({ t: 'telegraph', pos: { ...partner.pos }, shape: 'circle' });
  }

  private updateBoss(dt: number, boss: Boss, index: number): void {
    tickForethought(this, boss, dt);
    if (boss.hp <= 0) return;
    const def = this.defOf(boss);

    tickBuffs(boss, dt);
    tickStunDr(boss, dt);
    for (const id of Object.keys(boss.cooldowns)) {
      boss.cooldowns[id] = Math.max(0, boss.cooldowns[id] - dt);
    }
    boss.blinkTimer = Math.max(0, boss.blinkTimer - dt);

    // regen (troll & other regenerators) — SUPPRESSED for a beat after taking
    // damage, and hard-capped as a fraction of max HP/s, so a boss can never
    // out-heal a committed band and drag the fight out.
    boss.regenLockout = Math.max(0, (boss.regenLockout ?? 0) - dt);
    if (boss.regen > 0 && boss.regenLockout <= 0) {
      const regenMult =
        this.scaling.bossRegenMult * (boss.phase === 'enraged' ? def.enrageRegenMult : 1);
      // The practice dummy keeps its brisk, uncapped self-heal so it refills fast
      // once you stop swinging — but it still honours the lockout, so a committed
      // combo bursts it down (and it pops back up) instead of out-healing you.
      const perSec =
        def.id === 'dummy'
          ? boss.regen * regenMult
          : Math.min(boss.regen * regenMult, boss.maxHp * BOSS_REGEN_MAX_FRAC);
      boss.hp = Math.min(boss.maxHp, boss.hp + perSec * dt);
    }

    // enrage transition
    if (boss.phase === 'normal' && boss.hp / boss.maxHp <= def.enrageThreshold) {
      boss.phase = 'enraged';
      this.events.push({ t: 'enrage', id: boss.id, pos: { ...boss.pos } });
    }

    // Temporary-invulnerability beat (item 5) — fire the next telegraphed window.
    this.tickBossInvuln(boss);

    // Passive affix upkeep (trails, wards, waves, thorns, ramping haste). Runs
    // whether or not the boss is stunned; the "active" ones pause while stunned.
    const stunned = hasBuff(boss, 'stun');
    this.tickBossAffixes(dt, boss, stunned);
    if (stunned) return; // stunned: no movement or actions

    // Twin bosses split their attention: the second boss hunts the 2nd-highest
    // threat when one exists, so a duo can't simply pile onto the tank.
    if (!boss.maneuverMotion && stepFear(this, boss, dt)) return;
    const target = nthThreatTarget(this.players, index, this.tauntTargetId, this.tauntTimer);
    if (
      target &&
      boss.forethought &&
      !boss.forethought.plan &&
      (boss.action.kind === 'idle' || boss.action.kind === 'recover')
    ) {
      const f = boss.forethought;
      f.abilityId ??= this.chooseBossAbility(boss, def, target) ?? undefined;
      const raw = f.abilityId && abilityById(def, f.abilityId);
      if (raw) {
        f.plan = this.planBossAction(boss, this.affixAbility(boss, raw), target);
        f.plan.forethoughtRead = {
          ownerId: f.ownerId,
          ownerClass: f.ownerClass,
          index: f.index,
        };
        f.tauntId = this.tauntTimer > 0 ? (this.tauntTargetId ?? undefined) : undefined;
        f.perception = boss.perception;
      }
    }

    switch (boss.action.kind) {
      case 'idle': {
        boss.decisionTimer -= dt;
        this.bossMove(dt, boss, def, target);
        this.handleBlink(boss, def);
        if (boss.decisionTimer <= 0 && !boss.maneuverMotion) {
          this.bossDecide(boss, def, target);
          boss.decisionTimer = BOSS_DECISION_MIN;
        }
        break;
      }
      case 'windup': {
        // item 9 — a SLUGGISH boss (Hex / venom) winds up slower, buying the band
        // reaction + interrupt time. Only the telegraphed wind-up is stretched;
        // the channel below is left alone so a curse never prolongs a beam.
        boss.action.remaining -= dt / castTimeFactor(boss);
        if (boss.action.remaining <= 0) this.bossExecute(boss, def);
        break;
      }
      case 'channel': {
        boss.action.channelAccum += Math.min(dt, Math.max(0, boss.action.remaining));
        boss.action.remaining -= dt;
        const raw = boss.action.abilityId ? abilityById(def, boss.action.abilityId) : undefined;
        const ab = raw && this.affixAbility(boss, raw);
        while (boss.action.channelAccum >= ZONE_TICK_INTERVAL - 1e-9 && ab) {
          boss.action.channelAccum = Math.max(0, boss.action.channelAccum - ZONE_TICK_INTERVAL);
          const firstHit = this.events.length;
          this.applyVampiric(boss, beamTick(this, boss, ab, boss.action), firstHit);
        }
        if (boss.action.remaining <= 0) {
          if (ab) boss.cooldowns[ab.id] = this.bossCooldown(boss, def, ab.cooldown);
          this.enterRecover(boss);
        }
        break;
      }
      case 'recover': {
        boss.action.remaining -= dt;
        if (
          !['dragonLanding', 'fireBreath', 'wingGust', 'tailSweep'].includes(
            boss.action.abilityId ?? '',
          )
        )
          this.bossMove(dt, boss, def, target);
        if (boss.action.remaining <= 0) {
          boss.action.kind = 'idle';
          boss.action.abilityId = null;
        }
        break;
      }
    }
  }

  /**
   * Endless "type" modifier aura: a periodic themed pulse layered on the boss so
   * a Frost Dragon chills the party, an Infernal one scorches them, and so on.
   * Cheap, telegraph-light pressure that stacks on top of the boss's own kit.
   */
  private tickModifierAura(dt: number): void {
    for (const boss of this.aliveBosses()) this.tickBossAura(dt, boss);
  }

  private tickBossAura(dt: number, boss: Boss): void {
    if (!boss.modAura) return;
    boss.modAuraTimer = (boss.modAuraTimer ?? 0) + dt;
    if (boss.modAuraTimer < MOD_AURA_INTERVAL) return;
    boss.modAuraTimer = 0;
    const scalar = this.bossDamageScalar() * (boss.dmgScale ?? 1) * prisonDamageFactor(this, boss);
    switch (boss.modAura) {
      case 'frost':
        for (const p of this.players) {
          if (p.state === 'alive' && dist(p.pos, boss.pos) <= 340) {
            applyBuff(p, makeBuff('moveSpeed', 0.5, 2.5, 'modFrost'));
          }
        }
        break;
      case 'ember':
        for (const p of this.players) {
          if (p.state === 'alive' && dist(p.pos, boss.pos) <= 250)
            damagePlayer(this, p, 16 * scalar);
        }
        this.events.push({ t: 'telegraph', pos: { ...boss.pos }, shape: 'circle' });
        break;
      case 'shadow':
        boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.025);
        break;
      case 'venom':
        for (const p of this.players) {
          if (p.state === 'alive' && dist(p.pos, boss.pos) <= 300) {
            damagePlayer(this, p, 10 * scalar);
            applyBuff(p, makeBuff('moveSpeed', 0.6, 2, 'modVenom'));
          }
        }
        break;
      case 'storm': {
        const alive = this.players.filter((p) => p.state === 'alive');
        if (alive.length > 0) {
          const t = this.rng.pick(alive);
          this.events.push({ t: 'telegraph', pos: { ...t.pos }, shape: 'circle' });
          for (const p of alive) {
            if (dist(p.pos, t.pos) <= 130) damagePlayer(this, p, 22 * scalar);
          }
        }
        break;
      }
    }
  }

  private bossCooldown(boss: Boss, def: MonsterDef, base: number): number {
    const enrage = boss.phase === 'enraged' ? def.enrageCooldownMult : 1;
    return base * enrage * this.frenzyCooldownMult(boss);
  }

  /** Frenzied affix: attacks ramp faster as HP falls below half (1 above half). */
  private frenzyCooldownMult(boss: Boss): number {
    if (!hasAffix(boss, 'frenzied')) return 1;
    const hpFrac = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
    if (hpFrac >= 0.5) return 1;
    const t = Math.min(1, (0.5 - hpFrac) / 0.5); // 0 at half HP → 1 at death
    return 1 - AFFIX_FRENZY_MAX_CDR * t;
  }

  /**
   * Overcharged widens the projected hit. Volatile strengthens direct impacts.
   * Apply both when reading the ability, so the forecast and resolution agree.
   */
  private affixAbility(boss: Boss, ab: BossAbilityDef): BossAbilityDef {
    const damage =
      hasAffix(boss, 'volatile') && triggersVolatile(ab)
        ? ab.damage * AFFIX_VOLATILE_IMPACT_MULT
        : ab.damage;
    if (!hasAffix(boss, 'overcharged')) return damage === ab.damage ? ab : { ...ab, damage };
    const s = AFFIX_OVERCHARGE_SCALE;
    return {
      ...ab,
      damage,
      radius: ab.radius != null ? ab.radius * s : ab.radius,
      range: ab.range != null ? ab.range * s : ab.range,
      width: ab.width != null ? ab.width * s : ab.width,
    };
  }

  /**
   * The blink config a boss acts by: its own (Lich/Wraith/…), or a synthetic one
   * granted by the Teleporting affix to a boss that can't normally blink. A real
   * blinker with Teleporting just blinks more often. Null = this boss never blinks.
   */
  private blinkConfigFor(
    boss: Boss,
    def: MonsterDef,
  ): { range: number; threatenRange: number; internalCd: number } | null {
    if (def.blink) {
      return hasAffix(boss, 'teleporting')
        ? { ...def.blink, internalCd: def.blink.internalCd * AFFIX_TELEPORT_CD_MULT }
        : def.blink;
    }
    if (hasAffix(boss, 'teleporting')) {
      return {
        range: AFFIX_TELEPORT_RANGE,
        threatenRange: AFFIX_TELEPORT_THREATEN,
        internalCd: AFFIX_TELEPORT_CD,
      };
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Affix runtime (behaviour for the ids on boss.affixes; visuals live in the
  // renderer / HUD off BossView.affixes). See content/affixes.ts.
  // -------------------------------------------------------------------------

  /**
   * Per-tick affix upkeep: the passive, cadence-driven affixes. `stunned` gates
   * the "active" ones (a stunned boss doesn't split or lash out, but its molten
   * ground and ward still smoulder). Cadence accumulators live in `affixTimers`.
   */
  private tickBossAffixes(dt: number, boss: Boss, stunned: boolean): void {
    // Decay the rolling "recent damage" window a Barbed pulse scales from.
    if (boss.recentDamageTaken) {
      boss.recentDamageTaken = Math.max(0, boss.recentDamageTaken * (1 - dt / AFFIX_BARBED_MEMORY));
    }
    const affixes = boss.affixes;
    if (!affixes || affixes.length === 0) return;
    const timers = (boss.affixTimers ??= {});
    const scalar = this.bossDamageScalar() * (boss.dmgScale ?? 1) * prisonDamageFactor(this, boss);

    // Accelerating: a haste that ramps with fight time, refreshed each tick.
    if (affixes.includes('accelerating')) {
      const mult = Math.min(AFFIX_ACCEL_MAX, 1 + AFFIX_ACCEL_RAMP * this.elapsed);
      applyBuff(boss, makeBuff('moveSpeed', mult, 1, 'affixAccel'));
    }

    // A boss that holds its ground keeps one bed of coals hot.
    if (affixes.includes('molten')) {
      timers.molten = (timers.molten ?? 0) + dt;
      if (timers.molten >= AFFIX_MOLTEN_INTERVAL) {
        timers.molten = 0;
        const beds = this.groundZones.filter(
          (zone) => zone.affixHazard === 'molten' && zone.ownerId === boss.id,
        );
        const lastBed = beds.at(-1);
        const bed = beds.find((zone) => dist(zone.pos, boss.pos) <= 49);
        if (bed) {
          bed.remaining = bed.duration;
          bed.damagePerTick = AFFIX_MOLTEN_TICK * scalar;
        } else {
          this.hazardZone(
            boss,
            'molten',
            boss.pos,
            moltenFootprint(
              Math.max(AFFIX_MOLTEN_RADIUS, boss.radius * 1.8),
              lastBed ? angleOf(sub(boss.pos, lastBed.pos)) : boss.facing,
              this.tick + boss.id,
            ),
            AFFIX_MOLTEN_TICK * scalar,
            AFFIX_MOLTEN_ZONE_DURATION,
            AFFIX_MOLTEN_ARM_TIME,
          );
        }
      }
    }

    // Warding: periodically wrap itself in a damage-absorbing ward.
    if (affixes.includes('warding')) {
      timers.warding = (timers.warding ?? 0) + dt;
      if (timers.warding >= AFFIX_WARD_INTERVAL) {
        timers.warding = 0;
        applyBuff(
          boss,
          makeBuff('damageTaken', AFFIX_WARD_DEF_MULT, AFFIX_WARD_DURATION, 'affixWard'),
        );
      }
    }

    if (stunned) return; // the "active" affixes below pause while stunned

    // Splitting: call a fresh add wave on top of the boss's own kit.
    if (affixes.includes('splitting')) {
      timers.splitting = (timers.splitting ?? 0) + dt;
      if (timers.splitting >= AFFIX_SPLIT_INTERVAL) {
        timers.splitting = 0;
        queueSplitting(this, boss);
      }
    }

    // Barbed: a thorn burst scaled by how much the band has recently soaked in.
    if (affixes.includes('barbed')) {
      timers.barbed = (timers.barbed ?? 0) + dt;
      if (timers.barbed >= AFFIX_BARBED_INTERVAL) {
        timers.barbed = 0;
        this.barbedPulse(boss, scalar);
      }
    }
  }

  /** A short-range retaliation nova; damage scales with recently-soaked damage. */
  private barbedPulse(boss: Boss, scalar: number): void {
    const base = Math.min(AFFIX_BARBED_MAX, (boss.recentDamageTaken ?? 0) * AFFIX_BARBED_FRAC);
    if (base <= 1) return;
    const dmg = base * scalar;
    for (const p of this.players) {
      if (p.state !== 'alive') continue;
      if (dist(p.pos, boss.pos) <= AFFIX_BARBED_RADIUS + p.radius) {
        damagePlayer(this, p, dmg, undefined, boss.pos);
      }
    }
    this.events.push({
      t: 'skillArea',
      sourceId: boss.id,
      side: 'boss',
      color: AFFIXES.barbed.color,
      area: {
        kind: 'circle',
        style: 'affixBarbed',
        origin: { ...boss.pos },
        radius: AFFIX_BARBED_RADIUS,
        angle: boss.facing,
        range: 0,
        halfAngle: 0,
      },
    });
  }

  /** Resolve a boss ability, then fire its on-hit affix reactions (vampiric/volatile). */
  private resolveBossAndReact(boss: Boss, ab: BossAbilityDef, action: BossAction): void {
    const firstHit = this.events.length;
    const dealt = resolveBossAbility(this, boss, ab, action);
    this.applyVampiric(boss, dealt, firstHit);
    this.applyVolatile(boss, ab, action);
  }

  /** Vampiric affix: heal the boss a fraction of the damage its attack just dealt. */
  private applyVampiric(boss: Boss, dealtToPlayers: number, firstHit: number): void {
    if (boss.hp <= 0 || dealtToPlayers <= 0 || !hasAffix(boss, 'vampiric')) return;
    const before = boss.hp;
    // Progression-aware damping (item 2): Vampiric is an active heal, so an
    // early/weak fight keeps only a fraction — a party can't be out-sustained on
    // the opener — while a late fight keeps the full lifesteal.
    const gain = dealtToPlayers * AFFIX_VAMPIRIC_FRAC * (boss.healScale ?? 1);
    boss.hp = Math.min(boss.maxHp, boss.hp + gain);
    const healed = boss.hp - before;
    if (healed > 0) {
      const origins = new Map<number, Vec2>();
      for (const event of this.events.slice(firstHit)) {
        if (event.t === 'hit' && event.side === 'player') origins.set(event.targetId, event.pos);
      }
      this.events.push({
        t: 'heal',
        pos: { ...boss.pos },
        amount: healed,
        targetId: boss.id,
        vampiricFrom: [...origins.values()],
      });
    }
  }

  /**
   * Item 5 — fire the next telegraphed invuln window once the boss crosses its
   * threshold. One window at a time (bounds total uptime), at most two per boss,
   * and the first threshold sits high enough that it's reached before death — so a
   * qualifying boss always shows the mechanic, yet a DPS check can never wall out.
   */
  private tickBossInvuln(boss: Boss): void {
    const thresholds = boss.invulnThresholds;
    if (!thresholds) return;
    const idx = boss.invulnNextIdx ?? 0;
    if (idx >= thresholds.length || boss.hp <= 0) return;
    if (hasBuff(boss, 'invuln')) return; // one window at a time
    if (boss.hp / boss.maxHp <= thresholds[idx]) {
      applyBuff(boss, makeBuff('invuln', 0, BOSS_INVULN_WINDOW_S, BOSS_INVULN_SOURCE));
      // item 1 — the window doesn't just soak damage: it CLEANSES the boss of any
      // stun/slow/root/silence on it and (via combat.isCcImmune, keyed on the same
      // source) blocks new crowd control until it lapses, so a long lock-down can't
      // trivialise the fight through the immunity window.
      cleanseControl(boss);
      boss.invulnNextIdx = idx + 1;
    }
  }

  /** Volatile affix: drop a lingering pool where a telegraphed impact just landed. */
  private applyVolatile(boss: Boss, ab: BossAbilityDef, action: BossAction): void {
    if (!hasAffix(boss, 'volatile')) return;
    const center = this.volatileImpact(boss, ab, action);
    if (!center) return; // projectile / summon / void / buff / beam: nothing to salt
    this.hazardZone(
      boss,
      'volatile',
      center,
      volatileFootprint(AFFIX_VOLATILE_RADIUS, action.aimAngle, this.tick + boss.id),
      AFFIX_VOLATILE_TICK *
        this.bossDamageScalar() *
        (boss.dmgScale ?? 1) *
        prisonDamageFactor(this, boss),
      AFFIX_VOLATILE_ZONE_DURATION,
      AFFIX_VOLATILE_ARM_TIME,
    );
  }

  /** Impact point for a Volatile pool, or null for non-impact ability shapes. */
  private volatileImpact(boss: Boss, ab: BossAbilityDef, action: BossAction): Vec2 | null {
    switch (ab.shape) {
      case 'circleAtTarget':
        return action.targetPos ? { ...action.targetPos } : { ...boss.pos };
      case 'line':
        return isRooted(boss) ? null : { ...boss.pos };
      case 'pbaoe':
        return { ...boss.pos };
      case 'cone':
        return vadd(boss.pos, fromAngle(action.aimAngle, (ab.range ?? 300) * 0.5));
      default:
        return null;
    }
  }

  /** Spawn an affix hazard with a safe arming phase. */
  private hazardZone(
    boss: Boss,
    affixHazard: 'molten' | 'volatile',
    pos: Vec2,
    contour: Vec2[],
    perTickDamage: number,
    duration: number,
    armTime: number,
  ): void {
    spawnZone(this, {
      affixHazard,
      kind: 'voidZone',
      pos: wrapPos(pos),
      radius: footprintRadius(contour),
      contour,
      side: 'boss',
      ownerId: boss.id,
      damagePerTick: perTickDamage,
      healPerTick: 0,
      duration,
      armTime,
      color: AFFIXES[affixHazard].color,
    });
  }

  /**
   * Spawn a wave of adds around `origin`. Shared by the Splitting affix and the
   * corruption Add-Swarm beat; the boss's own summons stay in abilities.ts.
   */
  spawnAddWave(
    origin: Vec2,
    count: number,
    opts: {
      hpMult?: number;
      speedMult?: number;
      minR?: number;
      maxR?: number;
      swarmRole?: Add['swarmRole'];
      appearance?: Add['appearance'];
      echoOf?: MonsterId;
    } = {},
  ): void {
    const hp = ADD_HP * (opts.hpMult ?? 1);
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const r = this.rng.range(opts.minR ?? 80, opts.maxR ?? 180);
      const pos = wrapPos(vadd(origin, fromAngle(angle, r)));
      const minion: Add = {
        id: this.allocId(),
        pos,
        hp,
        maxHp: hp,
        moveSpeed: ADD_MOVE_SPEED * (opts.speedMult ?? 1),
        radius: ADD_RADIUS,
        targetId: null,
        attackCd: this.rng.range(0.2, 0.8),
        buffs: [],
      };
      if (opts.swarmRole) {
        minion.appearance = opts.appearance;
        minion.echoOf = opts.echoOf;
        minion.swarmRole = opts.swarmRole;
        minion.swarmEmergence = SWARM_EMERGENCE_TIME;
        minion.skeletonMotion = { distance: 0, swing: 0, facing: angle, moving: false };
      }
      this.adds.push(minion);
      if (!opts.swarmRole)
        this.events.push({ t: 'spawn', id: minion.id, kind: 'add', pos: { ...pos } });
    }
  }

  // -------------------------------------------------------------------------
  // Pending strikes — telegraphed delayed AoE not owned by a boss action. The
  // primitive behind corruption rain / vents / a collapsing arena.
  // -------------------------------------------------------------------------

  /** Queue a telegraphed delayed strike (used by world/corruption.ts). */
  addPendingStrike(opts: {
    dragonFireball?: PendingStrike['dragonFireball'];
    arenaMark?: PendingStrike['arenaMark'];
    splitSource?: EntityId;
    pos: Vec2;
    radius: number;
    fuse: number;
    damage: number;
    color?: number;
    slowMult?: number;
    slowDuration?: number;
    leaveZone?: PendingStrike['leaveZone'];
    pull?: PendingStrike['pull'];
  }): void {
    this.pendingStrikes.push({
      dragonFireball: opts.dragonFireball,
      arenaMark: opts.arenaMark,
      splitSource: opts.splitSource,
      id: this.allocId(),
      pos: { ...opts.pos },
      radius: opts.radius,
      fuse: opts.fuse,
      totalFuse: opts.fuse,
      damage: opts.damage,
      color: opts.color,
      slowMult: opts.slowMult,
      slowDuration: opts.slowDuration,
      leaveZone: opts.leaveZone,
      pull: opts.pull,
    });
  }

  private splitCallerAlive(strike: PendingStrike): boolean {
    return (
      strike.splitSource == null ||
      this.bosses.some((boss) => boss.id === strike.splitSource && boss.hp > 0)
    );
  }

  private updatePendingStrikes(dt: number): void {
    if (this.pendingStrikes.length === 0) return;
    const ready = this.pendingStrikes;
    this.pendingStrikes = [];
    for (const s of ready) {
      if (!this.splitCallerAlive(s)) continue;
      s.fuse -= dt;
      if (s.fuse > 0) {
        this.pendingStrikes.push(s);
        continue;
      }
      this.detonateStrike(s);
    }
  }

  private detonateStrike(s: PendingStrike): void {
    if (s.dragonFireball) {
      const { sourceId, action } = s.dragonFireball;
      const boss = this.bosses.find((candidate) => candidate.id === sourceId);
      if (boss && boss.hp > 0) {
        const ab = this.affixAbility(boss, abilityById(this.defOf(boss), 'fireball')!);
        this.resolveBossAndReact(boss, ab, action);
        this.events.push({
          t: 'skillArea',
          sourceId,
          side: 'boss',
          color: 0xff773c,
          area: {
            style: 'fireball',
            kind: 'circle',
            radius: s.radius,
            origin: { ...s.pos },
            angle: action.aimAngle,
            range: 0,
            halfAngle: 0,
          },
        });
      }
      return;
    }
    const cinderwash = s.arenaMark?.terrainSurge?.material === 'cinderwash';
    for (const p of this.players) {
      if (p.state !== 'alive' || (cinderwash && this.cinderwashHit.has(p.id))) continue;
      const mark = s.arenaMark?.kind;
      if ((mark === 'collapse' || mark === 'aftershock' || cinderwash) && isFlying(p)) continue;
      const hit = s.arenaMark
        ? terrainOverlaps(
            { pos: s.pos, radius: s.radius, contour: s.arenaMark.contour },
            p.pos,
            p.radius,
          )
        : dist(p.pos, s.pos) <= s.radius + p.radius;
      if (hit) {
        if (cinderwash) this.cinderwashHit.add(p.id);
        if (s.damage > 0) damagePlayer(this, p, s.damage);
        if ((mark === 'aftershock' || cinderwash) && !hasBuff(p, 'invuln'))
          applyImpulse(this, p, sub(p.pos, s.pos), cinderwash ? CINDERWASH_PUSH : 86);
        if (s.slowMult != null && s.slowMult < 1) {
          applyBuff(p, makeBuff('moveSpeed', s.slowMult, s.slowDuration ?? 2, 'strikeSlow'));
        }
        // Terrain surge: haul a caught hero toward the hazard's heart. A dodge /
        // i-frame slips the grip entirely (never a cheap-shot). Dragged into a
        // bottomless core → a plunge into the void (an environmental kill).
        if (s.pull && !hasBuff(p, 'invuln')) {
          pullToward(this, p, s.pos, s.pull.strength);
          const slide = p.shove;
          // Respect prevented pulls and existing displacement. The core checks
          // where the committed motion actually ends, not its requested length.
          const endpoint = slide
            ? wrapPos({
                x: p.pos.x + slide.vx * slide.remaining,
                y: p.pos.y + slide.vy * slide.remaining,
              })
            : p.pos;
          if (s.pull.lethalRadius > 0 && dist(endpoint, s.pos) <= s.pull.lethalRadius) {
            p.pos = endpoint;
            p.shove = null;
            damagePlayer(this, p, s.pull.lethalDamage);
            this.events.push({ t: 'telegraph', pos: { ...p.pos }, shape: 'circle' });
          }
        }
      }
    }
    if (s.arenaMark) {
      this.events.push({
        t: 'skillArea',
        side: 'boss',
        sourceId: 0,
        color: s.color ?? 0xbb8870,
        area: {
          arenaMark: s.arenaMark,
          style: s.arenaMark.terrainSurge ? 'terrainSurge' : undefined,
          kind: 'circle',
          origin: { ...s.pos },
          angle: 0,
          range: 0,
          halfAngle: 0,
          radius: s.radius,
        },
      });
      if (s.arenaMark.kind === 'collapse') {
        this.terrain.push({
          id: s.id,
          kind: 'rubble',
          pos: { ...s.pos },
          radius: s.radius,
          contour: s.arenaMark.contour,
          expiresAt: this.elapsed + 7,
          tickAccum: 0,
          damagePerTick: 0,
          slowMult: 0.68,
          slowDuration: 0.3,
        });
      }
      if (s.arenaMark.kind === 'vent') {
        this.terrain.push({
          id: s.id,
          kind: 'magma',
          pos: s.pos,
          radius: s.radius,
          contour: s.arenaMark.contour,
          expiresAt: this.elapsed + CORRUPTION_VENT_POOL_DURATION,
          vent: {
            hotUntil: this.elapsed + CORRUPTION_VENT_HOT_DURATION,
            radius: s.radius,
            contour: s.arenaMark.contour,
          },
          tickAccum: 0,
          damagePerTick: CORRUPTION_VENT_POOL_TICK * this.bossDamageScalar(),
          slowMult: 0.86,
          slowDuration: 0.35,
        });
      }
      if (s.arenaMark.emergence) {
        const { count, role, appearance, echoOf } = s.arenaMark.emergence;
        this.spawnAddWave(s.pos, count, {
          minR: s.splitSource == null ? 5 : 0,
          maxR: s.splitSource == null ? 24 : 0,
          speedMult: s.splitSource == null ? (role === 'runner' ? 1.2 : 0.76) : 1.1,
          hpMult: s.splitSource == null ? (role === 'runner' ? 0.62 : 1.12) : 0.7,
          swarmRole: role,
          appearance,
          echoOf,
        });
      }
      if (s.arenaMark.followup) {
        const collapse = s.arenaMark.kind === 'collapse';
        const scale = collapse ? 1 : RIFT_WAKE_SCALE;
        this.addPendingStrike({
          pos: s.pos,
          radius: s.radius * scale,
          fuse: collapse ? 1.4 : 1.8,
          damage: collapse ? s.damage * 0.25 : 0,
          color: s.color,
          arenaMark: {
            kind: collapse ? 'aftershock' : 'riftwake',
            contour: s.arenaMark.contour.map(({ x, y }) => ({ x: x * scale, y: y * scale })),
          },
          ...(collapse ? {} : { pull: { strength: 90, lethalRadius: 0, lethalDamage: 0 } }),
        });
      }
    } else this.events.push({ t: 'telegraph', pos: { ...s.pos }, shape: 'circle' });
    if (s.leaveZone) {
      spawnZone(this, {
        kind: s.leaveZone.kind,
        pos: { ...s.pos },
        radius: s.radius,
        side: 'boss',
        ownerId: 0,
        damagePerTick: s.leaveZone.tickDamage,
        healPerTick: 0,
        slowMult: s.leaveZone.slowMult,
        slowDuration: s.leaveZone.slowDuration,
        duration: s.leaveZone.duration,
        color: s.color,
      });
    }
  }

  /** Serialize pending strikes (circles) + any forming pack bond (a line) so
   * clients can dodge the surge and read the incoming boss-vs-boss empower. */
  private worldTelegraphs(): Telegraph[] {
    const out: Telegraph[] = this.pendingStrikes
      .filter((s) => this.splitCallerAlive(s))
      .map((s) => ({
        dragonFireball: !!s.dragonFireball,
        overcharged: s.dragonFireball?.overcharged,
        arenaMark: s.arenaMark,
        kind: 'circle',
        origin: { ...s.pos },
        angle: 0,
        range: 0,
        radius: s.radius,
        halfAngle: 0,
        width: 0,
        target: { ...s.pos },
        remainingWindup: Math.max(0, s.fuse),
        totalWindup: s.totalFuse,
      }));
    // A forming pack bond rides the wire as a line telegraph between the two
    // bosses, filling as its wind-up burns down (item 28).
    if (this.bond) {
      const caster = this.bosses.find((b) => b.id === this.bond!.casterId);
      const partner = this.bosses.find((b) => b.id === this.bond!.partnerId);
      if (caster && partner && caster.hp > 0 && partner.hp > 0) {
        out.push({
          kind: 'line',
          origin: { ...caster.pos },
          angle: angleOf(sub(partner.pos, caster.pos)),
          range: dist(caster.pos, partner.pos),
          radius: 0,
          halfAngle: 0,
          width: 26,
          target: { ...partner.pos },
          remainingWindup: Math.max(0, this.bond.fuse),
          totalWindup: this.bond.total,
        });
      }
    }
    return out;
  }

  private enterRecover(boss: Boss): void {
    const a = boss.action;
    if (a.forethought) finishForethought(this, boss);
    a.forethought = undefined;
    a.forethoughtRead = undefined;
    a.kind = 'recover';
    a.abilityId = null;
    a.remaining = BOSS_RECOVER_TIME;
    a.total = BOSS_RECOVER_TIME;
  }

  private bossMove(dt: number, boss: Boss, def: MonsterDef, target: Player | null): void {
    if (boss.maneuverMotion) return;
    if (moveToQuarry(this, boss, dt)) return;
    if (!target) return;
    const d = dist(boss.pos, target.pos);
    // item 9: a rooted boss can't walk (it can still turn to face). item 2: nor can a
    // boss mid-shove — the knockback/pull slide owns its position until it lands, so
    // the push reads clearly instead of being fought by its own approach. Speed 0
    // freezes self-movement while either holds (it can still turn to face).
    const speed = isRooted(boss) || boss.shove ? 0 : boss.moveSpeed * buffMult(boss, 'moveSpeed');

    if (def.blink) {
      // kiter: keep within casting range but don't crowd the target
      if (d > 420) {
        const dir = normalize(sub(target.pos, boss.pos));
        boss.pos = clipBoundDestination(
          this,
          boss,
          walkAroundBulwarks(this, boss, vadd(boss.pos, vscale(dir, speed * dt)), dt),
        );
        boss.facing = angleOf(dir);
      } else {
        boss.facing = angleOf(sub(target.pos, boss.pos));
      }
      return;
    }

    if (d > def.meleeRange * 0.85) {
      const dir = normalize(sub(target.pos, boss.pos));
      boss.pos = clipBoundDestination(
        this,
        boss,
        walkAroundBulwarks(this, boss, vadd(boss.pos, vscale(dir, speed * dt)), dt),
      );
      boss.facing = angleOf(dir);
    } else {
      boss.facing = angleOf(sub(target.pos, boss.pos));
    }
  }

  private handleBlink(boss: Boss, def: MonsterDef): void {
    if (boss.maneuverMotion) return;
    if (boss.perception && this.tauntTimer <= 0) return;
    // item 9: a rooted boss can't blink OR teleport. Because both a native blink and
    // the Teleporting affix resolve through this one path (blinkConfigFor), gating
    // here disables the affix teleport too.
    if (isRooted(boss)) return;
    const cfg = this.blinkConfigFor(boss, def);
    if (!cfg) return;
    if (boss.blinkTimer > 0) return;
    // nearest alive player
    let nearest: Player | null = null;
    let best = Infinity;
    for (const p of this.players) {
      if (p.state !== 'alive') continue;
      const dd = distSq(p.pos, boss.pos);
      if (dd < best) {
        best = dd;
        nearest = p;
      }
    }
    if (!nearest) return;
    if (Math.sqrt(best) > cfg.threatenRange) return;
    let dir = normalize(sub(boss.pos, nearest.pos));
    if (dir.x === 0 && dir.y === 0) dir = fromAngle(this.rng.range(0, Math.PI * 2));
    const from = { ...boss.pos };
    const affixed = hasAffix(boss, 'teleporting');
    const heading = angleOf(dir);
    const offsets = affixed ? [0, 0.44, -0.44, 0.82, -0.82] : [0];
    const to = offsets
      .map((offset) => wrapPos(vadd(from, fromAngle(heading + offset, cfg.range))))
      .find(
        (candidate) =>
          clipBoundDestination(this, boss, candidate) === candidate &&
          (!affixed ||
            !this.obstacles.some((cover) => coverClearance(cover, candidate) < boss.radius + 6)),
      );
    if (!to) return;
    boss.pos = to;
    boss.shove = null; // item 2: a blink is an instant reposition — drop any in-flight slide
    boss.blinkTimer = cfg.internalCd;
    this.events.push({
      t: 'blink',
      id: boss.id,
      from,
      to,
      presentation: affixed ? 'affixRift' : undefined,
      bodyRadius: affixed ? boss.radius : undefined,
    });
  }

  private chooseBossAbility(boss: Boss, def: MonsterDef, target: Player | null): string | null {
    const hpFrac = boss.hp / boss.maxHp;
    const quarry =
      this.tauntTimer <= 0 && boss.perception?.mode === 'lure' ? boss.perception.pos : undefined;
    const perceived = quarry ?? target?.pos;
    const distToTarget = perceived ? dist(boss.pos, perceived) : Infinity;
    const anyInMelee =
      (!!quarry && dist(boss.pos, quarry) <= def.meleeRange) ||
      this.players.some((p) => p.state === 'alive' && dist(p.pos, boss.pos) <= def.meleeRange);
    const usable = (id: string): boolean => {
      const ab = abilityById(def, id);
      if (!ab) return false;
      if (id === 'takeFlight' && this.hoardBreaks && boss === this.bosses[0]) return false;
      if (boss.cooldowns[id] > 0) return false;
      if (ab.minHpFrac != null && hpFrac > ab.minHpFrac) return false;
      return true;
    };
    return def.decide({
      boss,
      hpFrac,
      target,
      distToTarget,
      anyInMelee,
      usable,
      rng: this.rng,
    });
  }

  private bossDecide(boss: Boss, def: MonsterDef, target: Player | null): void {
    const f = boss.forethought;
    const predicted = f?.abilityId && abilityById(def, f.abilityId);
    const valid =
      predicted &&
      target &&
      !(predicted.id === 'takeFlight' && this.hoardBreaks && boss === this.bosses[0]) &&
      forethoughtLegal(this, boss, predicted.id);
    if (f?.abilityId && !valid) {
      closeForethought(boss);
      delete boss.forethought;
    }
    const choice = valid ? predicted.id : this.chooseBossAbility(boss, def, target);
    if (!choice) return;
    const ab = abilityById(def, choice);
    if (!ab) return;
    // Fairness governor: defer a big telegraphed attack rather than compose it
    // into an undodgeable wall with another live telegraph (a twin's cast or a
    // corruption strike). The boss simply re-decides next cycle. Inert for a lone
    // boss with nothing pending, so single-boss fights are byte-for-byte unchanged.
    if (this.wouldWallUnfairly(boss, ab, target, valid ? f?.plan : undefined)) return;
    const plan = valid ? f?.plan : undefined;
    delete boss.forethought;
    this.startBossAbility(boss, def, ab, target, plan);
  }

  /** True if starting `ab` now would stack an unfair telegraph wall (see grammar.ts). */
  private wouldWallUnfairly(
    boss: Boss,
    ab: BossAbilityDef,
    target: Player | null,
    intent?: Boss['action'],
  ): boolean {
    // Fast path: nothing else can overlap, so a lone boss is never affected.
    if (this.bosses.length < 2 && this.pendingStrikes.length === 0) return false;
    if (!WALLING_SHAPES.has(ab.shape)) return false;
    if (boss.phase === 'enraged') return false; // enrage may deliberately wall
    const quarry =
      this.tauntTimer <= 0 && boss.perception?.mode === 'lure' ? boss.perception.pos : undefined;
    const center =
      ab.shape === 'pbaoe' ? boss.pos : (intent?.targetPos ?? quarry ?? target?.pos ?? boss.pos);
    return overlapsActiveTelegraph(
      center,
      boss,
      this.bosses,
      this.pendingStrikes,
      FAIR_TELEGRAPH_GAP,
    );
  }

  private planBossAction(boss: Boss, ab: BossAbilityDef, target: Player | null): Boss['action'] {
    const alive = this.players.filter((p) => p.state === 'alive');
    let tgt = target;
    if (ab.targetRandom && alive.length > 0) tgt = this.rng.pick(alive);

    const action: Boss['action'] = {
      kind: 'windup',
      abilityId: ab.id,
      remaining: ab.windup,
      total: ab.windup,
      targetId: null,
      targetPos: null,
      aimAngle: boss.facing,
      channelAccum: 0,
    };
    if (
      this.tauntTimer <= 0 &&
      ['cone', 'circleAtTarget', 'line', 'projectile', 'beam'].includes(ab.shape) &&
      boss.perception?.mode === 'lure'
    ) {
      action.illusionPos = { ...boss.perception.pos };
      action.illusionOwnerId = boss.perception.ownerId;
    }

    if (tgt) {
      action.targetId = tgt.id;
      action.targetPos = { ...tgt.pos };
      action.aimAngle = angleOf(sub(tgt.pos, boss.pos));
    }

    if (action.illusionPos) {
      action.targetId = null;
      action.targetPos = { ...action.illusionPos };
      action.aimAngle = angleOf(sub(action.illusionPos, boss.pos));
    }
    // Commit the hips away from the intended victim so the rear arc crosses their side.
    if (ab.id === 'tailSweep' && tgt) action.aimAngle += Math.PI;
    if (ab.shape === 'line' && action.illusionPos) {
      const capped = Math.min(dist(boss.pos, action.illusionPos), ab.range ?? 600);
      action.targetPos = vadd(boss.pos, fromAngle(action.aimAngle, capped));
    }
    if (ab.shape === 'line' && tgt && !action.illusionPos) {
      const d = dist(boss.pos, tgt.pos);
      const capped = Math.min(d, ab.range ?? 600);
      action.targetPos = vadd(boss.pos, fromAngle(action.aimAngle, capped));
    }

    if (ab.shape === 'line' && action.targetPos)
      action.chargeOffset = sub(action.targetPos, boss.pos);
    return action;
  }

  /** Stage a chosen cast in Event Lab through the same wind-up and release as boss AI. */
  stageLabBossAbility(id: string): boolean {
    const boss = this.boss;
    const target = this.players.find((player) => player.state === 'alive');
    const ability = abilityById(this.monsterDef, id);
    if (!boss || boss.hp <= 0 || !target || !ability || hasBuff(boss, 'stun')) return false;
    if (boss.action.kind !== 'idle' && boss.action.kind !== 'recover') return false;
    if (id === 'takeFlight' && this.hoardBreaks) return false;
    this.startBossAbility(boss, this.monsterDef, ability, target);
    return true;
  }

  private startBossAbility(
    boss: Boss,
    def: MonsterDef,
    rawAb: BossAbilityDef,
    target: Player | null,
    forecast?: Boss['action'],
  ): void {
    const ab = this.affixAbility(boss, rawAb);
    const action = forecast
      ? { ...forecast, forethought: true }
      : this.planBossAction(boss, ab, target);
    boss.action = action;
    if (action.illusionPos) takeQuarry(this, boss, ab.shape);
    if (action.targetPos) boss.facing = action.aimAngle;

    if (ab.windup <= 0) {
      // instant: resolve now (+ vampiric / volatile reactions)
      this.resolveBossAndReact(boss, ab, action);
      boss.cooldowns[ab.id] = this.bossCooldown(boss, def, ab.cooldown);
      if (boss.action.kind === 'windup') this.enterRecover(boss);
    }
  }

  private bossExecute(boss: Boss, def: MonsterDef): void {
    const id = boss.action.abilityId;
    if (!id) {
      this.enterRecover(boss);
      return;
    }
    const raw = abilityById(def, id);
    if (!raw) {
      this.enterRecover(boss);
      return;
    }
    // Overcharged swells the resolved hit to match the (already-swelled) telegraph.
    const ab = this.affixAbility(boss, raw);
    const action = boss.action;
    if (id === 'fireball') {
      const pos = action.targetPos ?? boss.pos;
      const delta = sub(pos, boss.pos);
      const travel = Math.hypot(delta.x, delta.y);
      const origin = wrapPos(
        vadd(
          boss.pos,
          vscale(fromAngle(action.aimAngle), Math.min(travel * 0.6, boss.radius * 2.2)),
        ),
      );
      this.addPendingStrike({
        pos,
        radius: ab.radius!,
        fuse: Math.max(0.24, dist(origin, pos) / 690),
        damage: ab.damage,
        dragonFireball: {
          sourceId: boss.id,
          origin,
          action: { ...action, targetPos: { ...pos } },
          overcharged: hasAffix(boss, 'overcharged') || undefined,
        },
      });
    } else if (id === 'fireBreath' || id === 'wingGust' || id === 'tailSweep') {
      const breath = id === 'fireBreath';
      const tail = id === 'tailSweep';
      const sector = dragonAttackSector(
        id,
        action.aimAngle,
        breath ? (ab.halfAngleDeg! * Math.PI) / 180 : Math.PI,
      );
      const damage =
        ab.damage *
        this.bossDamageScalar() *
        (boss.dmgScale ?? 1) *
        buffMult(boss, 'damageDealt') *
        prisonDamageFactor(this, boss);
      this.dragonWaves.push(
        ...startDragonWaves(
          this,
          boss,
          breath ? 'breath' : tail ? 'tail' : 'gust',
          sector.angle,
          breath ? ab.range! : ab.radius!,
          sector.halfAngle,
          damage,
          ab.knockback,
        ),
      );
      this.events.push({
        t: 'cast',
        ability: ab.name,
        sourceId: boss.id,
        pos: { ...boss.pos },
        side: 'boss',
        silentAnnouncement: true,
        shape: ab.shape,
        damage: ab.damage,
      });
      this.applyVolatile(boss, ab, action);
    } else {
      this.resolveBossAndReact(boss, ab, action);
    }
    if (id === 'takeFlight') boss.dragonLandingPending = true;
    boss.cooldowns[ab.id] = this.bossCooldown(boss, def, ab.cooldown);
    // beam ability switches action to 'channel'; otherwise recover
    if (boss.action.kind === 'windup') this.enterRecover(boss);
    if (
      id === 'fireball' ||
      id === 'fireBreath' ||
      id === 'takeFlight' ||
      id === 'tailSweep' ||
      id === 'wingGust'
    ) {
      boss.action.abilityId = id;
    }
    const waveRecovery = { fireBreath: 1.05, wingGust: 0.7, tailSweep: 0.59 } as const;
    if (id === 'fireBreath' || id === 'wingGust' || id === 'tailSweep')
      boss.action.remaining = boss.action.total = waveRecovery[id];
    if (id === 'dragonLanding') {
      boss.dragonLandingPending = false;
      const damage =
        ab.damage *
        this.bossDamageScalar() *
        (boss.dmgScale ?? 1) *
        buffMult(boss, 'damageDealt') *
        prisonDamageFactor(this, boss);
      this.dragonWaves.push(
        ...startDragonWaves(this, boss, 'landing', action.aimAngle, ab.radius!, Math.PI, damage),
      );
      boss.buffs = boss.buffs.filter((buff) => buff.kind !== 'flight');
      this.events.push({
        t: 'skillArea',
        side: 'boss',
        sourceId: boss.id,
        color: 0xd9a37b,
        area: {
          style: 'dragonLanding',
          kind: 'circle',
          origin: { ...boss.pos },
          radius: ab.radius ?? 140,
          angle: 0,
          range: 0,
          halfAngle: 0,
        },
      });
      boss.action.abilityId = id;
      boss.action.remaining = boss.action.total = 1.65;
    }
  }

  // -------------------------------------------------------------------------
  // Adds
  // -------------------------------------------------------------------------

  private updateAdds(dt: number): void {
    const keep: Add[] = [];
    for (const a of this.adds) {
      if (a.hp <= 0) {
        this.events.push({ t: 'death', id: a.id, kind: 'add', pos: { ...a.pos } });
        continue;
      }
      tickBuffs(a, dt);
      tickStunDr(a, dt);
      a.attackCd = Math.max(0, a.attackCd - dt);
      const motion = a.skeletonMotion;
      if (motion) {
        motion.swing = Math.max(0, motion.swing - dt);
        motion.moving = false;
      }

      if (a.swarmEmergence != null) {
        a.swarmEmergence -= dt;
        if (a.swarmEmergence > 0) {
          keep.push(a);
          continue;
        }
        a.swarmEmergence = undefined;
      }

      // Frozen / stunned adds hold still and can't attack (Frost Nova's Deep
      // Freeze, Shield Bash, Holy Wrath… now bite minions too, not just the boss).
      if (hasBuff(a, 'stun')) {
        keep.push(a);
        continue;
      }

      if (a.maneuverMotion) {
        keep.push(a);
        continue;
      }
      if (stepCharmedAdd(this, a, dt) || stepFear(this, a, dt)) {
        keep.push(a);
        continue;
      }
      const beforeLure = a.pos;
      if (moveToQuarry(this, a, dt)) {
        const quarry = a.perception!.pos;
        if (motion) {
          const distance = dist(beforeLure, a.pos);
          motion.distance += distance;
          motion.moving = distance > 0;
          const dir = sub(a.pos, beforeLure);
          if (a.appearance === 'hatchling' || a.echoOf != null) {
            if (distance > 0.01) motion.facing = Math.atan2(dir.y, dir.x);
          } else motion.facing = sub(quarry, beforeLure).x < 0 ? -1 : 1;
        }
        if (dist(a.pos, quarry) <= a.radius + 35 && a.attackCd <= 0) {
          if (motion) motion.swing = 0.28;
          a.perception = undefined;
          a.attackCd = ADD_ATTACK_CD;
        }
        keep.push(a);
        continue;
      }
      // nearest alive player
      let target: Player | null = null;
      let best = Infinity;
      for (const p of this.players) {
        if (p.state !== 'alive') continue;
        const dd = distSq(p.pos, a.pos);
        if (dd < best) {
          best = dd;
          target = p;
        }
      }
      if (target) {
        a.targetId = target.id;
        const d = Math.sqrt(best);
        const reach = a.radius + target.radius + 6;
        if (d > reach) {
          // item 2: a shoved add is carried by its knockback/pull slide — it doesn't
          // also walk, so the push reads clearly (mirrors the boss + hero gate).
          if (!a.shove) {
            const dir = normalize(sub(target.pos, a.pos));
            const speed = a.moveSpeed * buffMult(a, 'moveSpeed');
            const from = a.pos;
            a.pos = clipBoundDestination(
              this,
              a,
              walkAroundBulwarks(this, a, vadd(a.pos, vscale(dir, speed * dt)), dt),
            );
            if (motion) {
              const traveled = dist(from, a.pos);
              motion.distance += traveled;
              motion.moving = traveled > 0;
              if (a.appearance === 'hatchling' || a.echoOf != null) {
                const actual = sub(a.pos, from);
                if (traveled > 0.01) motion.facing = Math.atan2(actual.y, actual.x);
              } else motion.facing = dir.x < 0 ? -1 : 1;
            }
          }
        } else if (a.attackCd <= 0) {
          damagePlayer(
            this,
            target,
            ADD_DAMAGE * buffMult(a, 'damageDealt') * prisonDamageFactor(this, a),
            a.pos,
          );
          if (motion) {
            const aim = sub(target.pos, a.pos);
            motion.facing =
              a.appearance === 'hatchling' || a.echoOf != null
                ? Math.atan2(aim.y, aim.x)
                : aim.x < 0
                  ? -1
                  : 1;
            motion.swing = 0.28;
          }
          a.attackCd = ADD_ATTACK_CD;
        }
      }
      keep.push(a);
    }
    this.adds = keep;
  }

  // -------------------------------------------------------------------------
  // Physics: soft separation + arena clamp
  // -------------------------------------------------------------------------

  private separateAndClamp(): void {
    const before = new Map([...this.aliveBosses(), ...this.adds].map((e) => [e, { ...e.pos }]));
    const movers: Array<Player | Add> = [
      ...this.players.filter((p) => p.state !== 'dead'),
      ...this.adds,
    ];
    const bosses = this.aliveBosses();
    const passage = new Set<Player | Add>(
      this.players.filter(
        (p) => p.state === 'alive' && (hasBuff(p, 'rallyPassage') || isPhased(p)),
      ),
    );
    const hostileAdds = new Set<Player | Add>(this.adds.filter(hostileAdd));
    for (let iter = 0; iter < SEPARATION_ITERATIONS; iter++) {
      for (let i = 0; i < movers.length; i++) {
        for (let j = i + 1; j < movers.length; j++) {
          const a = movers[i],
            b = movers[j];
          // Players precede adds in movers. Passage only bypasses hostile bodies.
          if (passage.has(a) && hostileAdds.has(b)) continue;
          this.separatePair(a, b);
        }
      }
      for (const b of bosses) {
        for (const m of movers) if (!passage.has(m)) this.pushOutOfBoss(m, b);
      }
      // Twin bosses shove each other apart too, so a duo can't merge into one
      // unreadable blob of hitboxes.
      for (let i = 0; i < bosses.length; i++) {
        for (let j = i + 1; j < bosses.length; j++) {
          this.separatePair(bosses[i], bosses[j]);
        }
      }
      // Terrain obstacles are solid walls: eject every mover (and the bosses) so
      // nobody — hero, minion or boss — can walk through cover.
      if (this.obstacles.length > 0 || this.totems.length > 0) {
        for (const m of movers) this.pushOutOfObstacles(m);
        for (const b of bosses) this.pushOutOfObstacles(b);
      }
    }
    for (const [body, from] of before) body.pos = clipRefugeStep(this, body, body.pos, from).pos;
    // Wrap around the torus instead of clamping to walls: an entity that walks
    // off one edge reappears on the opposite edge (infinite scrolling arena).
    for (const p of this.players) p.pos = wrapPos(p.pos);
    for (const a of this.adds) a.pos = wrapPos(a.pos);
    for (const b of this.bosses) b.pos = wrapPos(b.pos);
  }

  private separatePair(a: { pos: Vec2; radius: number }, b: { pos: Vec2; radius: number }): void {
    const min = a.radius + b.radius;
    // Shortest torus delta so pairs near opposite edges are handled correctly.
    const delta = sub(b.pos, a.pos);
    const dx = delta.x;
    const dy = delta.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d === 0) {
      b.pos.x += 0.5; // nudge apart deterministically
      return;
    }
    if (d >= min) return;
    const overlap = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.pos.x -= nx * overlap;
    a.pos.y -= ny * overlap;
    b.pos.x += nx * overlap;
    b.pos.y += ny * overlap;
  }

  private pushOutOfBoss(m: Player | Add, boss: Boss): void {
    const min = m.radius + boss.radius;
    const delta = sub(m.pos, boss.pos);
    const dx = delta.x;
    const dy = delta.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= min) return;
    const nx = d > 0 ? dx / d : 1;
    const ny = d > 0 ? dy / d : 0;
    const overlap = min - d;
    m.pos.x += nx * overlap;
    m.pos.y += ny * overlap;
  }

  /** Eject a mover (or a boss) out of any solid cover obstacle / totem it overlaps. */
  private pushOutOfObstacles(m: { pos: Vec2; radius: number }): void {
    for (const o of this.obstacles) {
      ejectCover(o, m, () => this.ejectFromCircle(m, o.pos, o.radius));
    }
    for (const t of this.totems) this.ejectFromCircle(m, t.pos, t.radius);
  }

  private ejectFromCircle(m: { pos: Vec2; radius: number }, center: Vec2, radius: number): void {
    const min = m.radius + radius;
    const delta = sub(m.pos, center);
    const d = Math.sqrt(delta.x * delta.x + delta.y * delta.y);
    if (d >= min) return;
    const nx = d > 0 ? delta.x / d : 1;
    const ny = d > 0 ? delta.y / d : 0;
    const overlap = min - d;
    m.pos.x += nx * overlap;
    m.pos.y += ny * overlap;
  }

  // -------------------------------------------------------------------------
  // Transitions / end conditions
  // -------------------------------------------------------------------------

  private checkDownedTransitions(): void {
    for (const p of this.players) {
      if (p.state === 'alive' && p.hp <= 0) {
        delete p.faithWound;
        p.buffs = p.buffs.filter(
          (b) => b.kind !== 'absorption' && b.kind !== 'rallyPassage' && b.source !== 'rallyFlight',
        );
        // Phoenix charm (item 21): spend a self-revive to spring straight back up
        // with a short invulnerability window instead of falling. Fires once per
        // charge, before the normal downed transition.
        if ((p.selfRevives ?? 0) > 0) {
          p.selfRevives = (p.selfRevives ?? 0) - 1;
          p.hp = Math.max(1, Math.round(p.maxHp * EPHEMERAL_SELFREVIVE_HP));
          applyBuff(p, makeBuff('invuln', 0, EPHEMERAL_SELFREVIVE_GRACE, 'phoenixCharm'));
          this.events.push({ t: 'revive', id: p.id, pos: { ...p.pos } });
          continue;
        }
        invalidateAncestralRelay(p);
        p.castEpoch = (p.castEpoch ?? 0) + 1;
        delete p.weaponWindup;
        p.state = 'downed';
        p.hp = 0;
        p.downedTimer = DOWNED_BLEEDOUT;
        p.reviveProgress = 0;
        p.reviverId = null;
        p.castTimer = 0;
        p.castTimerMax = 0;
        p.castSlot = null;
        p.castAbility = undefined;
        p.stats.deaths += 1;
        this.events.push({ t: 'downed', id: p.id, pos: { ...p.pos } });
      }
    }
  }

  /**
   * Force the fight to end immediately with the given outcome (host concede /
   * "End Run" from the pause menu). Idempotent; freezes further stepping via the
   * `finished` flag so a stale result can't be produced twice.
   */
  forceFinish(outcome: Outcome): void {
    if (this.finished) return;
    this.finished = true;
    this.outcome = outcome;
    this.endMs = this.elapsed * 1000;
  }

  private checkEndConditions(): void {
    if (this.finished) return;

    // The reward chamber has no bosses and no failure state — it simply lets the
    // party mill about picking up boons, so there is nothing to resolve.
    if (this.scene !== null) return;

    if (this.practice) {
      // Playground: a felled dummy explodes and pops back up; nobody ever
      // "wins" or "loses" the menu.
      for (const b of this.bosses) {
        if (b.hp <= 0) {
          this.events.push({
            t: 'death',
            id: b.id,
            kind: 'boss',
            pos: { ...b.pos },
            ...(b.monsterId === 'dragon' && { dragon: true }),
          });
          b.hp = b.maxHp;
          b.phase = 'normal';
          this.events.push({ t: 'dummyReset', id: b.id, pos: { ...b.pos } });
        }
      }
      return;
    }

    // Announce each boss death as it happens (twin fights continue after the
    // first falls); victory only once EVERY boss is down.
    let anyBossAlive = false;
    for (const b of this.bosses) {
      if (b.hp <= 0) {
        b.hp = 0;
        if (!b.deathAnnounced) {
          b.deathAnnounced = true;
          // Clear any in-flight wind-up/channel so the corpse doesn't keep a
          // frozen telegraph painted on the arena forever.
          b.action.kind = 'idle';
          b.action.abilityId = null;
          b.action.remaining = 0;
          this.events.push({
            t: 'death',
            id: b.id,
            kind: 'boss',
            pos: { ...b.pos },
            ...(b.monsterId === 'dragon' && { dragon: true }),
          });
        }
      } else {
        anyBossAlive = true;
      }
    }
    if (this.bosses.length > 0 && !anyBossAlive) {
      this.finished = true;
      this.outcome = 'victory';
      this.endMs = this.elapsed * 1000;
      const center = this.bosses[0] ? { ...this.bosses[0].pos } : { x: 0, y: 0 };
      const fallenDragon = this.bosses.find(
        (boss) =>
          boss.monsterId === 'dragon' &&
          this.events.some((event) => event.t === 'death' && event.id === boss.id),
      );
      this.victoryDelay = fallenDragon ? DRAGON_COLLAPSE_S : 0;
      this.events.push({
        t: 'victory',
        pos: center,
        ...(this.victoryDelay > 0 && { delay: this.victoryDelay }),
      });
      return;
    }
    // Hardcore kill-DEADLINE (items 11/21/24/27): past the deadline the band is no
    // longer instantly wiped — the closing chasm in `stepDeadline` devours them over
    // a few seconds, downing/killing everyone (which the wipe check below then ends
    // as a defeat). anyBossAlive is referenced there; kept local for readability.
    void anyBossAlive;
    claimFonts(this);
    const anyAlive = this.players.some((p) => p.state === 'alive');
    if (!anyAlive && this.players.length > 0 && !fontCanSaveWipe(this)) {
      this.finished = true;
      this.outcome = 'defeat';
      this.endMs = this.elapsed * 1000;
      // item: party-wipe transition — the boss won. Fire a defeat cue at the victorious
      // boss (mirroring the victory push) so the wipe closes with a somber transition +
      // banner instead of cutting straight to the result screen.
      const center = this.bosses[0] ? { ...this.bosses[0].pos } : { x: 0, y: 0 };
      this.events.push({ t: 'defeat', pos: center });
      // If the closing chasm caused this wipe, ALSO fire the classic time's-up cue at
      // its centre (items 21/24/27) — the render layer flashes the "TIME'S UP" burst.
      if (this.deadlineChasm) {
        this.events.push({ t: 'deadline', pos: { ...this.deadlineChasm.center } });
      }
    }
  }

  result(): FightResult {
    const victory = (this.outcome ?? 'defeat') === 'victory';
    // Ephemeral coins (item 21): rank heroes by this fight's participation score;
    // the best performer banks the most, the tail banks none. A lost boss (defeat)
    // pays nothing — the run's over anyway.
    const coinByPeer = new Map<string, number>();
    [...this.players]
      .sort((a, b) => this.playerScore(b) - this.playerScore(a))
      .forEach((p, i) => coinByPeer.set(p.peerId, victory ? coinsForRank(i) : 0));
    return {
      outcome: this.outcome ?? 'defeat',
      timeMs: Math.round(this.endMs),
      monsterId: this.monsterDef.id,
      monsterIds: this.bosses.map((b) => b.monsterId),
      stats: this.players.map((p) => ({
        peerId: p.peerId,
        name: p.name,
        classId: p.classId,
        damageDealt: Math.round(p.stats.damageDealt),
        healingDone: Math.round(p.stats.healingDone),
        revives: p.stats.revives,
        deaths: p.stats.deaths,
        score: Math.round(this.playerScore(p)),
        coins: coinByPeer.get(p.peerId) ?? 0,
      })),
    };
  }

  // -------------------------------------------------------------------------
  // Serialization
  // -------------------------------------------------------------------------

  /** Public spatial disclosure uses effective boss geometry, not a client guess. */
  foresightPreview(b: Boss, a: Boss['action']): import('../core/types').ForesightView | undefined {
    const raw = a.abilityId && abilityById(this.defOf(b), a.abilityId);
    if (!raw || b.hp <= 0) return undefined;
    const ab = this.affixAbility(b, raw);
    const base: import('../core/types').ForesightView = {
      abilityId: ab.id,
      index: a.forethoughtRead?.index,
      mode: 'utility',
      targetId: a.targetId ?? undefined,
    };
    const target = a.targetPos ?? b.pos;
    const shape: Telegraph = {
      kind: 'circle',
      origin:
        ab.id === 'fireBreath' ? dragonBreathOrigin(b.pos, a.aimAngle, b.radius) : { ...b.pos },
      target: { ...target },
      angle: a.aimAngle,
      range: ab.range ?? 0,
      radius: ab.radius ?? 0,
      halfAngle:
        ((ab.halfAngleDeg ?? 30) * Math.PI) / 180 +
        (ab.id === 'fireBreath' ? DRAGON_BREATH_SWEEP : 0),
      width: ab.width ?? 0,
      remainingWindup: 1,
      totalWindup: 1,
    };
    switch (ab.shape) {
      case 'cone':
        return {
          ...base,
          mode: 'fixed',
          shape: { ...shape, kind: 'cone', range: ab.range ?? 300 },
        };
      case 'circleAtTarget':
        return { ...base, mode: 'fixed', shape: { ...shape, radius: ab.radius ?? 110 } };
      case 'pbaoe':
        return {
          ...base,
          mode: 'self',
          shape: this.dragonAreaWarning(ab, a.aimAngle, {
            ...shape,
            anchor: 'self',
            target: { ...b.pos },
            radius: ab.radius ?? 160,
          }),
        };
      case 'line': {
        const chargeEnd = bossChargeTarget(b, a, ab);
        let end = firstObstacleStop(this, b.pos, chargeEnd, b.radius, true) ?? chargeEnd;
        end = clipBoundDestination(this, b, clipBulwarkStep(this, b, end).pos);
        return {
          ...base,
          mode: 'fixed',
          shape: {
            ...shape,
            kind: 'line',
            anchor: 'path',
            range: dist(b.pos, end),
            target: { ...end },
            width: 2 * ((ab.width ?? 45) + b.radius * 0.5),
          },
        };
      }
      case 'projectile':
        return {
          ...base,
          mode: 'volley',
          rays: ab.projCount ?? 1,
          shape: {
            ...shape,
            kind: 'cone',
            range: ab.range ?? 900,
            halfAngle: ((ab.spreadDeg ?? 0) * Math.PI) / 360,
          },
        };
      case 'beam': {
        const victim = this.players.find((p) => p.id === a.targetId && p.state === 'alive');
        return {
          ...base,
          mode: 'tracking',
          range: ab.range ?? 500,
          shape: {
            ...shape,
            anchor: 'tracking',
            targetId: a.targetId ?? undefined,
            target: { ...(victim?.pos ?? target) },
            radius: ab.range ?? 500,
          },
        };
      }
      case 'voidzones':
        return { ...base, mode: 'hazards' };
      default:
        return base;
    }
  }

  private dragonAreaWarning(ab: BossAbilityDef, angle: number, base: Telegraph): Telegraph {
    if (ab.id === 'tailSweep')
      return {
        ...base,
        kind: 'cone',
        coverShape: 'cone',
        dragonWarning: 'tail',
        ...dragonAttackSector(ab.id, angle, 0),
        range: ab.radius!,
      };
    if (ab.id === 'dragonLanding')
      return {
        ...base,
        dragonWarning: 'landing',
        dragonLandingCore: ab.radius!,
        radius: ab.radius! * DRAGON_LANDING_REACH,
      };
    if (ab.id === 'wingGust') return { ...base, dragonWarning: 'gust' };
    return base;
  }

  private buildTelegraph(boss: Boss): Telegraph | null {
    if (boss.hp <= 0) return null; // corpses telegraph nothing
    const a = boss.action;
    const def = this.defOf(boss);
    if (a.kind !== 'windup' && a.kind !== 'channel') return null;
    if (!a.abilityId) return null;
    const raw = abilityById(def, a.abilityId);
    if (!raw) return null;
    // Show the Overcharged-swollen shape, so what the band dodges is what lands.
    const ab = this.affixAbility(boss, raw);
    const coverShape =
      ab.shape === 'cone' || ab.shape === 'pbaoe' || ab.shape === 'beam' ? ab.shape : undefined;
    const halfAngle = ((ab.halfAngleDeg ?? 30) * Math.PI) / 180;
    const origin =
      ab.id === 'fireBreath'
        ? dragonBreathOrigin(boss.pos, a.aimAngle, boss.radius)
        : { ...boss.pos };
    const waveReach =
      ab.id === 'fireBreath'
        ? waveConeReach(this, origin, a.aimAngle, ab.range!, halfAngle + DRAGON_BREATH_SWEEP).map(
            (cover, i, samples) => {
              const offset =
                (halfAngle + DRAGON_BREATH_SWEEP) * ((2 * i) / (samples.length - 1) - 1);
              // The early edge sweeps away before the flame reaches full range.
              const last = (offset + halfAngle + DRAGON_BREATH_SWEEP) / (2 * DRAGON_BREATH_SWEEP);
              const reach = clamp(
                (last + SIM_DT / DRAGON_BREATH_DURATION) / DRAGON_BREATH_ADVANCE,
                0,
                1,
              );
              return Math.min(cover, reach);
            },
          )
        : undefined;
    const overcharged =
      hasAffix(boss, 'overcharged') && (triggersVolatile(ab) || ab.shape === 'beam');
    if (a.forethought) {
      const preview = this.foresightPreview(boss, a);
      if (preview?.shape && (preview.mode === 'fixed' || preview.mode === 'self'))
        return {
          ...preview.shape,
          overcharged,
          coverShape: preview.shape.coverShape ?? coverShape,
          waveReach,
          halfAngle: waveReach ? halfAngle + DRAGON_BREATH_SWEEP : preview.shape.halfAngle,
          dragonFireball: ab.id === 'fireball',
          remainingWindup: Math.max(0, a.remaining),
          totalWindup: a.total,
        };
    }

    const base: Telegraph = {
      overcharged,
      coverShape,
      waveReach,
      dragonFireball: ab.id === 'fireball',
      kind: 'circle',
      origin,
      angle: a.aimAngle,
      range: ab.range ?? 0,
      radius: ab.radius ?? 0,
      halfAngle: waveReach ? halfAngle + DRAGON_BREATH_SWEEP : halfAngle,
      width: ab.width ?? 0,
      target: a.targetPos ? { ...a.targetPos } : { ...boss.pos },
      remainingWindup: Math.max(0, a.remaining),
      totalWindup: a.total,
    };

    switch (ab.shape) {
      case 'cone':
        return { ...base, kind: 'cone', range: ab.range ?? 300 };
      case 'circleAtTarget':
        return { ...base, kind: 'circle', radius: ab.radius ?? 110 };
      case 'pbaoe':
        return this.dragonAreaWarning(ab, a.aimAngle, {
          ...base,
          kind: 'circle',
          anchor: 'self',
          radius: ab.radius ?? 160,
          target: { ...boss.pos },
        });
      case 'line': {
        const shape = this.foresightPreview(boss, a)!.shape!;
        return {
          ...shape,
          overcharged,
          remainingWindup: base.remainingWindup,
          totalWindup: base.totalWindup,
        };
      }
      case 'beam': {
        const victim = this.players.find((p) => p.id === a.targetId && p.state === 'alive');
        return {
          ...base,
          kind: 'line',
          anchor: 'tracking',
          targetId: a.targetId ?? undefined,
          target: { ...(victim?.pos ?? base.target) },
          width: ab.width ?? 24,
          range: ab.range ?? 500,
        };
      }
      case 'summon':
        // No damage zone, but flash a growing ring around the boss so the party
        // can read the incoming adds during the wind-up (Lich readability fix).
        return {
          ...base,
          kind: 'circle',
          anchor: 'self',
          radius: ab.radius ?? 170,
          target: { ...boss.pos },
        };
      default:
        return null; // projectile / voidzones: no ground telegraph
    }
  }

  private waveCoverByPlayer(): Map<Player, number[]> {
    const cover = new Map<Player, number[]>();
    if (this.scene !== null) return cover;
    const alive = this.players.filter((p) => p.state === 'alive' && p.hp > 0);
    for (const b of this.bosses) {
      const a = b.action;
      if (b.hp <= 0 || (a.kind !== 'windup' && a.kind !== 'channel') || !a.abilityId) continue;
      const raw = abilityById(this.defOf(b), a.abilityId);
      if (!raw) continue;
      const ability = this.affixAbility(b, raw);
      const preview =
        ability.id === 'fireBreath'
          ? {
              ...ability,
              halfAngleDeg: ability.halfAngleDeg! + (DRAGON_BREATH_SWEEP * 180) / Math.PI,
            }
          : ability;
      const targets = bossPulseTargets(alive, b, preview, a);
      const origin =
        ability.id === 'fireBreath' ? dragonBreathOrigin(b.pos, a.aimAngle, b.radius) : b.pos;
      for (const p of blockBossPulse(this, origin, targets, false)) {
        const threats = cover.get(p);
        if (threats) threats.push(b.id);
        else cover.set(p, [b.id]);
      }
    }
    return cover;
  }

  private playerView(p: Player, waveCover: number[]): PlayerView {
    const infernalClaimTargets: NonNullable<PlayerView['infernalClaimTargets']> = {};
    for (const slot of [...SLOTS, ...SUB_SLOTS]) {
      const ab = abilityForSlot(p, slot);
      if (ab?.infernalClaim)
        infernalClaimTargets[slot] = findInfernalClaimTarget(this, p, ab)?.id ?? null;
    }
    // item 2 — a knockback/pull now advances the authoritative `pos` over a few ticks
    // (world.stepShoves), so the slide replicates through the snapshot pipeline like
    // any other movement; no separate render offset is needed here.
    const pursuit = vengeancePursuit(this, p);
    return {
      id: p.id,
      ...(pursuit && {
        vengeancePursuit: {
          target: { ...pursuit.target.pos },
          end: pursuit.end,
          blocked: pursuit.blocked,
        },
      }),
      peerId: p.peerId,
      ...(this.scene === null && inMoonForm(p) ? { form: 'moonBear' as const } : {}),
      ...(p.spiritCompanion &&
      p.subclassPassiveId === PACK_BOND &&
      p.state === 'alive' &&
      p.hp > 0 &&
      this.scene === null
        ? {
            spiritCompanion: {
              ...(p.charUpgradeIds?.includes('rg_beastmaster_g_a') && { alpha: true }),
              pos: { ...p.spiritCompanion.pos },
              facing: p.spiritCompanion.facing,
              ...(p.spiritCompanion.flankers
                ? {
                    flankers: p.spiritCompanion.flankers.map((wolf) => ({
                      pos: { ...wolf.pos },
                      facing: wolf.facing,
                      attacking: !!wolf.order,
                    })),
                  }
                : {}),
              attacking: !!p.spiritCompanion.order,
              ...(companionHuntView(this, p) ? { quarry: companionHuntView(this, p) } : {}),
              bondReady: p.buffs.some((b) => b.kind === 'packBond' && b.remaining > 0),
            },
          }
        : {}),
      ...(p.paladinAura
        ? {
            paladinAura: {
              kind: p.paladinAura.kind,
              radius: p.paladinAura.radius,
              remaining: p.paladinAura.remaining,
            },
          }
        : {}),
      faithProtected: !!faithProtector(this, p),
      ...(p.faithWound && { faithWound: { ...p.faithWound } }),
      name: p.name,
      classId: p.classId,
      pos: { ...p.pos },
      aim: { ...p.aim },
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: p.maxHp,
      moveSpeed: p.moveSpeed,
      state: p.state,
      cooldowns: { ...p.cooldowns },
      ...(Object.keys(infernalClaimTargets).length ? { infernalClaimTargets } : {}),
      waveCover,
      maneuver: maneuverView(this, p),
      fontRecovery: fontRecoveryView(this, p),
      reflectionWard: reflectionView(this, p),
      guidance: guidanceView(this, p),
      guidedBursts: burstControls(this, p),
      guidanceOrigin: originView(this, p),
      wardingSlots: wardingSlots(p),
      dispelFields: wardingViews(this, p),
      fieldTransplants: fieldTransplantViews(this, p),
      shadowReprise: shadowRepriseView(this, p),
      ancestralRelay: ancestralRelayView(this, p),
      palmSweep: palmSweepView(this, p),
      flowingReadySlots: flowingReadySlots(this, p),
      flowingQueuedSlot: p.flowQueue?.slot,
      shadowCommits: shadowCommitViews(this, p),
      infernalAperture: apertureView(this, p),
      buffs: p.buffs.map((b) => {
        const view = buffView(b);
        if (b.kind === 'silence' && b.remaining > 0 && p.state === 'alive')
          view.sustainedSilence =
            this.scene === null &&
            this.groundZones.some(
              (z) =>
                z.side === 'boss' &&
                (z.silence ?? 0) > 0 &&
                z.remaining > 0 &&
                (z.armRemaining ?? 0) <= 0 &&
                (!isFlying(p) || zoneReachesAir(z)) &&
                dist(z.pos, p.pos) <= z.radius + p.radius,
            );

        if (b.projectedGuardClass !== p.classId || p.state !== 'alive' || p.hp <= 0)
          delete view.projectedGuard;
        return view;
      }),
      downedTimer: p.downedTimer,
      reviveProgress: p.reviveProgress,
      castSlot: p.castSlot,
      castTimer: p.castTimer,
      ...(p.castAbility?.meteorSalvoCount && {
        meteorCharge: p.castAbility.meteorSalvoCount,
      }),
      ...(p.castAbility?.guidanceOrigin && {
        echoWindup: {
          pos: { ...p.castAbility.guidanceOrigin },
          angle: Math.atan2(p.castAbility.flowAim!.y, p.castAbility.flowAim!.x),
        },
      }),
      ...(p.castAbility?.visualStyle === 'deepTentacle' && {
        tentacleWindup: {
          radius: p.castAbility.radius ?? 150,
          grand: (p.castAbility.castSlow ?? 1) > 1,
        },
      }),
      ...(p.castAbility?.visualStyle === 'mageSculpt' && { sculpting: true }),
      castTimerMax: p.castTimerMax,
      mobileRelease: mobileReleaseTime(p.castAbility) ? p.castAbility?.visualStyle : undefined,
      drawingProjectile: p.castAbility?.kind === 'projectile' || undefined,
      drawProjectileCount: p.castAbility?.projCount,
      druidPounce:
        p.glide &&
        (p.glide.ab.druidDelivery === 'pounce' || p.glide.ab.visualStyle === 'beastPounce')
          ? {
              angle: Math.atan2(p.glide.dir.y, p.glide.dir.x),
              progress: 1 - p.glide.remaining / (p.glide.ab.range ?? 220),
            }
          : undefined,
      rangerPounce: p.glide?.ab.visualStyle === 'beastPounce' || undefined,
      barbarianLeap:
        p.glide?.ab.visualStyle === 'barbarianLeap'
          ? {
              angle: Math.atan2(p.glide.dir.y, p.glide.dir.x),
              progress: 1 - p.glide.remaining / (p.glide.ab.range ?? 220),
            }
          : undefined,
      monkWind:
        p.glide?.ab.visualStyle === 'monkWind'
          ? {
              angle: Math.atan2(p.glide.dir.y, p.glide.dir.x),
              progress: 1 - p.glide.remaining / (p.glide.ab.range ?? 220),
              gale: !!(p.glide.ab.buffMoveMult || p.glide.ab.steadfastDuration),
              ...(p.glide.ab.crossingGuard && { crossing: true }),
            }
          : undefined,
      monkBurstWindup:
        p.castAbility?.visualStyle === 'monkBurst' && p.castTimerMax > 0
          ? {
              origin: p.castAbility.guidanceOrigin ?? ancestralOrigin(this, p, p.castAbility),
              radius: boundedAbility(p.castAbility, this.arena).radius ?? 150,
              pulling: !!p.castAbility.pull,
              progress: 1 - p.castTimer / p.castTimerMax,
            }
          : undefined,
      whirlwindWindup:
        p.castAbility?.visualStyle === 'barbarianWhirlwind' && p.castTimerMax > 0
          ? {
              origin: p.castAbility.guidanceOrigin ?? ancestralOrigin(this, p, p.castAbility),
              radius: boundedAbility(p.castAbility, this.arena).radius ?? 150,
              pulling: !!p.castAbility.pull,
              progress: 1 - p.castTimer / p.castTimerMax,
            }
          : undefined,
      rangerRoll:
        p.classId === 'ranger' && p.glide?.ab.slot === 'a3'
          ? {
              dir: { ...p.glide.dir },
              remaining: p.glide.remaining,
              range: p.glide.ab.range ?? 220,
            }
          : undefined,
      weaponWindup: weaponWindupView(this, p),
      score: Math.round(this.playerScore(p)),
      // Only the ACTIVE class's subclass skills cross the wire (item 15): the HUD
      // binds them to sub1/sub2 by index, so a multiclass hero shows the right two.
      subSkills: activeSubSkillIds(p),
      classes: p.classes,
      swapCd: p.swapCd,
      potions: p.potions,
    };
  }

  /** Cumulative participation score: prior bosses (baseScore) + this fight. */
  playerScore(p: Player): number {
    const s = p.stats;
    const fight =
      s.damageDealt +
      s.healingDone * SCORE_HEAL_FACTOR +
      s.revives * SCORE_PER_REVIVE -
      s.deaths * SCORE_PER_DEATH;
    return Math.max(0, (p.baseScore ?? 0) + fight);
  }

  private bossView(b: Boss): BossView {
    const surge = b.buffs.find((buff) => buff.source === 'corruptSurge');
    return {
      corruptionSurge:
        b.hp <= 0
          ? undefined
          : this.corruptionSurgeWindup > 0
            ? { warming: true, remaining: this.corruptionSurgeWindup }
            : surge
              ? { warming: false, remaining: surge.remaining }
              : undefined,
      maneuver: b.maneuverMotion && {
        ownerId: b.maneuverMotion.ownerId,
        dir: { ...b.maneuverMotion.dir },
        remaining: b.maneuverMotion.remaining,
        phase: b.maneuverMotion.phase,
      },
      id: b.id,
      taunt:
        this.tauntTimer > 0 &&
        this.tauntTargetId != null &&
        b.hp > 0 &&
        this.players.some((p) => p.id === this.tauntTargetId && p.state === 'alive' && p.hp > 0)
          ? { targetId: this.tauntTargetId, remaining: this.tauntTimer }
          : undefined,
      prisonWeakened: prisonDamageFactor(this, b) < 1 || undefined,
      monsterId: b.monsterId,
      pos: { ...b.pos },
      facing: b.facing,
      hp: Math.max(0, Math.round(b.hp)),
      maxHp: b.maxHp,
      phase: b.phase,
      telegraph: this.buildTelegraph(b),
      forethought: forethoughtView(this, b),
      revealed:
        b.action.forethought &&
        (b.action.kind === 'windup' || b.action.kind === 'channel') &&
        b.action.abilityId
          ? this.foresightPreview(b, b.action)
          : undefined,
      buffs: b.buffs.map((buff) => ({ ...buffView(buff), duration: buff.duration })),
      action: b.action.kind,
      abilityId: b.action.abilityId,
      actionProgress:
        b.monsterId === 'dragon'
          ? clamp(1 - b.action.remaining / Math.max(1e-6, b.action.total), 0, 1)
          : undefined,
      modName: this.modifier?.prefix,
      modColor: this.modifier?.color,
      affixes: b.affixes,
      affixWardRemaining: b.buffs.find((buff) => buff.source === 'affixWard')?.remaining,
      affixFrenzyCooldown: hasAffix(b, 'frenzied') ? this.frenzyCooldownMult(b) : undefined,
      affixMoveSpeed: b.buffs.find((buff) => buff.source === 'affixAccel')?.mult,
    };
  }

  serialize(): Snapshot {
    const waveCover = this.waveCoverByPlayer();
    return {
      tick: this.tick,
      entering: this.entering || undefined,
      entryReady: this.entering
        ? clamp((ARENA_ENTRY_HOLD_S - this.entranceRemaining) / ARENA_ENTRY_READY_S, 0, 1)
        : undefined,
      entryReveal: this.entering
        ? clamp(
            (ARENA_ENTRY_REFRAME_S + ARENA_ENTRY_GREETING_S - this.entranceRemaining) /
              ARENA_ENTRY_REFRAME_S,
            0,
            1,
          )
        : undefined,
      entryGreeting: this.entering
        ? clamp(1 - this.entranceRemaining / ARENA_ENTRY_GREETING_S, 0, 1)
        : undefined,
      seed: this.seed,
      players: this.players.map((p) => this.playerView(p, waveCover.get(p) ?? [])),
      bosses: this.bosses.map((b) => this.bossView(b)),
      adds: this.adds.map((a) => ({
        id: a.id,
        prisonWeakened: prisonDamageFactor(this, a) < 1 || undefined,
        appearance: a.appearance,
        echoOf: a.echoOf,
        swarmRole: a.swarmRole,
        swarmEmergence: a.swarmEmergence,
        skeletonMotion: a.skeletonMotion && { ...a.skeletonMotion },
        maneuver: a.maneuverMotion && {
          ownerId: a.maneuverMotion.ownerId,
          dir: { ...a.maneuverMotion.dir },
          remaining: a.maneuverMotion.remaining,
          phase: a.maneuverMotion.phase,
        },
        pos: { ...a.pos },
        hp: Math.max(0, Math.round(a.hp)),
        maxHp: a.maxHp,
        buffs: a.buffs.map(buffView),
      })),
      refuges: refugeViews(this),
      fontRescues: fontRescueViews(this),
      guidedBursts: burstViews(this),
      projectiles: [
        ...this.projectiles
          .filter((p) => !p.apertureTransit)
          .map((p) => ({
            id: p.id,
            kind: p.kind,
            side: p.side,
            pos: { ...p.pos },
            vel: { ...p.vel },
            color: p.color,
            guidance: guidedProjectileView(this, p),
            reflected: p.reflected,
            presentation:
              p.presentation ?? (p.kind === 'arrow' && p.freeze ? 'frostArrow' : undefined),
            unboundThread: p.unboundThread,
            returnPhase: p.returningShot?.phase,
            returnTurn: (p.returningShot?.turnFlash ?? 0) > 0 || undefined,
          })),
        ...this.pendingStrikes.flatMap((strike) => {
          if (!strike.dragonFireball) return [];
          const { origin } = strike.dragonFireball;
          const delta = sub(strike.pos, origin);
          const travel = 1 - strike.fuse / strike.totalFuse;
          return [
            {
              id: strike.id,
              kind: 'fireball' as const,
              side: 'boss' as const,
              pos: wrapPos(vadd(origin, vscale(delta, travel))),
              vel: vscale(delta, 1 / strike.totalFuse),
              color: 0xff712f,
              loft: Math.sin(Math.PI * travel) * 56 + 16 * (1 - travel),
            },
          ];
        }),
      ],
      apparitions: apparitionViews(this),
      doorPassages: this.doorPassages.length
        ? this.doorPassages.map(({ id, from, to, radius, remaining, used }) => ({
            id,
            from: { ...from },
            to: { ...to },
            radius,
            remaining,
            usedBy: [...used],
          }))
        : undefined,
      groundZones: this.groundZones.map((z) => ({
        affixHazard: z.affixHazard,
        contour: z.contour,
        healingRift: z.healingRift,
        shadowCloud: z.shadowCloud,
        rogueVial: z.rogueVial,
        rogueField: z.rogueField,
        wildWard: z.wildWard,
        mageBind: z.mageBind,
        prison: z.prison,
        natureArt: z.natureArt,
        naturePaths: z.naturePaths,
        followsTarget: (z.followId !== undefined && (z.zoneFollow ?? 0) > 0) || undefined,
        natureFollowing:
          (!!z.natureArt && z.followAcquired && (z.zoneFollow ?? 0) > 0) || undefined,
        natureCanopy: (!!z.natureArt && (z.allyBuff?.defMult ?? 1) < 1) || undefined,
        rally: !!z.rally,
        bardField: z.bardField,
        revivalFont: fontAvailable(this, z) ? z.revivalFont!.family : undefined,
        supportKinds: zoneSupportKinds(z),
        side: z.side,
        curseStyle: z.side === 'player' && z.curseBonus ? (z.curseStyle ?? 'hex') : undefined,
        id: z.id,
        kind: z.kind,
        pos: { ...z.pos },
        radius: z.radius,
        duration: z.duration,
        remaining: z.remaining,
        // item 12 — carry the arming telegraph so clients draw the incoming indicator.
        armRemaining: z.armRemaining,
        armTotal: z.armTotal,
        armFrom: z.armFrom ? { ...z.armFrom } : undefined,
        color: z.color,
      })),
      terrain: this.terrain.map((t) => ({
        id: t.id,
        kind: t.kind,
        pos: { ...t.pos },
        radius: t.radius,
        variant: t.variant,
        dragonFlow: t.dragonFlow && {
          ...t.dragonFlow,
          cooling:
            t.expiresAt == null
              ? t.dragonFlow.cooling
              : clamp(1 - (t.expiresAt - this.elapsed) / RIVER_COOL_TIME, 0, 1),
        },
        lethalRadius: t.lethalRadius,
        ventFlow:
          t.vent && t.kind === 'magma'
            ? clamp(1 - (t.vent.hotUntil - this.elapsed) / CORRUPTION_VENT_HOT_DURATION, 0, 1)
            : undefined,
        ventCooling:
          t.vent && t.kind === 'ember' ? Math.max(0, this.elapsed - t.vent.hotUntil) : undefined,
        remaining: t.expiresAt != null ? Math.max(0, t.expiresAt - this.elapsed) : undefined,
        ...(t.aspect && { aspect: t.aspect }),
        ...(t.contour && { contour: t.contour.map((point) => ({ ...point })) }),
      })),
      obstacles: this.obstacles.map((o) => ({
        id: o.id,
        pos: { ...o.pos },
        radius: o.radius,
        kind: o.kind,
        variant: o.variant,
        ...(o.coverArt && { coverArt: o.coverArt }),
      })),
      dragonHoard: this.dragonHoard.map((prop) => ({ ...prop, pos: { ...prop.pos } })),
      dragonSluices: this.dragonSluices.map((sluice) => ({ ...sluice, pos: { ...sluice.pos } })),
      hoardFront: this.hoardBreaks && hoardFront(this.hoardBreaks),
      dragonWaves: this.dragonWaves
        .filter((wave) => wave.age >= 0 && wave.boss.hp > 0)
        .map((wave) => dragonWaveView(this, wave)),
      telegraphs: this.pendingStrikes.length > 0 || this.bond ? this.worldTelegraphs() : undefined,
      events: this.events.slice(),
    };
  }

  toRenderState(localPlayerId: EntityId | null): RenderState {
    const snap = this.serialize();
    return {
      ...snap,
      localPlayerId,
      arena: { w: this.arena.w, h: this.arena.h },
      totems: this.totems.length > 0 ? this.totemViews(localPlayerId) : undefined,
    };
  }

  /** Playground totem views, with `active` set for the local hero's proximity. */
  totemViews(localPlayerId: EntityId | null): TotemView[] {
    const me = this.players.find((p) => p.id === localPlayerId) ?? null;
    return this.totems.map((t) => ({
      id: t.id,
      kind: t.kind,
      pos: { ...t.pos },
      radius: t.radius,
      triggerRadius: t.triggerRadius,
      active: me != null && dist(me.pos, t.pos) <= t.triggerRadius,
    }));
  }
}

export { SIM_DT, PLAYER_RADIUS, vec };
