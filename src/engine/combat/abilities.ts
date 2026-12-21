import { strikeDragonProps } from '../world/dragonSluice';
import { dragonBreathOrigin } from '../content/dragonAttacks';
import { bossHurtVolumes, bossOverlapsCircle, foeOverlapsCircle } from './bossHurtVolumes';
import { masonryEntry } from '../world/coverGeometry';
import { damageOrigin } from './damageBonuses';
import { weaponStyle, weaponWindup } from '../content/weaponTiming';
import {
  FLURRY_INTERVAL,
  FLURRY_SHARE,
  FLURRY_STRIKES,
  FOCUSED_FLURRY_SHARE,
  FOCUSED_FLURRY_STRIKES,
} from '../content/flurryRules';
import {
  DAGGER_DAMAGE_SHARE,
  SECOND_DAGGER_DELAY,
  WHIRLING_BLADES_SECONDS,
} from '../content/daggerRules';
import { reserveRefuge, registerRefuge } from './refuge';
import { reserveFont } from './revivalFont';
import { launchGuidance, launchGuidedBurst, armPhaseOrigin, takeGuidanceOrigin } from './guidance';
import { blinkArrival, dispelArrivalField } from './warding';
import { monkSubclassCue, preparePrecision } from './monkSubclass';
import { rogueContactCue, rogueFieldArt } from './roguePresentation';
import { registerTransplant } from './fieldTransplant';
import { SHADOW_COMMIT_DAMAGE } from '../content/shadowRules';
import { armReturningShot } from './returningShot';
import { commitShadow } from './shadowCommit';
import {
  reservePalmSweep,
  startPalmSweep,
  validPalmSweep,
  palmContact,
  sweptConeContact,
} from './palmSweep';
import {
  reserveAncestralCast,
  ancestralOrigin,
  finishAncestralCast,
  nativeRelayIdentity,
} from './ancestralRelay';
import { maneuverCast, onManeuverCast } from './battleManeuvers';
import { blockBossPulse, bossPulseTargets, waveConeReach } from './projectedGuard';
import { resolvedForethought } from '../content/classes';
import { clipBulwarkStep } from './apertureMovement';
import { whisperCast, spendSecret, hostileAdd } from './whispers';
import { abilityLimitSpan, boundedAbility } from '../content/abilityLimits';
import { armFortune } from './sorcererLuck';
import { resolvedThoughtBreak } from '../content/classes';
import { openInfernalAperture } from './infernalAperture';
import { recordShadowReprise } from './shadowReprise';
import { armWhisperRefrain } from './whisperRefrain';
import { armRetouchEffects } from './skillRetouches';
import { clipBoundDestination, prisonDamageFactor } from './otilukeBind';
import { onMoonAbility } from './moonForm';
import { dimensionDoor } from './dimensionDoor';
import { isSteadfast } from './defense';
import type { CurseStyle } from '../core/curses';
import { buffCues, supportCue } from './visualCues';
/**
 * Warband — ability resolution for players and bosses. Geometric hit tests
 * (math.ts) resolve cones / circles / lines; effects mutate world entities.
 */
import {
  armMartialUtility,
  prepareMartialFlow,
  consumeMartialFinishers,
  onParryHit,
} from './martial';
import {
  beginSupportCast,
  nearbySupportAllies,
  healSupportAlly,
  trySongRescue,
  guardCrossedAlly,
} from './support';
import {
  consumeSpellSurge,
  heldSpellSurge,
  METEOR_LANE_SPACING,
  consumeEvocation,
  prepareSpellSurge,
  controlledSpellMultiplier,
} from './spellCombos';
import { onSubclassAbility } from './subclassPassives';
import type {
  Player,
  Boss,
  Add,
  Projectile,
  GroundZone,
  ZoneKind,
  Vec2,
  AbilitySlot,
  ExtSlot,
  BossAction,
  ProjectileKind,
  BuffKind,
  ProjectileImpact,
} from '../core/types';
import type { World } from '../world/world';
import type { BossAbilityDef } from '../content/monsters';
import type { PlayerAbilityDef } from '../content/classes';
import type { AbilityComponents, EffectComponent, ZoneSpec, BuffTarget } from '../content/forge';
import { getClass, resolvedPalmSweep, resolvedShadowCommit } from '../content/classes';
import { personallyCursed } from '../core/curses';
import { grantAbsorption, healthScaledAbsorption } from './absorption';
import {
  add as vadd,
  scale as vscale,
  normalize,
  fromAngle,
  angleOf,
  withLength,
  clamp,
} from '../core/math';
// Toroidal geometry (drop-in for the Euclidean sub/dist/point-in-shape helpers)
// so abilities resolve correctly across the wrap-around seam. See engine/torus.
import {
  sub,
  dist,
  pointInCircle,
  pointInCone,
  pointInSegment,
  wrapCoord,
  wrapPos,
  nearestCopy,
} from '../core/torus';
import {
  damageBoss,
  damageAdd,
  damagePlayer,
  healPlayer,
  healBoss,
  applyBuff,
  applyStun,
  makeBuff,
  buffMult,
  isRooted,
  hasBuff,
} from './combat';
import { forceTopThreat } from './threat';
import { addCount, zoneCount } from '../content/scaling';
import {
  ADD_HP,
  ADD_MOVE_SPEED,
  ADD_RADIUS,
  PLAYER_RADIUS,
  CLASS_COLORS,
  PROJECTILE_MAX_RANGE,
  FORCE_OVERCOME_ROOT,
  ZONE_ARM_MARKER_SPEED,
  ZONE_ARM_MIN,
  ZONE_ARM_MAX,
  SHOVE_SPEED,
  SHOVE_MIN_TIME,
  SHOVE_MAX_TIME,
  SHOVE_MIN,
} from '../core/constants';
import type { SkillArea, Shove } from '../core/types';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Torus arena: wrap placements/dashes/blinks around the edges instead of
// clamping to walls. `_radius` is kept for call-site compatibility (unused now
// that there are no walls to inset from).
function clampToArena(world: World, pos: Vec2, _radius = 0): Vec2 {
  return {
    x: wrapCoord(pos.x, world.arena.w),
    y: wrapCoord(pos.y, world.arena.h),
  };
}

// item 2 — dash-nature movers GLIDE instead of teleporting. This is the travel
// speed (world units/sec); a 220-280u dash resolves over ~3-4 fixed 20 Hz ticks, so
// it reads as a fast slide (not a slow walk) while replicating through the normal
// snapshot pipeline. Reach is unchanged — only the instantaneous jump becomes travel.
const GLIDE_SPEED = 1500;

// Tall silhouettes a LEAP cannot clear (it stops at them, like a dash). Low cover —
// rocks and stumps — a leap sails over. Collision itself is always the circle; this
// only decides whether a leap is stopped by a given obstacle's bulk (item 2).
const TALL_OBSTACLES: ReadonlySet<string> = new Set(['pillar', 'monolith', 'crystal', 'totem']);

/**
 * The point at which a glide from `a` toward `b` (hero radius `r`) is first stopped by
 * a movement-blocking obstacle, or null if the path is clear. A dash/roll/charge is
 * stopped by ANY obstacle; a leap (`leap=true`) only by a TALL one. Torus-aware
 * (obstacle centres are projected to their nearest copy of `a`); returns the contact
 * point (hero centre one combined-radius short of the obstacle) so the mover ends
 * flush against cover instead of tunnelling through it.
 */
export function firstObstacleStop(
  world: World,
  a: Vec2,
  b: Vec2,
  r: number,
  leap: boolean,
): Vec2 | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len;
  const uy = dy / len;
  let bestT = Infinity;
  for (const o of world.obstacles) {
    if (leap && !TALL_OBSTACLES.has(o.kind ?? 'rock')) continue; // a leap clears low cover
    if (o.coverArt) {
      const time = masonryEntry(o, a, b, r, true);
      if (time !== null) bestT = Math.min(bestT, time * len);
      continue;
    }
    const c = nearestCopy(o.pos, a);
    const R = o.radius + r;
    // Ray–circle: smallest t along the unit path where |a + t·u − c| = R.
    const fx = a.x - c.x;
    const fy = a.y - c.y;
    const proj = fx * ux + fy * uy; // dot(f, u)
    const cc = fx * fx + fy * fy - R * R;
    const disc = proj * proj - cc;
    if (disc < 0) continue; // path misses this obstacle
    const t = -proj - Math.sqrt(disc); // entry point
    if (t >= 0 && t <= len && t < bestT) bestT = t;
  }
  if (bestT === Infinity) return null;
  return { x: a.x + ux * bestT, y: a.y + uy * bestT };
}

/**
 * The landing slam of a dash-nature mover (item 2). Fires on TOUCHDOWN — when the
 * glide completes or stops at cover — so a leap/charge slams where it actually lands.
 * A no-op for a mover with no `landingDamage` (a plain roll/dash). Extracted from the
 * old instantaneous dash so the effect is identical, just deferred to the real landing.
 */
function applyDashLanding(world: World, p: Player, ab: PlayerAbilityDef, dir: Vec2): void {
  if (!ab.landingDamage || ab.landingDamage <= 0) return;
  const color = CLASS_COLORS[p.classId] ?? 0xffffff;
  const radius = ab.radius ?? 120;
  const leap = ab.visualStyle === 'barbarianLeap';
  const contacts: SkillArea['contacts'] = leap && ab.knockback ? [] : undefined;
  emitSkillArea(world, p.id, color, {
    kind: 'circle',
    style: leap
      ? ab.knockback
        ? 'thunderousLeap'
        : 'barbarianLeap'
      : ab.visualStyle === 'paladinCharge' || ab.visualStyle === 'championRush'
        ? ab.visualStyle
        : ab.druidDelivery === 'pounce'
          ? 'druidPounce'
          : ab.visualStyle === 'beastPounce'
            ? 'beastPounce'
            : p.classId === 'ranger' && ab.slot === 'a3'
              ? 'rollBurst'
              : undefined,
    origin: { ...p.pos },
    angle: Math.atan2(dir.y, dir.x),
    range: 0,
    radius,
    halfAngle: 0,
    contacts,
    momentumSpent: ab.momentumUsed,
  });
  for (const b of world.bosses) {
    if (b.hp <= 0) continue;
    if (bossOverlapsCircle(b, p.pos, radius)) {
      damageBoss(world, p, b, ab.landingDamage, world.critRoll(p, ab));
      applyStrikeRiders(world, p.pos, b, ab, contacts);
    }
  }
  for (const a of world.adds) {
    if (!hostileAdd(a)) continue;
    if (pointInCircle(a.pos, p.pos, radius, a.radius)) {
      damageAdd(world, p, a, ab.landingDamage, world.critRoll(p, ab));
      applyStrikeRiders(world, p.pos, a, ab, contacts);
    }
  }
}

/** Native mobility uses the same authored self-speed payload as composed buffs. */
function mobilitySpeed(world: World, p: Player, ab: PlayerAbilityDef): void {
  if (!ab.buffMoveMult) return;
  applyBuff(p, {
    ...makeBuff('moveSpeed', ab.buffMoveMult, ab.buffDuration ?? 4, 'mobilityMove'),
    ...(ab.visualStyle === 'monkWind' && { galeVisual: 'galeSpeed' }),
  });
  supportCue(world, p, p, 'haste');
}

function monkWindEndpoint(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  dir: Vec2,
  style: 'monkWindDepart' | 'monkWindLand',
): void {
  emitSkillArea(world, p.id, CLASS_COLORS[p.classId], {
    kind: 'circle',
    style,
    origin: { ...p.pos },
    angle: angleOf(dir),
    radius: p.radius,
    range: 0,
    halfAngle: 0,
    gale: !!(ab.buffMoveMult || ab.steadfastDuration),
    ...(ab.crossingGuard && { crossing: true }),
  });
}

/**
 * Begin a dash-nature GLIDE (item 2): the escape effects that fire ON USE — i-frames
 * (extended to cover the whole slide so the hero is never exposed mid-dash) and the
 * escape heal — fire now; the travel plays out over subsequent ticks in
 * `stepPlayerGlide`, and the landing slam fires on touchdown. `dir` is the (already
 * chosen) travel direction; it is normalised here.
 */
function startGlide(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  dir: Vec2,
  /** Fire the flat `healOnUse` here. false for a composed dash, whose heal comes from
   *  its own `selfHeal()` component instead (avoids a double heal). */
  fireHeal = true,
): void {
  const range = ab.range ?? 220;
  const d = normalize(dir);
  if (ab.iframes) {
    // Cover at least the travel time so the i-frames span the entire glide.
    const dur = Math.max(ab.iframes, range / GLIDE_SPEED);
    applyBuff(p, makeBuff('invuln', 0, dur, 'dash'));
  }
  if (fireHeal && ab.healOnUse) healPlayer(world, p, p, ab.healOnUse);
  if (fireHeal) mobilitySpeed(world, p, ab);
  preparePrecision(world, p, ab);
  prepareMartialFlow(p, ab);
  const leap = ab.visualStyle === 'barbarianLeap';
  const monkWind = ab.visualStyle === 'monkWind';
  world.events.push({
    t: 'dodge',
    id: p.id,
    pos: { ...p.pos },
    ...(leap && { leap }),
    ...(monkWind && { monkWind }),
  });
  if (monkWind) monkWindEndpoint(world, p, ab, d, 'monkWindDepart');
  if (leap)
    emitSkillArea(world, p.id, CLASS_COLORS[p.classId], {
      kind: 'circle',
      style: 'leapTakeoff',
      origin: { ...p.pos },
      angle: angleOf(d),
      radius: p.radius * 2.8,
      range: 0,
      halfAngle: 0,
    });
  p.glide = { dir: d, remaining: range, leap: ab.leap === true, ab };
}

const PURSUIT_RANGE = 220;
const PURSUIT_SPEED = 800;
const PURSUIT_RECOVERY = 6;

export function vengeancePursuit(world: World, p: Player, original = abilityForSlot(p, 'basic')) {
  if (
    world.scene !== null ||
    world.finished ||
    p.state !== 'alive' ||
    p.hp <= 0 ||
    p.classId !== 'paladin' ||
    !p.charUpgradeIds?.includes('pa_vengeance_g_b') ||
    original?.kind !== 'meleeCone' ||
    original.components ||
    original.castTime ||
    (p.cooldowns.basic ?? 0) > 0 ||
    (p.vengeancePursuitReadyAt ?? 0) > world.elapsed ||
    p.glide ||
    p.shove ||
    p.castTimer > 0 ||
    isRooted(p) ||
    hasBuff(p, 'stun')
  )
    return;
  const ab = boundedAbility(original, world.arena);
  const reach = ab.range ?? 70;
  const aim = angleOf(p.aim);
  const foes = [...world.aliveBosses(), ...world.adds.filter(hostileAdd)];
  if (
    foes.some((foe) =>
      pointInCone(
        foe.pos,
        p.pos,
        aim,
        reach,
        ((ab.halfAngleDeg ?? 45) * Math.PI) / 180,
        foe.radius,
      ),
    )
  )
    return;
  const target = foes
    .filter((foe) =>
      pointInCone(foe.pos, p.pos, aim, reach + PURSUIT_RANGE, Math.PI / 12, foe.radius),
    )
    .sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos) || a.id - b.id)[0];
  if (!target) return;
  const delta = sub(target.pos, p.pos);
  const distance = dist(target.pos, p.pos);
  const travel = distance - reach - target.radius + 4;
  if (travel > PURSUIT_RANGE) return;
  const dir = normalize(delta);
  const end = vadd(p.pos, vscale(dir, travel));
  return { target, dir, end, blocked: !!firstObstacleStop(world, p.pos, end, p.radius, false) };
}

export interface PendingWeaponSwing {
  ability: PlayerAbilityDef;
  move: Vec2;
  started: number;
  duration: number;
  pose: Omit<import('../core/types').WeaponWindupView, 'angle' | 'progress'>;
}

export function queueWeaponSwing(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  move: Vec2,
): boolean {
  const style = weaponStyle(ab);
  const duration = weaponWindup(style);
  if (
    !style ||
    !duration ||
    ab.kind !== 'meleeCone' ||
    resolvedShadowCommit(ab) ||
    resolvedPalmSweep(ab)
  )
    return false;
  p.weaponWindup = {
    ability: { ...ab },
    move: { ...move },
    started: world.elapsed,
    duration,
    pose: { style, halfAngle: ((ab.halfAngleDeg ?? 45) * Math.PI) / 180 },
  };
  return true;
}

export function advanceWeaponSwing(world: World, p: Player, inputAim = p.aim): void {
  const pending = p.weaponWindup;
  if (!pending) return;
  if (
    p.state !== 'alive' ||
    p.hp <= 0 ||
    p.shove ||
    p.glide ||
    hasBuff(p, 'stun') ||
    world.scene !== null ||
    (pending.ability.slot !== 'basic' && hasBuff(p, 'silence'))
  ) {
    delete p.weaponWindup;
    return;
  }
  if (world.elapsed - pending.started + 1e-9 < pending.duration) return;
  delete p.weaponWindup;
  const aim = inputAim.x || inputAim.y ? normalize(inputAim) : p.aim;
  resolvePlayerAbility(world, p, pending.ability.slot, pending.move, {
    ...pending.ability,
    flowAim: aim,
  });
}

export function weaponWindupView(
  world: World,
  p: Player,
): import('../core/types').WeaponWindupView | undefined {
  const pending = p.weaponWindup;
  if (pending)
    return {
      ...pending.pose,
      angle: angleOf(p.aim),
      progress: Math.min(1, (world.elapsed - pending.started) / pending.duration),
    };
  const glide = p.glide;
  if (glide?.vengeancePursuit)
    return {
      style: 'holyStrike',
      angle: angleOf(glide.dir),
      halfAngle: ((glide.ab.halfAngleDeg ?? 45) * Math.PI) / 180,
      progress: Math.min(
        1,
        (world.elapsed - glide.vengeancePursuit.started) / weaponWindup('holyStrike'),
      ),
    };
  return undefined;
}

export function startVengeancePursuit(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  candidate: NonNullable<ReturnType<typeof vengeancePursuit>>,
): void {
  p.vengeancePursuitReadyAt = world.elapsed + PURSUIT_RECOVERY;
  p.glide = {
    dir: candidate.dir,
    remaining: PURSUIT_RANGE,
    leap: false,
    ab,
    maneuverClass: p.classId,
    vengeancePursuit: {
      targetId: candidate.target.id,
      epoch: p.castEpoch ?? 0,
      started: world.elapsed,
    },
  };
}

function stepVengeancePursuit(world: World, p: Player, dt: number): void {
  const glide = p.glide!;
  const pursuit = glide.vengeancePursuit!;
  const foe =
    world.aliveBosses().find((b) => b.id === pursuit.targetId) ??
    world.adds.find((a) => a.id === pursuit.targetId && hostileAdd(a));
  if (!foe || (p.castEpoch ?? 0) !== pursuit.epoch || world.finished || world.scene !== null) {
    p.glide = null;
    return;
  }
  const reach = boundedAbility(glide.ab, world.arena).range ?? 70;
  const gap = dist(foe.pos, p.pos) - reach - foe.radius;
  if (gap > 0) {
    const desired = angleOf(sub(foe.pos, p.pos));
    const current = angleOf(glide.dir);
    const turn = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));
    glide.dir = fromAngle(current + clamp(turn, -4 * dt, 4 * dt));
    const distance = Math.min(gap + 4, PURSUIT_SPEED * dt, glide.remaining);
    const next = vadd(p.pos, vscale(glide.dir, distance));
    if (firstObstacleStop(world, p.pos, next, p.radius, false)) {
      p.glide = null;
      return;
    }
    p.pos = clampToArena(world, next, p.radius);
    glide.remaining -= distance;
    if (dist(foe.pos, p.pos) > reach + foe.radius && glide.remaining > 1e-6) return;
  }
  p.glide = null;
  const aim = normalize(sub(foe.pos, p.pos));
  if (dist(foe.pos, p.pos) <= reach + foe.radius)
    resolvePlayerAbility(world, p, 'basic', { x: 0, y: 0 }, { ...glide.ab, flowAim: aim });
}

/**
 * Advance a hero's in-progress dash glide by one tick (item 2). Moves along the locked
 * direction at `GLIDE_SPEED`, stopping flush at the first blocking obstacle per the
 * mover's nature (dash/charge → any cover; leap → tall cover only). On touchdown —
 * completed OR stopped — the landing slam fires and the glide clears. Host-authoritative
 * and deterministic; the intermediate positions replicate via the snapshot pipeline.
 */
export function stepPlayerGlide(world: World, p: Player, dt: number): void {
  const g = p.glide;
  if (!g) return;
  if (
    g.maneuverClass &&
    (g.maneuverClass !== p.classId ||
      p.hp <= 0 ||
      p.shove ||
      isRooted(p) ||
      p.buffs.some((b) => b.kind === 'stun' && b.remaining > 0))
  ) {
    p.glide = null;
    delete p.flowQueue;
    return;
  }
  if (
    g.palmSweep &&
    (!validPalmSweep(world, p, g.palmSweep.cast) ||
      p.shove ||
      isRooted(p) ||
      p.buffs.some((b) => b.kind === 'stun' && b.remaining > 0))
  ) {
    p.glide = null;
    delete p.flowQueue;
    return;
  }
  // A felled hero drops out of a dash (no ghost-sliding a corpse).
  if (p.state !== 'alive') {
    p.glide = null;
    delete p.flowQueue;
    return;
  }
  if (g.vengeancePursuit) {
    stepVengeancePursuit(world, p, dt);
    return;
  }
  const step = Math.min((g.speed ?? GLIDE_SPEED) * dt, g.remaining);
  const from = { ...p.pos };
  let next = vadd(from, vscale(g.dir, step));
  const stop = firstObstacleStop(world, from, next, p.radius, g.leap);
  let ended = false;
  if (stop) {
    next = stop;
    ended = true; // ran into cover — end the dash here
  }
  p.pos = clampToArena(world, next, p.radius);
  if (!g.supportedAlly) g.supportedAlly = guardCrossedAlly(world, p, g.ab, from, p.pos);
  if (g.palmSweep) {
    if (g.palmSweep.barrage)
      advanceGlidingBarrage(world, p, g.ab, g.palmSweep.barrage, from, p.pos);
    else if (g.ab.kind === 'pbaoe') resolveBurstAt(world, p, g.ab, p.pos, g.palmSweep.hitIds, from);
    else if (g.ab.kind === 'meleeCone')
      resolveConeAt(world, p, g.ab, p.pos, g.palmSweep.hitIds, from);
  }
  g.remaining -= step;
  if (ended || g.remaining <= 1e-6) {
    if (!g.palmSweep) applyDashLanding(world, p, g.ab, g.dir);
    if (g.ab.visualStyle === 'monkWind') monkWindEndpoint(world, p, g.ab, g.dir, 'monkWindLand');
    if (g.palmSweep?.barrage) finishBarrage(world, g.ab, g.palmSweep.barrage.force);
    p.glide = null;
  }
}

/** A hero's resolved ability table (per-run character upgrades), else class defaults. */
function abilitiesOf(p: Player): Record<AbilitySlot, PlayerAbilityDef> {
  return p.abilities ?? getClass(p.classId).abilities;
}

/** Resolve the ability def for ANY slot — base kit or a subclass slot (item 13). */
export function abilityForSlot(p: Player, slot: ExtSlot): PlayerAbilityDef | undefined {
  if (slot === 'sub1' || slot === 'sub2') return p.subAbilities?.[slot];
  return abilitiesOf(p)[slot];
}

function aliveAllies(world: World): Player[] {
  return world.players.filter((p) => p.state === 'alive');
}

function lowestHpAllyInRange(
  world: World,
  from: Vec2,
  range: number,
  cleanse = false,
): Player | null {
  let best: Player | null = null;
  let bestRatio = Infinity;
  let bestControl = -1;
  for (const p of aliveAllies(world)) {
    if (dist(from, p.pos) > range) continue;
    const ratio = p.hp / p.maxHp;
    const control =
      cleanse &&
      p.buffs.some(
        (b) =>
          b.remaining > 0 &&
          (b.kind === 'root' ||
            b.kind === 'stun' ||
            b.kind === 'silence' ||
            (b.kind === 'moveSpeed' && b.mult < 1) ||
            (b.kind === 'castSlow' && b.mult > 1)),
      )
        ? 1
        : 0;
    if (ratio < bestRatio || (ratio === bestRatio && control > bestControl)) {
      bestRatio = ratio;
      bestControl = control;
      best = p;
    }
  }
  return best;
}

/** Apply a strike's on-hit riders (stun / freeze / chill) to a boss or add.
 * Stuns honor diminishing returns (see combat.applyStun); slow riders let
 * Frostbrand-style upgrades chill through melee swings, not just projectiles. */
function applyStrikeRiders(
  world: World,
  from: Vec2,
  target: Boss | Add,
  ab: PlayerAbilityDef,
  contacts?: SkillArea['contacts'],
): void {
  if ('charm' in target && target.charm) return;
  if (ab.stun) {
    const stunned = applyStun(world, target, ab.stun, 'stun');
    if (stunned > 0 && ab.visualStyle === 'monkBurst' && !isSteadfast(target))
      monkControlContact(world, target, 0, false);
  }
  if (ab.freeze) {
    const frozen = applyStun(world, target, ab.freeze, 'freeze');
    if (frozen > 0 && ab.visualStyle === 'monkBurst' && !isSteadfast(target))
      monkControlContact(world, target, 0, false);
    if (
      frozen > 0 &&
      (ab.druidDelivery === 'gust' ||
        ab.visualStyle === 'frostNova' ||
        ab.visualStyle === 'mageCold')
    )
      emitSkillArea(world, target.id, 0xbbebff, {
        kind: 'circle',
        style: 'druidFrostContact',
        origin: { ...target.pos },
        radius: target.radius,
        range: 0,
        angle: 0,
        halfAngle: 0,
      });
  }
  if (ab.slowMult != null && ab.slowMult < 1) {
    applySlow(target, ab.slowMult, ab.slowDuration ?? 2);
  }
  // item 9 — a direct-hit SLUGGISH rider (envenomed strike / cursed shot) stretches
  // the target's next wind-up for a short window.
  if (ab.castSlow != null && ab.castSlow > 1) {
    applyBuff(target, makeBuff('castSlow', ab.castSlow, ab.castSlowDuration ?? 3, 'castSlow'));
  }
  resolveStrikeForce(world, from, target, ab, contacts);
}

function resolveStrikeForce(
  world: World,
  from: Vec2,
  target: Boss | Add,
  ab: PlayerAbilityDef,
  contacts?: SkillArea['contacts'],
): void {
  const prior = target.shove;
  const pos = target.pos;
  applyForcedMove(world, from, target, ab);
  const wave = ab.visualStyle === 'wavePalm';
  if (
    (contacts || (ab.visualStyle === 'monkBurst' && ab.pull) || wave || ab.flurryBarrage) &&
    (target.shove !== prior || target.pos !== pos)
  ) {
    const angle = target.shove
      ? Math.atan2(target.shove.vy, target.shove.vx)
      : angleOf(sub(target.pos, pos));
    contacts?.push({ id: target.id, pos: { ...pos }, radius: target.radius, angle });
    if ((ab.visualStyle === 'monkBurst' && ab.pull) || wave || ab.flurryBarrage)
      emitSkillArea(world, target.id, 0xdfc5fb, {
        kind: 'circle',
        style: wave
          ? ab.pull
            ? 'palmPull'
            : 'palmPush'
          : ab.flurryBarrage
            ? 'partingBarrage'
            : 'monkPullContact',
        origin: { ...pos },
        radius: target.radius,
        range: 0,
        angle,
        halfAngle: 0,
      });
  }
}

function monkControlContact(
  world: World,
  target: Boss | Add,
  angle: number,
  amplified: boolean,
): void {
  emitSkillArea(world, target.id, 0xe9f8ee, {
    kind: 'circle',
    style: 'monkControlContact',
    origin: { ...target.pos },
    radius: target.radius,
    range: 0,
    angle,
    halfAngle: 0,
    amplified,
  });
}

/**
 * item 11 — apply a player ability's FORCED MOVEMENT to a struck enemy: `knockback`
 * shoves it away from `from` (the caster), `pull` drags it toward `from`. The
 * root-vs-force rule: a rooted target holds fast UNLESS the impulse is strong
 * enough (≥ FORCE_OVERCOME_ROOT) to rip it free — in which case the root is broken
 * and the shove lands (it may re-root next tick if still in the zone). Shared by
 * every delivery that strikes (melee / pbaoe / dash-landing).
 */
export function applyForcedMove(
  world: World,
  from: Vec2,
  target: { pos: Vec2; buffs: import('../core/types').Buff[] },
  ab: PlayerAbilityDef,
): void {
  const push = ab.knockback ?? 0;
  const pull = ab.pull ?? 0;
  if (push <= 0 && pull <= 0) return;
  const impulse = push > 0 ? push : pull;
  if (isRooted(target)) {
    if (impulse < FORCE_OVERCOME_ROOT) return; // root wins — the target holds fast
    // Strong enough to overpower the bind: rip the root off, then move.
    target.buffs = target.buffs.filter((b) => b.kind !== 'root');
  }
  if (push > 0) applyImpulse(world, target, sub(target.pos, from), push);
  else pullToward(world, target, from, pull);
}

// ---------------------------------------------------------------------------
// Player ability resolution
// ---------------------------------------------------------------------------

/**
 * Apply a player ability's effect immediately. Cooldown gating, casting and
 * stun checks are handled by the World before calling this. `moveDir` is the
 * player's current movement input (used by dashes).
 */
const FLIGHT_ART: Partial<Record<NonNullable<PlayerAbilityDef['visualStyle']>, string>> = {
  dragonWings: 'dragonWings',
  clericBlessing: 'celestialWings',
};

function flightSource(style: PlayerAbilityDef['visualStyle']): string {
  return (style && FLIGHT_ART[style]) ?? 'flight';
}

function activeRageVisual(ab: PlayerAbilityDef) {
  return ab.visualStyle === 'berserkerFrenzy' || ab.visualStyle === 'barbarianRage'
    ? ab.visualStyle
    : undefined;
}

function rageCue(world: World, source: Player, target: Player, ab: PlayerAbilityDef) {
  const rage = activeRageVisual(ab);
  if (!rage) return;
  const style =
    rage === 'berserkerFrenzy'
      ? ab.frontGuard
        ? 'measuredMadness'
        : rage
      : source === target && ab.bloodRage
        ? 'undyingRage'
        : rage;
  emitSkillArea(world, source.id, 0xd9713e, {
    kind: 'circle',
    style,
    origin: { ...target.pos },
    angle: angleOf(target.aim),
    radius: target.radius * 3,
    range: 0,
    halfAngle: 0,
  });
  return rage;
}

export function resolvePlayerAbility(
  world: World,
  p: Player,
  slot: ExtSlot,
  moveDir: Vec2,
  reserved?: PlayerAbilityDef,
): void {
  const original = reserved ?? abilityForSlot(p, slot);
  if (
    original &&
    (original.kind === 'dash' || original.kind === 'blink') &&
    isRooted(p) &&
    !original.steadfastDuration
  )
    return;
  const resolved =
    original &&
    (reserved
      ? original
      : consumeMartialFinishers(p, consumeSpellSurge(p, consumeEvocation(p, original), world)));
  const limited = resolved && boundedAbility(resolved, world.arena);
  const ab = limited && {
    ...limited,
    maneuverCast: reserved?.maneuverCast ?? maneuverCast(p, limited, moveDir),
    ancestralCast: reserved?.ancestralCast ?? reserveAncestralCast(world, p, limited, slot),
    palmSweepCast:
      reserved?.palmSweepCast ??
      reservePalmSweep(world, p, limited, slot, moveDir, limited.flowAim ?? p.aim),
    ...(limited.preparedRefund ? { refundCast: { spent: false } } : {}),
    // Every delivery owns a distinct token, including composed landing strikes.
    pilotCast: {
      spent: false,
      sequence: (p.directCastSequence = (p.directCastSequence ?? 0) + 1),
      ownerId: p.id,
      ownerClass: p.classId,
      epoch: p.castEpoch ?? 0,
      source: abilityForSlot(p, slot),
      slot,
    },
    forethoughtHit: resolvedForethought(limited) && {
      ownerClass: p.classId,
      requiresCurse: resolvedForethought(limited)!.requiresCurse,
    },
    thoughtBreakCast:
      limited.thoughtBreakCast ??
      (resolvedThoughtBreak(limited) ? { spent: false, ownerClass: p.classId } : undefined),
  };
  if (!ab) return; // a sub slot with no bound skill — nothing to resolve
  ab.whisperCast = whisperCast(world, p, ab);
  if (ab.kind === 'pbaoe' && ab.prepareSurge) {
    if (ab.scalesSurge) ab.radius = (ab.radius ?? 150) + heldSpellSurge(p) * 12;
    prepareSpellSurge(p, ab);
  }
  if (ab.infernalClaim && !findInfernalClaimTarget(world, p, ab)) return;
  armRetouchEffects(world, p, ab);
  armFortune(world, p, ab);
  onSubclassAbility(p, ab);
  onMoonAbility(world, p, ab);
  if (ab.closeBurst) {
    const charge = makeBuff(
      'brambleReady',
      ab.closeBurst.damage,
      ab.closeBurst.duration,
      `closeBurst:${p.classId}`,
    );
    charge.closeBurst = {
      ...ab.closeBurst,
      nature: ab.druidDelivery === 'roar',
      valor: ab.visualStyle === 'bardBolster',
    };
    applyBuff(p, charge);
  }
  ab.guidanceOrigin ??= takeGuidanceOrigin(world, p, ab);
  const aimAngle = angleOf(ab.flowAim ?? ab.palmSweepCast?.aim ?? p.aim);
  const color = CLASS_COLORS[p.classId] ?? 0xffffff;
  ab.guidanceCast = launchGuidance(world, p, ab, slot, ab.flowAim ?? p.aim);

  world.events.push({
    t: 'cast',
    ability: ab.name,
    visualStyle: ab.visualStyle,
    ...(ab.guidanceOrigin && { echoOrigin: { pos: { ...ab.guidanceOrigin }, angle: aimAngle } }),
    rangedRelease:
      ab.kind === 'projectile'
        ? ab.basicPresentation === 'arcaneBolt' && usesArcaneBarrage(p, ab)
          ? 'arcaneBarrage'
          : 'projectile'
        : ab.kind === 'groundZone' && ab.zoneKind === 'rainOfArrows'
          ? 'arrowRain'
          : undefined,
    druidGesture:
      ab.druidDelivery === 'maul' ||
      ab.druidDelivery === 'earth' ||
      ab.druidDelivery === 'roar' ||
      ab.druidDelivery === 'pounce'
        ? ab.druidDelivery
        : ab.druidDelivery === 'gust'
          ? 'wind'
          : p.classId !== 'druid'
            ? undefined
            : ab.kind === 'groundZone'
              ? 'plant'
              : ab.kind === 'heal'
                ? 'mend'
                : ab.kind === 'pbaoe' && slot === 'a3'
                  ? 'wind'
                  : undefined,
    sourceId: p.id,
    pos: { ...p.pos },
    side: 'player',
    slot,
  });

  if (ab.druidDelivery === 'roar' && ab.closeBurst)
    emitSkillArea(world, p.id, color, {
      kind: 'circle',
      style: 'druidRoar',
      origin: { ...p.pos },
      angle: aimAngle,
      range: 0,
      radius: p.radius + 12,
      halfAngle: 0,
    });

  // Chaos Forge — a SYNTHESIZED ability carries a recombined component list; walk
  // that instead of the fixed field switch (so a projectile can spawn an
  // ally-buff zone on impact). Canonical/variance/Chaos-Draft content never has
  // `.components`, so it takes the untouched switch below — byte-for-byte
  // identical when Forge is off. See docs/CHAOS_FORGE.md.
  const departure = { ...p.pos };
  if (ab.ancestralCast?.kind === 'relay') ab.finisherOrigin = ancestralOrigin(world, p, ab);
  else if (nativeRelayIdentity(p) && ab.kind === 'groundZone') {
    const zone = ab.components?.effects.find((e) => e.kind === 'zone');
    const kind =
      zone?.kind === 'zone'
        ? zone.zone.zoneKind
        : (ab.zoneKind ?? ((ab.zoneTickHeal ?? 0) > 0 ? 'sanctuary' : 'rainOfArrows'));
    const range = ab.components
      ? Math.min(ab.range ?? 500, abilityLimitSpan(world.arena) * 0.4)
      : (ab.range ?? 500);
    ab.finisherOrigin =
      kind === 'sanctuary' || kind === 'consecration'
        ? { ...p.pos }
        : clampToArena(
            world,
            vadd(p.pos, vscale(ab.flowAim ?? ab.palmSweepCast?.aim ?? p.aim, range)),
          );
  }
  if (ab.momentumUsed)
    emitSkillArea(world, p.id, 0xffbf6b, {
      kind: 'circle',
      style: 'momentumRelease',
      origin: { ...p.pos },
      angle: angleOf(ab.flowAim ?? p.aim),
      radius: p.radius,
      range: 0,
      halfAngle: 0,
      momentumSpent: ab.momentumUsed,
    });
  const chorus = beginSupportCast(world, p, ab);
  onManeuverCast(world, p, ab.maneuverCast);
  if (ab.components) {
    resolveComposedAbility(world, p, ab, moveDir, ab.components, chorus);
    if (ab.kind === 'projectile' || ab.kind === 'groundZone') startPalmSweep(world, p, ab);
    recordShadowReprise(world, p, ab, slot, departure);
    openInfernalAperture(world, p, ab, slot);
    finishAncestralCast(world, p, ab);
    return;
  }

  switch (ab.kind) {
    case 'meleeCone': {
      if (!commitShadow(world, p, ab, ab.slot, p.pos, ab.flowAim ?? p.aim)) {
        const moving = startPalmSweep(world, p, ab);
        resolveMeleeDelivery(world, p, ab, moving);
      }
      break;
    }

    case 'projectile': {
      const count = ab.projCount ?? 1;
      const spread = ((ab.spreadDeg ?? 0) * Math.PI) / 180;
      const speed = ab.projSpeed ?? 600;
      // Anything that detonates in an area reads as a fireball — including a
      // Fireball GRAFTED onto a non-mage by a hybrid upgrade (charUpgrades.ts).
      const kind: ProjectileKind =
        (ab.impactRadius ?? 0) > 0 ? 'fireball' : projectileKindFor(p, slot);
      const maxRange = ab.maxRange ?? PROJECTILE_MAX_RANGE;
      const salvo = meteorSalvo(ab);
      const focus = unboundAim(p, ab, count);
      const lanes = volleyLaneSpacing(ab);
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) - 0.5 : 0; // -0.5..0.5
        const a = aimAngle + (salvo || focus || lanes ? 0 : t * spread);
        const dir = fromAngle(a);
        spawnPlayerProjectile(world, p, kind, dir, {
          speed,
          salvo,
          lateral: (i - (count - 1) / 2) * (salvo || focus ? METEOR_LANE_SPACING : lanes),
          focus,
          returningSource: ab,
          companionCommand: ab.companionCommand,
          castAim: ab.flowAim ?? ab.palmSweepCast?.aim,
          damage: ab.damage,
          impactRadius: ab.impactRadius ?? 0,
          maxRange,
          slowMult: ab.slowMult,
          slowDuration: ab.slowDuration,
          freeze: ab.freeze,
          stun: ab.stun,
          castSlow: ab.castSlow,
          castSlowDuration: ab.castSlowDuration,
          critChanceBonus: ab.critChanceBonus, // item 13 — a deadly/aimed shot
          controlDamageBonus: ab.controlDamageBonus,
          cursePayoff: ab.cursePayoff,
          consumesPrecision: ab.consumesPrecision,
          preparedRefund: ab.preparedRefund,
          refundCast: ab.refundCast,
          precisionOnHit: ab.precisionOnHit,
          preparedInvulnOnHit: ab.preparedInvulnOnHit,
          echoFraction: ab.echoFraction,
          markOnPreparedHit: ab.markOnPreparedHit,
          pilotCast: ab.pilotCast,
          maneuverCast: ab.maneuverCast,
          thoughtBreakCast: ab.thoughtBreakCast,
          forethoughtHit: ab.forethoughtHit,
          whisperCast: ab.whisperCast,
          mark:
            ab.markOnPreparedHit && ab.pilotCast
              ? { bonus: ab.markOnPreparedHit, cast: ab.pilotCast }
              : undefined,
          pierce: ab.pierce,
          critMultBonus: ab.critMultBonus,
          lifesteal: ab.lifestealFrac,
        });
      }
      break;
    }

    case 'groundZone': {
      prepareSpellSurge(p, ab);
      resolveGroundZone(world, p, ab);
      break;
    }

    case 'pbaoe': {
      if (ab.infernalClaim) {
        resolveInfernalClaim(world, p, ab);
        break;
      }
      if (launchGuidedBurst(world, p, ab, ab.guidanceOrigin ?? p.pos)) break;
      const sweeping = startPalmSweep(world, p, ab);
      if (!commitShadow(world, p, ab, ab.slot, p.pos, p.aim))
        resolveBurstAt(
          world,
          p,
          ab,
          ancestralOrigin(world, p, ab),
          sweeping ? p.glide!.palmSweep!.hitIds : undefined,
        );
      if (ab.rebukeDuration) armRebuke(p, ab);
      break;
    }

    case 'dash': {
      // item 2: a roll / dash / charge is NOT a teleport — begin a multi-tick glide
      // (it visibly travels, stops at the first blocking obstacle, and its landing
      // slam fires on touchdown, all in stepPlayerGlide). A root locks it — a rooted
      // hero can't dash away — matching the boss charge and the root contract.
      let dir = moveDir;
      if (dir.x === 0 && dir.y === 0) dir = ab.flowAim ?? p.aim;
      startGlide(world, p, ab, dir);
      break;
    }

    case 'blink': {
      // item 2: a teleport stays instant and may pass THROUGH movement-blocking cover
      // — but a root still locks it (blink/teleport are on the root contract).
      const from = { ...p.pos };
      const target = blinkArrival(world, p, ab);
      if (ab.swap) dimensionDoor(world, p, target, ab.radius ?? 220, ab.sharedDoor);
      else p.pos = clampToArena(world, target, p.radius);
      dispelArrivalField(world, p, ab, from);
      armPhaseOrigin(world, p, ab, from);
      if (ab.phaseShift) applyBuff(p, makeBuff('invuln', 0, ab.phaseShift, 'phaseShift'));
      else if (ab.iframes) applyBuff(p, makeBuff('invuln', 0, ab.iframes, 'dash'));
      if (ab.healOnUse) healPlayer(world, p, p, ab.healOnUse);
      prepareSpellSurge(p, ab);
      prepareMartialFlow(p, ab);
      preparePrecision(world, p, ab);
      mobilitySpeed(world, p, ab);
      spendSecret(world, p, ab.whisperCast, from);
      world.events.push({
        t: 'blink',
        id: p.id,
        from,
        to: { ...p.pos },
        ...(ab.visualStyle === 'entropicWard' && { presentation: 'entropy' as const }),
        ...(ab.visualStyle === 'shadowStep' && { presentation: 'shadow' as const }),
        ...(ab.visualStyle === 'rogueShadowstep' && {
          presentation: ab.healOnUse ? ('rogueDeath' as const) : ('rogueShadow' as const),
        }),
        ...(ab.visualStyle === 'sorcererPhase' && {
          presentation: 'phase' as const,
          phased: !!ab.phaseShift,
        }),
        ...(p.classId === 'mage' &&
          ab.visualStyle !== 'sorcererPhase' &&
          ab.visualStyle !== 'shadowStep' &&
          ab.visualStyle !== 'rogueShadowstep' &&
          ab.visualStyle !== 'entropicWard' && {
            presentation:
              ab.swap && (from.x !== p.pos.x || from.y !== p.pos.y)
                ? ('door' as const)
                : ('mage' as const),
            warded: !!ab.steadfastDuration && p.charUpgradeIds?.includes('mg_gk_a3_b'),
          }),
      });
      armWhisperRefrain(world, p, ab, slot, from);
      break;
    }

    case 'selfBuff': {
      armMartialUtility(p, ab);
      prepareSpellSurge(p, ab);
      prepareMartialFlow(p, ab);
      for (const target of chorus ? nearbySupportAllies(world, p, ab.range ?? 420) : [p]) {
        if (ab.buffDefMult) {
          applyBuff(
            target,
            makeBuff('damageTaken', ab.buffDefMult, ab.buffDuration ?? 4, 'selfBuffDef'),
          );
        }
        if (ab.buffDamageMult) {
          const buff = makeBuff(
            'damageDealt',
            ab.buffDamageMult,
            ab.buffDuration ?? 4,
            'selfBuffDmg',
          );
          buff.damageOrigin = damageOrigin(p, ab);
          buff.rageVisual = activeRageVisual(ab);
          if (ab.visualStyle === 'darkBlessing' || ab.visualStyle === 'eternalPact') {
            buff.blessingVisual = ab.visualStyle;
            emitSkillArea(world, p.id, 0xc96683, {
              kind: 'circle',
              style: ab.visualStyle,
              origin: { ...target.pos },
              radius: 48,
              range: 0,
              angle: 0,
              halfAngle: 0,
            });
          }
          applyBuff(target, buff);
        }
        if (ab.buffMoveMult) {
          const buff = makeBuff('moveSpeed', ab.buffMoveMult, ab.buffDuration ?? 4, 'selfBuffMove');
          buff.rageVisual = activeRageVisual(ab);
          applyBuff(target, buff);
        }
        rageCue(world, p, target, ab);
        buffCues(world, p, target, ab);
        // item 7 — Dragon Wings & co. lift the caster into the air for a window.
        if (ab.grantsFlight) {
          applyBuff(target, makeBuff('flight', 0, ab.grantsFlight, flightSource(ab.visualStyle)));
        }
      }
      break;
    }

    case 'buffAlly': {
      const target = lowestHpAllyInRange(world, p.pos, ab.range ?? 400) ?? p;
      for (const recipient of chorus ? nearbySupportAllies(world, p, ab.range ?? 420) : [target]) {
        if (ab.buffDamageMult) {
          applyBuff(recipient, {
            ...makeBuff('damageDealt', ab.buffDamageMult, ab.buffDuration ?? 6, 'blessingDmg'),
            damageOrigin: damageOrigin(p, ab),
          });
        }
        if (ab.buffDefMult) {
          applyBuff(
            recipient,
            makeBuff('damageTaken', ab.buffDefMult, ab.buffDuration ?? 6, 'blessingDef'),
          );
        }
        if (ab.buffMoveMult) {
          applyBuff(
            recipient,
            makeBuff('moveSpeed', ab.buffMoveMult, ab.buffDuration ?? 6, 'blessingMove'),
          );
        }
        buffCues(world, p, recipient, ab);
        if (ab.visualStyle === 'clericBlessing')
          emitSkillArea(world, p.id, 0xffe5a5, {
            kind: 'circle',
            style: 'clericBlessing',
            origin: { ...recipient.pos },
            radius: 35,
            range: 0,
            angle: 0,
            halfAngle: 0,
          });
        // item 7 — a rallying skill can lift its target into the air too.
        if (ab.grantsFlight) {
          applyBuff(
            recipient,
            makeBuff('flight', 0, ab.grantsFlight, flightSource(ab.visualStyle)),
          );
        }
      }
      break;
    }

    case 'heal': {
      if (trySongRescue(world, p, ab, ab.range ?? 400)) break;
      const target = lowestHpAllyInRange(world, p.pos, ab.range ?? 400, ab.cleanseOnHeal);
      if (target) healSupportAlly(world, p, target, ab.damage, ab);
      break;
    }

    case 'taunt': {
      emitSkillArea(world, p.id, color, {
        kind: 'circle',
        style: ab.visualStyle === 'knightTaunt' ? 'knightTaunt' : undefined,
        origin: { ...p.pos },
        angle: 0,
        range: 0,
        radius: 150,
        halfAngle: 0,
      });
      forceTopThreat(world.players, p.id);
      world.tauntTargetId = p.id;
      world.tauntTimer = ab.buffDuration ?? 4;
      // Bastion upgrade: taunting also shields the taunter.
      if (ab.buffDefMult) {
        applyBuff(p, makeBuff('damageTaken', ab.buffDefMult, ab.buffDuration ?? 4, 'tauntShield'));
      }
      break;
    }
  }
  if (ab.kind === 'projectile' || ab.kind === 'groundZone') startPalmSweep(world, p, ab);
  recordShadowReprise(world, p, ab, slot, departure);
  openInfernalAperture(world, p, ab, slot);
  finishAncestralCast(world, p, ab);
}

/** Release only the committed original contact; never repeat activation hooks. */
export function releaseShadowCommit(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  origin: Vec2,
  aim: Vec2,
): void {
  const cast = {
    ...ab,
    damage: ab.damage * SHADOW_COMMIT_DAMAGE,
    flowAim: aim,
    finisherOrigin: origin,
  };
  if (ab.kind === 'meleeCone') resolveConeAt(world, p, cast, origin);
  else resolveBurstAt(world, p, cast, origin);
}

function resolveMeleeDelivery(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  moving: boolean,
): void {
  if (ab.druidDelivery === 'maul' && (ab.halfAngleDeg ?? 0) >= 180) {
    beginMeleeSequence(world, p, ab, 'druidMaul');
    return;
  }
  const style = ab.basicPresentation;
  if (ab.flurryBarrage) {
    if (moving) {
      const glide = p.glide!;
      glide.palmSweep!.barrage = {
        length: glide.remaining,
        travelled: 0,
        beat: -1,
        hits: [],
        force: new Map(),
      };
      advanceGlidingBarrage(world, p, ab, glide.palmSweep!.barrage, p.pos, p.pos);
    } else beginMeleeSequence(world, p, ab, 'monkPalm');
    return;
  }
  if (
    !moving &&
    ab.slot === 'basic' &&
    ((p.classId === 'rogue' && style === 'daggerSlash') ||
      (p.classId === 'monk' && style === 'monkPalm'))
  ) {
    beginMeleeSequence(world, p, ab, style);
    return;
  }
  resolveConeAt(world, p, ab, p.pos, moving ? p.glide!.palmSweep!.hitIds : undefined);
}

export interface GlidingBarrage {
  length: number;
  travelled: number;
  beat: number;
  hits: number[];
  force: Map<Boss | Add, Vec2>;
}

function finishBarrage(world: World, ab: PlayerAbilityDef, force: GlidingBarrage['force']): void {
  for (const [target, origin] of force) {
    if (target.hp > 0) resolveStrikeForce(world, origin, target, ab);
  }
}

function advanceGlidingBarrage(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  barrage: GlidingBarrage,
  from: Vec2,
  to: Vec2,
): void {
  const delta = sub(to, from);
  const distance = Math.hypot(delta.x, delta.y);
  const start = barrage.travelled;
  const end = Math.min(barrage.length, start + distance);
  const phaseLength = barrage.length / 3;
  const angle = angleOf(p.glide!.palmSweep!.cast.aim);
  const strike = {
    ...ab,
    damage: ab.damage / 3,
    range: ab.range ?? 70,
    halfAngleDeg: ab.halfAngleDeg ?? 45,
  };
  const at = (travelled: number) =>
    distance > 0 ? wrapPos(vadd(from, vscale(delta, (travelled - start) / distance))) : from;
  let cursor = start;
  do {
    const beat = Math.min(2, Math.floor((cursor + 1e-8) / phaseLength));
    const origin = at(cursor);
    if (beat !== barrage.beat) {
      barrage.beat = beat;
      barrage.hits = [];
      const hand = p.monkLeadHand ?? 0;
      p.monkLeadHand = hand === 0 ? 1 : 0;
      emitSequenceArea(world, p, strike, angle, hand, 'monkPalm', undefined, origin, true);
    }
    const boundary = beat === 2 ? end : Math.min(end, (beat + 1) * phaseLength);
    resolveConeAt(world, p, strike, at(boundary), barrage.hits, origin, angle, barrage.force);
    cursor = boundary;
  } while (cursor < end);
  barrage.travelled = end;
}

export interface MeleeSequence {
  owner: Player;
  ownerClass: Player['classId'];
  epoch: number | undefined;
  force?: Map<Boss | Add, Vec2>;
  style: 'daggerSlash' | 'monkPalm' | 'druidMaul';
  beat: number;
  lead: 0 | 1;
  flow?: import('../core/types').Buff;
  ab: PlayerAbilityDef & { range: number; halfAngleDeg: number };
  angle: number;
  started: number;
  covered: number;
  dealt: number;
  duration: number;
  previousPos: Vec2;
  hits: [number[], number[]];
}

function emitSequenceArea(
  world: World,
  p: Player,
  ab: MeleeSequence['ab'],
  angle: number,
  hand: 0 | 1,
  style: MeleeSequence['style'],
  duration?: number,
  origin = p.pos,
  travellingBarrage = false,
): void {
  emitSkillArea(world, p.id, CLASS_COLORS[p.classId], {
    kind: ab.flurryLaneHalfWidth ? 'line' : 'cone',
    style,
    origin: { ...origin },
    angle,
    range: ab.range,
    radius: ab.flurryLaneHalfWidth ?? 0,
    halfAngle: ab.flurryLaneHalfWidth ? 0 : (ab.halfAngleDeg * Math.PI) / 180,
    daggerHand: hand,
    flurryPunch: style === 'monkPalm' && ab.slot === 'basic' && !ab.flurryLaneHalfWidth,
    daggerDuration: duration,
    ...(ab.flurryBarrage && { barrage: true, flowUsed: ab.flowUsed }),
    ...(travellingBarrage && { travellingBarrage: true }),
  });
}

function beginMeleeSequence(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  style: MeleeSequence['style'],
): void {
  const angle = angleOf(ab.flowAim ?? p.aim);
  const monk = style === 'monkPalm';
  const maul = style === 'druidMaul';
  const halfAngleDeg = ab.halfAngleDeg ?? 42;
  const spin = !monk && halfAngleDeg >= 180;
  const focused = !!ab.flurryLaneHalfWidth;
  const share = maul
    ? 1
    : ab.flurryBarrage
      ? 1 / 3
      : monk
        ? focused
          ? FOCUSED_FLURRY_SHARE
          : FLURRY_SHARE
        : DAGGER_DAMAGE_SHARE;
  const lead = monk ? (p.monkLeadHand ?? 0) : 0;
  if (monk) p.monkLeadHand = lead === 0 ? 1 : 0;
  const payload = {
    ...ab,
    range: ab.range ?? 62,
    halfAngleDeg,
    damage: ab.damage * share,
    flowExtendOnHit:
      monk && ab.flowExtendOnHit
        ? ab.flowExtendOnHit / (focused ? FOCUSED_FLURRY_STRIKES : FLURRY_STRIKES)
        : ab.flowExtendOnHit,
  };
  const follow: MeleeSequence = {
    owner: p,
    ownerClass: p.classId,
    epoch: p.castEpoch,
    force: ab.flurryBarrage ? new Map() : undefined,
    style,
    beat: 1,
    lead,
    flow: monk ? p.buffs.find((buff) => buff.kind === 'flow' && buff.remaining > 0) : undefined,
    ab: payload,
    angle,
    started: world.elapsed,
    covered: 0,
    dealt: 0,
    duration: maul
      ? 0.58
      : monk
        ? p.cooldowns.basic || FLURRY_INTERVAL * FOCUSED_FLURRY_STRIKES
        : Math.min(WHIRLING_BLADES_SECONDS, p.cooldowns.basic || WHIRLING_BLADES_SECONDS),
    previousPos: { ...p.pos },
    hits: [[], []],
  };
  world.meleeSequences.push(follow);
  if (maul)
    emitSkillArea(world, p.id, CLASS_COLORS[p.classId], {
      kind: 'cone',
      style,
      origin: { ...p.pos },
      angle: angle + Math.PI,
      halfAngle: Math.PI,
      range: payload.range,
      radius: 0,
      sweepDuration: follow.duration,
    });
  else emitSequenceArea(world, p, payload, angle, lead, style, spin ? follow.duration : undefined);
  if (!spin)
    follow.dealt = resolveConeAt(
      world,
      p,
      payload,
      p.pos,
      follow.hits[0],
      p.pos,
      angle,
      follow.force,
    );
}

export function advanceMeleeSequences(world: World): void {
  world.meleeSequences = world.meleeSequences.filter((cast) => {
    const { owner, angle, started, hits } = cast;
    const ab =
      cast.style === 'monkPalm' &&
      cast.ab.flowExtendOnHit &&
      (!cast.flow || !owner.buffs.includes(cast.flow))
        ? { ...cast.ab, flowExtendOnHit: undefined }
        : cast.ab;
    if (
      world.finished ||
      world.scene !== null ||
      !world.players.includes(owner) ||
      owner.state !== 'alive' ||
      owner.hp <= 0 ||
      owner.classId !== cast.ownerClass ||
      owner.castEpoch !== cast.epoch
    )
      return false;
    const age = world.elapsed - started;
    if (cast.style === 'monkPalm' || ab.halfAngleDeg < 180) {
      const monk = cast.style === 'monkPalm';
      const count = ab.flurryBarrage
        ? 3
        : monk
          ? ab.flurryLaneHalfWidth
            ? FOCUSED_FLURRY_STRIKES
            : FLURRY_STRIKES
          : 2;
      const interval = ab.flurryBarrage
        ? FLURRY_INTERVAL
        : monk
          ? Math.min(FLURRY_INTERVAL, cast.duration / (count - 0.5))
          : SECOND_DAGGER_DELAY;
      while (cast.beat < count && age >= cast.beat * interval - 1e-9) {
        const hand = ((cast.lead + cast.beat) % 2) as 0 | 1;
        const aim = ab.flurryBarrage ? angle : angleOf(owner.aim);
        emitSequenceArea(world, owner, ab, aim, hand, cast.style);
        cast.dealt += resolveConeAt(world, owner, ab, owner.pos, [], owner.pos, aim, cast.force);
        cast.beat++;
      }
      if (cast.beat < count) return true;
      if (cast.force) finishBarrage(world, ab, cast.force);
      onParryHit(owner, ab, cast.dealt);
      return false;
    }
    const covered = Math.min(1, age / cast.duration) * Math.PI * 2;
    const travel = covered - cast.covered;
    if (travel <= 0) return true;
    const band = { ...ab, halfAngleDeg: (travel * 90) / Math.PI };
    const hands = cast.style === 'druidMaul' ? ([0] as const) : ([0, 1] as const);
    for (const hand of hands) {
      const heading = angle + cast.covered + travel / 2 + hand * Math.PI;
      cast.dealt += resolveConeAt(
        world,
        owner,
        band,
        owner.pos,
        hits[hand],
        cast.previousPos,
        heading,
      );
    }
    cast.covered = covered;
    cast.previousPos = { ...owner.pos };
    if (covered < Math.PI * 2) return true;
    onParryHit(owner, ab, cast.dealt);
    return false;
  });
}

/** Carry the aimed sector; each target is contacted once across the travelled path. */
function resolveConeAt(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  origin: Vec2,
  hitIds?: number[],
  from: Vec2 = origin,
  forcedAim?: number,
  deferredForce?: Map<Boss | Add, Vec2>,
): number {
  const range = ab.range ?? 70,
    half = ((ab.halfAngleDeg ?? 45) * Math.PI) / 180,
    aimAngle = forcedAim ?? angleOf(ab.palmSweepCast?.aim ?? ab.flowAim ?? p.aim);
  const monkStrike = ab.visualStyle === 'monkStrike';
  const wave = ab.visualStyle === 'wavePalm';
  const shadow = ab.visualStyle === 'shadowStrike';
  const rogue =
    ab.visualStyle === 'rogueBackstab' || ab.visualStyle === 'rogueAssassinate'
      ? ab.visualStyle
      : undefined;
  const rogueStrike =
    ab.visualStyle === 'rogueDeathStrike' || ab.visualStyle === 'rogueMirrorCut'
      ? ab.visualStyle
      : undefined;
  const chainContacts: SkillArea['contacts'] = ab.visualStyle === 'berserkerChain' ? [] : undefined;
  if (!hitIds)
    emitSkillArea(world, p.id, CLASS_COLORS[p.classId] ?? 0xffffff, {
      kind: 'cone',
      style:
        (rogueStrike === 'rogueMirrorCut' && ab.echoFraction ? 'rogueEchoingCut' : rogueStrike) ??
        rogue ??
        (monkStrike
          ? ab.controlDamageBonus
            ? 'paralyzingBlow'
            : 'monkStrike'
          : wave
            ? ab.pull
              ? 'returningTide'
              : 'wavePalm'
            : shadow
              ? ab.critChanceBonus
                ? 'unerringAmbush'
                : 'shadowStrike'
              : chainContacts
                ? ab.stun
                  ? 'bindingChain'
                  : 'berserkerChain'
                : ab.visualStyle === 'dragonBreath'
                  ? ab.knockback
                    ? 'drivingBreath'
                    : 'dragonBreath'
                  : ab.visualStyle === 'mageCold' || ab.visualStyle === 'mageShield'
                    ? ab.visualStyle
                    : ab.druidDelivery === 'maul'
                      ? 'druidMaul'
                      : ab.druidDelivery === 'gust'
                        ? ab.freeze
                          ? 'druidWinterGale'
                          : 'druidGust'
                        : weaponStyle(ab)),
      origin: { ...origin },
      angle: aimAngle,
      range,
      radius: 0,
      halfAngle: half,
      contacts: chainContacts,
      ...((monkStrike || wave || shadow) && {
        flowUsed: ab.flowUsed,
        remoteRelease: !!resolvedShadowCommit(ab),
      }),
      ...(ab.visualStyle === 'berserkerCleave' && { heavyAxe: true }),
      ...(ab.visualStyle === 'mageCold' && ab.freeze && { crystalline: true }),
    });
  const riders = deferredForce ? { ...ab, knockback: undefined, pull: undefined } : ab;
  const halfWidth = ab.flurryLaneHalfWidth;
  const contactAt = (target: Vec2, radius: number): Vec2 | null => {
    if (!halfWidth) return sweptConeContact(from, origin, target, aimAngle, range, half, radius);
    const delta = sub(target, origin);
    const x = delta.x * Math.cos(aimAngle) + delta.y * Math.sin(aimAngle);
    const y = -delta.x * Math.sin(aimAngle) + delta.y * Math.cos(aimAngle);
    const outsideAlong = x - Math.max(0, Math.min(range, x));
    const outsideAcross = Math.max(0, Math.abs(y) - halfWidth);
    return outsideAlong ** 2 + outsideAcross ** 2 <= radius ** 2 ? origin : null;
  };
  if (ab.damage > 0) strikeDragonProps(world, p.id, (pos, radius) => !!contactAt(pos, radius));
  let dealt = 0;
  for (const b of world.bosses) {
    if (b.hp <= 0 || hitIds?.includes(b.id)) continue;
    const contact = bossHurtVolumes(b)
      .map((v) => contactAt(v.pos, v.radius))
      .find(Boolean);
    if (contact) {
      hitIds?.push(b.id);
      // item 5: a directional cone strike can crit AND backstab (rear arc).
      const amplified =
        (monkStrike || wave || ab.flurryBarrage) &&
        controlledSpellMultiplier(b, ab.controlDamageBonus) > 1;
      const mods = world.meleeHit(p, b, ab, contact);
      const hit = Math.min(b.hp, damageBoss(world, p, b, ab.damage, mods));
      if (rogue && hit > 0) rogueContact(world, b, aimAngle, !!(mods.crit || mods.backstab));
      if (rogueStrike === 'rogueDeathStrike' && hit > 0)
        rogueContactCue(world, b, 'rogueBladeContact', aimAngle, !!mods.prepared);
      if (amplified && hit > 0) monkControlContact(world, b, aimAngle, true);
      dealt += hit;
      chainContacts?.push({ id: b.id, pos: { ...b.pos }, radius: b.radius });
      if (deferredForce) deferredForce.set(b, contact);
      applyStrikeRiders(world, contact, b, riders);
    }
  }
  for (const a of world.adds) {
    if (!hostileAdd(a) || hitIds?.includes(a.id)) continue;
    const contact = contactAt(a.pos, a.radius);
    if (contact) {
      hitIds?.push(a.id);
      const controlMult = controlledSpellMultiplier(a, ab.controlDamageBonus);
      const mods = world.critRoll(p, ab);
      const hit = Math.min(a.hp, damageAdd(world, p, a, ab.damage * controlMult, mods));
      if ((monkStrike || wave || ab.flurryBarrage) && controlMult > 1 && hit > 0)
        monkControlContact(world, a, aimAngle, true);
      if (rogue && hit > 0) rogueContact(world, a, aimAngle, false);
      if (rogueStrike === 'rogueDeathStrike' && hit > 0)
        rogueContactCue(world, a, 'rogueBladeContact', aimAngle, !!mods.prepared);
      dealt += hit;
      chainContacts?.push({ id: a.id, pos: { ...a.pos }, radius: a.radius });
      if (deferredForce) deferredForce.set(a, contact);
      applyStrikeRiders(world, contact, a, riders);
    }
  }
  if (forcedAim === undefined) onParryHit(p, ab, dealt);
  lifesteal(world, p, ab, dealt);
  return dealt;
}

/** One contact per foe; moving bursts test the entire actual travelled segment. */
export function resolveBurstAt(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  origin: Vec2,
  hitIds?: number[],
  from: Vec2 = origin,
): void {
  const radius = ab.radius ?? 150;
  const whirlwind = ab.visualStyle === 'barbarianWhirlwind';
  const monkBurst = ab.visualStyle === 'monkBurst';
  const bardWhispers = ab.visualStyle === 'bardWhispers';
  const contacts: SkillArea['contacts'] = whirlwind && ab.pull ? [] : undefined;
  if (!hitIds)
    emitSkillArea(world, p.id, CLASS_COLORS[p.classId] ?? 0xffffff, {
      kind: 'circle',
      style:
        (ab.visualStyle === 'bardShatter'
          ? 'bardShatter'
          : bardWhispers
            ? ab.pull
              ? 'bardCrescendo'
              : 'bardWhispers'
            : monkBurst
              ? ab.pull
                ? 'deathTouch'
                : 'monkBurst'
              : ab.visualStyle === 'berserkerSlam'
                ? ab.slowMult
                  ? 'lingeringFault'
                  : 'berserkerSlam'
                : whirlwind
                  ? ab.pull
                    ? 'cyclonicFury'
                    : 'barbarianWhirlwind'
                  : ab.visualStyle === 'paladinVow'
                    ? ab.pull
                      ? 'paladinGather'
                      : 'paladinChain'
                    : ab.visualStyle === 'lightRadiance'
                      ? ab.knockback
                        ? 'lightReversal'
                        : 'lightRadiance'
                      : ab.visualStyle === 'thornHail'
                        ? (ab.knockback ?? 0) > 90
                          ? 'drivingHail'
                          : 'thornHail'
                        : ab.visualStyle === 'deepTentacle'
                          ? ab.castSlow && ab.castSlow > 1
                            ? 'dreadReach'
                            : 'deepTentacle'
                          : ab.visualStyle === 'chaosTides'
                            ? ab.pull
                              ? 'graviticTides'
                              : 'chaosTides'
                            : ab.visualStyle === 'mageWard' && ab.knockback
                              ? 'mageReversal'
                              : ab.visualStyle === 'frostNova' && ab.pull
                                ? 'magePolarVortex'
                                : ab.visualStyle === 'mageSculpt' ||
                                    ab.visualStyle === 'mageWard' ||
                                    ab.visualStyle === 'frostNova' ||
                                    ab.visualStyle === 'fireball' ||
                                    ab.visualStyle === 'draconicScales' ||
                                    ab.visualStyle === 'hellishRebuke' ||
                                    ab.visualStyle === 'infernalCataclysm'
                                  ? ab.visualStyle
                                  : undefined) ??
        (p.classId === 'druid' && ab.slot === 'a3'
          ? ab.pull
            ? 'druidTempest'
            : 'druidCyclone'
          : undefined),
      origin: { ...origin },
      angle:
        monkBurst || bardWhispers || whirlwind || ab.visualStyle === 'berserkerSlam'
          ? angleOf(ab.flowAim ?? p.aim)
          : 0,
      ...(monkBurst && {
        flowUsed: ab.flowUsed,
        remoteRelease: !!resolvedShadowCommit(ab) || dist(origin, p.pos) > 1,
      }),
      ...((whirlwind || ab.visualStyle === 'berserkerSlam') &&
        dist(origin, p.pos) > 1 && { remoteRelease: true }),
      range: 0,
      radius,
      halfAngle: 0,
      contacts,
    });
  if (ab.damage > 0)
    strikeDragonProps(world, p.id, (pos, size) => !!palmContact(from, origin, pos, radius + size));
  let dealt = 0;
  for (const b of world.bosses) {
    if (b.hp <= 0 || hitIds?.includes(b.id)) continue;
    const contact = bossHurtVolumes(b)
      .map((v) => palmContact(from, origin, v.pos, radius + v.radius))
      .find(Boolean);
    if (contact) {
      hitIds?.push(b.id);
      const before = b.hp;
      const priorShove = b.shove;
      const priorPos = b.pos;
      // item 5: a point-blank burst can crit (omnidirectional → no backstab).
      dealt += Math.min(
        b.hp,
        damageBoss(
          world,
          p,
          b,
          ab.damage * controlledSpellMultiplier(b, ab.controlDamageBonus),
          world.critRoll(p, hasBuff(b, 'invuln') ? { ...ab, consumesPrecision: false } : ab),
        ),
      );
      applyStrikeRiders(world, contact, b, ab, contacts);
      if (bardWhispers) bardDiscordContact(world, b, contact, before, priorShove, priorPos, ab);
    }
  }
  for (const a of world.adds) {
    if (!hostileAdd(a) || hitIds?.includes(a.id)) continue;
    const contact = palmContact(from, origin, a.pos, radius + a.radius);
    if (contact) {
      hitIds?.push(a.id);
      const before = a.hp;
      const priorShove = a.shove;
      const priorPos = a.pos;
      dealt += Math.min(
        a.hp,
        damageAdd(
          world,
          p,
          a,
          ab.damage * controlledSpellMultiplier(a, ab.controlDamageBonus),
          world.critRoll(p, ab),
        ),
      );
      applyStrikeRiders(world, contact, a, ab, contacts);
      if (bardWhispers) bardDiscordContact(world, a, contact, before, priorShove, priorPos, ab);
    }
  }
  onParryHit(p, ab, dealt);
  lifesteal(world, p, ab, dealt);
}

/** Resolve the closest aimed living foe carrying this player's own curse. */
export function findInfernalClaimTarget(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
): Boss | Add | null {
  const aim = normalize(p.aim);
  const range = boundedAbility(ab, world.arena).range ?? 460;
  const candidates = [...world.aliveBosses(), ...world.adds.filter((a) => a.hp > 0 && !a.charm)]
    .filter((target) => {
      if (
        (!ab.forgeClaimFallback && !personallyCursed(p.id, target)) ||
        dist(p.pos, target.pos) > range
      )
        return false;
      const delta = sub(target.pos, p.pos);
      return delta.x * aim.x + delta.y * aim.y > 0;
    })
    .sort((a, b) => {
      const da = sub(a.pos, p.pos),
        db = sub(b.pos, p.pos);
      const angleA = Math.atan2(Math.abs(da.x * aim.y - da.y * aim.x), da.x * aim.x + da.y * aim.y);
      const angleB = Math.atan2(Math.abs(db.x * aim.y - db.y * aim.x), db.x * aim.x + db.y * aim.y);
      return angleA - angleB || dist(p.pos, a.pos) - dist(p.pos, b.pos) || a.id - b.id;
    });
  return candidates[0] ?? null;
}

function resolveInfernalClaim(world: World, p: Player, ab: PlayerAbilityDef): void {
  const primary = findInfernalClaimTarget(world, p, ab);
  if (!primary) return;
  if (ab.forgeClaimFallback && !personallyCursed(p.id, primary))
    applyBuff(primary, makeBuff('curse', 1.15, 4, `curse:${p.id}:searing`));
  const center = { ...primary.pos },
    radius = ab.radius ?? 70;
  emitSkillArea(world, p.id, CLASS_COLORS[p.classId] ?? 0xffffff, {
    kind: 'circle',
    origin: center,
    style: 'fiendClaim',
    angle: 0,
    range: 0,
    radius,
    halfAngle: 0,
  });
  let primaryEffective = 0;
  for (const foe of [...world.aliveBosses(), ...world.adds.filter((a) => a.hp > 0 && !a.charm)]) {
    if (!foeOverlapsCircle(foe, center, radius)) continue;
    const before = foe.hp;
    if (world.bosses.includes(foe as Boss))
      damageBoss(world, p, foe as Boss, ab.damage, world.critRoll(p, ab));
    else damageAdd(world, p, foe as Add, ab.damage, world.critRoll(p, ab));
    if (foe.id === primary.id) primaryEffective = Math.max(0, before - Math.max(foe.hp, 0));
  }
  if (ab.claimWard && primaryEffective > 0)
    grantAbsorption(
      p,
      Math.min(
        healthScaledAbsorption(25, p.maxHp, getClass(p.classes?.[0] ?? p.classId).maxHp),
        primaryEffective * ab.claimWard,
      ),
      4,
      false,
      'fiendBarrier',
    );
}

// ---------------------------------------------------------------------------
// Chaos Forge — component-driven executor (docs/CHAOS_FORGE.md)
// ---------------------------------------------------------------------------

/** Rally reach for an ally-buff carried by a strike/mobility delivery (a war-cry). */
const FORGE_RALLY_RANGE = 320;

/** Apply the buff components in `effects` that target `who` onto `target`. */
function applyForgeBuffs(
  target: Player,
  effects: EffectComponent[],
  who: BuffTarget,
  src: string,
  world: World,
  source: Player,
  ab: PlayerAbilityDef,
): void {
  const buffs = effects.filter(
    (e): e is Extract<EffectComponent, { kind: 'buff' }> => e.kind === 'buff' && e.target === who,
  );
  const rage = buffs.length ? rageCue(world, source, target, ab) : undefined;
  for (const e of buffs) {
    buffCues(world, source, target, {
      buffDefMult: e.defMult,
      buffDamageMult: e.dmgMult,
      buffMoveMult: e.moveMult,
      visualStyle: ab.visualStyle,
    });
    if (e.defMult != null)
      applyBuff(target, makeBuff('damageTaken', e.defMult, e.duration, `${src}Def`));
    if (e.dmgMult != null)
      applyBuff(target, {
        ...makeBuff('damageDealt', e.dmgMult, e.duration, `${src}Dmg`),
        damageOrigin: damageOrigin(source, ab),
        rageVisual: rage,
      });
    if (e.moveMult != null)
      applyBuff(target, {
        ...makeBuff('moveSpeed', e.moveMult, e.duration, `${src}Move`),
        rageVisual: rage,
        ...(ab.visualStyle === 'monkWind' && who === 'self' && { galeVisual: 'galeSpeed' }),
      });
  }
}

/** Map a forge ZoneSpec to a projectile's on-impact payload. */
function zoneToImpact(
  z: ZoneSpec,
  origin: string,
  cast?: import('../core/types').FieldTransplantCast,
): ProjectileImpact {
  return {
    natureArt: z.natureArt,
    wildWard: z.wildWard,
    mageBind: z.mageBind,
    prison: z.prison,
    fieldTransplantCast: z.zoneTransplant ? cast : undefined,
    kind: z.zoneKind,
    radius: z.radius,
    duration: z.duration,
    tickDamage: z.tickDamage,
    zonePoison: z.zonePoison,
    zoneFollow: z.zoneFollow,
    tickHeal: z.tickHeal,
    overflowShield: z.overflowShield,
    slowMult: z.slowMult,
    slowDuration: z.slowDuration,
    roots: z.roots,
    curseBonus: z.curseBonus,
    curseStyle: z.curseStyle,
    castSlow: z.castSlow, // item 9
    airborne: z.airborne, // item 8
    allyBuff: z.allyBuff && { ...z.allyBuff, damageOrigin: origin },
  };
}

/** Spawn a synthesized ability's ground zone (centered heal zones / ground-cast). */
function spawnComposedZone(
  world: World,
  p: Player,
  z: ZoneSpec,
  range: number,
  origin: string,
  cast?: import('../core/types').WhisperCast,
  castAim: Vec2 = p.aim,
  transplant?: import('../core/types').FieldTransplantCast,
  font?: import('../core/types').FontSource,
  refuge?: import('../core/types').RefugeSource,
  shadowCloud?: GroundZone['shadowCloud'],
  rogueVial?: GroundZone['rogueVial'],
  rogueField?: GroundZone['rogueField'],
  bardField?: GroundZone['bardField'],
): void {
  range = Math.min(range, abilityLimitSpan(world.arena) * 0.4);
  const centered = z.zoneKind === 'sanctuary' || z.zoneKind === 'consecration';
  const pos = centered
    ? { ...p.pos }
    : clampToArena(world, vadd(p.pos, vscale(castAim, range)), z.radius);
  const arm = centered ? { armTime: 0, armFrom: p.pos } : zoneArm(p.pos, pos); // item 12
  if (z.zoneKind === 'rainOfArrows' && range === 0) arm.armTime = 0.38;
  spawnZone(world, {
    natureArt: z.natureArt,
    bardField,
    shadowCloud,
    rogueVial,
    rogueField,
    wildWard: z.wildWard,
    mageBind: z.mageBind,
    prison: z.prison,
    kind: z.zoneKind,
    pos,
    radius: z.radius,
    side: 'player',
    ownerId: p.id,
    damagePerTick: z.tickDamage ?? 0,
    fieldTransplantCast: z.zoneTransplant ? transplant : undefined,
    revivalFont: font,
    refuge,
    whisperCast: cast,
    zonePoison: z.zonePoison,
    zoneFollow: z.zoneFollow,
    healPerTick: z.tickHeal ?? 0,
    overflowShield: z.overflowShield,
    slowMult: z.slowMult,
    slowDuration: z.slowDuration,
    roots: z.roots,
    curseBonus: z.curseBonus,
    curseStyle: z.curseStyle,
    castSlow: z.castSlow, // item 9
    airborne: z.airborne, // item 8
    allyBuff: z.allyBuff && { ...z.allyBuff, damageOrigin: origin },
    duration: z.duration,
    armTime: arm.armTime,
    armFrom: arm.armFrom,
  });
}

/**
 * Resolve a SYNTHESIZED player ability from its component list. Mirrors the
 * canonical per-kind switch but reads the delivery + effects, so a fusion resolves
 * every payload it carries (a projectile that blooms an ally-buff zone on impact;
 * a cleave that also rallies the band). Reuses the canonical helpers and the flat
 * fields (which recompose keeps in sync) for the parts they already express;
 * components drive only the genuinely-new cross-cutting behaviour (buff targeting,
 * on-impact zones). PURE aside from world mutation.
 */
function resolveComposedAbility(
  world: World,
  p: Player,
  ab: PlayerAbilityDef,
  moveDir: Vec2,
  comp: AbilityComponents,
  chorus: boolean,
): void {
  const d = comp.delivery;
  const effects = comp.effects;
  const color = CLASS_COLORS[p.classId];
  const aimAngle = angleOf(ab.flowAim ?? ab.palmSweepCast?.aim ?? p.aim);
  const zoneEff = effects.find((e) => e.kind === 'zone');
  const healEff = effects.find((e) => e.kind === 'heal');
  const healOnUse = effects.find((e) => e.kind === 'healOnUse');
  const dmg = ab.damage;

  // item 7 — a flight rider lifts its recipients airborne for its window.
  const flightEff = effects.find((e) => e.kind === 'flight');
  const applyFlight = (target: Player): void => {
    if (flightEff && flightEff.kind === 'flight') {
      applyBuff(target, makeBuff('flight', 0, flightEff.duration, flightSource(ab.visualStyle)));
      buffCues(world, p, target, { grantsFlight: flightEff.duration, visualStyle: ab.visualStyle });
    }
  };
  // Buff the caster with any self-targeted buffs, and heal the caster on-use.
  const buffSelf = (): void => {
    for (const target of chorus ? nearbySupportAllies(world, p, ab.range ?? 420) : [p]) {
      applyForgeBuffs(target, effects, 'self', 'forgeSelf', world, p, ab);
      applyFlight(target);
    }
  };
  const selfHeal = (): void => {
    if (healOnUse && healOnUse.kind === 'healOnUse') {
      const healed = healPlayer(world, p, p, healOnUse.amount);
      if (healed > 0 && d.kind === 'selfBuff') supportCue(world, p, p, 'heal');
    }
  };
  // Rally: put ally-targeted buffs on EVERY ally in reach (the caster included).
  const buffAllies = (range: number, origin: Vec2 = p.pos): void => {
    const rallies = effects.some((e) => e.kind === 'buff' && e.target === 'allies');
    if (!rallies && !flightEff) return;
    for (const a of aliveAllies(world)) {
      if (dist(origin, a.pos) > range) continue;
      applyForgeBuffs(a, effects, 'allies', 'forgeAlly', world, p, ab);
      applyFlight(a);
    }
  };
  const healAlly = (range: number): void => {
    if (!healEff || healEff.kind !== 'heal' || trySongRescue(world, p, ab, range)) return;
    const t = lowestHpAllyInRange(world, p.pos, range, ab.cleanseOnHeal);
    if (t) healSupportAlly(world, p, t, healEff.amount, ab);
  };

  switch (d.kind) {
    case 'meleeCone': {
      if (!commitShadow(world, p, ab, ab.slot, p.pos, ab.flowAim ?? p.aim)) {
        const moving = startPalmSweep(world, p, ab);
        resolveMeleeDelivery(world, p, ab, moving);
      }
      buffSelf();
      buffAllies(FORGE_RALLY_RANGE);
      break;
    }

    case 'pbaoe': {
      if (ab.infernalClaim) {
        resolveInfernalClaim(world, p, ab);
        break;
      }
      const origin = ancestralOrigin(world, p, ab),
        sweeping = startPalmSweep(world, p, ab);
      if (
        !launchGuidedBurst(world, p, ab, ab.guidanceOrigin ?? origin) &&
        !commitShadow(world, p, ab, ab.slot, origin, p.aim)
      )
        resolveBurstAt(world, p, ab, origin, sweeping ? p.glide!.palmSweep!.hitIds : undefined);
      if (ab.rebukeDuration) armRebuke(p, ab);
      buffSelf();
      buffAllies(FORGE_RALLY_RANGE, origin);
      break;
    }

    case 'projectile': {
      const count = ab.projCount ?? 1;
      const spread = ((ab.spreadDeg ?? 0) * Math.PI) / 180;
      const speed = ab.projSpeed ?? 600;
      const impactRadius = ab.impactRadius ?? 0;
      const kind: ProjectileKind =
        impactRadius > 0 || zoneEff ? 'fireball' : projectileKindFor(p, 'a1');
      const maxRange = ab.maxRange ?? PROJECTILE_MAX_RANGE;
      const onImpact =
        zoneEff && zoneEff.kind === 'zone'
          ? zoneToImpact(zoneEff.zone, damageOrigin(p, ab), ab.fieldTransplantCast)
          : undefined;
      const salvo = meteorSalvo(ab);
      const focus = unboundAim(p, ab, count);
      const lanes = volleyLaneSpacing(ab);
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) - 0.5 : 0;
        const a = aimAngle + (salvo || focus || lanes ? 0 : t * spread);
        spawnPlayerProjectile(world, p, kind, fromAngle(a), {
          speed,
          salvo,
          lateral: (i - (count - 1) / 2) * (salvo || focus ? METEOR_LANE_SPACING : lanes),
          focus,
          returningSource: ab,
          companionCommand: ab.companionCommand,
          castAim: ab.flowAim ?? ab.palmSweepCast?.aim,
          damage: dmg,
          // A shot that carries a zone needs a positive impact radius so it
          // detonates (and blooms the zone) rather than passing through.
          impactRadius: onImpact ? Math.max(impactRadius, onImpact.radius) : impactRadius,
          maxRange,
          slowMult: ab.slowMult,
          slowDuration: ab.slowDuration,
          freeze: ab.freeze,
          stun: ab.stun,
          castSlow: ab.castSlow, // item 9
          castSlowDuration: ab.castSlowDuration,
          critChanceBonus: ab.critChanceBonus, // item 13
          controlDamageBonus: ab.controlDamageBonus,
          cursePayoff: ab.cursePayoff,
          consumesPrecision: ab.consumesPrecision,
          preparedRefund: ab.preparedRefund,
          refundCast: ab.refundCast,
          precisionOnHit: ab.precisionOnHit,
          preparedInvulnOnHit: ab.preparedInvulnOnHit,
          echoFraction: ab.echoFraction,
          markOnPreparedHit: ab.markOnPreparedHit,
          pilotCast: ab.pilotCast,
          maneuverCast: ab.maneuverCast,
          thoughtBreakCast: ab.thoughtBreakCast,
          forethoughtHit: ab.forethoughtHit,
          whisperCast: ab.whisperCast,
          mark:
            ab.markOnPreparedHit && ab.pilotCast
              ? { bonus: ab.markOnPreparedHit, cast: ab.pilotCast }
              : undefined,
          pierce: ab.pierce,
          critMultBonus: ab.critMultBonus,
          lifesteal: ab.lifestealFrac,
          onImpact,
        });
      }
      buffSelf();
      break;
    }

    case 'groundZone': {
      prepareSpellSurge(p, ab);
      if (zoneEff && zoneEff.kind === 'zone')
        spawnComposedZone(
          world,
          p,
          zoneEff.zone,
          ab.range ?? 500,
          damageOrigin(p, ab),
          ab.whisperCast,
          ab.flowAim ?? ab.palmSweepCast?.aim ?? p.aim,
          ab.fieldTransplantCast,
          reserveFont(world, p, ab),
          reserveRefuge(world, p, ab),
          ab.visualStyle === 'shadowCloud'
            ? { creeping: !!zoneEff.zone.zoneFollow, flow: !!ab.flowUsed }
            : undefined,
          ab.visualStyle === 'rogueVial'
            ? zoneEff.zone.zonePoison && !zoneEff.zone.zonePoison.onExit
              ? 'grand'
              : 'base'
            : undefined,
          rogueFieldArt(ab.visualStyle, ab.range ?? 500, zoneEff.zone.allyBuff?.moveMult),
          terrorField(ab, zoneEff.zone.zoneFollow),
        );
      buffSelf();
      break;
    }

    case 'dash':
    case 'blink': {
      // item 2: a composed teleport stays instant and passes THROUGH cover; a composed
      // dash glides and stops at cover, its landing slam firing on touchdown (via the
      // stored ab in stepPlayerGlide). A root locks either. The self-buff + component
      // heal fire on use, exactly as before.
      if (d.kind === 'blink') {
        const from = { ...p.pos };
        const target = blinkArrival(world, p, ab);
        if (ab.swap) dimensionDoor(world, p, target, ab.radius ?? 220, ab.sharedDoor);
        else p.pos = clampToArena(world, target, p.radius);
        dispelArrivalField(world, p, ab, from);
        armPhaseOrigin(world, p, ab, from);
        if (ab.phaseShift) applyBuff(p, makeBuff('invuln', 0, ab.phaseShift, 'phaseShift'));
        else if (ab.iframes) applyBuff(p, makeBuff('invuln', 0, ab.iframes, 'dash'));
        prepareSpellSurge(p, ab);
        prepareMartialFlow(p, ab);
        preparePrecision(world, p, ab);
        spendSecret(world, p, ab.whisperCast!, from);
        world.events.push({
          t: 'blink',
          id: p.id,
          from,
          to: { ...p.pos },
          ...(ab.visualStyle === 'entropicWard' && { presentation: 'entropy' as const }),
          ...(ab.visualStyle === 'shadowStep' && { presentation: 'shadow' as const }),
          ...(ab.visualStyle === 'rogueShadowstep' && {
            presentation: ab.healOnUse ? ('rogueDeath' as const) : ('rogueShadow' as const),
          }),
          ...(ab.visualStyle === 'sorcererPhase' && {
            presentation: 'phase' as const,
            phased: !!ab.phaseShift,
          }),
          ...(p.classId === 'mage' &&
            ab.visualStyle !== 'sorcererPhase' &&
            ab.visualStyle !== 'shadowStep' &&
            ab.visualStyle !== 'rogueShadowstep' &&
            ab.visualStyle !== 'entropicWard' && {
              presentation:
                ab.swap && (from.x !== p.pos.x || from.y !== p.pos.y)
                  ? ('door' as const)
                  : ('mage' as const),
              warded: !!ab.steadfastDuration && p.charUpgradeIds?.includes('mg_gk_a3_b'),
            }),
        });
        armWhisperRefrain(world, p, ab, ab.slot, from);
      } else {
        let dir = moveDir;
        if (dir.x === 0 && dir.y === 0) dir = ab.flowAim ?? p.aim;
        startGlide(world, p, ab, dir, false); // composed heal handled by selfHeal()
      }
      buffSelf();
      selfHeal();
      break;
    }

    case 'selfBuff': {
      armMartialUtility(p, ab);
      prepareSpellSurge(p, ab);
      prepareMartialFlow(p, ab);
      buffSelf();
      selfHeal();
      break;
    }

    case 'buffAlly': {
      const range = ab.range ?? 400;
      buffAllies(range);
      healAlly(range);
      break;
    }

    case 'heal': {
      const range = ab.range ?? 400;
      healAlly(range);
      break;
    }

    case 'taunt': {
      emitSkillArea(world, p.id, color, {
        kind: 'circle',
        style: ab.visualStyle === 'knightTaunt' ? 'knightTaunt' : undefined,
        origin: { ...p.pos },
        angle: 0,
        range: 0,
        radius: 150,
        halfAngle: 0,
      });
      forceTopThreat(world.players, p.id);
      world.tauntTargetId = p.id;
      world.tauntTimer = ab.buffDuration ?? 4;
      buffSelf();
      selfHeal();
      break;
    }
  }
}

/** One-use retaliation. Payload lives in host buffs; peers receive its ordinary badge. */
function armRebuke(p: Player, ab: PlayerAbilityDef): void {
  const buff = makeBuff('rebuke', ab.damage * 0.4, ab.rebukeDuration!, 'hellishRebuke');
  buff.retaliation = {
    radius: ab.radius ?? 150,
    lifesteal: ab.lifestealFrac ?? 0,
    curseBonus: ab.rebukeCurseBonus,
    direct: ab.rebukeDirect,
    bard: ab.visualStyle === 'bardShatter' || undefined,
    sculpted: ab.visualStyle === 'mageSculpt' || undefined,
    molten: ab.visualStyle === 'draconicScales' || undefined,
    infernal:
      ab.visualStyle === 'infernalCataclysm'
        ? 'infernalRetort'
        : ab.visualStyle === 'hellishRebuke'
          ? 'hellishRetort'
          : undefined,
    invuln: ab.rebukeInvuln,
  };
  applyBuff(p, buff);
}

function rogueContact(world: World, target: Boss | Add, angle: number, amplified: boolean): void {
  emitSkillArea(world, target.id, amplified ? 0xffbba2 : 0xffe9d6, {
    kind: 'circle',
    style: 'rogueContact',
    origin: { ...target.pos },
    radius: target.radius,
    range: 0,
    halfAngle: 0,
    angle,
    amplified,
  });
}

function bardDiscordContact(
  world: World,
  target: Boss | Add,
  center: Vec2,
  before: number,
  priorShove: (Boss | Add)['shove'],
  priorPos: Vec2,
  ab: PlayerAbilityDef,
): void {
  const pulled = !!ab.pull && (target.shove !== priorShove || target.pos !== priorPos);
  if (!pulled && target.hp >= before) return;
  const direction = pulled ? sub(center, priorPos) : sub(priorPos, center);
  emitSkillArea(world, target.id, 0xe8b0ff, {
    kind: 'circle',
    style: pulled ? 'bardPullContact' : 'bardDiscordContact',
    origin: { ...priorPos },
    angle: angleOf(direction),
    radius: target.radius,
    range: 0,
    halfAngle: 0,
  });
}

/** Heal the caster for a fraction of the damage a lifesteal ability dealt. */
function lifesteal(world: World, p: Player, ab: PlayerAbilityDef, dealt: number): void {
  if (ab.lifestealFrac && dealt > 0) {
    const bard = ab.visualStyle === 'bardWhispers';
    const healed = healPlayer(world, p, p, dealt * ab.lifestealFrac, bard);
    if (healed > 0 && bard)
      emitSkillArea(world, p.id, 0xffc1dd, {
        kind: 'circle',
        style: 'bardLeech',
        origin: { ...p.pos },
        radius: p.radius,
        angle: angleOf(p.aim),
        range: 0,
        halfAngle: 0,
      });
    if (healed > 0 && ab.visualStyle === 'shadowStrike') monkSubclassCue(world, p, 'shadowLeech');
    if (healed > 0 && (ab.visualStyle === 'rogueBackstab' || ab.visualStyle === 'rogueAssassinate'))
      monkSubclassCue(world, p, 'rogueLeech');
  }
}

function terrorField(ab: PlayerAbilityDef, follow: number | undefined): GroundZone['bardField'] {
  return ab.visualStyle === 'bardTerror' ? (follow ? 'pursuingDread' : 'terror') : undefined;
}

/** Resolve a `groundZone` ability into a spawned zone (centered or ground-targeted). */
function resolveGroundZone(world: World, p: Player, ab: PlayerAbilityDef): void {
  const healPerTick = ab.zoneTickHeal ?? 0;
  const dmgPerTick = ab.zoneTickDamage ?? 0;
  const slowMult = ab.slowMult ?? 1;
  const slowDuration = ab.slowDuration ?? 0;
  const kind: ZoneKind = ab.zoneKind ?? (healPerTick > 0 ? 'sanctuary' : 'rainOfArrows');
  const centered = kind === 'sanctuary' || kind === 'consecration';
  const radius = ab.radius ?? 130;
  const pos = centered
    ? { ...p.pos }
    : clampToArena(
        world,
        vadd(p.pos, vscale(ab.flowAim ?? ab.palmSweepCast?.aim ?? p.aim, ab.range ?? 500)),
        radius,
      );
  // item 12 — a ranged (non-centered) cast telegraphs: an indicator flies from the
  // caster to `pos` while the zone arms, so players read where it will land.
  const arm = centered ? { armTime: 0, armFrom: p.pos } : zoneArm(p.pos, pos);
  if (ab.visualStyle === 'rangerStand') arm.armTime = 0.38;
  spawnZone(world, {
    natureArt: ab.natureArt,
    bardField: terrorField(ab, ab.zoneFollow),
    ...(ab.visualStyle === 'shadowCloud' && {
      shadowCloud: { creeping: !!ab.zoneFollow, flow: !!ab.flowUsed },
    }),
    wildWard: ab.visualStyle === 'wildWard' || undefined,
    rogueVial:
      ab.visualStyle === 'rogueVial'
        ? ab.zonePoison && !ab.zonePoison.onExit
          ? 'grand'
          : 'base'
        : undefined,
    rogueField: rogueFieldArt(ab.visualStyle, ab.range ?? 500, ab.zoneAllyMoveMult),
    mageBind: ab.bindCage,
    prison: ab.prison,
    kind,
    pos,
    radius,
    side: 'player',
    ownerId: p.id,
    damagePerTick: dmgPerTick,
    fieldTransplantCast: ab.fieldTransplantCast,
    revivalFont: reserveFont(world, p, ab),
    refuge: reserveRefuge(world, p, ab),
    whisperCast: ab.whisperCast,
    zonePoison: ab.zonePoison,
    zoneFollow: ab.zoneFollow,
    healPerTick,
    overflowShield: ab.overflowShield,
    slowMult,
    slowDuration,
    roots: ab.roots, // item 9: carry the true-root flag onto the spawned zone
    curseBonus: ab.curseBonus,
    curseStyle: ab.curseStyle,
    castSlow: ab.castSlow, // item 9: carry the wind-up-slow factor onto the zone
    airborne: ab.airborne, // item 8: carry the airborne-reach flag onto the zone
    allyBuff:
      ab.zoneAllyDefMult || ab.zoneAllyMoveMult
        ? { defMult: ab.zoneAllyDefMult, moveMult: ab.zoneAllyMoveMult, duration: 0.75 }
        : undefined,
    duration: ab.zoneDuration ?? 4,
    armTime: arm.armTime,
    armFrom: arm.armFrom,
  });
}

function projectileKindFor(p: Player, slot: ExtSlot): ProjectileKind {
  if (p.classId === 'mage') return slot === 'a1' ? 'fireball' : 'arcaneBolt';
  // item 67: cleric is the only projectile-firing owner of Smite; the paladin kit
  // (and both its subclasses) has no projectile, so the old paladin branch was dead.
  if (p.classId === 'cleric') return 'smite';
  // item 58: the expansion casters' bolts each get their own visual instead of
  // funnelling into the Ranger's green arrow.
  if (p.classId === 'warlock') return 'eldritch';
  if (p.classId === 'sorcerer') return 'chaos';
  if (p.classId === 'bard') return 'sonic';
  if (p.classId === 'druid') return 'thorn';
  // ranger / barbarian / rogue (and any unlisted class) keep the plain arrow.
  return 'arrow';
}

function meteorSalvo(ab: PlayerAbilityDef): Projectile['meteorSalvo'] {
  return ab.meteorSalvoCount ? { control: new Map(), freeze: new Set() } : undefined;
}

function unboundAim(p: Player, ab: PlayerAbilityDef, count: number): Vec2 | undefined {
  if (!ab.unboundFocus || count < 2 || !heldSpellSurge(p)) return undefined;
  const range = Math.max(125, Math.min(720, p.aimPoint ? dist(p.pos, p.aimPoint) : 340));
  return vadd(p.pos, vscale(ab.flowAim ?? p.aim, range));
}

interface SpawnProjOpts {
  focus?: Vec2;
  salvo?: Projectile['meteorSalvo'];
  lateral?: number;
  companionCommand?: import('../core/types').CompanionCommandCast;
  returningSource?: PlayerAbilityDef;
  castAim?: Vec2;
  speed: number;
  damage: number;
  impactRadius: number;
  maxRange: number;
  slowMult?: number;
  slowDuration?: number;
  freeze?: number;
  stun?: number;
  /** item 9 — wind-up-slow factor (≥ 1) applied on hit (a forged cursed bolt). */
  castSlow?: number;
  castSlowDuration?: number;
  /** item 13 — this shot's crit lean, added to the owner's base crit on hit. */
  critChanceBonus?: number;
  critMultBonus?: number;
  controlDamageBonus?: number;
  cursePayoff?: number;
  consumesPrecision?: boolean;
  preparedRefund?: number;
  refundCast?: { spent: boolean };
  precisionOnHit?: number;
  preparedInvulnOnHit?: number;
  echoFraction?: number;
  markOnPreparedHit?: number;
  pilotCast?: { spent: boolean };
  maneuverCast?: import('../core/types').ManeuverCast;
  thoughtBreakCast?: import('../core/types').ThoughtBreakCast;
  forethoughtHit?: PlayerAbilityDef['forethoughtHit'];
  whisperCast?: import('../core/types').WhisperCast;
  mark?: { bonus: number; cast: { spent: boolean } };
  pierce?: number;
  /** Fraction of dealt damage healed back to the owner (Vampiric shots). */
  lifesteal?: number;
  /** Chaos Forge — on-impact payload (spawn a zone / ally-buff area on landing). */
  onImpact?: ProjectileImpact;
}

function usesArcaneBarrage(p: Player, ab: PlayerAbilityDef): boolean {
  return (ab.projCount ?? 1) > 1 && !!p.charUpgradeIds?.includes('mg_gk_basic_a');
}

function volleyLaneSpacing(ab: PlayerAbilityDef): number {
  if (ab.visualStyle !== 'hunterVolley') return 0;
  return (ab.spreadDeg ?? 40) < 20 ? 12 : 25;
}

function spawnPlayerProjectile(
  world: World,
  p: Player,
  kind: ProjectileKind,
  dir: Vec2,
  o: SpawnProjOpts,
): void {
  const start = o.returningSource?.guidanceOrigin ?? p.pos;
  const muzzle = vadd(start, vscale(dir, p.radius + 4));
  let origin = muzzle;
  if (o.lateral) {
    const offset = vadd(muzzle, { x: -dir.y * o.lateral, y: dir.x * o.lateral });
    const cover = firstObstacleStop(world, start, offset, 10, false);
    origin = cover ? muzzle : offset;
  }
  if (o.focus) dir = normalize(sub(o.focus, origin));
  const earth = o.returningSource?.druidDelivery === 'earth' && o.impactRadius > 0;
  const proj: Projectile = {
    meteorSalvo: o.salvo,
    unboundThread: !!o.focus || undefined,
    ...(earth
      ? { presentation: 'druidEarth' as const }
      : kind !== 'fireball' && o.returningSource?.basicPresentation === 'arcaneBolt'
        ? {
            presentation: usesArcaneBarrage(p, o.returningSource)
              ? ('arcaneBarrage' as const)
              : ('arcaneBolt' as const),
          }
        : kind === 'arrow' &&
            o.returningSource?.slot === 'basic' &&
            (o.pierce ?? 0) >= 3 &&
            p.classId === 'ranger' &&
            p.charUpgradeIds?.includes('rg_gk_basic_b')
          ? { presentation: 'railshot' as const }
          : {}),
    ...(o.returningSource?.visualStyle === 'soulRendingInsult' &&
      o.pierce && { presentation: 'soulRendingInsult' as const }),
    ...(o.returningSource?.visualStyle === 'brambleSpear' && {
      presentation: 'brambleSpear' as const,
    }),
    ...((o.returningSource?.visualStyle === 'eldritchBlast' ||
      o.returningSource?.visualStyle === 'fiendPactBolt') && {
      presentation: o.returningSource.visualStyle,
    }),
    ...(o.returningSource?.visualStyle === 'sorcererMeteor' && {
      presentation: 'sorcererMeteor' as const,
    }),
    ...(o.returningSource?.visualStyle === 'chaosLance' && {
      presentation: 'chaosLance' as const,
    }),
    ...(o.returningSource?.visualStyle === 'chaosSurge' && {
      presentation:
        (o.returningSource.spreadDeg ?? 60) <= 14
          ? ('focusedChaos' as const)
          : ('chaosSurge' as const),
    }),
    ...(o.returningSource?.visualStyle === 'chromaticBolt' && {
      presentation:
        o.castSlow && o.castSlow >= 1.4
          ? ('chromaticHindrance' as const)
          : ('chromaticBolt' as const),
    }),
    ...(o.returningSource?.visualStyle === 'battleVolley' && {
      presentation: o.pierce ? ('pinningBlade' as const) : ('battleBlade' as const),
    }),
    ...(o.returningSource?.visualStyle === 'quarryArrow' && {
      presentation: o.impactRadius > 0 ? ('shatteringQuarry' as const) : ('quarryArrow' as const),
    }),
    ...(o.returningSource?.visualStyle === 'shadowDart' && {
      presentation: o.impactRadius > 0 ? ('splinteringDart' as const) : ('shadowDart' as const),
    }),
    ...(o.returningSource?.visualStyle === 'rogueDeadlyThrow' && {
      presentation: o.pierce ? ('rogueSeekingBlade' as const) : ('rogueDeadlyThrow' as const),
    }),
    ...(o.returningSource?.visualStyle === 'rogueMageHand' && {
      presentation: o.pierce ? ('rogueThreadingBolt' as const) : ('rogueMageHand' as const),
    }),
    ...(o.returningSource?.visualStyle === 'lightGuiding' && {
      presentation: (o.pierce ?? 0) >= 2 ? ('lightLance' as const) : ('lightGuiding' as const),
    }),
    ...(o.returningSource?.visualStyle === 'lightDawnSmite' && {
      presentation: 'lightDawnSmite' as const,
    }),
    ...(o.returningSource?.visualStyle === 'clericJudgment' && {
      presentation: 'clericJudgment' as const,
    }),
    ...(o.returningSource?.visualStyle === 'hunterVolley' && {
      presentation:
        (o.returningSource.spreadDeg ?? 40) < 20
          ? ('concentratedVolley' as const)
          : ('hunterVolley' as const),
    }),
    ...(o.returningSource?.visualStyle === 'bardPsychicBlade' && {
      presentation: o.impactRadius
        ? ('bardShatteringSecret' as const)
        : ('bardPsychicBlade' as const),
    }),
    ...(o.returningSource?.visualStyle === 'mindBlast' && {
      presentation: (o.pierce ?? 0) > 0 ? ('rendingThought' as const) : ('mindBlast' as const),
    }),
    ...(o.returningSource?.visualStyle === 'hurlFlame' && {
      presentation: o.impactRadius > 0 ? ('hellfireMeteor' as const) : ('hurlFlame' as const),
    }),
    impactStyle:
      o.returningSource?.visualStyle === 'bardPsychicBlade'
        ? 'bardSecretBreak'
        : o.returningSource?.visualStyle === 'shadowDart'
          ? 'shadowSplinters'
          : earth
            ? 'druidEarth'
            : o.returningSource?.visualStyle === 'fireball'
              ? p.charUpgradeIds?.includes('mg_gk_a1_a') && o.castSlow
                ? 'mageSupernova'
                : 'fireball'
              : o.returningSource?.visualStyle === 'sorcererMeteor'
                ? o.stun || o.freeze
                  ? 'sorcererExtinction'
                  : 'sorcererMeteor'
                : o.returningSource?.visualStyle === 'hurlFlame'
                  ? 'hellfireMeteor'
                  : o.returningSource?.visualStyle === 'quarryArrow'
                    ? 'quarryShatter'
                    : undefined,
    guidance: o.returningSource?.guidanceCast,
    id: world.allocId(),
    kind,
    pos: origin,
    vel: vscale(dir, o.speed),
    ownerId: p.id,
    side: 'player',
    spreadOffset:
      Math.atan2(dir.y, dir.x) - Math.atan2((o.castAim ?? p.aim).y, (o.castAim ?? p.aim).x),
    damage: o.damage,
    impactRadius: o.impactRadius,
    hitRadius: o.impactRadius > 0 ? 10 : 8,
    lifetime: 3,
    rangeLeft: o.maxRange,
    slowMult: o.slowMult,
    slowDuration: o.slowDuration,
    freeze: o.freeze,
    stun: o.stun,
    castSlow: o.castSlow, // item 9
    castSlowDuration: o.castSlowDuration,
    critChanceBonus: o.critChanceBonus, // item 13
    controlDamageBonus: o.controlDamageBonus,
    cursePayoff: o.cursePayoff,
    consumesPrecision: o.consumesPrecision,
    preparedRefund: o.preparedRefund,
    refundCast: o.refundCast,
    precisionOnHit: o.precisionOnHit,
    preparedInvulnOnHit: o.preparedInvulnOnHit,
    echoFraction: o.echoFraction,
    markOnPreparedHit: o.markOnPreparedHit,
    pilotCast: o.pilotCast,
    maneuverCast: o.maneuverCast,
    companionCommand: o.companionCommand,
    thoughtBreakCast: o.thoughtBreakCast,
    forethoughtHit: o.forethoughtHit,
    whisperCast: o.whisperCast,
    mark: o.mark,
    // Do not repeat an explosive/zone payload on several bodies.
    pierceLeft: o.pierce && o.impactRadius <= 0 && !o.onImpact ? o.pierce : undefined,
    hitIds: o.pierce && o.impactRadius <= 0 && !o.onImpact ? [] : undefined,
    critMultBonus: o.critMultBonus,
    lifesteal: o.lifesteal,
    onImpact: o.onImpact,
  };
  if (o.returningSource?.lightningWidth) {
    proj.hitRadius = o.returningSource.lightningWidth;
    world.resolveLightning(proj, dir);
    return;
  }
  if (o.returningSource) armReturningShot(p, proj, o.returningSource);
  world.projectiles.push(proj);
  world.events.push({ t: 'projectile', kind, pos: { ...origin } });
}

function applySlow(
  entity: { buffs: import('../core/types').Buff[] },
  mult: number,
  duration: number,
): void {
  applyBuff(entity, makeBuff('moveSpeed', mult, duration, 'slow'));
}

/** Push a one-shot `skillArea` event so the renderer can flash an ability's
 * effect region (cone / circle / line). Cosmetic — purely for readability. */
function emitSkillArea(world: World, sourceId: number, color: number, area: SkillArea): void {
  world.events.push({ t: 'skillArea', sourceId, side: 'player', color, area });
}

export interface SpawnZoneOpts {
  affixHazard?: GroundZone['affixHazard'];
  contour?: Vec2[];
  healingRift?: true;
  shadowCloud?: GroundZone['shadowCloud'];
  rogueVial?: GroundZone['rogueVial'];
  rogueField?: GroundZone['rogueField'];
  natureArt?: import('../core/types').NatureFieldArt;
  wildWard?: boolean;
  prison?: boolean;
  mageBind?: boolean;
  rally?: GroundZone['rally'];
  bardField?: GroundZone['bardField'];
  refuge?: import('../core/types').RefugeSource;
  revivalFont?: import('../core/types').FontSource;
  fieldTransplantCast?: import('../core/types').FieldTransplantCast;
  whisperCast?: import('../core/types').WhisperCast;
  zonePoison?: PlayerAbilityDef['zonePoison'];
  zoneFollow?: number;
  kind: GroundZone['kind'];
  pos: Vec2;
  radius: number;
  recovery?: boolean;
  side: GroundZone['side'];
  ownerId: number;
  damagePerTick: number;
  healPerTick: number;
  overflowShield?: boolean;
  slowMult?: number;
  slowDuration?: number;
  /** item 9 — a true-root zone (immobilises enemies inside). See GroundZone.roots. */
  roots?: boolean;
  /** Seconds of silence re-applied per tick to opposing creatures inside (a
   * standable antimagic pool). Absent = a plain hazard. See GroundZone.silence. */
  silence?: number;
  /** item 9 — wind-up-time factor (≥ 1) re-applied per tick to opposing creatures
   * inside (Hex / Poison Vial). Absent / ≤ 1 = no cast-slow. See GroundZone.castSlow. */
  castSlow?: number;
  /** Extra owner-only damage on enemies marked by the zone. */
  curseBonus?: number;
  curseStyle?: CurseStyle;
  /** item 8 — the zone reaches airborne targets too (Rain of Arrows / Otiluke Bind).
   * Absent = a ground effect flyers hover over (default per kind). See GroundZone.airborne. */
  airborne?: boolean;
  /** Chaos Forge — a buff this zone refreshes on allies inside (player-side). */
  allyBuff?: import('../core/types').ZoneAllyBuff;
  duration: number;
  /** item 12 — seconds the zone ARMS (inert, telegraphed) before it activates, with
   * `armFrom` the travel origin of the indicator. Absent = a live-on-cast zone. */
  armTime?: number;
  armFrom?: Vec2;
  /** Themed tint override (affix/corruption hazards); falls back to the palette. */
  color?: number;
}

/** Spawn a ground zone. Exported so the World can place affix/corruption hazards
 * (volatile/molten pools, vent eruptions, a healing rift) without duplicating the
 * GroundZone construction. */
export function spawnZone(world: World, o: SpawnZoneOpts): void {
  const zone: GroundZone = {
    affixHazard: o.affixHazard,
    contour: o.contour,
    healingRift: o.healingRift,
    shadowCloud: o.shadowCloud,
    rogueVial: o.rogueVial,
    rogueField: o.rogueField,
    natureArt: o.natureArt ?? (o.recovery ? 'grove' : undefined),
    wildWard: o.wildWard,
    mageBind: o.mageBind,
    prison: o.prison,
    revivalFont: o.revivalFont,
    refuge: o.refuge,
    rally: o.rally,
    bardField: o.bardField,
    id: world.allocId(),
    whisperCast: o.whisperCast,
    recovery: o.recovery,
    kind: o.kind,
    pos: o.pos,
    radius: o.radius,
    side: o.side,
    ownerId: o.ownerId,
    damagePerTick: o.damagePerTick,
    zonePoison: o.side === 'player' ? o.zonePoison : undefined,
    zoneFollow: o.side === 'player' ? o.zoneFollow : undefined,
    healPerTick: o.healPerTick,
    overflowShield: o.overflowShield,
    slowMult: o.slowMult ?? 1,
    slowDuration: o.slowDuration ?? 0,
    roots: o.roots, // item 9
    silence: o.silence,
    curseBonus: o.side === 'player' ? o.curseBonus : undefined,
    curseStyle: o.side === 'player' ? o.curseStyle : undefined,
    castSlow: o.castSlow, // item 9 — wind-up slow refreshed on enemies inside
    airborne: o.airborne, // item 8 — reaches flyers too
    allyBuff: o.allyBuff, // Chaos Forge — buff refreshed on allies inside
    duration: o.duration,
    remaining: o.duration,
    tickAccum: 0,
    // item 12 — a ranged cast arms (inert + telegraphed) before it bites.
    armRemaining: o.armTime && o.armTime > 0 ? o.armTime : undefined,
    armTotal: o.armTime && o.armTime > 0 ? o.armTime : undefined,
    armFrom: o.armTime && o.armTime > 0 && o.armFrom ? { ...o.armFrom } : undefined,
    color: o.color,
  };
  const owner = o.side === 'player' && world.players.find((p) => p.id === o.ownerId);
  if (
    !o.rally &&
    owner &&
    owner.state === 'alive' &&
    owner.hp > 0 &&
    owner.subclassPassiveId === 'land_paths'
  ) {
    zone.naturePaths = true;
    zone.castSlow = Math.max(zone.castSlow ?? 1, 1.25);
    zone.allyBuff = {
      ...zone.allyBuff,
      moveMult: Math.max(zone.allyBuff?.moveMult ?? 1, 1.2),
      duration: Math.max(zone.allyBuff?.duration ?? 0, 0.8),
    };
  }
  world.groundZones.push(zone);
  registerRefuge(world, zone);
  registerTransplant(world, zone, o.fieldTransplantCast);
}

/**
 * item 12 — the arming window + travel origin for a ranged AoE cast from `from` to
 * `to`: the indicator flies at ZONE_ARM_MARKER_SPEED, so a far cast telegraphs
 * longer (clamped). Returns 0 arm for a centered / on-the-spot cast (no travel).
 */
export function zoneArm(from: Vec2, to: Vec2): { armTime: number; armFrom: Vec2 } {
  const d = dist(from, to);
  if (d < 1) return { armTime: 0, armFrom: { ...from } };
  const t = Math.min(ZONE_ARM_MAX, Math.max(ZONE_ARM_MIN, d / ZONE_ARM_MARKER_SPEED));
  return { armTime: t, armFrom: { ...from } };
}

// ---------------------------------------------------------------------------
// Boss ability resolution
// ---------------------------------------------------------------------------

/**
 * The shared movement-impulse primitive (item 2/28): shove `target` `distance`
 * world-units along `dir`, wrapped around the torus. A degenerate direction falls
 * back to +x so an impulse is never a no-op. Knockbacks (push away) and pulls (drag
 * toward) both build on this; terrain surges and boss grabs reuse it.
 *
 * A push/pull travels over a few ticks as an AUTHORITATIVE slide (item 2) rather than
 * an instant `pos` write: it records a `Shove` velocity the sim advances each tick
 * (world.stepShoves), landing at the same endpoint the instant write used to. Because
 * `pos` moves incrementally, the slide replicates + interpolates to peers for free —
 * heroes, bosses and adds all travel identically. A sub-SHOVE_MIN nudge is too small
 * to be worth animating, so it snaps instantly. Stacked shoves fold together so a
 * double-hit never drops displacement (magnitude preserved).
 */
export function applyImpulse(
  world: World,
  target: { pos: Vec2; shove?: Shove | null; buffs?: import('../core/types').Buff[] },
  dir: Vec2,
  distance: number,
): void {
  if (isSteadfast(target)) return;
  const n = normalize(dir);
  const d = n.x === 0 && n.y === 0 ? { x: 1, y: 0 } : n;
  if (distance < SHOVE_MIN) {
    // Too small to read as travel — snap it (imperceptible), clearing any slide.
    target.pos = clampToArena(world, vadd(target.pos, vscale(d, distance)));
    target.shove = null;
    return;
  }
  // Total remaining displacement from the CURRENT pos = this shove + whatever travel
  // an in-flight shove had left, so overlapping shoves accumulate instead of clobber.
  const prev = target.shove;
  let dx = d.x * distance;
  let dy = d.y * distance;
  if (prev) {
    dx += prev.vx * prev.remaining;
    dy += prev.vy * prev.remaining;
  }
  const mag = Math.hypot(dx, dy);
  const duration = clamp(mag / SHOVE_SPEED, SHOVE_MIN_TIME, SHOVE_MAX_TIME);
  target.shove = { vx: dx / duration, vy: dy / duration, remaining: duration };
}

/**
 * Advance an entity's in-progress forced-move slide by one tick (item 2): move the
 * authoritative `pos` along the stored velocity (wrapped around the torus) and clear
 * the shove on touchdown. Host-authoritative + deterministic; peers interpolate the
 * intermediate positions for free. Shared by players, bosses and adds.
 */
export function stepShove(
  world: World,
  target: { pos: Vec2; shove?: Shove | null; buffs?: import('../core/types').Buff[] },
  dt: number,
): void {
  const s = target.shove;
  if (!s) return;
  const t = Math.min(dt, s.remaining);
  const to = { x: target.pos.x + s.vx * t, y: target.pos.y + s.vy * t };
  const hostile = [...world.aliveBosses(), ...world.adds.filter(hostileAdd)].find(
    (e) => e === target,
  );
  const clipped = hostile && clipBulwarkStep(world, hostile, to);
  target.pos = clampToArena(world, clipped ? clipped.pos : to);
  if (clipped?.stopped) {
    target.shove = null;
    return;
  }
  s.remaining -= t;
  if (s.remaining <= 1e-6) target.shove = null;
}

/**
 * Drag `target` toward `center` by up to `distance`, never overshooting the
 * centre (a pull can't fling you out the far side). Torus-aware. Returns the
 * distance actually moved, so callers can tell how deep the drag went.
 */
export function pullToward(
  world: World,
  target: { pos: Vec2 },
  center: Vec2,
  distance: number,
): number {
  const delta = sub(center, target.pos); // shortest torus vector to the centre
  const d = Math.hypot(delta.x, delta.y);
  if (d < 1e-3) return 0;
  const move = Math.min(distance, d);
  applyImpulse(world, target, delta, move);
  return move;
}

/** Push a player away from `center` by `distance`, wrapped around the arena. */
function knockback(world: World, p: Player, center: Vec2, distance: number): void {
  applyImpulse(world, p, sub(p.pos, center), distance);
}

/**
 * Apply a boss strike's on-hit riders to a player: a frost SLOW, a caster
 * SILENCE (item 28 — a silenced hero can use only their basic attack) and/or a
 * signature PULL that drags the hero toward the boss (the Kraken's tentacle grab
 * from the deep). `pull` and `knockback` are mutually exclusive per ability.
 */
function bossHitRider(world: World, boss: Boss, p: Player, ab: BossAbilityDef): void {
  if (ab.slowMult && ab.slowMult < 1) {
    applyBuff(p, makeBuff('moveSpeed', ab.slowMult, ab.slowDuration ?? 2, 'bossSlow'));
  }
  if (ab.silence && ab.silence > 0) {
    applyBuff(p, makeBuff('silence', 0, ab.silence, 'bossSilence'));
  }
  if (ab.pull && ab.pull > 0) {
    pullToward(world, p, boss.pos, ab.pull);
  }
}

/** Charges retain their committed heading/length when their caster is displaced. */
export function bossChargeTarget(boss: Boss, action: BossAction, ab: BossAbilityDef): Vec2 {
  return action.chargeOffset
    ? vadd(boss.pos, action.chargeOffset)
    : (action.targetPos ?? vadd(boss.pos, fromAngle(action.aimAngle, ab.range ?? 600)));
}

/**
 * Resolve a boss ability's effect at execute time. `action` carries the
 * targeting locked at wind-up start (aimAngle / targetPos / targetId).
 *
 * Returns the total damage dealt to players by this resolution, so the World can
 * drive on-hit affix reactions (a `vampiric` boss heals a fraction of it). AoE
 * DoTs (void zones) and channels return 0 here — those tick later.
 */
export function resolveBossAbility(
  world: World,
  boss: Boss,
  ab: BossAbilityDef,
  action: BossAction,
): number {
  // Boss offensive self-buffs (War Cry / Frenzy / Power of Night…) empower its
  // hits; twin bosses swing at a fraction of solo strength (dmgScale).
  const dmg =
    ab.damage *
    world.bossDamageScalar() *
    (boss.dmgScale ?? 1) *
    buffMult(boss, 'damageDealt') *
    prisonDamageFactor(world, boss);
  const alivePlayers = world.players.filter((p) => p.state === 'alive');
  let dealtToPlayers = 0;

  world.events.push({
    t: 'cast',
    ability: ab.name,
    sourceId: boss.id,
    pos: { ...boss.pos },
    side: 'boss',
    silentAnnouncement: ab.windup > 0,
    // item 63: carry the telegraph shape + damage so the FX layer can weigh the
    // cast-shake from data (any heavy expansion windup shakes, no fx.ts edit).
    shape: ab.shape,
    damage: ab.damage,
  });

  switch (ab.shape) {
    case 'cone': {
      const targets = bossPulseTargets(alivePlayers, boss, ab, action);
      const origin =
        ab.id === 'fireBreath'
          ? dragonBreathOrigin(boss.pos, action.aimAngle, boss.radius)
          : boss.pos;
      if (ab.id === 'fireBreath') {
        const range = ab.range!;
        const halfAngle = (ab.halfAngleDeg! * Math.PI) / 180;
        world.events.push({
          t: 'skillArea',
          sourceId: boss.id,
          side: 'boss',
          color: 0xff7a37,
          area: {
            kind: 'cone',
            style: 'dragonBreath',
            radius: 0,
            origin: { ...origin },
            angle: action.aimAngle,
            range,
            halfAngle,
            waveReach: waveConeReach(world, origin, action.aimAngle, range, halfAngle),
          },
        });
      }
      const covered = blockBossPulse(world, origin, targets);
      for (const p of targets) {
        if (!covered.has(p)) {
          dealtToPlayers += damagePlayer(world, p, dmg, origin);
          bossHitRider(world, boss, p, ab);
          if (ab.stun) applyStun(world, p, ab.stun, 'bossStun');
        }
      }
      world.events.push({ t: 'telegraph', pos: { ...boss.pos }, shape: 'cone' });
      break;
    }

    case 'circleAtTarget': {
      const center = action.targetPos ?? { ...boss.pos };
      const radius = ab.radius ?? 110;
      for (const p of alivePlayers) {
        if (pointInCircle(p.pos, center, radius, p.radius)) {
          dealtToPlayers += damagePlayer(world, p, dmg, undefined, center);
          bossHitRider(world, boss, p, ab);
        }
      }
      world.events.push({ t: 'telegraph', pos: center, shape: 'circle' });
      break;
    }

    case 'pbaoe': {
      const targets = bossPulseTargets(alivePlayers, boss, ab, action);
      const covered = blockBossPulse(world, boss.pos, targets);
      for (const p of targets) {
        if (!covered.has(p)) {
          dealtToPlayers += damagePlayer(world, p, dmg, boss.pos);
          if (ab.knockback) knockback(world, p, boss.pos, ab.knockback);
          bossHitRider(world, boss, p, ab);
          if (ab.stun) applyStun(world, p, ab.stun, 'bossStun');
        }
      }
      world.events.push({ t: 'telegraph', pos: { ...boss.pos }, shape: 'circle' });
      break;
    }

    case 'line': {
      // Charge: dash from boss to the locked target position, hitting anyone
      // along the path, then relocate the boss to the target.
      // item 9: a rooted boss can't charge — the whole dash (its path damage AND the
      // relocation) fizzles while the roots hold.
      if (isRooted(boss)) break;
      const from = { ...boss.pos };
      let to = bossChargeTarget(boss, action, ab);
      // item 2: parity with the hero dash — a charge can't tunnel through TALL cover.
      // It stops flush at the first pillar/monolith/crystal along its path (both its
      // path damage and its relocation end there), while still trampling low rubble.
      const chargeStop = firstObstacleStop(world, from, to, boss.radius, true);
      if (chargeStop) to = chargeStop;
      to = clipBoundDestination(world, boss, clipBulwarkStep(world, boss, to).pos);
      const halfWidth = (ab.width ?? 45) + boss.radius * 0.5;
      for (const p of alivePlayers) {
        if (pointInSegment(p.pos, from, to, halfWidth, p.radius)) {
          dealtToPlayers += damagePlayer(world, p, dmg, boss.pos);
          if (ab.knockback) knockback(world, p, from, ab.knockback);
          bossHitRider(world, boss, p, ab);
        }
      }
      boss.pos = clampToArena(world, to, boss.radius);
      boss.shove = null; // The charge landing owns the final position.
      delete boss.maneuverMotion;
      world.events.push({ t: 'telegraph', pos: to, shape: 'line' });
      break;
    }

    case 'projectile': {
      const target =
        action.targetId != null
          ? world.players.find((p) => p.id === action.targetId && p.state === 'alive')
          : null;
      const aimAt =
        action.illusionPos ??
        (target
          ? target.pos
          : (action.targetPos ?? vadd(boss.pos, fromAngle(action.aimAngle, 100))));
      const baseAngle = action.forethought ? action.aimAngle : angleOf(sub(aimAt, boss.pos));
      const speed = ab.projSpeed ?? 420;
      const count = ab.projCount ?? 1;
      const spread = ((ab.spreadDeg ?? 0) * Math.PI) / 180;
      const maxRange = ab.range ?? 900;
      // item 58: every boss bolt used to render as the Lich's purple shadow bolt.
      // Keep the shadowBolt shape/trail but tint it by the firing boss's own colour
      // so, e.g., a Kobold's fire spark and a Kraken's brine bolt read apart in a
      // twin fight. `defOf` resolves the acting boss's def (twins included).
      const projColor = world.defOf(boss).color;
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) - 0.5 : 0;
        const ang = baseAngle + t * spread;
        const dir = fromAngle(ang);
        const origin = vadd(boss.pos, vscale(dir, boss.radius + 6));
        world.projectiles.push({
          id: world.allocId(),
          kind: 'shadowBolt',
          pos: origin,
          vel: vscale(dir, speed),
          ownerId: boss.id,
          side: 'boss',
          damage: dmg,
          impactRadius: 0,
          hitRadius: 12,
          lifetime: 4,
          rangeLeft: maxRange,
          slowMult: ab.slowMult,
          slowDuration: ab.slowDuration,
          color: projColor,
        });
      }
      world.events.push({ t: 'projectile', kind: 'shadowBolt', pos: { ...boss.pos } });
      break;
    }

    case 'summon': {
      const base = ab.countScaling === 'adds' ? addCount(world.scaling.playerCount) : 1;
      const n = base + (ab.addCountBonus ?? 0);
      const hp = ADD_HP * (ab.addHpMult ?? 1);
      for (let i = 0; i < n; i++) {
        const angle = world.rng.range(0, Math.PI * 2);
        const r = world.rng.range(60, 140);
        const pos = clampToArena(
          world,
          vadd(boss.pos, fromAngle(angle, boss.radius + r)),
          ADD_RADIUS,
        );
        const minion: Add = {
          ...(ab.id === 'summonSkeletons'
            ? {
                appearance: 'skeleton' as const,
                skeletonMotion: { distance: 0, swing: 0, facing: 1, moving: false },
              }
            : {}),
          id: world.allocId(),
          pos,
          hp,
          maxHp: hp,
          moveSpeed: ADD_MOVE_SPEED * (ab.addSpeedMult ?? 1),
          radius: ADD_RADIUS,
          targetId: null,
          attackCd: world.rng.range(0.2, 0.8),
          buffs: [],
        };
        world.adds.push(minion);
        world.events.push({ t: 'spawn', id: minion.id, kind: 'add', pos: { ...pos } });
      }
      break;
    }

    case 'voidzones': {
      const n = zoneCount(world.scaling.playerCount) + (ab.zoneCountBonus ?? 0);
      const pool = alivePlayers.length > 0 ? alivePlayers : world.players;
      for (let i = 0; i < n; i++) {
        const anchor = pool.length > 0 ? world.rng.pick(pool).pos : boss.pos;
        const jitter = fromAngle(world.rng.range(0, Math.PI * 2), world.rng.range(0, 60));
        const pos = clampToArena(world, vadd(anchor, jitter), ab.radius ?? 90);
        spawnZone(world, {
          // A void ability can stamp a signature zone kind (an antimagic silence
          // pool); it defaults to the plain damaging void.
          kind: ab.zoneKind ?? 'voidZone',
          pos,
          radius: ab.radius ?? 90,
          side: 'boss',
          ownerId: boss.id,
          damagePerTick:
            (ab.zoneTickDamage ?? 12) *
            world.bossDamageScalar() *
            (boss.dmgScale ?? 1) *
            prisonDamageFactor(world, boss),
          healPerTick: 0,
          slowMult: ab.slowMult,
          slowDuration: ab.slowDuration,
          silence: ab.zoneSilence,
          duration: ab.zoneDuration ?? 8,
        });
      }
      break;
    }

    case 'buffSelf': {
      if (ab.buffMoveMult)
        applyBuff(boss, makeBuff('moveSpeed', ab.buffMoveMult, ab.buffDuration ?? 5, 'bossHaste'));
      if (ab.buffDamageMult)
        applyBuff(
          boss,
          makeBuff('damageDealt', ab.buffDamageMult, ab.buffDuration ?? 5, 'bossFrenzy'),
        );
      if (ab.buffDefMult)
        applyBuff(boss, makeBuff('damageTaken', ab.buffDefMult, ab.buffDuration ?? 5, 'bossWard'));
      if (ab.selfHealFrac) healBoss(boss, boss.maxHp * ab.selfHealFrac);
      // item 7 — a periodic take-off: the boss soars, shrugging off ground zones.
      if (ab.buffFlight) applyBuff(boss, makeBuff('flight', 0, ab.buffFlight, 'flight'));
      break;
    }

    case 'beam': {
      // Enter a channel; ticks are applied in world boss update.
      action.kind = 'channel';
      action.abilityId = ab.id;
      action.remaining = ab.channelDuration ?? 2;
      action.total = ab.channelDuration ?? 2;
      action.channelAccum = 0;
      break;
    }
  }

  return dealtToPlayers;
}

/**
 * One Life-Drain tick: damage the locked target (if in range) and heal boss.
 * Returns the damage dealt so the World can drive a `vampiric` affix on top of
 * the ability's own `healSelf`.
 */
export function beamTick(world: World, boss: Boss, ab: BossAbilityDef, action: BossAction): number {
  const target =
    action.targetId != null
      ? world.players.find((p) => p.id === action.targetId && p.state === 'alive')
      : null;
  if (!target) return 0;
  if (dist(boss.pos, target.pos) > (ab.range ?? 500)) return 0; // out-ranged: broken
  if (blockBossPulse(world, boss.pos, [target]).has(target)) return 0;
  const dealt = Math.min(
    Math.max(0, target.hp),
    damagePlayer(
      world,
      target,
      ab.damage *
        world.bossDamageScalar() *
        (boss.dmgScale ?? 1) *
        buffMult(boss, 'damageDealt') *
        prisonDamageFactor(world, boss),
      boss.pos,
    ),
  );
  if (ab.healSelf) {
    const before = boss.hp;
    healBoss(boss, dealt);
    world.combatObserver?.beamDrain?.(boss, target, dealt, boss.hp - before);
  }
  return dealt;
}

// re-export for convenience / potential external tuning
export { PLAYER_RADIUS };
export type { Vec2, Add, BuffKind };
export { withLength };
