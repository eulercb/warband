/**
 * Warband — mid-fight CORRUPTION events. PURE TS (operates on a World).
 *
 * Seeded random beats that fire DURING a fight so even a boss you know stays
 * unpredictable (Hades encounters / RoR2 void seeds). Most punish — a scatter of
 * telegraphed strikes, erupting hazard vents, a ring that herds you inward — one
 * rewards (a healing rift), and one just roars the boss into a brief surge. They
 * compose with everything else (affixes, twins, terrain) because they act only
 * through the World's existing primitives: pending strikes, ground zones, add
 * waves and boss buffs.
 *
 * Normal hosted fights enable this scheduler, including the opener. Worlds
 * constructed without `corruption: true` leave the scheduler off.
 */
import type { World } from './world';
import type { CorruptionKind, Vec2 } from '../core/types';
import {
  ARENA_W,
  ARENA_H,
  CORRUPTION_FIRST_DELAY,
  CORRUPTION_INTERVAL,
  CORRUPTION_INTERVAL_JITTER,
  CORRUPTION_CYCLE_SPEEDUP,
  CORRUPTION_MIN_INTERVAL,
  CORRUPTION_RAIN_COUNT,
  CORRUPTION_RAIN_RADIUS,
  CORRUPTION_RAIN_FUSE,
  CORRUPTION_RAIN_DAMAGE,
  CORRUPTION_VENT_COUNT,
  CORRUPTION_VENT_RADIUS,
  CORRUPTION_VENT_FUSE,
  CORRUPTION_VENT_DAMAGE,
  CORRUPTION_VENT_POOL_DURATION,
  CORRUPTION_VENT_POOL_TICK,
  CORRUPTION_COLLAPSE_COUNT,
  CORRUPTION_COLLAPSE_FUSE,
  CORRUPTION_COLLAPSE_DAMAGE,
  CORRUPTION_SURGE_DURATION,
  CORRUPTION_SURGE_DMG_MULT,
  CORRUPTION_SURGE_MOVE_MULT,
  CORRUPTION_RIFT_RADIUS,
  CORRUPTION_RIFT_DURATION,
  CORRUPTION_RIFT_TICK_HEAL,
  CORRUPTION_SWARM_COUNT,
  HARDCORE_CORRUPTION_MULT,
  HARDCORE_TIME_BUDGET,
  HARDCORE_RAMP_TAU,
  HARDCORE_MIN_INTERVAL,
} from '../core/constants';
import { addCount } from '../content/scaling';
import { applyBuff, makeBuff } from '../combat/combat';
import { spawnZone } from '../combat/abilities';
import { dist, sub, wrapPos } from '../core/torus';
import { coverClearance } from './coverGeometry';
import { terrainOverlaps } from './terrain';

/** Display names shown on the center-screen banner + world floater. */
const NAMES: Record<CorruptionKind, string> = {
  enrageSurge: 'Enrage Surge',
  telegraphRain: 'Riftshard Rain',
  healingRift: 'Healing Rift',
  addSwarm: 'Add Swarm',
  ventEruption: 'Vent Eruption',
  collapsingArena: 'Collapsing Arena',
};

interface KindDef {
  kind: CorruptionKind;
  weight: number;
  /** Benevolent beat (drives a friendlier banner colour). */
  good?: boolean;
}

/** The beat table — punishing beats outweigh the single reward beat. */
const KINDS: KindDef[] = [
  { kind: 'enrageSurge', weight: 3 },
  { kind: 'telegraphRain', weight: 3 },
  { kind: 'ventEruption', weight: 3 },
  { kind: 'addSwarm', weight: 2 },
  { kind: 'collapsingArena', weight: 2 },
  { kind: 'healingRift', weight: 2, good: true },
];

/** Accent colour per beat (matches the incoming-strike telegraph tint). */
const COLORS: Record<CorruptionKind, number> = {
  enrageSurge: 0xff3b30,
  telegraphRain: 0x9b6cff,
  healingRift: 0x7dffa0,
  addSwarm: 0x7fd14a,
  ventEruption: 0xff7a1f,
  collapsingArena: 0xff5a5a,
};

/** Seeded delay before the first beat can fire (grace period + jitter). */
export function firstCorruptionDelay(world: World): number {
  const base = CORRUPTION_FIRST_DELAY + world.rng.range(0, CORRUPTION_INTERVAL_JITTER);
  // Hardcore opens the pressure early — the clock is already ticking.
  return world.hardcore ? base * HARDCORE_CORRUPTION_MULT : base;
}

/**
 * Seconds to the next beat — tightens each endless cycle, floored + jittered.
 * In a HARDCORE run beats come far more often AND accelerate the longer the fight
 * runs past the expected kill time (a death spiral for a party that can't close),
 * always floored so the wall stays dodgeable rather than instant.
 */
function nextDelay(world: World): number {
  const speed = Math.min(0.7, Math.max(0, world.scaling.cycle) * CORRUPTION_CYCLE_SPEEDUP);
  const base = CORRUPTION_INTERVAL * (1 - speed);
  const jitter = world.rng.range(-CORRUPTION_INTERVAL_JITTER, CORRUPTION_INTERVAL_JITTER);
  let delay = Math.max(CORRUPTION_MIN_INTERVAL, base + jitter);
  if (world.hardcore) {
    const over = Math.max(0, world.elapsed - HARDCORE_TIME_BUDGET);
    const ramp = HARDCORE_RAMP_TAU / (HARDCORE_RAMP_TAU + over); // → 0 as time drags
    delay = Math.max(HARDCORE_MIN_INTERVAL, delay * HARDCORE_CORRUPTION_MULT * ramp);
  }
  return delay;
}

/**
 * Advance the corruption scheduler by `dt`. Fires one beat when the timer runs
 * out, then reschedules. No-op while no boss is alive (nothing to corrupt).
 */
export function stepCorruption(world: World, dt: number): void {
  if (world.aliveBosses().length === 0) return;
  world.corruptionTimer -= dt;
  if (world.corruptionTimer > 0 || world.pendingStrikes.some((strike) => strike.arenaMark)) return;
  fireCorruption(world);
  world.corruptionTimer = nextDelay(world);
}

/** Weighted pick of the next beat, avoiding an immediate repeat of the last. */
function pickKind(world: World): KindDef {
  // Hardcore shows no mercy — the benevolent healing rift never rolls.
  const table = world.hardcore ? KINDS.filter((k) => !k.good) : KINDS;
  const pool = table.filter((k) => k.kind !== world.lastCorruption);
  const src = pool.length > 0 ? pool : table;
  const total = src.reduce((s, k) => s + k.weight, 0);
  let roll = world.rng.range(0, total);
  for (const k of src) {
    roll -= k.weight;
    if (roll <= 0) return k;
  }
  return src[src.length - 1];
}

/** The offline event lab uses this same event entry without changing the live scheduler. */
export function triggerCorruption(world: World, kind: CorruptionKind): void {
  fireCorruption(
    world,
    KINDS.find((def) => def.kind === kind),
  );
}

function fireCorruption(world: World, def = pickKind(world)): void {
  world.lastCorruption = def.kind;
  world.corruptionCount += 1;
  const center = partyCentroid(world);
  world.events.push({
    t: 'corruption',
    kind: def.kind,
    name: NAMES[def.kind],
    pos: center,
    good: def.good,
  });
  switch (def.kind) {
    case 'enrageSurge':
      return enrageSurge(world);
    case 'telegraphRain':
      return telegraphRain(world);
    case 'healingRift':
      return healingRift(world, center);
    case 'addSwarm':
      return addSwarm(world);
    case 'ventEruption':
      return ventEruption(world);
    case 'collapsingArena':
      return collapsingArena(world);
  }
}

// ---------------------------------------------------------------------------
// The beats
// ---------------------------------------------------------------------------

/** Every boss briefly roars: a temporary damage + speed empower window. */
function enrageSurge(world: World): void {
  for (const b of world.aliveBosses()) {
    applyBuff(
      b,
      makeBuff('damageDealt', CORRUPTION_SURGE_DMG_MULT, CORRUPTION_SURGE_DURATION, 'corruptSurge'),
    );
    applyBuff(
      b,
      makeBuff(
        'moveSpeed',
        CORRUPTION_SURGE_MOVE_MULT,
        CORRUPTION_SURGE_DURATION,
        'corruptSurgeMv',
      ),
    );
  }
}

function queueArenaPattern(
  world: World,
  kind: 'riftshard' | 'collapse',
  count: number,
  local: readonly (readonly [number, number])[],
  firstFuse: number,
  interval: number,
  damage: number,
  color: number,
): void {
  const heroes = world.players.filter((p) => p.state === 'alive');
  const offset = world.rng.int(0, Math.max(0, heroes.length - 1));
  const selected: { pos: Vec2; radius: number; contour: Vec2[] }[] = [];
  const pockets = Math.max(1, heroes.length);
  for (let i = 0; i < count; i++) {
    const hero = heroes[(offset + i) % heroes.length];
    const anchor = hero?.pos ?? { x: ARENA_W / 2, y: ARENA_H / 2 };
    const turn = world.rng.range(0, Math.PI * 2);
    const round = Math.floor(i / pockets);
    const reach = round === 0 ? 82 : round === 1 ? 185 : 285 + (round % 3) * 75;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = turn + (attempt * Math.PI) / 6;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const pos = wrapPos({ x: anchor.x + dx * reach, y: anchor.y + dy * reach });
      if (selected.some((previous) => dist(pos, previous.pos) < 166)) continue;
      if (world.obstacles.some((rock) => coverClearance(rock, pos) < 34)) continue;
      const contour = local.map(([x, y]) => ({ x: dx * x - dy * y, y: dy * x + dx * y }));
      const radius = Math.max(...contour.map((p) => Math.hypot(p.x, p.y)));
      // The short side gives a walking exit even across the torus seam.
      const hasExit = [-1, 1].some((side) => {
        const exit = wrapPos({ x: pos.x - dy * side * 137, y: pos.y + dx * side * 137 });
        return (
          world.obstacles.every((rock) => coverClearance(rock, exit) > 24) &&
          world.terrain.every((patch) => !terrainOverlaps(patch, exit, 24)) &&
          selected.every((patch) => !terrainOverlaps(patch, exit, 20))
        );
      });
      if (!hasExit) continue;
      selected.push({ pos, radius, contour });
      world.addPendingStrike({
        pos,
        radius,
        fuse: firstFuse + interval * i,
        damage,
        color,
        arenaMark: { kind, contour, followup: round === 0 ? true : undefined },
      });
      break;
    }
  }
}

/** Falling rift fragments, each with a fixed, staggered landing footprint. */
function telegraphRain(world: World): void {
  const r = CORRUPTION_RAIN_RADIUS;
  queueArenaPattern(
    world,
    'riftshard',
    CORRUPTION_RAIN_COUNT,
    [
      [-r, -16],
      [-54, -54],
      [45, -61],
      [r, -21],
      [81, 46],
      [13, 63],
      [-67, 48],
    ],
    CORRUPTION_RAIN_FUSE,
    0.21,
    CORRUPTION_RAIN_DAMAGE * world.bossDamageScalar(),
    COLORS.telegraphRain,
  );
}

/** Hazard vents erupt across the arena, leaving lingering pools (dynamic terrain). */
function ventEruption(world: World): void {
  const dmg = CORRUPTION_VENT_DAMAGE * world.bossDamageScalar();
  const poolTick = CORRUPTION_VENT_POOL_TICK * world.bossDamageScalar();
  for (let i = 0; i < CORRUPTION_VENT_COUNT; i++) {
    world.addPendingStrike({
      pos: randomArenaPoint(world, CORRUPTION_VENT_RADIUS),
      radius: CORRUPTION_VENT_RADIUS,
      fuse: CORRUPTION_VENT_FUSE,
      damage: dmg,
      color: COLORS.ventEruption,
      leaveZone: {
        kind: 'voidZone',
        duration: CORRUPTION_VENT_POOL_DURATION,
        tickDamage: poolTick,
      },
    });
  }
}

/** Broken shelves sink into temporary rubble that can still be crossed. */
function collapsingArena(world: World): void {
  queueArenaPattern(
    world,
    'collapse',
    CORRUPTION_COLLAPSE_COUNT,
    [
      [-155, -21],
      [-109, -64],
      [-27, -54],
      [47, -82],
      [139, -62],
      [153, 5],
      [102, 72],
      [21, 52],
      [-62, 79],
      [-139, 56],
    ],
    CORRUPTION_COLLAPSE_FUSE,
    0.29,
    CORRUPTION_COLLAPSE_DAMAGE * world.bossDamageScalar(),
    COLORS.collapsingArena,
  );
}

/** A seeded wave of adds boils up around the arena — a target-priority puzzle. */
function addSwarm(world: World): void {
  const count = addCount(world.scaling.playerCount) + CORRUPTION_SWARM_COUNT;
  world.spawnAddWave({ x: ARENA_W / 2, y: ARENA_H / 2 }, count, {
    hpMult: 0.8,
    minR: 300,
    maxR: 520,
  });
}

/** The benevolent beat: a healing rift blooms just off the band's heart. */
function healingRift(world: World, center: Vec2): void {
  const ang = world.rng.range(0, Math.PI * 2);
  const off = world.rng.range(120, 240);
  spawnZone(world, {
    kind: 'sanctuary',
    pos: {
      x: clampAxis(center.x + Math.cos(ang) * off, ARENA_W, CORRUPTION_RIFT_RADIUS),
      y: clampAxis(center.y + Math.sin(ang) * off, ARENA_H, CORRUPTION_RIFT_RADIUS),
    },
    radius: CORRUPTION_RIFT_RADIUS,
    side: 'player',
    ownerId: 0, // world-owned: heals without threat attribution
    damagePerTick: 0,
    healPerTick: CORRUPTION_RIFT_TICK_HEAL,
    duration: CORRUPTION_RIFT_DURATION,
  });
}

// ---------------------------------------------------------------------------
// Placement helpers
// ---------------------------------------------------------------------------

function clampAxis(v: number, max: number, margin: number): number {
  return Math.min(max - margin, Math.max(margin, v));
}

/** A random point inside the arena, kept `margin` clear of the edges. */
function randomArenaPoint(world: World, margin: number): Vec2 {
  return {
    x: world.rng.range(margin, ARENA_W - margin),
    y: world.rng.range(margin, ARENA_H - margin),
  };
}

function partyCentroid(world: World): Vec2 {
  const alive = world.players.filter((p) => p.state === 'alive');
  if (alive.length === 0) return { x: ARENA_W / 2, y: ARENA_H / 2 };
  const root = alive[0].pos;
  let x = 0;
  let y = 0;
  for (const p of alive) {
    const delta = sub(p.pos, root);
    x += delta.x;
    y += delta.y;
  }
  return wrapPos({ x: root.x + x / alive.length, y: root.y + y / alive.length });
}
