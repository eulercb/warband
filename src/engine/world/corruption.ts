import { encounterBrood } from '../content/encounterBrood';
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
  CORRUPTION_VENT_FUSE,
  CORRUPTION_VENT_DAMAGE,
  CORRUPTION_COLLAPSE_COUNT,
  CORRUPTION_COLLAPSE_FUSE,
  CORRUPTION_COLLAPSE_DAMAGE,
  CORRUPTION_SURGE_DURATION,
  CORRUPTION_SURGE_WINDUP,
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
  addSwarm: 'Reinforcements',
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
  if (
    world.corruptionTimer > 0 ||
    world.pendingStrikes.some(
      (strike) =>
        strike.arenaMark && strike.arenaMark.kind !== 'terrainSurge' && strike.splitSource == null,
    )
  )
    return;
  if (world.corruptionSurgeWindup > 0) return;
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
    name: def.kind === 'addSwarm' ? encounterBrood(world.monsterDef.id).name : NAMES[def.kind],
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
  world.corruptionSurgeWindup = CORRUPTION_SURGE_WINDUP;
}

export function advanceCorruptionSurge(world: World, dt: number): void {
  if (world.corruptionSurgeWindup <= 0) return;
  world.corruptionSurgeWindup = Math.max(0, world.corruptionSurgeWindup - dt);
  if (world.corruptionSurgeWindup > 0) return;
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
  kind: 'riftshard' | 'collapse' | 'vent',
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
        arenaMark: { kind, contour, followup: round === 0 && kind !== 'vent' ? true : undefined },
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

/** Magma climbs along seeded cracks, then leaves room for a riskier short route as it cools. */
function ventEruption(world: World): void {
  queueArenaPattern(
    world,
    'vent',
    CORRUPTION_VENT_COUNT,
    [
      [-146, -17],
      [-108, -42],
      [-50, -21],
      [12, -57],
      [84, -33],
      [134, -9],
      [105, 31],
      [45, 47],
      [-18, 25],
      [-80, 45],
      [-137, 15],
    ],
    CORRUPTION_VENT_FUSE,
    0.31,
    CORRUPTION_VENT_DAMAGE * world.bossDamageScalar(),
    COLORS.ventEruption,
  );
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

/** Announced entrances let the party choose which flank to intercept. */
function addSwarm(world: World): void {
  const heroes = world.players.filter((hero) => hero.state === 'alive');
  const center = partyCentroid(world);
  const sites: { pos: Vec2; angle: number }[] = [];
  const mouths = Math.max(3, heroes.length);
  const turn = world.rng.range(0, Math.PI * 2);
  for (let i = 0; i < mouths; i++) {
    const anchor = heroes[i % heroes.length]?.pos ?? center;
    const reach = i === mouths - 1 ? 345 : 215;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = turn + i * 2.399963 + (attempt * Math.PI) / 6;
      const pos = wrapPos({
        x: anchor.x + Math.cos(angle) * reach,
        y: anchor.y + Math.sin(angle) * reach,
      });
      if (sites.some((site) => dist(pos, site.pos) < 168)) continue;
      if (heroes.some((hero) => dist(hero.pos, pos) < 100)) continue;
      if (world.obstacles.some((rock) => coverClearance(rock, pos) < 42)) continue;
      if (world.terrain.some((patch) => terrainOverlaps(patch, pos, 36))) continue;
      sites.push({ pos, angle });
      break;
    }
  }
  const { appearance } = encounterBrood(world.monsterDef.id);
  const count = addCount(world.scaling.playerCount) + CORRUPTION_SWARM_COUNT;
  sites.forEach(({ pos, angle }, i) => {
    const role = i === sites.length - 1 ? 'brute' : 'runner';
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const contour = [
      [-45, -16],
      [-25, -34],
      [21, -29],
      [44, -9],
      [37, 21],
      [4, 31],
      [-37, 20],
    ].map(([x, y]) => ({ x: dx * x - dy * y, y: dy * x + dx * y }));
    world.addPendingStrike({
      pos,
      radius: 49,
      fuse: 1.6 + 0.52 * i,
      damage: 0,
      color: COLORS.addSwarm,
      arenaMark: {
        kind: 'burrow',
        contour,
        emergence: {
          role,
          appearance,
          count: Math.floor(count / sites.length) + Number(i < count % sites.length),
        },
      },
    });
  });
}

/** Give separated heroes a reachable source while keeping heal footprints disjoint. */
function healingRift(world: World, center: Vec2): void {
  const living = world.players.filter((p) => p.state === 'alive');
  const anchors = living.length ? living.map((p) => p.pos) : [center];
  const sources: Vec2[] = [];
  const radius = CORRUPTION_RIFT_RADIUS;
  for (const anchor of anchors) {
    if (sources.some((source) => dist(source, anchor) < 175)) continue;
    const angle = world.rng.range(0, Math.PI * 2);
    const candidates = Array.from({ length: 8 }, (_, i) => {
      const turn = angle + (i * Math.PI) / 4;
      return wrapPos({ x: anchor.x + Math.cos(turn) * 112, y: anchor.y + Math.sin(turn) * 112 });
    });
    candidates.push(anchor);
    const isolated = (pos: Vec2) => sources.every((source) => dist(source, pos) > radius * 2 + 48);
    const pos =
      candidates.find(
        (spot) =>
          isolated(spot) &&
          world.obstacles.every((rock) => coverClearance(rock, spot) > 38) &&
          world.terrain.every((patch) => !terrainOverlaps(patch, spot, 27)),
      ) ?? candidates.find(isolated);
    if (!pos) continue;
    sources.push(pos);
    spawnZone(world, {
      kind: 'sanctuary',
      healingRift: true,
      pos,
      radius,
      side: 'player',
      ownerId: 0,
      damagePerTick: 0,
      healPerTick: CORRUPTION_RIFT_TICK_HEAL,
      duration: CORRUPTION_RIFT_DURATION,
    });
  }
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
