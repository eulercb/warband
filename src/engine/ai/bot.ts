import { hoardWarningEscape } from '../world/dragonLair';
import {
  DRAGON_BREATH_SWEEP,
  dragonBreathContains,
  dragonBreathOrigin,
  DRAGON_LANDING_REACH,
  dragonAttackSector,
} from '../content/dragonAttacks';
import { dragonWaveDanger } from '../world/dragonWaves';
import { isFlying, zoneReachesAir } from '../combat/combat';
import { coverClearance, segmentHitsCover } from '../world/coverGeometry';
import { terrainEscape, terrainOverlaps } from '../world/terrain';
import { meleeMomentumTime } from '../content/martialRules';
/**
 * Warband — bot AI. PURE TS, host-only.
 *
 * Bots are host-simulated party members that fill out the band. The host owns
 * the authoritative `World`, so a bot simply needs an `InputCommand` produced
 * each sim tick — exactly like a networked player, minus the network. This
 * module turns the current world state into that command per class.
 *
 * Buttons are HELD state and the World edge-detects presses against the bot's
 * own `Player.prevButtons`. To fire an ability we therefore emit a *rising
 * edge*: press only when we want the ability AND it wasn't pressed last tick.
 * Recomputed once per sim step, this naturally pulses (fire / release / fire)
 * so a "want" that persists across ticks re-triggers as each cooldown clears.
 */
import type {
  Player,
  Boss,
  InputCommand,
  ButtonState,
  Vec2,
  ClassId,
  ExtSlot,
} from '../core/types';
import type { World } from '../world/world';
import type { PlayerAbilityDef } from '../content/classes';
import { abilityById } from '../content/monsters';
import { abilityForSlot } from '../combat/abilities';
import { forgeSeed, abilityCapability, type AbilityCapability } from '../content/forge';
import {
  UPGRADE_IDS,
  UPGRADES,
  upgradeAtMax,
  type UpgradeId,
  type UpgradeRole,
} from '../content/upgrades';
import {
  CHAR_UPGRADES_BY_CLASS,
  charUpgradeAtMax,
  HYBRID_UPGRADES,
  HYBRID_OFFER_CHANCE,
  upgradeAllowedFor,
} from '../content/charUpgrades';
import {
  Rng,
  add as vadd,
  scale as vscale,
  normalize,
  fromAngle,
  angleOf,
  len,
} from '../core/math';
// Toroidal geometry so bot AI navigates/aims the short way across the wrap seam.
import { sub, dist, pointInCircle, pointInCone, pointInSegment } from '../core/torus';
import { BOT_RANGED_STANDOFF, BOT_MELEE_RANGE, BOT_REVIVE_RANGE } from '../core/constants';

/** peerId prefix that marks a roster entry as a bot (never a real Trystero id). */
export const BOT_PEER_PREFIX = 'bot:';

export function isBotPeerId(peerId: string): boolean {
  return peerId.startsWith(BOT_PEER_PREFIX);
}

// ---------------------------------------------------------------------------
// Personalities
// ---------------------------------------------------------------------------

/**
 * A bot's rolled temperament. Multiple bots in one band behave visibly
 * differently: a Genius reads telegraphs the instant they start, a Sleepy one
 * eats the first half of every wind-up; a Reckless bruiser hugs the boss while
 * a Timid archer hangs way back; a Twitchy bot never stops wandering.
 */
export interface BotPersonality {
  /** Human-readable temperament tag shown in the bot's name ("Genius", …). */
  label: string;
  /** 0..1 — how early the bot reads danger and how disciplined its casts are. */
  smart: number;
  /** 0..1 — appetite for closing in (melee hug / ranged crowding). */
  aggression: number;
  /** 0..1 — positioning jitter: how much aimless wander it mixes in. */
  chaos: number;
  /** Private dice + wander state (host-only; bots never cross the wire). */
  rng: Rng;
  wander: Vec2;
  nextWanderTick: number;
}

/** Steady veteran used when no personality is supplied (also keeps tests stable). */
export function defaultPersonality(): BotPersonality {
  return {
    label: 'Steady',
    smart: 0.8,
    aggression: 0.5,
    chaos: 0,
    rng: new Rng(1),
    wander: { x: 0, y: 0 },
    nextWanderTick: Number.MAX_SAFE_INTEGER,
  };
}

/** Named temperament archetypes a rolled bot can land on. */
const ARCHETYPES: Array<{
  label: string;
  smart: [number, number];
  aggr: [number, number];
  chaos: [number, number];
}> = [
  { label: 'Genius', smart: [0.9, 1.0], aggr: [0.4, 0.7], chaos: [0.0, 0.15] },
  { label: 'Steady', smart: [0.7, 0.85], aggr: [0.4, 0.6], chaos: [0.05, 0.2] },
  { label: 'Reckless', smart: [0.35, 0.6], aggr: [0.85, 1.0], chaos: [0.2, 0.45] },
  { label: 'Timid', smart: [0.55, 0.8], aggr: [0.05, 0.25], chaos: [0.1, 0.3] },
  { label: 'Twitchy', smart: [0.5, 0.75], aggr: [0.4, 0.7], chaos: [0.6, 1.0] },
  // Sleepy is slow, not suicidal: the floor still dodges the tail end of most
  // long wind-ups, so a Sleepy bot is a liability without being a corpse.
  { label: 'Sleepy', smart: [0.22, 0.42], aggr: [0.3, 0.6], chaos: [0.0, 0.2] },
];

/** Roll a seeded temperament for a fresh bot (deterministic per seed). */
export function rollPersonality(seed: number): BotPersonality {
  const rng = new Rng((seed ^ 0xbf58476d) >>> 0 || 1);
  const arch = ARCHETYPES[rng.int(0, ARCHETYPES.length - 1)];
  return {
    label: arch.label,
    smart: rng.range(arch.smart[0], arch.smart[1]),
    aggression: rng.range(arch.aggr[0], arch.aggr[1]),
    chaos: rng.range(arch.chaos[0], arch.chaos[1]),
    rng,
    wander: { x: 0, y: 0 },
    nextWanderTick: 0,
  };
}

// ---------------------------------------------------------------------------
// Bot progression — auto-picked between-boss upgrades (item 6)
// ---------------------------------------------------------------------------

/** One bot's between-boss picks: a generic boon + a class upgrade (either may be
 * null once every option is maxed). */
export interface BotUpgradePick {
  generic: UpgradeId | null;
  char: string | null;
}

/** How strongly a bot of the given temperament favours a boon of `role`. */
export function botRoleWeight(role: UpgradeRole, p: BotPersonality): number {
  const base = 1 + p.chaos * 0.6; // chaos flattens toward a random pick
  switch (role) {
    case 'offense':
      return base + p.aggression * 1.6;
    case 'defense':
      return base + (1 - p.aggression) * 1.6;
    case 'sustain':
      return base + (1 - p.aggression) * 1.0 + (1 - p.smart) * 0.6;
    case 'tempo':
      return base + p.smart * 1.4;
    case 'mobility':
      return base + p.chaos * 0.8 + p.aggression * 0.4;
  }
}

/** Weighted random pick from `pool` (null if empty). Pure aside from `rng`. */
function weightedPick<T>(pool: T[], weight: (x: T) => number, rng: Rng): T | null {
  if (pool.length === 0) return null;
  const weights = pool.map((x) => Math.max(0.0001, weight(x)));
  const total = weights.reduce((s, w) => s + w, 0);
  let roll = rng.range(0, total);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Choose a bot's between-boss upgrades. The generic boon is biased by the bot's
 * temperament (a Reckless bot hoards damage, a Timid one stacks health/mitigation,
 * a Genius favours tempo…); the class pick simply advances its kit. Both respect
 * the per-skill stacking caps. Pure aside from the injected `rng`, so a bot band's
 * power growth is reproducible from a seed.
 */
export function pickBotUpgrades(
  classId: ClassId,
  personality: BotPersonality,
  ownedGeneric: readonly string[],
  ownedChar: readonly string[],
  rng: Rng,
): BotUpgradePick {
  const genPool = UPGRADE_IDS.filter((id) => !upgradeAtMax(id, ownedGeneric));
  const generic = weightedPick(genPool, (id) => botRoleWeight(UPGRADES[id].role, personality), rng);
  const charPool = (CHAR_UPGRADES_BY_CLASS[classId] ?? [])
    .map((d) => d.id)
    .filter((id) => !charUpgradeAtMax(id, ownedChar));
  // item 59: at the same rate a human's offer is swapped for a hybrid, fold the
  // class-agnostic HYBRID pool (grafts + combat styles) into the bot's kit pick —
  // so an AI band member also grafts/adopts styles between bosses instead of
  // stalling at generic + class only. Exclusions and stacking caps are honoured
  // just like the human offer path.
  const hybridPool = HYBRID_UPGRADES.filter(
    (d) => upgradeAllowedFor(d, classId) && !charUpgradeAtMax(d.id, ownedChar),
  ).map((d) => d.id);
  const pickFrom = rng.next() < HYBRID_OFFER_CHANCE ? [...charPool, ...hybridPool] : charPool;
  const char =
    pickFrom.length > 0
      ? pickFrom[Math.floor(rng.next() * pickFrom.length) % pickFrom.length]
      : null;
  return { generic, char };
}

const NO_BUTTONS: ButtonState = {
  basic: false,
  a1: false,
  a2: false,
  a3: false,
  revive: false,
  // Subclass slots — only the Chaos Forge generic policy ever sets these; the
  // canonical per-class switch leaves them false, so its behaviour is unchanged.
  sub1: false,
  sub2: false,
};

/**
 * Compute one bot's input for the current tick. `seq` is a monotonic counter
 * (the world tick works well) that the host stores verbatim; it is not used for
 * de-dup since bot inputs are set locally, never received over the wire.
 * `personality` shapes reactions, positioning and discipline; omitted = a
 * steady veteran (keeps existing tests and callers stable).
 */
export function computeBotInput(
  world: World,
  bot: Player,
  seq: number,
  personality: BotPersonality = defaultPersonality(),
): InputCommand {
  if (bot.state !== 'alive') {
    return { seq, move: { x: 0, y: 0 }, aim: { ...bot.aim }, buttons: { ...NO_BUTTONS } };
  }

  const boss = pickNearestBoss(world, bot.pos);
  const nearestAdd = pickNearestAdd(world, bot.pos);
  const focus = boss ? boss.pos : nearestAdd ? nearestAdd.pos : null;

  // --- Aim: at the boss, else nearest add, else keep current heading. ---
  const aim = focus ? safeDir(sub(focus, bot.pos), bot.aim) : { ...bot.aim };

  // --- Reviving a downed ally takes priority over everything else. ---
  const downed = pickReviveTarget(world, bot);
  if (downed) {
    const toAlly = sub(downed.pos, bot.pos);
    const d = len(toAlly);
    const inReviveRange = d <= 55 + bot.radius + downed.radius; // ~REVIVE_RANGE
    const move = inReviveRange ? { x: 0, y: 0 } : steerRoute(world, bot, toAlly);
    const want: ButtonState = { ...NO_BUTTONS, revive: true };
    return { seq, move, aim, buttons: edge(want, bot.prevButtons) };
  }

  const danger = dangerAvoidance(world, bot, personality);
  const inDanger = danger !== null;

  // --- Movement: flee danger, else position for the class role. ---
  let move: Vec2;
  if (inDanger) {
    move = steerRoute(world, bot, danger, true);
  } else {
    let desired = positioning(bot, boss ? boss.pos : focus, personality);
    desired = vadd(desired, wanderDrift(personality, seq));
    move = steerRoute(world, bot, desired);
  }

  // --- Ability desires per class (gated later by cooldown-aware edge). ---
  const want = decideAbilities(world, bot, boss ? boss.pos : null, focus, inDanger, personality);

  return { seq, move, aim, buttons: edge(want, bot.prevButtons) };
}

/** Nearest alive boss (twin fights: each bot picks its own closest threat). */
function pickNearestBoss(world: World, from: Vec2): Boss | null {
  let best: Boss | null = null;
  let bestD = Infinity;
  for (const b of world.bosses) {
    if (b.hp <= 0) continue;
    const d = dist(from, b.pos);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/**
 * A chaotic bot mixes in an aimless drift, re-rolled every ~1.5s. Magnitude
 * scales with the temperament's `chaos`, so a Twitchy bot never sits still
 * while a Genius holds textbook position.
 */
function wanderDrift(p: BotPersonality, tick: number): Vec2 {
  if (p.chaos <= 0) return { x: 0, y: 0 };
  if (tick >= p.nextWanderTick) {
    p.nextWanderTick = tick + 20 + p.rng.int(0, 20); // 1-2s at 20Hz
    p.wander =
      p.rng.next() < 0.25
        ? { x: 0, y: 0 } // sometimes just stand there menacingly
        : fromAngle(p.rng.range(0, Math.PI * 2), p.chaos * 0.7);
  }
  return p.wander;
}

// ---------------------------------------------------------------------------
// Positioning
// ---------------------------------------------------------------------------

/** Melee-role classes close the distance; the rest hold a ranged standoff. */
const MELEE_CLASSES = new Set(['knight', 'barbarian', 'rogue', 'paladin', 'monk']);

/**
 * Healer-role classes hold a CLOSER standoff so their heal reaches an ally at the
 * boss (item 59). Was cleric-only, leaving the newer healers (Druid's Regrowth,
 * Bard's Healing Word) hovering too far back for their mend to land.
 */
const HEALER_CLASSES = new Set(['cleric', 'druid', 'bard']);

/** Desired movement vector for the bot's role (not yet normalized). */
function positioning(bot: Player, focus: Vec2 | null, p: BotPersonality): Vec2 {
  if (!focus) return { x: 0, y: 0 };
  const toFocus = sub(focus, bot.pos);
  const d = len(toFocus);
  const dir = safeDir(toFocus, { x: 0, y: -1 });

  if (MELEE_CLASSES.has(bot.classId)) {
    // Melee: close to the boss and stay in its face. A reckless bruiser wants
    // to touch the boss; a timid one hovers at the edge of its swing.
    const hug = BOT_MELEE_RANGE + (0.5 - p.aggression) * 70;
    if (d > hug) return dir;
    return { x: 0, y: 0 };
  }

  // Ranged/support: hold a standoff band around the boss. Aggressive archers
  // crowd in for the thrill; timid ones snipe from the horizon.
  let standoff = HEALER_CLASSES.has(bot.classId) ? BOT_RANGED_STANDOFF - 40 : BOT_RANGED_STANDOFF;
  standoff += (0.5 - p.aggression) * 160;
  if (d < standoff - 40) return vscale(dir, -1); // too close — back off
  if (d > standoff + 40) return dir; // too far — close in
  // In the band: strafe a little so the bot isn't a static target.
  return vscale({ x: -dir.y, y: dir.x }, 0.4);
}

/** Remember a detour until the direct lane has been clear for several updates. */
const detours = new WeakMap<Player, { angle: number; clear: number }>();
const turns = [0, 0.52, -0.52, 1.04, -1.04, 1.57, -1.57, 2.09, -2.09];

function steerRoute(world: World, bot: Player, movement: Vec2, escaping = false): Vec2 {
  const move = clampMove(movement);
  const magnitude = len(move);
  if (magnitude < 0.01) {
    detours.delete(bot);
    return move;
  }
  const intended = Math.atan2(move.y, move.x);
  const airborne = isFlying(bot);
  const terrain = airborne
    ? []
    : world.terrain.filter(
        (patch) =>
          !escaping || patch.damagePerTick <= 0 || !terrainEscape(patch, bot.pos, bot.radius + 24),
      );
  const zones = world.groundZones.filter(
    (zone) =>
      zone.side === 'boss' &&
      zone.remaining > 0 &&
      (zone.armRemaining ?? 0) <= 0.45 &&
      (!airborne || zoneReachesAir(zone)) &&
      (!escaping || !terrainOverlaps(zone, bot.pos, bot.radius + 24)),
  );
  if (terrain.length === 0 && zones.length === 0 && world.obstacles.length === 0) {
    detours.delete(bot);
    return move;
  }
  const previous = escaping ? undefined : detours.get(bot);
  const obstruction = (angle: number) => {
    const heading = { x: Math.cos(angle), y: Math.sin(angle) };
    const near = vadd(bot.pos, vscale(heading, 44));
    const far = vadd(bot.pos, vscale(heading, 100));
    let cost = 0;
    for (const cover of world.obstacles) {
      const start = coverClearance(cover, bot.pos);
      const margin = bot.radius + 3;
      if (start <= margin && coverClearance(cover, near) > start + 2) continue;
      if (segmentHitsCover(cover, bot.pos, near, margin)) cost += 18;
      else if (segmentHitsCover(cover, near, far, margin)) cost += 5;
    }
    for (const patch of terrain) {
      const slow = 1 - patch.slowMult;
      const damage = patch.damagePerTick > 0 ? 3.4 : 0;
      if (terrainOverlaps(patch, near, bot.radius * 0.6)) cost += slow + damage;
      if (terrainOverlaps(patch, far, bot.radius * 0.6)) cost += 0.65 * (slow + damage);
    }
    for (const zone of zones) {
      const margin = bot.radius + 24;
      const hazard = (zone.damagePerTick > 0 ? 5 : 0) + (1 - zone.slowMult);
      if (terrainOverlaps(zone, near, margin)) cost += hazard;
      if (terrainOverlaps(zone, far, margin)) cost += hazard * 0.75;
    }
    return cost;
  };
  const direct = obstruction(intended);
  if (direct === 0 && (!previous || ++previous.clear >= 8)) {
    detours.delete(bot);
    return move;
  }
  const momentum = (angle: number) => (previous ? 1.5 * (1 - Math.cos(angle - previous.angle)) : 0);
  let angle = intended;
  let best = direct + momentum(intended);
  for (const turn of turns.slice(1)) {
    const candidate = intended + turn;
    const score = obstruction(candidate) + 0.37 * Math.abs(turn) + momentum(candidate);
    if (score >= best) continue;
    angle = candidate;
    best = score;
  }
  if (!escaping) detours.set(bot, { angle, clear: direct === 0 ? (previous?.clear ?? 0) : 0 });
  return { x: Math.cos(angle) * magnitude, y: Math.sin(angle) * magnitude };
}

// ---------------------------------------------------------------------------
// Danger avoidance (terrain, boss ground zones, boss telegraphs)
// ---------------------------------------------------------------------------

/**
 * If the bot is inside (or right at the edge of) something that will hurt it,
 * return a strong flee direction; otherwise null. Covers damaging terrain,
 * boss-side ground zones, and incoming boss or arena strikes.
 */
function dangerAvoidance(world: World, bot: Player, p: BotPersonality): Vec2 | null {
  let flee: Vec2 = { x: 0, y: 0 };
  let found = false;

  for (const t of world.terrain) {
    if (t.damagePerTick <= 0 || isFlying(bot)) continue;
    const escape = terrainEscape(t, bot.pos, bot.radius + 24);
    if (escape) {
      flee = vadd(flee, escape);
      found = true;
    }
  }

  const fissure = !isFlying(bot) && hoardWarningEscape(world, bot.pos, bot.radius + 24);
  if (fissure) {
    flee = vadd(flee, fissure);
    found = true;
  }

  for (const z of world.groundZones) {
    if (
      z.side !== 'boss' ||
      z.damagePerTick <= 0 ||
      z.remaining <= 0 ||
      (z.armRemaining ?? 0) > (z.affixHazard ? 0.45 : 0) ||
      (isFlying(bot) && !zoneReachesAir(z))
    )
      continue;
    const escape = terrainEscape(z, bot.pos, bot.radius + 24);
    if (escape) {
      flee = vadd(flee, escape);
      found = true;
    }
  }

  for (const strike of world.pendingStrikes) {
    if (strike.fuse > strike.totalFuse * (0.25 + p.smart * 0.75)) continue;
    if (strike.arenaMark) {
      const kind = strike.arenaMark.kind;
      if (kind === 'burrow') continue;
      if (
        (kind === 'collapse' ||
          kind === 'aftershock' ||
          strike.arenaMark.terrainSurge?.material === 'cinderwash') &&
        isFlying(bot)
      )
        continue;
      const escape = terrainEscape(
        { pos: strike.pos, radius: strike.radius, contour: strike.arenaMark.contour },
        bot.pos,
        bot.radius + 24,
      );
      if (escape) {
        flee = vadd(flee, escape);
        found = true;
      }
      continue;
    }
    const margin = strike.radius + bot.radius + 24;
    const away = sub(bot.pos, strike.pos);
    if (len(away) <= margin) {
      flee = vadd(flee, withMag(away, margin - len(away) + 1));
      found = true;
    }
  }

  for (const wave of world.dragonWaves) {
    const escape = dragonWaveDanger(world, wave, bot);
    if (!escape) continue;
    flee = vadd(flee, withMag(escape, 1));
    found = true;
  }

  for (const boss of world.bosses) {
    if (boss.hp <= 0) continue;
    const tele = telegraphFlee(world, boss, bot, p);
    if (tele) {
      flee = vadd(flee, tele);
      found = true;
    }
  }

  return found ? safeDir(flee, { x: 0, y: 1 }) : null;
}

/**
 * Flee vector out of one boss's current wind-up danger area, or null. Reaction
 * time is temperament-driven: a smart bot starts dodging the instant the
 * telegraph appears, a sleepy one only notices once most of the wind-up has
 * elapsed — often too late. That asymmetry is what makes a mixed bot band feel
 * like different people.
 */
function telegraphFlee(world: World, boss: Boss, bot: Player, p: BotPersonality): Vec2 | null {
  const a = boss.action;
  if (a.kind !== 'windup' || !a.abilityId) return null;
  const ab = abilityById(world.defOf(boss), a.abilityId);
  if (!ab) return null;
  // How far into the wind-up the bot "notices" the danger.
  const elapsedFrac = a.total > 1e-6 ? 1 - a.remaining / a.total : 1;
  const reactionLag = (1 - p.smart) * 0.75;
  if (elapsedFrac < reactionLag) return null;
  const r = bot.radius;

  switch (ab.shape) {
    case 'pbaoe':
      if (ab.id === 'tailSweep') {
        const rear = dragonAttackSector(ab.id, a.aimAngle, 0);
        return pointInCone(bot.pos, boss.pos, rear.angle, ab.radius!, rear.halfAngle, r)
          ? withMag(sub(bot.pos, boss.pos), 1)
          : null;
      }
      if (
        pointInCircle(
          bot.pos,
          boss.pos,
          (ab.radius ?? 160) * (ab.id === 'dragonLanding' ? DRAGON_LANDING_REACH : 1),
          r,
        )
      ) {
        return withMag(sub(bot.pos, boss.pos), 1); // straight out
      }
      return null;
    case 'circleAtTarget': {
      const c = a.targetPos ?? boss.pos;
      if (pointInCircle(bot.pos, c, ab.radius ?? 110, r)) return withMag(sub(bot.pos, c), 1);
      return null;
    }
    case 'cone': {
      const breath = ab.id === 'fireBreath';
      const origin = breath ? dragonBreathOrigin(boss.pos, a.aimAngle, boss.radius) : boss.pos;
      const contains = breath ? dragonBreathContains : pointInCone;
      if (
        contains(
          bot.pos,
          origin,
          a.aimAngle,
          ab.range ?? 300,
          ((ab.halfAngleDeg ?? 30) * Math.PI) / 180 + (breath ? DRAGON_BREATH_SWEEP : 0),
          r,
        )
      ) {
        // Step sideways out of the cone.
        return fromAngle(a.aimAngle + Math.PI / 2);
      }
      return null;
    }
    case 'line': {
      const to = a.targetPos ?? vadd(boss.pos, fromAngle(a.aimAngle, ab.range ?? 600));
      if (pointInSegment(bot.pos, boss.pos, to, (ab.width ?? 45) + r, r)) {
        return fromAngle(a.aimAngle + Math.PI / 2);
      }
      return null;
    }
    case 'beam':
      if (pointInCircle(bot.pos, boss.pos, ab.range ?? 500, r) && a.targetId === bot.id) {
        return fromAngle(angleOf(sub(bot.pos, boss.pos)) + Math.PI / 2);
      }
      return null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Ability decisions
// ---------------------------------------------------------------------------

/** How a bot should reason about an ability (derived from its components). This is
 * the shared Forge capability classifier (docs §8), reused for forged-class stats. */
type BotRole = AbilityCapability;

interface BotCap {
  role: BotRole;
  /** A rooted cast (Fireball-style) — don't commit to it while dodging. */
  rooted: boolean;
  /** Reach/footprint (world units) for range-gating the cast. */
  reach: number;
}

/**
 * Classify an ability for bot casting. The capability (role) comes from the single
 * shared classifier `abilityCapability` (docs/CHAOS_FORGE.md §8) — read from the
 * recombined COMPONENTS, falling back to the flat fields for canonical content — so a
 * bot casts a synthesized ally-buff zone as support, a fused control shot as control,
 * etc. Adds the rooted-cast + reach facets a bot also needs. PURE.
 */
export function classifyForBot(ab: PlayerAbilityDef): BotCap {
  const rooted = (ab.castTime ?? 0) > 0;
  const reach = ab.range ?? ab.radius ?? ab.impactRadius ?? 150;
  return { role: abilityCapability(ab), rooted, reach };
}

/** World signals a bot weighs when deciding whether to cast. */
interface CastSignals {
  distBoss: number;
  hpFrac: number;
  inDanger: boolean;
  hasTarget: boolean;
  panicAt: number;
  woundedAlly: boolean;
  reachMul: number;
}

/** Should a bot cast an ability of capability `cap` given the world `s`ignals? */
function wantCast(cap: BotCap, s: CastSignals): boolean {
  switch (cap.role) {
    case 'heal':
      return s.woundedAlly;
    case 'allyBuff':
      return s.hasTarget || s.woundedAlly; // keep the band buffed while engaged
    case 'selfDefense':
      return s.inDanger || s.hpFrac < s.panicAt;
    case 'mobility':
      return s.inDanger;
    case 'control':
      return s.hasTarget && s.distBoss <= cap.reach * s.reachMul + 200;
    case 'offensiveMelee':
      return s.hasTarget && s.distBoss <= cap.reach * s.reachMul + 60;
    case 'offensiveRanged':
      // Don't root yourself mid-cast while dodging; otherwise fire when engaged.
      return s.hasTarget && (!cap.rooted || !s.inDanger);
  }
}

/** Slots a Forge bot considers — the base kit AND the subclass skills (item 13). */
const FORGE_SLOTS: ExtSlot[] = ['basic', 'a1', 'a2', 'a3', 'sub1', 'sub2'];

/**
 * Chaos Forge bot casting: a generic policy over each ability's capability + the
 * world signals, covering every slot INCLUDING sub1/sub2 (which the canonical
 * switch never fires). Replaces the per-classId positional heuristics whenever
 * Forge content is live. PURE aside from reading the world.
 */
function decideAbilitiesForged(
  world: World,
  bot: Player,
  bossPos: Vec2 | null,
  focus: Vec2 | null,
  inDanger: boolean,
  p: BotPersonality,
): ButtonState {
  const want: ButtonState = { ...NO_BUTTONS };
  const cd = bot.cooldowns;
  const mw = mostWounded(world);
  const s: CastSignals = {
    distBoss: bossPos ? dist(bot.pos, bossPos) : Infinity,
    hpFrac: bot.hp / bot.maxHp,
    inDanger,
    hasTarget: focus !== null,
    panicAt: 0.28 + p.smart * 0.27,
    woundedAlly: mw !== null && mw.hp / mw.maxHp < 0.55,
    reachMul: 0.85 + p.aggression * 0.4,
  };
  for (const slot of FORGE_SLOTS) {
    const ab = abilityForSlot(bot, slot);
    if (!ab) continue; // an empty subclass slot
    if ((cd[slot] ?? 0) > 0) continue; // still on cooldown
    if (wantCast(classifyForBot(ab), s)) want[slot] = true;
  }
  return want;
}

function decideAbilities(
  world: World,
  bot: Player,
  bossPos: Vec2 | null,
  focus: Vec2 | null,
  inDanger: boolean,
  p: BotPersonality,
): ButtonState {
  // Chaos Forge — synthesized kits don't map to the per-class positional
  // heuristics below (a fused a1 could be anything), so cast by reasoning over
  // each ability's COMPONENTS instead. Engages whenever Forge content is live;
  // canonical runs keep the hand-tuned switch (and its tests) untouched.
  if (forgeSeed() !== null) return decideAbilitiesForged(world, bot, bossPos, focus, inDanger, p);

  const want: ButtonState = { ...NO_BUTTONS };
  const cd = bot.cooldowns;
  const distBoss = bossPos ? dist(bot.pos, bossPos) : Infinity;
  const hpFrac = bot.hp / bot.maxHp;
  const hasTarget = focus !== null;
  // Smart bots pop defensives early (hp < ~0.55); sleepy ones panic late (~0.3).
  const panicAt = 0.28 + p.smart * 0.27;
  // Aggressive bots swing big cooldowns at the edge of (or past) sensible range.
  const reach = (base: number): number => base * (0.85 + p.aggression * 0.4);

  switch (bot.classId) {
    case 'knight': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Cleave
      if (bossPos && cd.a1 <= 0) want.a1 = true; // Taunt on cooldown
      if (cd.a2 <= 0 && (hpFrac < panicAt || inDanger)) want.a2 = true; // Shield Wall
      if (bossPos && cd.a3 <= 0 && distBoss <= reach(BOT_MELEE_RANGE + 40)) want.a3 = true; // Shield Bash
      break;
    }
    case 'ranger': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Arrow
      if (hasTarget && cd.a1 <= 0) want.a1 = true; // Multishot
      if (bossPos && cd.a2 <= 0) want.a2 = true; // Rain of Arrows toward boss
      if (inDanger && cd.a3 <= 0) want.a3 = true; // Roll (i-frames) out of danger
      break;
    }
    case 'mage': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Arcane Bolt
      // Fireball roots mid-cast — smart mages only cast when it's safe to
      // stand still; reckless/sleepy ones greed the cast anyway.
      const greedy = p.smart < 0.45;
      if (bossPos && cd.a1 <= 0 && (greedy || !inDanger) && distBoss > 180) want.a1 = true;
      if (bossPos && cd.a2 <= 0 && distBoss <= reach(170)) want.a2 = true; // Frost Nova
      if (inDanger && cd.a3 <= 0) want.a3 = true; // Blink out of danger
      break;
    }
    case 'cleric': {
      const wounded = mostWounded(world);
      const needHeal = wounded ? wounded.hp / wounded.maxHp < 0.4 + p.smart * 0.3 : false;
      if (needHeal && cd.a1 <= 0)
        want.a1 = true; // Heal
      else if (cd.a2 <= 0 && woundedCount(world) >= 2)
        want.a2 = true; // Sanctuary
      else if (cd.a3 <= 0)
        want.a3 = true; // Blessing on cooldown
      else if (hasTarget && cd.basic <= 0) want.basic = true; // Smite when idle
      break;
    }
    case 'barbarian': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Reckless Swing
      if (cd.a1 <= 0 && (hpFrac < 0.7 || distBoss <= BOT_MELEE_RANGE + 60)) want.a1 = true; // Rage
      if (bossPos && cd.a2 <= 0 && (inDanger || distBoss > 220)) want.a2 = true; // Leap
      if (cd.a3 <= 0 && distBoss <= reach(150)) want.a3 = true; // Whirlwind
      const generation = Math.max(
        meleeMomentumTime(bot.buffs),
        bot.buffs.find((b) => b.kind === 'wolfHunt')?.remaining ?? 0,
      );
      const momentum = bot.buffs.find((b) => b.kind === 'momentum' && b.remaining > 0)?.mult ?? 0;
      if (
        bot.abilities?.a3.spendsMomentum &&
        !inDanger &&
        (want.a1 || (generation > 1 && momentum < 3))
      )
        want.a3 = false;
      break;
    }
    case 'rogue': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Slash
      if (bossPos && cd.a1 <= 0 && distBoss <= reach(BOT_MELEE_RANGE + 20)) want.a1 = true; // Backstab
      // Preserve defensive escapes; also close a safe gap when Backstab is nearly ready.
      const step = bot.abilities?.a2;
      const prepareApproach =
        !!step?.prepareCrit &&
        cd.a1 <= 1 &&
        distBoss >= (step.range ?? 240) - 50 &&
        distBoss <= (step.range ?? 240) + 40;
      if (cd.a2 <= 0 && (inDanger || prepareApproach)) want.a2 = true;
      if (bossPos && cd.a3 <= 0) want.a3 = true; // Poison Vial toward boss
      break;
    }
    case 'paladin': {
      const wounded = mostWounded(world);
      const needHeal = wounded ? wounded.hp / wounded.maxHp < 0.35 + p.smart * 0.25 : false;
      if (cd.a3 <= 0 && (hpFrac < panicAt || inDanger))
        want.a3 = true; // Divine Shield
      else if (needHeal && cd.a2 <= 0)
        want.a2 = true; // Lay on Hands
      else if (cd.a1 <= 0 && distBoss <= reach(170))
        want.a1 = true; // Consecration
      else if (hasTarget && cd.basic <= 0) want.basic = true; // Holy Strike
      break;
    }
    case 'druid': {
      const wounded = mostWounded(world);
      const needHeal = wounded ? wounded.hp / wounded.maxHp < 0.35 + p.smart * 0.25 : false;
      if (needHeal && cd.a2 <= 0) want.a2 = true; // Regrowth
      if (bossPos && cd.a1 <= 0) want.a1 = true; // Entangle toward boss
      if (cd.a3 <= 0 && distBoss <= reach(170)) want.a3 = true; // Cyclone
      if (hasTarget && cd.basic <= 0) want.basic = true; // Thornlash
      break;
    }
    case 'bard': {
      const wounded = mostWounded(world);
      const needHeal = wounded ? wounded.hp / wounded.maxHp < 0.45 + p.smart * 0.25 : false;
      if (hasTarget && cd.basic <= 0) want.basic = true; // Vicious Mockery
      if (needHeal && cd.a2 <= 0) want.a2 = true; // Healing Word
      if (cd.a1 <= 0) want.a1 = true; // Inspiration on cooldown
      if (bossPos && cd.a3 <= 0 && distBoss <= reach(150)) want.a3 = true; // Dissonant Whispers
      // Prepare available verses before spending Inspiration; never delay urgent healing.
      if (
        bot.abilities?.a1.bardSong === 'chorus' &&
        (want.a2 || want.a3) &&
        !(['harmony', 'discord'] as const).every((kind) =>
          bot.buffs.some((b) => b.kind === kind && b.remaining > 0),
        )
      )
        want.a1 = false;
      break;
    }
    case 'monk': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Flurry of Blows
      if (bossPos && cd.a1 <= 0 && distBoss <= reach(BOT_MELEE_RANGE + 20)) want.a1 = true; // Stunning Strike
      if (cd.a2 <= 0 && (inDanger || distBoss > 240)) want.a2 = true; // Step of the Wind (dash, self-heal)
      if (bossPos && cd.a3 <= 0 && distBoss <= reach(130)) want.a3 = true; // Quivering Palm
      break;
    }
    case 'sorcerer': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Chaos Bolt
      // Meteor roots mid-cast — smart sorcerers only cast when it's safe to stand still.
      const greedy = p.smart < 0.45;
      if (bossPos && cd.a1 <= 0 && (greedy || !inDanger) && distBoss > 150) want.a1 = true; // Meteor
      if (cd.a2 <= 0 && (hpFrac < panicAt || inDanger)) want.a2 = true; // Mirror Image
      if (
        want.a1 &&
        cd.a2 <= 0 &&
        bot.abilities?.a1.consumesSurge &&
        bot.abilities.a2.prepareSurge &&
        !bot.buffs.some((b) => b.kind === 'spellSurge' && b.remaining > 0)
      ) {
        want.a1 = false;
        want.a2 = true; // Prepare first, then commit Meteor on the following tick.
      }
      if (inDanger && cd.a3 <= 0) want.a3 = true; // Arcane Phase out of danger
      break;
    }
    case 'warlock': {
      if (hasTarget && cd.basic <= 0) want.basic = true; // Eldritch Blast
      if (bossPos && cd.a1 <= 0) want.a1 = true; // Hex toward boss
      if (bossPos && cd.a2 <= 0 && distBoss <= reach(140)) want.a2 = true; // Hellish Rebuke
      if (cd.a3 <= 0) want.a3 = true; // Dark One's Blessing on cooldown
      break;
    }
  }
  return want;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Emit a rising edge: press only what's wanted AND wasn't pressed last tick. */
function edge(want: ButtonState, prev: ButtonState): ButtonState {
  return {
    basic: want.basic && !prev.basic,
    a1: want.a1 && !prev.a1,
    a2: want.a2 && !prev.a2,
    a3: want.a3 && !prev.a3,
    revive: want.revive, // held, not edge-triggered (revive is a channel)
    // Subclass slots (Chaos Forge generic policy). `want` always carries them
    // (NO_BUTTONS defaults them false); `prev` may be a bare literal, so guard it.
    sub1: want.sub1 && !(prev.sub1 ?? false),
    sub2: want.sub2 && !(prev.sub2 ?? false),
  };
}

function pickNearestAdd(world: World, from: Vec2): { pos: Vec2 } | null {
  let best: { pos: Vec2 } | null = null;
  let bestD = Infinity;
  for (const a of world.adds) {
    if (a.hp <= 0 || a.charm) continue;
    const d = dist(from, a.pos);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

/** Nearest downed ally within reviving reach (not the bot itself). */
function pickReviveTarget(world: World, bot: Player): Player | null {
  let best: Player | null = null;
  let bestD = BOT_REVIVE_RANGE;
  for (const p of world.players) {
    if (p.id === bot.id || p.state !== 'downed') continue;
    const d = dist(bot.pos, p.pos);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function mostWounded(world: World): Player | null {
  let best: Player | null = null;
  let bestRatio = 1;
  for (const p of world.players) {
    if (p.state !== 'alive') continue;
    const ratio = p.hp / p.maxHp;
    if (ratio < bestRatio) {
      bestRatio = ratio;
      best = p;
    }
  }
  return best;
}

function woundedCount(world: World): number {
  let n = 0;
  for (const p of world.players) {
    if (p.state === 'alive' && p.hp / p.maxHp < 0.7) n++;
  }
  return n;
}

/** Normalize `v`, clamping magnitude to 1; fall back to `fallback` if degenerate. */
function clampMove(v: Vec2): Vec2 {
  const l = len(v);
  if (l < 1e-6) return { x: 0, y: 0 };
  if (l <= 1) return { x: v.x, y: v.y };
  return { x: v.x / l, y: v.y / l };
}

/** Unit direction of `v`, or `fallback` (already a unit vector) if degenerate. */
function safeDir(v: Vec2, fallback: Vec2): Vec2 {
  const n = normalize(v);
  if (n.x === 0 && n.y === 0) return { ...fallback };
  return n;
}

/** `v` rescaled to magnitude `m` (0 vector stays 0). */
function withMag(v: Vec2, m: number): Vec2 {
  const l = len(v);
  if (l < 1e-6) return { x: 0, y: 0 };
  return vscale(v, m / l);
}
