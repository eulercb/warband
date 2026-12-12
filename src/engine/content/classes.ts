import { flurryDamageText } from './flurryRules';
import { DAGGER_DAMAGE_SHARE } from './daggerRules';
import { REFUGE_TEXT, refugeField } from './refugeRules';
import { FONT_TEXT, revivalFont } from './fontRules';
import { REFLECTION_TEXT, reflectiveWard } from './reflectionRules';
import {
  GUIDANCE_TEXT,
  guidedSpell,
  guidedBurst,
  guideRelay,
  GUIDED_BURST_PREMIUM,
  GUIDED_BURST_TEXT,
  GUIDE_RELAY_TEXT,
} from './guidanceRules';
import {
  SHADOW_REPRISE_RETURN_BUFFER,
  poisonAllocation,
  poisonAllocationDescription,
} from './delayedRules';
import { returningShotFits, returningShotDescription } from './returningRules';
import { shadowCommitKind, shadowCommitDescription } from './shadowRules';
import { boundedAbility, effectiveRecharge } from './abilityLimits';
import { curseDescription, type CurseStyle } from '../core/curses';
import { absorptionDescription } from '../combat/absorption';
import { auraText } from './paladinText';
import type { AbsorptionGrant } from '../combat/absorption';
/**
 * Warband — data-driven class definitions (Knight / Ranger / Mage / Cleric).
 * All balance numbers per the build brief §7; tweak freely.
 */
import { flowPayoff, momentumPayoff, flowPreparation, momentumPreparation } from './martialRules';
import { bardSongText } from './bardText';
import type { ClassId, AbilitySlot, ExtSlot, ZoneKind, CloseBurst, Vec2 } from '../core/types';
import {
  PLAYER_RADIUS,
  CLASS_COLORS,
  ATTACK_CD_SCALE,
  PROJECTILE_MAX_RANGE,
} from '../core/constants';
import { procVariant, classVariant } from './procgen';
import { describeComposed, forgeVariant, synthesizeClass, type Donor } from './forge';

/** How an ability resolves. Interpreted by abilities.ts. */
export type AbilityKind =
  | 'meleeCone' // frontal arc hit (Cleave, Shield Bash)
  | 'projectile' // fires 1+ projectiles toward aim (Arrow, Bolt, Fireball, Smite, Multishot)
  | 'groundZone' // spawns a persistent zone (Rain of Arrows, Sanctuary)
  | 'pbaoe' // instant point-blank AoE around self (Frost Nova)
  | 'dash' // move in the move direction, optional i-frames (Roll)
  | 'blink' // teleport toward aim (Blink)
  | 'selfBuff' // buff self (Shield Wall)
  | 'buffAlly' // buff an auto-targeted ally / self (Blessing)
  | 'heal' // heal an auto-targeted ally (Heal)
  | 'taunt'; // force boss focus + top threat (Taunt)

export interface PlayerAbilityDef {
  /** Base kit slot, or a subclass slot (sub1/sub2) once a subclass skill is bound. */
  slot: ExtSlot;
  /** Resolved-cast metadata, never authored or retained between casts. */
  momentumUsed?: number;
  flowUsed?: boolean;
  name: string;
  visualStyle?:
    | 'frostNova'
    | 'fireball'
    | 'mageCold'
    | 'mageSculpt'
    | 'mageShield'
    | 'mageWard'
    | 'mageBind'
    | 'mageTransfer'
    | 'natureMend'
    | 'eldritchBlast'
    | 'fiendPactBolt'
    | 'hellishRebuke'
    | 'infernalCataclysm'
    | 'darkBlessing'
    | 'eternalPact'
    | 'hurlFlame'
    | 'mindBlast'
    | 'deepTentacle'
    | 'thornHail'
    | 'quarryArrow'
    | 'hunterVolley'
    | 'rangerRain'
    | 'rangerStand'
    | 'rangerSnare'
    | 'clericJudgment'
    | 'lifeCure'
    | 'lifePreserve'
    | 'lifeReproach'
    | 'paladinHands'
    | 'paladinShield'
    | 'paladinGround'
    | 'paladinOath'
    | 'paladinVow'
    | 'paladinProtection'
    | 'paladinBless'
    | 'divineSmite'
    | 'wrathfulSmite'
    | 'knightBash'
    | 'knightTaunt'
    | 'knightWall'
    | 'barbarianRage'
    | 'barbarianLeap'
    | 'barbarianWhirlwind'
    | import('../core/types').TotemSpirit
    | 'totemEarth'
    | 'berserkerFrenzy'
    | 'berserkerSlam'
    | 'berserkerChain'
    | 'berserkerCleave'
    | 'monkStrike'
    | 'monkWind'
    | 'monkBurst'
    | 'wavePalm'
    | 'wholeness'
    | 'shadowDart'
    | 'shadowStep'
    | 'shadowCloud'
    | 'rogueBackstab'
    | 'rogueAssassinate'
    | 'rogueShadowstep'
    | 'rogueVial'
    | 'rogueDeathStrike'
    | 'rogueDeadlyThrow'
    | 'rogueCoating'
    | 'rogueSmoke'
    | 'rogueMageHand'
    | 'rogueSnare'
    | 'rogueMirrorCut'
    | 'rogueSpellShield'
    | 'shadowStrike'
    | 'championEarth'
    | 'championRush'
    | 'championWind'
    | 'championRiposte'
    | 'battleTrip'
    | 'battleRoar'
    | 'battleVolley'
    | 'battleRally'
    | 'paladinCharge'
    | 'lightRadiance'
    | 'lightGuiding'
    | 'lightFlash'
    | 'bardInspiration'
    | 'bardHymn'
    | 'bardBolster'
    | 'bardRefrain'
    | 'bardShatter'
    | 'bardTerror'
    | 'bardPsychicBlade'
    | 'soulRendingInsult'
    | 'bardHealingWord'
    | 'bardWhispers'
    | 'lightWarding'
    | 'lightDawnSmite'
    | 'beastPounce'
    | 'beastBond'
    | 'clericHeal'
    | 'clericSanctuary'
    | 'clericBlessing'
    | 'entropicWard'
    | 'darkResilience'
    | 'soulBastion'
    | 'brambleSpear'
    | 'sorcererMeteor'
    | 'sorcererMirror'
    | 'sorcererPhase'
    | 'chaosLance'
    | 'chaosSurge'
    | 'chaosTides'
    | 'bendLuck'
    | 'wildWard'
    | 'dragonBreath'
    | 'dragonWings'
    | 'chromaticBolt'
    | 'draconicScales';
  druidDelivery?: import('../core/types').DruidDelivery;
  flurryLaneHalfWidth?: number;
  flurryBarrage?: boolean;
  basicPresentation?: import('../core/types').BladeAreaStyle | 'arcaneBolt';
  kind: AbilityKind;
  rechargeBase?: number;
  ordinaryRecharge?: number;
  cooldown: number; // s
  damage: number; // damage or heal magnitude (0 if none)

  // shape / targeting params (all optional; used per kind)
  range?: number; // cone range / dash-blink distance / target search radius
  radius?: number; // pbaoe / zone radius / impact radius
  halfAngleDeg?: number; // cone half-angle
  projSpeed?: number;
  /** Half-width of an instantaneous lightning strike. */
  lightningWidth?: number;
  projCount?: number;
  spreadDeg?: number;
  castTime?: number; // rooted cast before firing (Fireball)
  impactRadius?: number; // projectile AoE-on-impact radius

  phaseShift?: number; // temporary damage immunity and passage through hostile bodies after Blink
  iframes?: number; // dash or timed self-immunity duration
  /**
   * item 2 — marks a dash-nature mover (kind:'dash') as a LEAP/JUMP: it clears LOW
   * cover mid-flight and lands at the target (tall silhouettes — pillars, monoliths,
   * crystals — still stop it), rather than a roll/dash/charge which ends at the first
   * obstacle. Ignored for kind:'blink' (a teleport passes through everything).
   * Absent = a grounded dash/roll/charge that stops at cover.
   */
  leap?: boolean;
  stun?: number; // applied to boss/adds on hit
  slowMult?: number; // < 1 slows target move speed
  slowDuration?: number;
  /**
   * item 11 — FORCED MOVEMENT on struck enemies (players can now shove, not just
   * bosses). `knockback` pushes them this many units AWAY from the caster; `pull`
   * drags them this many units TOWARD the caster. Mutually exclusive per ability.
   * A rooted target resists unless the impulse ≥ FORCE_OVERCOME_ROOT (see
   * combat/world). Applied by applyStrikeRiders on a melee/pbaoe/dash-landing hit.
   */
  knockback?: number;
  pull?: number;
  /**
   * item 11 — a `blink` that SWAPS space: on arrival, every enemy within `range`
   * of the caster is reflected across the caster's position (front ↔ back), a
   * dimension-shuffle peel (Mage Dimension Door). Absent = a plain blink.
   */
  swap?: boolean;
  sharedDoor?: boolean;
  /**
   * item 9 — SLUGGISH: a wind-up / cast-time factor (≥ 1) this ability inflicts on
   * enemies it affects, stretching their telegraphed wind-up (Warlock Hex, Rogue
   * Poison Vial). On a `groundZone` it rides the spawned zone (re-applied per tick
   * while an enemy stands inside); on a direct hit (meleeCone/projectile/pbaoe) it
   * applies once as a timed debuff (`castSlowDuration`). Absent / ≤ 1 = none.
   */
  castSlow?: number;
  /** item 9 — seconds a direct-hit `castSlow` debuff lasts (zone casts re-tick, so
   * they ignore this). Defaults to a short window when the rider is present. */
  castSlowDuration?: number;
  /**
   * item 7 — FLIGHT: seconds of airborne flight this ability grants its caster (a
   * selfBuff / buffAlly). While flying the hero soars over ground hazards + ground
   * zones (Sorcerer Dragon Wings). Absent = grants no flight.
   */
  grantsFlight?: number;
  wingLift?: boolean;
  /**
   * item 8 — a `groundZone` ability whose zone reaches AIRBORNE targets too (Ranger
   * Rain of Arrows rains on flyers; Mage Otiluke Bind is a floating cage). Absent =
   * a GROUND effect that flyers hover over (the default for most zone kinds).
   */
  airborne?: boolean;

  buffDamageMult?: number; // e.g. 1.25
  buffDefMult?: number; // damage-taken mult, e.g. 0.8 or 0.5
  buffMoveMult?: number; // move-speed mult granted by a self/ally buff (Rage)
  buffDuration?: number;

  zoneDuration?: number;
  zoneTickDamage?: number; // to enemies inside
  zoneTickHeal?: number; // to allies inside
  /** Explicit zone flavour (drives colour + placement). Inferred if omitted. */
  zoneKind?: ZoneKind;
  natureArt?: import('../core/types').NatureFieldArt;
  /**
   * item 9 — a true ROOT zone: an enemy standing inside is immobilised (base
   * movement AND blink / charge / teleport disabled), not merely slowed. Set on
   * abilities described as roots (Druid's Entangle); ordinary snare zones keep just
   * their `slowMult`. Applied per tick alongside the slow (see world.applyZoneTick).
   */
  roots?: boolean;

  // --- extended mechanics (also the levers character upgrades tug on) ---
  /** Ranged travel cap (world units); falls back to PROJECTILE_MAX_RANGE. */
  maxRange?: number;
  /** Stun/"freeze" seconds applied to enemies a pbaoe or projectile strikes. */
  freeze?: number;
  /** Heal the caster this fraction of the damage this ability deals (melee/pbaoe). */
  lifestealFrac?: number;
  /** Flat self-heal on use (escapes: Roll/Blink/Leap that patch you up). */
  healOnUse?: number;
  /** Point-blank AoE damage dealt on a dash/leap landing (0 = none). */
  landingDamage?: number;
  /**
   * item 13 — a SIGNATURE crit lean this ability carries, ADDED to the hero's base
   * crit stats for its own hits: `critChanceBonus` raises the crit chance (0.25 =
   * +25% chance), `critMultBonus` sharpens the crit (0.5 = +0.5× on a crit). Lets a
   * precision strike crit more often / harder than the basic — the modern way to
   * key an ability off crit (the Rogue's identity). Absent = plain crit stats.
   */
  critChanceBonus?: number;
  critMultBonus?: number;
  /** Guarded real damage readies one +30% connecting melee counter for 4s. */
  guardWindow?: number;
  mirrorImages?: { count: number; duration: number; allyRange?: number };
  frontGuard?: {
    charges: number;
    duration: number;
    counter?: number;
    parry?: boolean;
    projection?: { reach: number; halfWidth: number };
  };
  steadfastDuration?: number;
  cleanseOnHeal?: boolean;
  /** A connecting cone readies a counter AFTER the entire strike and a short parry. */
  parryOnHit?: number;
  /** Fixed 2% max-HP/s cost and 20% effective direct-damage leech, duration in seconds. */
  bloodRage?: number;
  /** Walking, rather than melee hits, builds momentum during this window. */
  wolfHunt?: number;
  /** Connecting hits extend existing Flow by this amount, at most 1s per preparation. */
  flowExtendOnHit?: number;
  /** During this window, melee hits build up to 3 finisher momentum stacks. */
  momentumWindow?: number;
  spendsMomentum?: boolean;
  /** Successful mobility prepares an instant, wider/longer special for this long. */
  prepareFlow?: number;
  consumesFlow?: boolean;
  /** Additional distinct bodies a direct projectile may pass through (no blast/zone). */
  pierce?: number;
  /** Extra direct healing at <=35% HP, plus a 15% ward for 2s after effective rescue. */
  /** Preserve pre-buff adaptive difficulty credit while retaining real combat values. */
  balanceDamageScale?: number;
  balanceZoneHealScale?: number;
  paladinAura?: {
    kind: 'bulwark' | 'pursuit' | 'renewal' | 'armament';
    radius: number;
    duration: number;
    unyielding?: boolean;
    counterOnDodge?: boolean;
  };
  absorption?: AbsorptionGrant;
  overflowShield?: boolean;
  rescueHealBonus?: number;
  /** One non-stacking recovery grove at the healed ally's location. */
  recoveryZone?: {
    radius: number;
    duration: number;
    tickHeal: number;
    balanceHealScale?: number;
    rebirth?: boolean;
  };
  /** Share a timed ward with nearby OTHER allies when this utility resolves. */
  allyWard?: { range: number; mult: number; duration: number };
  /** Mitigation refreshed on allies standing in this ground zone. */
  bindCage?: boolean;
  prison?: boolean;
  zoneAllyDefMult?: number;
  zoneAllyMoveMult?: number;
  balanceZoneDamageScale?: number;
  /** Two timed verses empower a subsequent group rally; basics never contribute. */
  rhapsody?: boolean;
  bardSong?: 'harmony' | 'discord' | 'chorus';
  /** Priced perception payload; copies retain the behavior, not subclass secrets. */
  apparition?: { mode: 'charm'; duration: number };
  /** Whispers identity tuning, not a donor payload. */
  whisperIdentity?: 'directed' | 'quarry';
  /** Host-only token shared by all hits/ticks of a cast. */
  whisperCast?: import('../core/types').WhisperCast;
  /** A two-verse blink leaves a stationary, finite direct-cast echo afterimage. */
  infernalAperture?: { duration: number; reach: number; radius: number; emberDamage: number };
  shadowReprise?: { lifetime: number; returnWindow: number; range: number; prepared: boolean };
  whisperRefrain?: { duration: number; radius: number; fraction: number; charges: number };
  /** Blink reclaims one field and can break silence for conditional recharge. */
  dispelField?: boolean;
  refuge?: boolean;
  revivalFont?: import('../core/types').FontFamily;
  reflectWard?: boolean;
  guidedShot?: boolean;
  guidedBurst?: boolean;
  guideRelay?: boolean;
  guidanceOriginFresh?: boolean;
  guidanceOrigin?: Vec2;
  guidanceCast?: import('../core/types').GuidanceCast;
  /** Extra damage against currently slowed, rooted or stunned enemies. */
  controlDamageBonus?: number;
  /** Seconds of one-use spell surge granted by a utility ability. */
  prepareSurge?: number;
  unboundFocus?: boolean;
  scalesSurge?: boolean;
  /** Consume surge +20% direct damage and half wind-up for this spell. */
  consumesSurge?: boolean;
  /** Surge adds one projectile, sharing its enhanced damage budget. */
  surgeTwin?: boolean;
  /** Resolved Meteor cast only. */
  meteorSalvoCount?: number;
  /** Bounded delivery/control changes reserved only when this cast spends Surge. */
  /** Standalone copied interruption; no Surge boost or cast-speed bonus. */
  /** Persistent relay of this burst's single origin; no extra damage event. */
  ancestralRelay?: { range: number };
  palmSweep?: { distance: number };
  shadowCommit?: boolean;
  returningShot?: boolean;
  /** Host-only fresh command provenance; copied abilities never carry a wolf. */
  companionCommand?: import('../core/types').CompanionCommandCast;
  /** Resolved cast aim captured for travelling and buffered actions; never authored. */
  flowAim?: Vec2;
  palmSweepCast?: import('../core/types').PalmSweepCast;
  /** Host-only cast reservation, never authored or copied into stored ability tables. */
  ancestralCast?: import('../core/types').AncestralCast;
  /** Resolved receiving point for the existing finisher Shelter pulse. */
  finisherOrigin?: Vec2;
  maneuver?: import('../core/types').ManeuverEffect;
  maneuverCast?: import('../core/types').ManeuverCast;
  thoughtBreak?: boolean;
  /** Positive direct boss hit reads its next move; native setup needs a personal curse. */
  forethought?: { requiresCurse: boolean };
  forethoughtHit?: { ownerClass: ClassId; requiresCurse: boolean };
  /** Resolved-only shared reservation, never copied as authored content. */
  thoughtBreakCast?: import('../core/types').ThoughtBreakCast;
  surgeRider?: {
    interrupt?: true;
    halfAngleDeg?: number;
    radius?: number;
    pierce?: number;
    spreadDeg?: number;
    castSlow?: number;
    castSlowDuration?: number;
  };
  /** The next connecting direct cast hinders each living recipient once. */
  fortune?: {
    duration: number;
    castSlowMult: number;
    damageMult: number;
    debuffDuration: number;
    markBonus?: number;
  };
  /** Prepare one guaranteed critical precision strike for this many seconds. */
  prepareCrit?: number;
  /** Only marked melee skills consume preparation; basics leave it available. */
  consumesPrecision?: boolean;
  /** Prepare precision only after this ability deals positive direct damage. */
  precisionOnHit?: number;
  /** A prepared positive strike briefly phases the caster. */
  preparedInvulnOnHit?: number;
  /** Secondary, nonrecursive damage as a fraction of an effective primary hit. */
  echoFraction?: number;
  /** Prepared hit marks its target for the owner's next direct hit. */
  markOnPreparedHit?: number;
  /** One shared token for every body struck by a cast, including pierced shots. */
  pilotCast?: import('../core/types').DirectCastToken;
  /** A remote burst centered on a living personally cursed foe. */
  infernalClaim?: boolean;
  /** Forged Claim can brand an aimed foe because the random kit may lack Hex. */
  forgeClaimFallback?: boolean;
  /** Fraction of an Infernal Claim primary hit stored as temporary protection. */
  claimWard?: number;
  /** A damaging burst also arms one counterburst (40% damage) for this window. */
  /** Authored upgrade mechanics; allocation leaves the original magnitude intact. */
  zonePoison?: { share: number; onExit: boolean; damageMult?: number };
  zoneFollow?: number;
  zoneTransplant?: boolean;
  fieldTransplantCast?: import('../core/types').FieldTransplantCast;
  preparedRefund?: number;
  /** Runtime cast identity, never authored or serialized. */
  refundCast?: { spent: boolean };
  rebukeDirect?: boolean;
  rebukeDuration?: number;
  /** Counterburst applies a personal searing curse before its damage. */
  rebukeCurseBonus?: number;
  /** Successful counterburst briefly phases the caster. */
  rebukeInvuln?: number;
  closeBurst?: CloseBurst;
  /** Radius and duration of a weakening challenge; next connecting melee readies a counter. */
  /** A single secondary injured recipient, using only effective primary healing. */
  relayHeal?: { fraction: number; radius: number };
  /** Successful low-health rescue readies the recipient's next direct hit. */
  rescueStrike?: { mult: number; duration: number };
  /** First living ally actually crossed during a dash is cleansed and receives the crossing payoff. */
  crossingGuard?: { width: number; duration: number; moveMult?: number; parry?: boolean };
  warCry?: { radius: number; duration: number };
  /** Single-target poison prepared for the next appropriate positive direct hit. */
  venomHonedStacks?: number;
  venomCoating?: { damage: number; duration: number; window: number };
  /** Per-stack tick damage of a short ground fissure after spending Momentum. */
  momentumFissure?: number;
  /** A positive direct hit on a personally cursed foe weakens it for this duration. */
  cursePayoff?: number;
  /** This zone marks enemies: only its owner deals this much extra damage. */
  curseBonus?: number;
  curseStyle?: CurseStyle;

  /**
   * Chaos Forge (docs/CHAOS_FORGE.md) — the recombined component form of a
   * SYNTHESIZED ability: a delivery + an ordered payload of effect components.
   * Present ONLY on procedurally-fused skills; the executor (combat/abilities.ts)
   * dispatches to the component path when it is set, and `describeAbility`
   * regenerates the card text from it. Canonical/authored and numeric-variance
   * content never carries it, so those paths stay byte-for-byte unchanged. The
   * flat fields above are kept in sync (delivery kind + implied numbers) so every
   * component-unaware consumer (cooldown gating, HUD, previews) still works. Typed
   * via a type-only import to avoid a runtime import cycle. */
  components?: import('./forge').AbilityComponents;
}

/** Component lists are authoritative for copied direct-hit effects. */
export function resolvedFrontGuard(def: PlayerAbilityDef): PlayerAbilityDef['frontGuard'] {
  if (!def.components) return def.frontGuard;
  const e = def.components.effects.find((e) => e.kind === 'frontGuard');
  return e?.kind === 'frontGuard'
    ? {
        charges: e.charges,
        duration: e.duration,
        counter: e.counter,
        projection: e.projection,
        ...(e.parry && { parry: true }),
      }
    : undefined;
}

export function resolvedForethought(def: PlayerAbilityDef): PlayerAbilityDef['forethought'] {
  if (!def.components) return def.forethought;
  const effect = def.components.effects.find((e) => e.kind === 'forethought');
  return effect?.kind === 'forethought' ? { requiresCurse: !!effect.requiresCurse } : undefined;
}

export function resolvedReturningShot(
  def: Omit<PlayerAbilityDef, 'slot'> & { slot?: ExtSlot },
): boolean {
  const delivery = def.components?.delivery ?? def;
  if (
    !returningShotFits(
      delivery.kind,
      delivery.impactRadius,
      def.components?.effects.some((e) => e.kind === 'zone'),
    )
  )
    return false;
  return def.components
    ? def.components.effects.some((e) => e.kind === 'returningShot')
    : !!def.returningShot;
}

/** A self-contained deferred original strike, not an echo or moving attack. */
export function resolvedShadowCommit(
  def: Omit<PlayerAbilityDef, 'slot'> & { slot?: ExtSlot },
): boolean {
  if (
    !shadowCommitKind(def.kind) ||
    def.slot === 'basic' ||
    def.infernalClaim ||
    def.ancestralRelay ||
    def.palmSweep
  )
    return false;
  return def.components
    ? def.components.effects.some((e) => e.kind === 'shadowCommit')
    : !!def.shadowCommit;
}

/** Portable travel: carry cones/bursts, launch shots/fields once before moving. */
export function resolvedPalmSweep(def: PlayerAbilityDef): PlayerAbilityDef['palmSweep'] {
  if (
    !['meleeCone', 'pbaoe', 'projectile', 'groundZone'].includes(def.kind) ||
    def.slot === 'basic' ||
    def.infernalClaim ||
    def.ancestralRelay ||
    def.shadowCommit
  )
    return undefined;
  if (!def.components) return def.palmSweep;
  const e = def.components.effects.find((e) => e.kind === 'palmSweep');
  return e?.kind === 'palmSweep' ? { distance: e.distance } : undefined;
}
export function resolvedAncestralRelay(def: PlayerAbilityDef): PlayerAbilityDef['ancestralRelay'] {
  if (
    def.kind !== 'pbaoe' ||
    def.slot === 'basic' ||
    def.infernalClaim ||
    def.palmSweep ||
    def.shadowCommit
  )
    return undefined;
  if (!def.components) return def.ancestralRelay;
  const effect = def.components.effects.find((e) => e.kind === 'ancestralRelay');
  return effect?.kind === 'ancestralRelay' ? { range: effect.range } : undefined;
}

export function resolvedManeuver(def: PlayerAbilityDef): PlayerAbilityDef['maneuver'] {
  if (!def.components) return def.maneuver;
  const e = def.components.effects.find((e) => e.kind === 'maneuver');
  return e?.kind === 'maneuver' ? { mode: e.mode, distance: e.distance } : undefined;
}

export function resolvedThoughtBreak(def: PlayerAbilityDef): boolean {
  return def.components
    ? def.components.effects.some((e) => e.kind === 'thoughtBreak')
    : !!def.thoughtBreak;
}

export function resolvedCoating(def: PlayerAbilityDef): PlayerAbilityDef['venomCoating'] {
  if (!def.components) return def.venomCoating;
  const effect = def.components.effects.find((e) => e.kind === 'venomCoating');
  return effect?.kind === 'venomCoating' ? effect.coating : undefined;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  color: number;
  role: string;
  maxHp: number;
  moveSpeed: number;
  threatMult: number;
  radius: number;
  abilities: Record<AbilitySlot, PlayerAbilityDef>;
  blurb: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    color: CLASS_COLORS.knight,
    role: 'Tank / Aggro / Peel',
    maxHp: 240,
    moveSpeed: 190,
    threatMult: 1.5,
    radius: PLAYER_RADIUS,
    blurb:
      'Guard incoming hits, then counter with a stronger melee strike while holding the frontline.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Cleave',
        basicPresentation: 'cleave',
        kind: 'meleeCone',
        cooldown: 0.7,
        damage: 22,
        range: 70,
        halfAngleDeg: 45,
      },
      a1: {
        slot: 'a1',
        name: 'Taunt',
        visualStyle: 'knightTaunt',
        frontGuard: { charges: 1, duration: 4, counter: 1.3 },
        kind: 'taunt',
        cooldown: 12,
        damage: 0,
        buffDuration: 4,
      },
      a2: {
        slot: 'a2',
        name: 'Shield Wall',
        visualStyle: 'knightWall',
        kind: 'selfBuff',
        cooldown: 16,
        damage: 0,
        frontGuard: { charges: 2, duration: 4, counter: 1.3 },
      },
      a3: {
        slot: 'a3',
        name: 'Shield Bash',
        visualStyle: 'knightBash',
        kind: 'meleeCone',
        cooldown: 8,
        damage: 30,
        range: 60,
        halfAngleDeg: 40,
        stun: 0.8,
      },
    },
  },

  ranger: {
    id: 'ranger',
    name: 'Ranger',
    color: CLASS_COLORS.ranger,
    role: 'Mobile Ranged DPS',
    maxHp: 130,
    moveSpeed: 240,
    threatMult: 1.0,
    radius: PLAYER_RADIUS,
    blurb: 'Hold firing lanes with Rain of Arrows and send piercing volleys through enemy ranks.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Arrow',
        kind: 'projectile',
        cooldown: 0.5,
        damage: 20,
        projSpeed: 700,
        projCount: 1,
      },
      a1: {
        slot: 'a1',
        name: 'Multishot',
        pierce: 1,
        kind: 'projectile',
        cooldown: 6,
        // item 10 — an AIMED volley: the archer draws (a brief wind-up) then looses
        // a heavier three-arrow spread. Winding up at range is far safer than in
        // melee, so the aimed-shot fantasy fits the Ranger, and Focus finds a home.
        damage: 19,
        projSpeed: 700,
        projCount: 3,
        spreadDeg: 30,
        castTime: 0.3,
      },
      a2: {
        slot: 'a2',
        name: 'Rain of Arrows',
        visualStyle: 'rangerRain',
        kind: 'groundZone',
        cooldown: 12,
        damage: 0,
        range: 500, // max ground-target distance
        radius: 120,
        zoneDuration: 3,
        zoneTickDamage: 12,
        slowMult: 0.75,
        slowDuration: 0.8,
        // item 8 — arrows raining from above hit flyers too. AIRBORNE by its
        // zoneKind ('rainOfArrows' → isAirborneZoneKind), so no explicit flag needed.
        zoneKind: 'rainOfArrows',
      },
      a3: {
        slot: 'a3',
        name: 'Roll',
        kind: 'dash',
        cooldown: 5,
        damage: 0,
        range: 220,
        iframes: 0.3,
      },
    },
  },

  mage: {
    id: 'mage',
    name: 'Mage',
    color: CLASS_COLORS.mage,
    role: 'Burst DPS + Control',
    maxHp: 100,
    moveSpeed: 200,
    threatMult: 1.0,
    radius: PLAYER_RADIUS,
    blurb: 'Control the enemy, then exploit the opening with a devastating spell.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Arcane Bolt',
        basicPresentation: 'arcaneBolt',
        kind: 'projectile',
        cooldown: 0.45,
        damage: 16,
        projSpeed: 620,
        projCount: 1,
      },
      a1: {
        slot: 'a1',
        name: 'Fireball',
        visualStyle: 'fireball',
        controlDamageBonus: 0.25,
        kind: 'projectile',
        cooldown: 7,
        // item 56: the Mage's blurb promises "highest burst"; keep its bomb the
        // single biggest hit in the game (just above the Sorcerer's Meteor 78/110)
        // so the claim is honest rather than out-classed by the newer caster.
        damage: 80,
        projSpeed: 480,
        projCount: 1,
        castTime: 0.7,
        impactRadius: 110,
      },
      a2: {
        slot: 'a2',
        name: 'Frost Nova',
        visualStyle: 'frostNova',
        kind: 'pbaoe',
        cooldown: 10,
        damage: 20,
        radius: 150,
        slowMult: 0.6,
        slowDuration: 3,
      },
      a3: {
        slot: 'a3',
        name: 'Blink',
        kind: 'blink',
        cooldown: 6,
        damage: 0,
        range: 250,
        // item 56: every other escape in the game grants brief i-frames; Blink was
        // the lone exception, leaving the "lowest HP" glass cannon with the least
        // safe getaway. Give it a short invuln window so escapes are at parity.
        iframes: 0.2,
      },
    },
  },

  cleric: {
    id: 'cleric',
    name: 'Cleric',
    color: CLASS_COLORS.cleric,
    role: 'Healer / Support',
    maxHp: 160,
    moveSpeed: 200,
    threatMult: 0.5,
    radius: PLAYER_RADIUS,
    blurb: 'Rescues the critically wounded and creates safe healing ground.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Smite',
        kind: 'projectile',
        cooldown: 0.6,
        damage: 16,
        balanceDamageScale: 12 / 16,
        projSpeed: 560,
        projCount: 1,
      },
      a1: {
        slot: 'a1',
        name: 'Heal',
        visualStyle: 'clericHeal',
        rescueHealBonus: 0.3,
        kind: 'heal',
        cooldown: 4,
        damage: 100, // heal amount
        balanceDamageScale: 60 / 75,
        range: 400,
      },
      a2: {
        slot: 'a2',
        name: 'Sanctuary',
        visualStyle: 'clericSanctuary',
        natureArt: 'consecration',
        kind: 'groundZone',
        cooldown: 14,
        damage: 0,
        radius: 140,
        zoneDuration: 4,
        zoneTickHeal: 14,
        balanceZoneHealScale: 10 / 14,
        overflowShield: true,
        zoneKind: 'sanctuary',
      },
      a3: {
        slot: 'a3',
        name: 'Blessing',
        visualStyle: 'clericBlessing',
        kind: 'buffAlly',
        cooldown: 12,
        damage: 0,
        range: 400,
        buffDamageMult: 1.25,
        buffDefMult: 0.8,
        buffDuration: 6,
      },
    },
  },

  // -------------------------------------------------------------------------
  // Expansion classes (DnD / medieval themed)
  // -------------------------------------------------------------------------

  barbarian: {
    id: 'barbarian',
    name: 'Barbarian',
    color: CLASS_COLORS.barbarian,
    role: 'Melee Bruiser / Rage',
    maxHp: 210,
    moveSpeed: 205,
    threatMult: 1.2,
    radius: PLAYER_RADIUS,
    blurb: 'Build momentum with melee hits during Rage, then spend it on a larger finisher.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Reckless Swing',
        basicPresentation: 'axeSwing',
        kind: 'meleeCone',
        cooldown: 0.65,
        damage: 26,
        range: 82,
        halfAngleDeg: 55,
      },
      a1: {
        slot: 'a1',
        name: 'Rage',
        visualStyle: 'barbarianRage',
        momentumWindow: 6,
        kind: 'selfBuff',
        cooldown: 14,
        damage: 0,
        buffDamageMult: 1.35,
        buffMoveMult: 1.2,
        buffDuration: 6,
      },
      a2: {
        slot: 'a2',
        name: 'Leap',
        visualStyle: 'barbarianLeap',
        spendsMomentum: true,
        kind: 'dash',
        cooldown: 7,
        damage: 0,
        range: 270,
        iframes: 0.25,
        landingDamage: 22,
        radius: 120,
        leap: true, // item 2: a jump — clears low cover, lands at the target
      },
      a3: {
        slot: 'a3',
        name: 'Whirlwind',
        visualStyle: 'barbarianWhirlwind',
        spendsMomentum: true,
        kind: 'pbaoe',
        cooldown: 9,
        // item 10 — a WIND-UP heavy hit: the Barbarian rears back and revs the
        // spin (rooted, telegraphed) for a landslide blow. A committed trade a
        // bruiser can afford, and the wind-up gives Focus a home on the class.
        damage: 40,
        radius: 135,
        castTime: 0.4,
      },
    },
  },

  rogue: {
    id: 'rogue',
    name: 'Rogue',
    color: CLASS_COLORS.rogue,
    role: 'Melee Burst / Evasion',
    maxHp: 120,
    moveSpeed: 252,
    threatMult: 0.9,
    radius: PLAYER_RADIUS,
    blurb: 'Strikes from the shadows for huge bursts, then slips away untouched.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Slash',
        basicPresentation: 'daggerSlash',
        kind: 'meleeCone',
        cooldown: 0.42,
        damage: 18,
        range: 62,
        halfAngleDeg: 42,
        // item 13 — the Rogue lands its blade precisely: a touch of extra crit even
        // on the basic, keying the class off the (previously barely-used) crit stat.
        critChanceBonus: 0.12,
      },
      a1: {
        slot: 'a1',
        name: 'Backstab',
        visualStyle: 'rogueBackstab',
        consumesPrecision: true,
        kind: 'meleeCone',
        cooldown: 5,
        // item 13 — the flagship CRIT strike. Lower flat damage, a big crit lean:
        // Backstab crits ~35% of the time for ~1.8×, so it reads as a devastating
        // gamble (its namesake) rather than a flat nuke — same-ish output, far more
        // crit-driven. The Rogue's identity, modernized around crit.
        damage: 50,
        range: 58,
        halfAngleDeg: 32,
        critChanceBonus: 0.3,
        critMultBonus: 0.3,
      },
      a2: {
        slot: 'a2',
        name: 'Shadowstep',
        visualStyle: 'rogueShadowstep',
        prepareCrit: 4,
        kind: 'blink',
        cooldown: 6,
        damage: 0,
        range: 240,
        iframes: 0.3,
      },
      a3: {
        slot: 'a3',
        name: 'Poison Vial',
        visualStyle: 'rogueVial',
        slowMult: 0.8,
        slowDuration: 1.2,
        kind: 'groundZone',
        cooldown: 10,
        damage: 0,
        range: 420,
        radius: 105,
        zoneDuration: 4,
        zoneTickDamage: 11,
        // item 9 — the venom fogs a boss's coordination: a lighter 25% wind-up
        // slow while it stands in the cloud (the Rogue debilitates, the Warlock's
        // Hex hits harder). Ground-based, so a flyer is unaffected (item 8).
        castSlow: 1.25,
        zoneKind: 'poison',
      },
    },
  },

  paladin: {
    id: 'paladin',
    name: 'Paladin',
    color: CLASS_COLORS.paladin,
    role: 'Off-Tank / Support Hybrid',
    maxHp: 200,
    moveSpeed: 196,
    threatMult: 1.3,
    radius: PLAYER_RADIUS,
    blurb: 'Holds holy ground and shares frontline protection with nearby allies.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Holy Strike',
        basicPresentation: 'holyStrike',
        kind: 'meleeCone',
        cooldown: 0.7,
        damage: 23,
        range: 72,
        halfAngleDeg: 45,
      },
      a1: {
        slot: 'a1',
        name: 'Consecration',
        visualStyle: 'paladinGround',
        natureArt: 'consecration',
        zoneAllyDefMult: 0.9,
        kind: 'groundZone',
        cooldown: 13,
        damage: 0,
        radius: 150,
        zoneDuration: 5,
        zoneTickDamage: 8,
        zoneTickHeal: 8,
        zoneKind: 'consecration',
      },
      a2: {
        slot: 'a2',
        name: 'Lay on Hands',
        visualStyle: 'paladinHands',
        paladinAura: { kind: 'renewal', radius: 220, duration: 5 },
        kind: 'heal',
        cooldown: 6,
        damage: 90,
        range: 360,
      },
      a3: {
        slot: 'a3',
        name: 'Divine Shield',
        visualStyle: 'paladinShield',
        paladinAura: { kind: 'bulwark', radius: 220, duration: 5 },
        kind: 'selfBuff',
        cooldown: 16,
        damage: 0,
        iframes: 1.25,
      },
    },
  },

  druid: {
    id: 'druid',
    name: 'Druid',
    color: CLASS_COLORS.druid,
    role: 'Nature Caster / Control',
    maxHp: 140,
    moveSpeed: 206,
    threatMult: 0.8,
    radius: PLAYER_RADIUS,
    blurb: 'Roots foes in living territory and plants recovery groves for wounded allies.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Thornlash',
        kind: 'projectile',
        cooldown: 0.5,
        damage: 17,
        projSpeed: 640,
        projCount: 1,
      },
      a1: {
        slot: 'a1',
        name: 'Entangle',
        zoneTickHeal: 4,
        kind: 'groundZone',
        cooldown: 10,
        damage: 0,
        range: 460,
        radius: 125,
        zoneDuration: 4,
        zoneTickDamage: 6,
        slowMult: 0.3,
        slowDuration: 1.2,
        zoneKind: 'entangle',
        natureArt: 'vines',
        roots: true, // item 9: a true root — immobilises + locks out blink/charge/teleport
      },
      a2: {
        slot: 'a2',
        name: 'Regrowth',
        visualStyle: 'natureMend',
        recoveryZone: { radius: 95, duration: 3, tickHeal: 4 },
        kind: 'heal',
        cooldown: 4,
        damage: 55,
        range: 380,
      },
      a3: {
        slot: 'a3',
        name: 'Cyclone',
        kind: 'pbaoe',
        cooldown: 9,
        damage: 24,
        radius: 155,
        slowMult: 0.5,
        slowDuration: 2,
      },
    },
  },

  // -------------------------------------------------------------------------
  // The remaining DnD base classes (Bard / Monk / Sorcerer / Warlock)
  // -------------------------------------------------------------------------

  bard: {
    id: 'bard',
    name: 'Bard',
    color: CLASS_COLORS.bard,
    role: 'Support / Control',
    maxHp: 150,
    moveSpeed: 212,
    threatMult: 0.7,
    radius: PLAYER_RADIUS,
    blurb: 'Weave healing and disruption into verses, then rally the band with Inspiration.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Vicious Mockery',
        kind: 'projectile',
        cooldown: 0.55,
        damage: 15,
        projSpeed: 600,
        projCount: 1,
        slowMult: 0.8,
        slowDuration: 1,
      },
      a1: {
        slot: 'a1',
        name: 'Inspiration',
        visualStyle: 'bardInspiration',
        bardSong: 'chorus',
        kind: 'buffAlly',
        cooldown: 12,
        damage: 0,
        range: 420,
        buffDamageMult: 1.2,
        buffDefMult: 0.85,
        buffDuration: 6,
      },
      a2: {
        slot: 'a2',
        name: 'Healing Word',
        visualStyle: 'bardHealingWord',
        bardSong: 'harmony',
        kind: 'heal',
        cooldown: 4,
        damage: 50,
        range: 420,
      },
      a3: {
        slot: 'a3',
        name: 'Dissonant Whispers',
        visualStyle: 'bardWhispers',
        bardSong: 'discord',
        kind: 'pbaoe',
        cooldown: 10,
        damage: 22,
        radius: 150,
        slowMult: 0.5,
        slowDuration: 2,
      },
    },
  },

  monk: {
    id: 'monk',
    name: 'Monk',
    color: CLASS_COLORS.monk,
    role: 'Melee Skirmisher',
    maxHp: 150,
    moveSpeed: 250,
    threatMult: 0.95,
    radius: PLAYER_RADIUS,
    blurb:
      'Reposition to prepare Flow, then unleash a longer strike or a wider, instant palm attack.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Flurry of Blows',
        basicPresentation: 'monkPalm',
        flowExtendOnHit: 0.25,
        kind: 'meleeCone',
        cooldown: 0.4,
        damage: 15,
        range: 66,
        halfAngleDeg: 40,
      },
      a1: {
        slot: 'a1',
        name: 'Stunning Strike',
        visualStyle: 'monkStrike',
        consumesFlow: true,
        kind: 'meleeCone',
        cooldown: 8,
        damage: 34,
        range: 62,
        halfAngleDeg: 36,
        stun: 0.9,
      },
      a2: {
        slot: 'a2',
        name: 'Step of the Wind',
        visualStyle: 'monkWind',
        prepareFlow: 4,
        kind: 'dash',
        cooldown: 5,
        damage: 0,
        range: 250,
        iframes: 0.3,
        healOnUse: 18,
      },
      a3: {
        slot: 'a3',
        name: 'Quivering Palm',
        visualStyle: 'monkBurst',
        consumesFlow: true,
        kind: 'pbaoe',
        cooldown: 9,
        // item 10 — the ki death-touch is a FOCUSED, deliberate technique: a brief
        // wind-up channels ki into a heavier strike. Thematically the Monk's one
        // committed beat (its blur lives in Flurry + Step of the Wind), and Focus
        // (— wind-up) resonates with the class's ki fantasy.
        damage: 36,
        radius: 130,
        castTime: 0.4,
      },
    },
  },

  sorcerer: {
    id: 'sorcerer',
    name: 'Sorcerer',
    color: CLASS_COLORS.sorcerer,
    role: 'Burst DPS + Mobility',
    maxHp: 105,
    moveSpeed: 205,
    threatMult: 1.0,
    radius: PLAYER_RADIUS,
    blurb: 'Prepare a surge with defensive magic, then unleash a faster, stronger spell.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Chaos Bolt',
        kind: 'projectile',
        // item 56: two bolts at 15 each landed 60 sustained DPS — 50% over every
        // other ranged basic and comfortably past the Mage's own output. Trim to
        // 12 each (48 DPS): still the highest sustained ranged basic (the
        // Sorcerer's "raw output" identity) without dominating the Mage's niche.
        cooldown: 0.5,
        damage: 12,
        projSpeed: 640,
        projCount: 2,
        spreadDeg: 10,
      },
      a1: {
        slot: 'a1',
        name: 'Meteor',
        visualStyle: 'sorcererMeteor',
        consumesSurge: true,
        surgeTwin: true,
        kind: 'projectile',
        cooldown: 8,
        damage: 78,
        projSpeed: 460,
        projCount: 1,
        castTime: 0.75,
        impactRadius: 110,
      },
      a2: {
        slot: 'a2',
        name: 'Mirror Image',
        visualStyle: 'sorcererMirror',
        prepareSurge: 8,
        kind: 'selfBuff',
        cooldown: 14,
        damage: 0,
        mirrorImages: { count: 3, duration: 5 },
        buffMoveMult: 1.15,
        buffDuration: 5,
      },
      a3: {
        slot: 'a3',
        name: 'Arcane Phase',
        visualStyle: 'sorcererPhase',
        prepareSurge: 8,
        kind: 'blink',
        cooldown: 6,
        damage: 0,
        range: 260,
        iframes: 0.2,
      },
    },
  },

  warlock: {
    id: 'warlock',
    name: 'Warlock',
    color: CLASS_COLORS.warlock,
    role: 'Ranged Attrition',
    maxHp: 130,
    moveSpeed: 208,
    threatMult: 1.0,
    radius: PLAYER_RADIUS,
    blurb: 'Pledged to a dark patron: eldritch blasts, cursed ground, and stolen life.',
    abilities: {
      basic: {
        slot: 'basic',
        name: 'Eldritch Blast',
        visualStyle: 'eldritchBlast',
        kind: 'projectile',
        cooldown: 0.55,
        damage: 22,
        projSpeed: 660,
        projCount: 1,
        lifestealFrac: 0.15,
      },
      a1: {
        slot: 'a1',
        name: 'Hex',
        curseBonus: 0.15,
        kind: 'groundZone',
        airborne: true,
        cooldown: 11,
        damage: 0,
        range: 460,
        radius: 120,
        zoneDuration: 5,
        zoneTickDamage: 12,
        slowMult: 0.7,
        slowDuration: 1,
        // item 9 — the curse saps its victim's ability to act: a boss standing in
        // the Hex winds up its telegraphed attacks 40% slower, buying the band
        // reaction / interrupt time. The Warlock's signature debilitating zone.
        castSlow: 1.4,
        zoneKind: 'poison',
      },
      a2: {
        slot: 'a2',
        name: 'Hellish Rebuke',
        visualStyle: 'hellishRebuke',
        rebukeDuration: 3,
        kind: 'pbaoe',
        cooldown: 9,
        damage: 30,
        radius: 140,
        lifestealFrac: 0.2,
      },
      a3: {
        slot: 'a3',
        name: "Dark One's Blessing",
        visualStyle: 'darkBlessing',
        kind: 'selfBuff',
        cooldown: 14,
        damage: 0,
        buffDamageMult: 1.3,
        buffDuration: 6,
      },
    },
  },
};

export const CLASS_IDS: ClassId[] = [
  'knight',
  'ranger',
  'mage',
  'cleric',
  'barbarian',
  'rogue',
  'paladin',
  'druid',
  'bard',
  'monk',
  'sorcerer',
  'warlock',
];
export const DEFAULT_CLASS: ClassId = 'knight';

/**
 * Resolve a class def — the RUN'S rolled variant while a procedural run is
 * active (see content/procgen.ts; numbers + skill names re-rolled from the
 * shared master seed within the class's identity envelope), else the canonical
 * authored def. Every consumer that should follow the run (the sim spawn, the
 * HUD/preview paths, grafts, the balance estimator) resolves through here;
 * identity fields (id/name/colour/role) are unchanged either way, so static
 * `CLASSES[...]` reads of those stay valid.
 */
export function getClass(id: ClassId): ClassDef {
  // Chaos Forge (docs/CHAOS_FORGE.md) takes precedence when its run is active:
  // the class is a component-recombined FUSION (fused kit + fused name) keyed by
  // id, so every "knight" this run plays the same synthesized kit. Falls through
  // to numeric-variance (procgen) then canonical when Forge is off — Forge layers
  // on top of the other modes, it never mutates the canonical data.
  const forged = forgeVariant('class', id, (seed) =>
    synthesizeClass(seed, CLASSES[id], forgeDonors()),
  );
  if (forged) return forged;
  return procVariant('class', id, (seed) => classVariant(seed, CLASSES[id])) ?? CLASSES[id];
}

/**
 * The component library Chaos Forge draws from: every CANONICAL class ability,
 * tagged with its source. Built from the static CLASSES table (NOT getClass, to
 * avoid recursion) and memoized — it is stable for the process, and a class
 * added in a future update joins the pool automatically (req. 10). */
let FORGE_DONORS: Donor[] | null = null;
function forgeDonors(): Donor[] {
  if (FORGE_DONORS) return FORGE_DONORS;
  const out: Donor[] = [];
  for (const cid of CLASS_IDS) {
    const c = CLASSES[cid];
    for (const slot of ['basic', 'a1', 'a2', 'a3'] as AbilitySlot[]) {
      out.push({
        name: c.abilities[slot].name,
        classId: cid,
        className: c.name,
        slot,
        def: c.abilities[slot],
      });
    }
  }
  FORGE_DONORS = out;
  return out;
}

/** Ability kinds that count as a twitchy "attack" for the global CD slow-down. */
const ATTACK_KINDS = new Set<AbilityKind>(['meleeCone', 'projectile', 'pbaoe']);

/**
 * Slow down the direct-damage "attack" cooldowns by ATTACK_CD_SCALE so blows land
 * less often but hit with more weight (see constants). Leaves heals, buffs, taunts
 * and pure mobility untouched. Mutates the table in place; applied AFTER cloning
 * (and after character upgrades) in BOTH the sim spawn and the HUD preview, so the
 * numbers a player sees and the numbers the sim commits always agree.
 */
export function slowAttackCooldowns(abilities: Record<AbilitySlot, PlayerAbilityDef>): void {
  for (const slot of ['basic', 'a1', 'a2', 'a3'] as AbilitySlot[]) {
    const ab = abilities[slot];
    if (slot === 'basic' || ATTACK_KINDS.has(ab.kind)) ab.cooldown *= ATTACK_CD_SCALE;
  }
}

/**
 * Deep-clone a class's ability table so a single hero can carry per-run character
 * upgrades that mutate its own ability numbers/mechanics without touching the
 * shared class data (see engine/charUpgrades.ts). Called once per spawn.
 */
export function cloneAbilities(
  src: Record<AbilitySlot, PlayerAbilityDef>,
): Record<AbilitySlot, PlayerAbilityDef> {
  return {
    basic: { ...src.basic, rechargeBase: src.basic.cooldown },
    a1: { ...src.a1, rechargeBase: src.a1.cooldown },
    a2: { ...src.a2, rechargeBase: src.a2.cooldown },
    a3: { ...src.a3, rechargeBase: src.a3.cooldown },
  };
}

/**
 * The hero's generic (non-ability) multipliers, folded into a described ability's
 * numbers so a skill line reads the REAL effective values. All optional / default 1×.
 */
export interface DescribeMods {
  /** Outgoing-damage multiplier (Mighty + any damage boon) — scales damage fields. */
  damageMult?: number;
  /** Cooldown multiplier (Haste) — scales the cooldown. */
  cooldownMult?: number;
  /** Cast-time multiplier (Focus) — scales the cast time. */
  castMult?: number;
  /**
   * Optional additional floor. The shared cadence policy already includes Haste,
   * persistent recovery and the special minimum. Legacy basic callers may pass 0.3.
   */
  cooldownFloor?: number;
}

/**
 * A compact, player-facing effect line for a base-kit ability (item 19) — the
 * concrete numbers behind its icon: damage/heal, projectile count, blast/reach/
 * radius, cast/stun/slow seconds, buff percentages + duration, lifesteal, i-frames
 * and the cooldown. The upgrade cards already read this legibly (upgrades.ts /
 * charUpgrades.ts); this brings the same clarity to the abilities themselves.
 *
 * PURE — it reads only the def, so passing a hero's *resolved* ability (post
 * grafts/boons, e.g. from `previewAbilityTable`) reflects their current numbers.
 * Pass `mods` to also fold in the hero's generic damage/cooldown/cast multipliers
 * (which the sim applies at use-time), so the line shows the true effective values.
 * `slot` distinguishes continuous basic attacks from deliberate specials; a subclass ability with no slot
 * describes fine too. Rounds like the reward cards: magnitudes to whole units,
 * seconds to one decimal, ratios to whole percents.
 */
export function describeAbility(
  input: Omit<PlayerAbilityDef, 'slot'> & { slot?: ExtSlot },
  mods?: DescribeMods,
): string {
  const def = boundedAbility(input);
  if (resolvedShadowCommit(def)) def.castTime = 0;
  // The hero's GENERIC multipliers (Mighty/Haste/Focus and any boon that tugs
  // player.damageMult / cooldownMult / castMult) are applied by the SIM at use-time,
  // on top of the class-upgraded def — so fold them into the displayed numbers here so
  // a pause-menu skill line reads the hero's REAL current damage / cooldown / cast.
  // Absent mods ⇒ all 1× ⇒ the card text is byte-for-byte the authored formatter, so
  // every existing caller (and canonical content) is unchanged. Damage scales the
  // fields the sim runs through damageMult (direct/impact/landing/zone-tick damage);
  // heals and buffs are never damage-scaled (the sim doesn't scale them either).
  const dmgMul = mods?.damageMult ?? 1;
  const cdMul = mods?.cooldownMult ?? 1;
  const castMul = mods?.castMult ?? 1;
  // Apply the same final Haste/Focus-aware cadence policy used by the host.
  const effCooldown = Math.max(
    mods?.cooldownFloor ?? 0,
    effectiveRecharge(
      def,
      cdMul,
      castMul,
      def.slot ?? (mods?.cooldownFloor === 0.3 ? 'basic' : undefined),
    ),
  );
  // Chaos Forge — a synthesized ability regenerates its card text from its
  // recombined component list (there is no author to write copy for a fused
  // skill). Canonical/variance content carries no components and keeps the
  // authored flat-field walk below, so its cards are byte-for-byte unchanged.
  if (def.components)
    return describeComposed(
      def.components,
      effCooldown,
      def.basicPresentation,
      def.flurryLaneHalfWidth,
    );
  const n = (v: number): string => `${Math.round(v)}`;
  // Up to two decimals (trailing zeros drop naturally), so a 0.25s i-frame or a
  // 1.1s cooldown both read exactly, matching the reward cards' precision.
  const s = (v: number): string => `${Math.round(v * 100) / 100}s`;
  const parts: string[] = [];

  // --- Primary magnitude (what it does when it lands) ---
  if (def.kind === 'taunt')
    parts.push(
      'Force all bosses to target you for new attacks; raises threat; locked attacks and summons unaffected',
    );
  if (def.kind === 'heal' && def.damage > 0) {
    parts.push(`Heal ${n(def.damage)}`); // heals aren't damage-scaled
  } else if (def.damage > 0) {
    const count = def.projCount ?? 1;
    const dmg = def.damage * dmgMul * (guidedBurst(def) ? GUIDED_BURST_PREMIUM : 1);
    parts.push(
      def.flurryBarrage
        ? `3× ${n(dmg / 3)} dmg`
        : def.kind === 'meleeCone' && def.basicPresentation === 'daggerSlash'
          ? `${n(dmg * DAGGER_DAMAGE_SHARE)} dmg per dagger (two cuts)`
          : def.kind === 'meleeCone' && def.basicPresentation === 'monkPalm'
            ? flurryDamageText(dmg, !!def.flurryLaneHalfWidth, n)
            : count > 1
              ? `${count}× ${n(dmg)} dmg`
              : `${n(dmg)} dmg`,
    );
  }
  if (def.landingDamage) parts.push(`${n(def.landingDamage * dmgMul)} landing dmg`);
  if (def.zoneTickDamage)
    parts.push(
      `${n(def.zoneTickDamage * dmgMul * poisonAllocation(def.zonePoison).ground)}/tick dmg`,
    );
  if (def.paladinAura) parts.push(auraText(def.paladinAura));
  if (def.absorption) parts.push(absorptionDescription(def.absorption));
  if (def.overflowShield)
    parts.push('unused healing builds a 6s bubble, capped at 30% max HP across all zones');
  if (def.zoneTickHeal) parts.push(`${n(def.zoneTickHeal)}/tick heal`);
  if (def.healOnUse)
    parts.push(`heal ${n(def.healOnUse)}${def.kind === 'selfBuff' ? ' self' : ''}`);

  if (def.rescueHealBonus)
    parts.push(
      `+${n(def.rescueHealBonus * 100)}% heal at ≤35% HP; effective heals add a 6s bubble — 25% healed HP (cap 15% max HP), plus 75% on rescue (extra cap 30% max HP)`,
    );
  if (def.recoveryZone) {
    const g = def.recoveryZone;
    if (g.rebirth)
      parts.push('aim at a downed ally for one 3s rescue per encounter without shared stock');
    parts.push(
      `effective heal plants ${n(g.radius)}u recovery grove, ${n(g.tickHeal)}/tick for ${s(g.duration)}; one per caster`,
    );
  }
  if (def.allyWard) {
    const w = def.allyWard;
    parts.push(
      `other allies within ${n(w.range)}u take ${n((1 - w.mult) * 100)}% less damage for ${s(w.duration)}`,
    );
  }
  if (def.bindCage) parts.push('traps foes within the cage');
  if (def.prison) parts.push('trapped foes deal 20% less damage');
  if (def.zoneAllyDefMult)
    parts.push(`allies inside take ${n((1 - def.zoneAllyDefMult) * 100)}% less damage`);
  if (def.bardSong && !def.whisperRefrain) parts.push(bardSongText(def.bardSong, def.rhapsody));

  if (def.parryOnHit)
    parts.push(
      `connecting hit readies next melee counter +30% for 4s; prepares a parry for ${s(def.parryOnHit)} (40% less damage on the next incoming hit)`,
    );
  if (def.bloodRage)
    parts.push(
      `blood rage ${s(def.bloodRage)} — pay 2% max HP/s (cannot kill you); heal 20% of effective direct damage`,
    );
  if (def.wolfHunt)
    parts.push(
      `wolf hunt ${s(def.wolfHunt)} — walk 120u per momentum stack instead of melee hits; up to 3 stacks, at most 1 per 0.4s`,
    );
  if (def.flowExtendOnHit)
    parts.push(
      def.basicPresentation === 'monkPalm'
        ? `land all contacts to extend existing Flow by ${s(def.flowExtendOnHit)}, up to 1s total per preparation`
        : `connecting hits extend existing Flow by ${s(def.flowExtendOnHit)}, up to 1s total per preparation`,
    );
  if (def.wingLift) parts.push('nearby allies within 180u briefly take flight for 2s');
  if (def.mirrorImages?.allyRange)
    parts.push(
      `allies within ${n(def.mirrorImages.allyRange)}u gain 2 mirror images for ${s(def.mirrorImages.duration)}`,
    );
  if (def.mirrorImages)
    parts.push(
      `${def.mirrorImages.count} mirror images for ${s(def.mirrorImages.duration)}; each reduces one direct hit by 60%, then breaks; ground damage bypasses`,
    );
  if (def.frontGuard?.parry)
    parts.push(
      `prepare a parry for ${s(def.frontGuard.duration)} (40% less damage on the next incoming hit)`,
    );
  else if (def.frontGuard)
    parts.push(
      `block ${def.frontGuard.charges} frontal damage hits in a 120° arc for ${s(def.frontGuard.duration)}; aim to face attacks; ground hazards and control bypass it`,
    );
  if (def.steadfastDuration)
    parts.push(
      `steadfast ${s(def.steadfastDuration)} — release roots and prevent new roots, stuns, pushes and pulls; slows still apply`,
    );
  if (def.cleanseOnHeal)
    parts.push('cleanse movement/control effects from the recipient, even at full health');
  if (def.zoneAllyMoveMult)
    parts.push(`allies in the field gain ${n((def.zoneAllyMoveMult - 1) * 100)}% speed`);
  if (def.guardWindow)
    parts.push(
      `guard ${s(def.guardWindow)}; first damaging nonlethal hit readies next melee hit +30% for 4s`,
    );
  if (def.momentumWindow) {
    const setup = momentumPreparation(def.momentumWindow, def.wolfHunt);
    if (setup) parts.push(setup);
  }
  if (def.spendsMomentum) parts.push(momentumPayoff(def.kind));
  if (def.prepareFlow) parts.push(flowPreparation(def.kind, s(def.prepareFlow)));
  if (def.consumesFlow) parts.push(flowPayoff(def.kind, (def.castTime ?? 0) * castMul, def));
  if (def.pierce && !def.lightningWidth)
    parts.push(
      def.impactRadius
        ? 'blast ends at its first impact'
        : `pierce ${n(def.pierce)} additional ${def.pierce === 1 ? 'enemy' : 'enemies'}`,
    );

  // --- Shape / reach ---
  if (def.lightningWidth)
    parts.push(
      `instant lightning, ${n(def.maxRange ?? PROJECTILE_MAX_RANGE)}u reach, ${n(def.lightningWidth * 2)}u wide, stopped by cover`,
    );
  if (def.impactRadius) parts.push(`${n(def.impactRadius)}u blast`);
  else if (def.radius) parts.push(`${n(def.radius)}u radius`);
  if (def.kind === 'meleeCone' && def.range) {
    parts.push(`${n(def.range)}u reach`);
    if (def.flurryLaneHalfWidth) parts.push(`${n(def.flurryLaneHalfWidth * 2)}u wide lane`);
    else if (def.halfAngleDeg) parts.push(`${n(def.halfAngleDeg * 2)}° arc`);
  } else if ((def.kind === 'dash' || def.kind === 'blink') && def.range) {
    parts.push(`${n(def.range)}u ${def.kind === 'blink' ? 'blink' : 'dash'}`);
  }

  // --- Timing / control ---
  // item 10 — "wind-up" (not "cast"): the term now spans a caster charging a
  // spell AND a warrior/archer reeling back a heavier blow or aimed shot.
  if (def.castTime) parts.push(`${s(def.castTime * castMul)} wind-up`);
  if (def.stun) parts.push(`${s(def.stun)} stun`);
  if (def.freeze) parts.push(`${s(def.freeze)} freeze`);
  // A true root (item 3) supersedes its slow — the target is held fast (no move,
  // blink, charge or teleport), so read it as "roots" rather than a % slow.
  if (def.roots) {
    parts.push('roots');
  } else if (def.slowMult != null && def.slowMult < 1) {
    const dur = def.slowDuration ? ` for ${s(def.slowDuration)}` : '';
    parts.push(`slow to ${n(def.slowMult * 100)}%${dur}`);
  }
  // item 9 — SLUGGISH: how much this ability stretches an enemy's wind-up / cast.
  if (def.castSlow != null && def.castSlow > 1) {
    parts.push(`+${n((def.castSlow - 1) * 100)}% enemy wind-up`);
  }
  // item 11 — forced movement on struck enemies.
  if (def.knockback) parts.push(`knock back ${n(def.knockback)}u`);
  if (def.pull) parts.push(`pull in ${n(def.pull)}u`);
  if (def.swap)
    parts.push(
      'arrival foes return to departure; departure foes scatter outward; moved foes slowed 35% for 2s; roots resist relocation',
    );
  if (def.swap && def.sharedDoor) parts.push('4s paired doors; each ally can step through once');
  // item 13 — a signature crit lean.
  if (def.critChanceBonus) parts.push(`+${n(def.critChanceBonus * 100)}% crit`);
  if (def.critMultBonus) parts.push(`+${Math.round(def.critMultBonus * 100) / 100}× crit dmg`);

  if (def.controlDamageBonus)
    parts.push(`+${n(def.controlDamageBonus * 100)}% dmg vs slowed/rooted/stunned foes`);
  if (resolvedReturningShot(def)) parts.push(returningShotDescription(def.maxRange, def.projSpeed));
  if (resolvedShadowCommit(def)) parts.push(shadowCommitDescription(def.kind));
  if (def.palmSweep)
    parts.push(
      `when this special spends Flow, travel up to ${n(def.palmSweep.distance)}u over ${s(def.palmSweep.distance / 450)} along movement input or aim; cover stops travel; roots prevent travel; no immunity`,
    );
  if (def.ancestralRelay)
    parts.push(
      `ancestral relay within ${n(def.ancestralRelay.range)}u — burst at the prepared ancestor, then leave your cast point for the next burst; first burst is local`,
    );
  if (def.maneuver)
    parts.push(
      def.maneuver.mode === 'push'
        ? `direct special hits immediately steer each foe ${n(def.maneuver.distance)}u in the movement direction held when pressed (standing still pushes away); once per foe per cast, 6s shared foe recovery`
        : `press this defensive special while moving to step up to ${n(def.maneuver.distance)}u in that direction, without immunity; standing still holds position; movement once per 6s, requires a new press`,
    );
  if (def.thoughtBreak)
    parts.push(
      'one positive direct boss hit can break its wind-up or channel; 8s shared target recovery; no Surge required',
    );
  if (def.unboundFocus)
    parts.push('while holding Surge, your bolts converge at your aim point and keep the bank');
  if (def.scalesSurge)
    parts.push('the scale burst gains 12u radius per stored Surge stack before preparing one');
  if (def.prepareSurge)
    parts.push(`gain 1 spell surge (Sorcerer max 3) for ${s(def.prepareSurge)}`);
  if (def.consumesSurge) {
    const riders = def.surgeRider;
    const text = [
      def.surgeTwin
        ? 'spend surge for +1 projectile per stack, sharing +20/30/40% total dmg'
        : 'spend surge for +20/30/40% dmg',
    ];
    if ((def.castTime ?? 0) > 0) text.push('half wind-up');
    if (riders?.halfAngleDeg && def.kind === 'meleeCone')
      text.push(`+${n(riders.halfAngleDeg)}° each side`);
    if (riders?.radius && def.kind === 'pbaoe') text.push(`+${n(riders.radius)}u radius`);
    if (riders?.pierce && def.kind === 'projectile')
      text.push(`pierce ${n(riders.pierce)} extra foe`);
    if (riders?.spreadDeg != null && def.kind === 'projectile')
      text.push(`fan at most ${n(riders.spreadDeg)}°`);
    if (riders?.interrupt)
      text.push(
        'one positive direct boss hit can break its wind-up or channel; 8s shared target recovery',
      );
    if (riders?.castSlow)
      text.push(
        `enemy wind-ups +${n((riders.castSlow - 1) * 100)}% for ${s(riders.castSlowDuration ?? 3)}`,
      );
    parts.push(text.join(', '));
  }
  if (def.fortune) {
    const f = def.fortune;
    parts.push(
      `Fortune ${s(f.duration)} — next connecting direct cast affects each living foe it hits, delaying enemy wind-ups ${n((f.castSlowMult - 1) * 100)}% and weakening their damage ${n((1 - f.damageMult) * 100)}% for ${s(f.debuffDuration)}${f.markBonus ? `; marks each foe for your next connecting direct cast +${n(f.markBonus * 100)}% damage within 5s` : ''}`,
    );
  }
  if (def.infernalAperture) {
    const a = def.infernalAperture;
    parts.push(
      `fixed firing conduit ${a.duration}s, entrance ${a.reach / 4}u / exit ${a.reach}u along aim; nearby mouths adjust around cover; creates 96u-wide temporary cover when space permits, blocking shots and hostile approach; aim through entrance, press again for one ${a.emberDamage}-damage ember`,
    );
  }
  if (def.shadowReprise) {
    const r = def.shadowReprise;
    parts.push(
      `departure anchor ${r.lifetime}s, later ${r.prepared ? 'prepared ' : ''}direct hit unlocks ${r.returnWindow}s return; press this skill again within ${def.kind === 'blink' ? `blink range + ${SHADOW_REPRISE_RETURN_BUFFER}u` : `${r.range}u`}`,
    );
  }
  if (refugeField(def)) parts.push(REFUGE_TEXT);
  if (revivalFont(def)) parts.push(FONT_TEXT(def.revivalFont!));
  if (reflectiveWard(def)) parts.push(REFLECTION_TEXT);
  if (guidedSpell(def)) parts.push(GUIDANCE_TEXT);
  if (guidedBurst(def)) parts.push(GUIDED_BURST_TEXT);
  if (guideRelay(def)) parts.push(GUIDE_RELAY_TEXT);
  if (def.dispelField && def.kind === 'blink')
    parts.push(
      'dispel one active hostile field you are in (silencing threats first), otherwise centered within 110u of arrival; works while silenced and clears silence, adding 2s recharge only on a silence break',
    );
  if (def.whisperRefrain) {
    const r = def.whisperRefrain;
    parts.push(
      `spend Harmony + Discord to leave an afterimage for ${s(r.duration)}; your next ${n(r.charges)} direct casts that hit within ${n(r.radius)}u echo ${n(r.fraction * 100)}% at the closest foe`,
    );
  }
  if (def.forethought)
    parts.push(
      `positive direct hit ${def.forethought.requiresCurse ? 'on your cursed boss ' : ''}reveals two consecutive moves and early aim, one at a time; each pending read lasts up to 8s; beams track their victim; after the second move, 8s shared Mind closed recovery`,
    );
  if (def.prepareCrit) parts.push(`prepare next precision crit for ${s(def.prepareCrit)}`);
  if (def.precisionOnHit)
    parts.push(`positive hit prepares precision for ${s(def.precisionOnHit)}`);
  if (def.preparedInvulnOnHit)
    parts.push(`prepared positive hit phases you for ${s(def.preparedInvulnOnHit)}`);
  if (def.echoFraction)
    parts.push(
      `first ${def.kind === 'meleeCone' && def.visualStyle === 'rogueMirrorCut' ? '' : 'prepared '}positive hit echoes ${n(def.echoFraction * 100)}% effective damage`,
    );
  if (def.markOnPreparedHit)
    parts.push(
      `prepared positive hit marks foe for next direct hit +${n(def.markOnPreparedHit * 100)}% within 4s`,
    );
  if (def.infernalClaim)
    parts.push(`detonate one personally cursed aimed foe within ${n(def.range ?? 460)}u`);
  if (def.claimWard)
    parts.push(
      `store ${n(def.claimWard * 100)}% of primary damage as protection for 4s, up to 25 at base health; ceiling scales with max-HP growth`,
    );
  if (def.rebukeInvuln) parts.push(`successful retort phases you for ${s(def.rebukeInvuln)}`);
  if (def.consumesPrecision) parts.push('consumes prepared crit');
  if (def.preparedRefund)
    parts.push(
      `prepared positive hit refunds ${s(def.preparedRefund)} of running precision-blink cooldown; protected recovery gives 15% movement for 2s instead, once per cast and 4s`,
    );
  if (def.zonePoison)
    parts.push(poisonAllocationDescription(def.zonePoison, (def.zoneTickDamage ?? 0) * dmgMul));
  if (def.zoneTransplant)
    parts.push(
      'once during recharge, press again to transplant this field ahead; lifetime and tick timing do not reset; anchors following fields',
    );
  if (def.zoneFollow)
    parts.push(`follows first damaged foe up to ${s(def.zoneFollow)}, then anchors`);
  if (def.rebukeDuration)
    parts.push(
      `counterburst once for ${n(def.damage * dmgMul * 0.4)} dmg ${def.rebukeDirect ? 'on next positive direct hit or if hurt' : 'if hurt'} within ${s(def.rebukeDuration)}`,
    );
  if (def.relayHeal)
    parts.push(
      `relay ${n(def.relayHeal.fraction * 100)}% of effective healing to one injured ally within ${n(def.relayHeal.radius)}u of recipient; no recursive heal effects`,
    );
  if (def.rescueStrike)
    parts.push(
      `successful low-HP rescue readies recipient's next direct hit for +${n((def.rescueStrike.mult - 1) * 100)}% damage within ${s(def.rescueStrike.duration)}`,
    );
  if (def.crossingGuard)
    parts.push(
      `first living ally crossed within ${n(def.crossingGuard.width)}u is cleansed and gains ${def.crossingGuard.moveMult ? `+${n((def.crossingGuard.moveMult - 1) * 100)}% movement speed` : def.crossingGuard.parry ? 'a parry (40% less damage on the next incoming hit)' : 'one frontal block'} for ${s(def.crossingGuard.duration)}`,
    );
  if (def.warCry)
    parts.push(
      `challenge foes within ${n(def.warCry.radius)}u, attacks 20% weaker for ${s(def.warCry.duration)}; next connecting melee cast readies a +30% counter`,
    );
  if (def.venomCoating)
    parts.push(
      `coat next positive direct hit within ${s(def.venomCoating.window)}, poison ${n(def.venomCoating.damage * dmgMul)} dmg/s for ${s(def.venomCoating.duration)}; prepared precision +50% poison; while precision is held, basics preserve coating; different coatings and field poison stack`,
    );
  if (def.momentumFissure)
    parts.push(
      `spending Momentum leaves a 3s slowing fissure, ${n(def.momentumFissure * dmgMul)} damage per stack every 0.5s; ground only`,
    );
  if (def.frontGuard?.projection)
    parts.push(
      `project ${n(def.frontGuard.projection.halfWidth * 2)}u shield ${n(def.frontGuard.projection.reach)}u ahead; hostile-shot interception spends a frontal block`,
    );
  if (def.frontGuard?.counter || def.frontGuard?.projection) {
    const counter = Math.max(def.frontGuard.counter ?? 1, def.frontGuard.projection ? 1.3 : 1);
    parts.push(
      `each successful frontal block readies a +${n((counter - 1) * 100)}% melee counter; counters do not stack`,
    );
  }
  if (def.rebukeCurseBonus)
    parts.push(
      `counterburst applies a searing curse +${n(def.rebukeCurseBonus * 100)}% owner dmg for 4s`,
    );
  if (def.closeBurst) {
    const b = def.closeBurst;
    parts.push(
      `for ${s(b.duration)}, your next damaging direct hit within ${n(b.range)}u releases a close burst for ${n(b.damage * dmgMul)} dmg in ${n(b.radius)}u around you; slows to ${n(b.slowMult * 100)}% for ${s(b.slowDuration)}; misses/ticks preserve readiness`,
    );
  }
  if (def.cursePayoff)
    parts.push(
      `on a positive hit against your cursed foe, 15% weaker attacks and 40% slower wind-ups for ${s(def.cursePayoff)}; no hard interrupt`,
    );
  if (def.curseBonus) parts.push(curseDescription(def.curseBonus, def.curseStyle));

  // --- Buffs (damage/move up, damage-taken down) ---
  if (def.buffDamageMult) parts.push(`+${n((def.buffDamageMult - 1) * 100)}% dmg`);
  if (def.buffMoveMult)
    parts.push(
      `+${n((def.buffMoveMult - 1) * 100)}% move${def.kind === 'heal' ? ' for the effectively healed recipient' : ''}`,
    );
  if (def.buffDefMult) parts.push(`${n((1 - def.buffDefMult) * 100)}% less dmg taken`);

  // --- Duration (a buff's or a ground zone's) ---
  if (def.buffDuration) parts.push(`for ${s(def.buffDuration)}`);
  else if (def.zoneDuration) parts.push(`lasts ${s(def.zoneDuration)}`);

  // --- Sustain / evasion / who it can reach ---
  if (def.lifestealFrac) parts.push(`${n(def.lifestealFrac * 100)}% lifesteal`);
  if (def.phaseShift)
    parts.push(`phase through enemies and evade damage for ${s(def.phaseShift)} after arrival`);
  else if (def.iframes)
    parts.push(`${s(def.iframes)} ${def.kind === 'selfBuff' ? 'damage immunity' : 'i-frames'}`);
  // item 7 — flight granted (soar over ground hazards / zones for the window).
  if (def.apparition)
    parts.push(
      `one damaged add fights its former allies for ${s(def.apparition.duration)}; bosses cannot be converted`,
    );
  if (def.grantsFlight) parts.push(`fly ${s(def.grantsFlight)}`);
  // item 8 — a zone that reaches flyers reads it out (else it's a ground effect).
  // Display-only default mirrors combat.isAirborneZoneKind (rainOfArrows).
  if (def.kind === 'groundZone' && (def.airborne ?? def.zoneKind === 'rainOfArrows')) {
    parts.push('hits flyers');
  }
  if ((def.kind === 'heal' || def.kind === 'buffAlly') && def.range && def.range > 1) {
    parts.push(`${n(def.range)}u range`);
  }

  // --- Cooldown always closes the line ---
  parts.push(`${s(effCooldown)} cooldown`);

  return parts.join(' · ');
}
