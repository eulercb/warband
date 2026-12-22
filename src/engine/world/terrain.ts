import { coverClearance, segmentHitsCover } from './coverGeometry';
import type { Obstacle } from '../core/types';
import type { CryptLayout } from './cryptLayout';
/**
 * Warband — per-run PROCEDURAL terrain generation. PURE TS.
 *
 * Terrain is a set of themed environmental hazards laid out at fight start.
 * It is generated deterministically from the run seed so the host
 * and every client agree without extra syncing, and it is themed by the boss:
 * magma in the dragon's lair, swamp in the troll's forest, cursed ice and
 * death-fog in the lich's crypt. Twin encounters blend BOTH bosses' themes.
 *
 * Instead of pure random scatter, each fight rolls a LAYOUT ARCHETYPE — a
 * winding river of hazard, pool clusters, a ring around the arena's heart, a
 * sweeping crescent, or the classic scatter — so arenas read as designed
 * spaces while staying different every run. Patches slow and/or damage players
 * who stand in them (see world.ts `updateTerrain`), turning the flat arena
 * into a positioning puzzle.
 */
import type {
  MonsterId,
  TerrainKind,
  TerrainPatch,
  TerrainSurgeKind,
  TerrainSurgeMaterial,
  Vec2,
} from '../core/types';
import { dist, sub } from '../core/torus';
import { clamp, Rng, shuffled } from '../core/math';
import {
  ARENA_W,
  ARENA_H,
  PLAYER_SPAWN_Y,
  TERRAIN_MIN_RADIUS,
  TERRAIN_MAX_RADIUS,
  TERRAIN_MAX_PATCHES,
  TERRAIN_SPAWN_CLEARANCE,
  TERRAIN_TICK_INTERVAL,
  TERRAIN_ABYSS_CORE_FRAC,
} from '../core/constants';

/** Static balance profile for one terrain kind (per-tick = per 0.5s). */
interface TerrainProfile {
  kind: TerrainKind;
  damagePerTick: number; // to players inside
  slowMult: number; // moveSpeed mult while inside (1 = none)
  slowDuration: number; // s the slow lingers after leaving
  /** Relative selection weight within a theme. */
  weight: number;
  /**
   * Bottomless lethal-core radius as a FRACTION of the patch radius (the abyss).
   * A surge that drags a hero this deep plunges them to an environmental death
   * (item 28). Absent = no lethal core.
   */
  lethalFrac?: number;
}

const PROFILES: Record<TerrainKind, TerrainProfile> = {
  rubble: { kind: 'rubble', damagePerTick: 0, slowMult: 0.68, slowDuration: 0.3, weight: 0 },
  magma: { kind: 'magma', damagePerTick: 9, slowMult: 0.6, slowDuration: 1.2, weight: 3 },
  ember: { kind: 'ember', damagePerTick: 0, slowMult: 0.7, slowDuration: 1.0, weight: 2 },
  swamp: { kind: 'swamp', damagePerTick: 4, slowMult: 0.5, slowDuration: 1.6, weight: 3 },
  bog: { kind: 'bog', damagePerTick: 0, slowMult: 0.45, slowDuration: 1.8, weight: 2 },
  ice: { kind: 'ice', damagePerTick: 0, slowMult: 0.5, slowDuration: 0.6, weight: 3 },
  deathfog: { kind: 'deathfog', damagePerTick: 6, slowMult: 0.85, slowDuration: 1.0, weight: 2 },
  // Signature terrains (item 28). The abyss carries a bottomless lethal core.
  tide: { kind: 'tide', damagePerTick: 3, slowMult: 0.4, slowDuration: 1.4, weight: 3 },
  abyss: {
    kind: 'abyss',
    damagePerTick: 11,
    slowMult: 0.7,
    slowDuration: 1.0,
    weight: 2,
    lethalFrac: TERRAIN_ABYSS_CORE_FRAC,
  },
  // Signature terrains (item 28 follow-up): the vampire's blood-mire (heavy slow,
  // steady drain) and the demon's brimstone fissures (heavy burn). Both SURGE with
  // a non-lethal pull (see world.TERRAIN_SURGE) so they threaten position, not just HP.
  bloodmire: { kind: 'bloodmire', damagePerTick: 6, slowMult: 0.4, slowDuration: 1.5, weight: 3 },
  brimstone: { kind: 'brimstone', damagePerTick: 12, slowMult: 0.7, slowDuration: 1.0, weight: 3 },
};

/**
 * The signature terrains (item 28 + follow-up): a boss's home ground that reads
 * as its own and — unlike the six generic themes — carries a mechanic (a lethal
 * core or a telegraphed surge-pull), so more marquee bosses fight on distinctive,
 * positionally-relevant terrain. Exported so tests can assert the breadth target.
 */
export const SIGNATURE_TERRAINS: ReadonlySet<TerrainKind> = new Set([
  'tide',
  'abyss',
  'bloodmire',
  'brimstone',
]);

export function isTerrainSurgeKind(kind: TerrainKind): kind is TerrainSurgeKind {
  return SIGNATURE_TERRAINS.has(kind);
}

function fitSurgeGround(patch: TerrainPatch): TerrainPatch {
  if (!isTerrainSurgeKind(patch.kind)) return patch;
  return fitSurgeContour(patch, patch.kind);
}

function fitSurgeContour(patch: TerrainPatch, material: TerrainSurgeKind): TerrainPatch {
  const contour = terrainSurgeContour(patch, material);
  // Placement reserved the original radius around the party and boss spawns.
  const scale = patch.radius / Math.max(...contour.map((p) => Math.hypot(p.x, p.y)));
  return { ...patch, contour: contour.map((p) => ({ x: p.x * scale, y: p.y * scale })) };
}

/** The Event Lab uses the same damage, slow and lethal core as a rolled patch. */
export function makeSurgeLabPatch(
  material: TerrainSurgeMaterial,
  id: number,
  pos: Vec2,
): TerrainPatch {
  const kind = material === 'cinderwash' ? 'magma' : material;
  const profile = PROFILES[kind];
  const radius = 145;
  return fitSurgeContour(
    {
      id,
      kind,
      pos,
      radius,
      damagePerTick: profile.damagePerTick,
      slowMult: profile.slowMult,
      slowDuration: profile.slowDuration,
      tickAccum: 0,
      lethalRadius: profile.lethalFrac ? radius * profile.lethalFrac : undefined,
    },
    material === 'cinderwash' ? 'brimstone' : material,
  );
}

/** Seeded bearing and contour for one pulse, without consuming the combat RNG. */
export function terrainSurgePulse(patch: TerrainPatch, material: TerrainSurgeKind, round: number) {
  const rest = terrainSurgeContour(patch, material);
  const flowAngle = ((patch.variant ?? patch.id) * 1.618034 + round * 2.399963) % (Math.PI * 2);
  const amplitude = material === 'tide' ? 0.24 : material === 'bloodmire' ? 0.21 : 0.18;
  const contour = rest.map((point, i) => {
    const a = Math.atan2(point.y, point.x) - flowAngle;
    const front = Math.max(0, Math.cos(a));
    const shear = Math.cos(2 * a + round * 0.52);
    const brokenEdge = Math.sin(i * 1.69 + flowAngle * 3) * 0.045;
    const stretch = 0.88 + amplitude * front ** 2 + 0.1 * shear + brokenEdge;
    const length = Math.hypot(point.x, point.y);
    const core = patch.lethalRadius ?? 0;
    const scale = Math.max(stretch, core / Math.max(length, 1e-6));
    return { x: point.x * scale, y: point.y * scale };
  });
  return { contour, flowAngle };
}

/** The surge inherits its source footprint or builds one for older circular patches. */
export function terrainSurgeContour(patch: TerrainPatch, material: TerrainSurgeKind): Vec2[] {
  if (patch.contour) return patch.contour.map(({ x, y }) => ({ x, y }));
  const turn = (patch.variant ?? patch.id) * 2.399963;
  return Array.from({ length: 26 }, (_, i) => {
    const angle = (i / 26) * Math.PI * 2;
    const lobes =
      material === 'tide' ? 2 : material === 'bloodmire' ? 3 : material === 'brimstone' ? 5 : 4;
    const roughness = material === 'tide' ? 0.055 : material === 'bloodmire' ? 0.1 : 0.14;
    const wave =
      0.96 +
      roughness * Math.sin(angle * lobes + 0.2) +
      roughness * 0.38 * Math.sin(i * 2.47 + turn);
    const x = Math.cos(angle) * patch.radius * wave * (material === 'brimstone' ? 1.2 : 1.1);
    const y = Math.sin(angle) * patch.radius * wave * (material === 'tide' ? 0.74 : 0.9);
    return {
      x: x * Math.cos(turn) - y * Math.sin(turn),
      y: (x * Math.sin(turn) + y * Math.cos(turn)) * (patch.aspect ?? 1),
    };
  });
}

/**
 * Which terrain kinds each boss's arena is themed with. Fiery brutes get magma,
 * forest/swamp beasts get bog, and undead/cold things get ice + death-fog. Any
 * boss without an explicit theme falls back to a varied mix.
 */
const THEMES: Partial<Record<MonsterId, TerrainKind[]>> = {
  // Fire / infernal
  dragon: ['magma', 'ember'],
  kobold: ['magma', 'ember'],
  wisp: ['ember', 'magma'],
  manticore: ['ember', 'magma'],
  // Forest / swamp / venom
  troll: ['swamp', 'bog'],
  treant: ['swamp', 'bog'],
  spider: ['swamp', 'bog'],
  gnoll: ['swamp', 'bog'],
  owlbear: ['swamp', 'bog'],
  basilisk: ['swamp', 'bog'],
  mudGolem: ['swamp', 'bog'],
  goblin: ['bog', 'ember'],
  // item 61: the Bandit Captain is an EASY-tier boss, so its arena could seed a
  // fresh run's opener; the abyss (the game's only instant-death terrain) is far
  // too harsh for the tier that fights first. Re-themed to a mundane scoundrel
  // camp (muddy ground, smoky fires) and the lethal chasm moved to the hard-tier
  // Archlich below, so terrain lethality tracks tier.
  bandit: ['bog', 'ember'],
  direwolf: ['bog', 'swamp'],
  minotaur: ['swamp', 'bog'],
  fae: ['swamp', 'ember'],
  // Signature arenas (item 28 + follow-up): the Kraken drags you into a surging
  // ocean, the Demon Lord over molten brimstone fissures, and (item 61) the
  // hard-tier Archlich holds court on the lip of a bottomless black chasm — the
  // abyss's instant-death core belongs to a late, high-tier fight, not an opener.
  kraken: ['tide', 'bog'],
  demon: ['brimstone', 'magma'],
  // Frost / undead
  lich: ['ice', 'deathfog'],
  archlich: ['abyss', 'deathfog'],
  wraith: ['ice', 'deathfog'],
  zombie: ['deathfog', 'bog'],
  // The Vampire Lord holds court over a mire of spilled blood.
  vampire: ['bloodmire', 'deathfog'],
  deathknight: ['ice', 'deathfog'],
  frostGiant: ['ice', 'ember'],
  mindflayer: ['deathfog', 'ice'],
  // Stone / construct
  animatedArmor: ['ember', 'ice'],
  gargoyle: ['ember', 'ice'],
  cyclops: ['ember', 'bog'],
  ettin: ['bog', 'ember'],
  orc: ['ember', 'bog'],
  beholder: ['deathfog', 'ember'],
  harpy: ['ember', 'bog'],
};

/** A varied mix used when a boss has no explicit terrain theme. */
const DEFAULT_THEME: TerrainKind[] = ['ember', 'bog', 'ice'];

/** How the arena's hazards are arranged this run. Rolled from the seed. */
export type TerrainLayout = 'scatter' | 'river' | 'pools' | 'ring' | 'crescent';

const LAYOUTS: TerrainLayout[] = ['scatter', 'river', 'pools', 'ring', 'crescent'];

/** Weighted pick of a terrain kind from a theme list. */
function pickKind(rng: Rng, kinds: TerrainKind[]): TerrainKind {
  const total = kinds.reduce((s, k) => s + PROFILES[k].weight, 0);
  let roll = rng.range(0, total);
  for (const k of kinds) {
    roll -= PROFILES[k].weight;
    if (roll <= 0) return k;
  }
  return kinds[kinds.length - 1];
}

/** The combined theme for an encounter (twin fights blend both bosses'). */
export function themeFor(monsterIds: MonsterId[]): TerrainKind[] {
  const kinds: TerrainKind[] = [];
  for (const id of monsterIds) {
    for (const k of THEMES[id] ?? DEFAULT_THEME) {
      if (!kinds.includes(k)) kinds.push(k);
    }
  }
  return kinds.length > 0 ? kinds : [...DEFAULT_THEME];
}

const CRYPT_FROST_SHELF = [
  [0.99, -0.03],
  [0.87, 0.23],
  [0.58, 0.34],
  [0.36, 0.28],
  [0.18, 0.4],
  [-0.31, 0.35],
  [-0.57, 0.24],
  [-0.85, 0.31],
  [-0.97, 0.08],
  [-0.82, -0.15],
  [-0.61, -0.22],
  [-0.5, -0.15],
  [-0.35, -0.3],
  [0.02, -0.35],
  [0.41, -0.29],
  [0.61, -0.13],
  [0.77, -0.2],
];
const CRYPT_FROST_TONGUE = [
  [0.96, -0.13],
  [0.72, 0.06],
  [0.42, 0.17],
  [0.22, 0.15],
  [0.02, 0.29],
  [-0.31, 0.38],
  [-0.66, 0.33],
  [-0.91, 0.18],
  [-0.92, -0.02],
  [-0.68, -0.2],
  [-0.42, -0.25],
  [-0.34, -0.16],
  [-0.2, -0.25],
  [0.13, -0.2],
  [0.6, -0.23],
];

/** Keep the host's contact vertices compact when sent in JSON snapshots. */
function contourPoint(x: number, y: number): Vec2 {
  return { x: Math.round(x * 4) / 4, y: Math.round(y * 4) / 4 };
}

/** The opening hazard layout comes from the seeded pockets selected for this encounter. */
export function generateCryptTerrain(
  layout: CryptLayout,
  ids: MonsterId[],
  seed: number,
  allocId: () => number,
): TerrainPatch[] {
  const patches: TerrainPatch[] = [];
  const place = (kind: TerrainKind, x: number, y: number, radius: number) => {
    const profile = PROFILES[kind];
    const patch: TerrainPatch = {
      id: allocId(),
      kind,
      pos: { x, y },
      radius,
      tickAccum: 0,
      damagePerTick: profile.damagePerTick,
      slowMult: profile.slowMult,
      slowDuration: profile.slowDuration,
      lethalRadius: profile.lethalFrac && profile.lethalFrac * radius,
    };
    patches.push(patch);
    return patch;
  };
  const frostShapes = [CRYPT_FROST_SHELF, CRYPT_FROST_TONGUE];
  layout.frost.forEach(({ x, y }, index) => {
    const frost = place('ice', x, y, [165, 130][index]);
    frost.contour = frostShapes[index].map(([dx, dy]) =>
      contourPoint(dx * frost.radius, dy * frost.radius),
    );
  });
  layout.fog.forEach(({ x, y }, index) => {
    const random = new Rng((seed ^ (0xa83e2b6d + index)) >>> 0);
    const fog = place('deathfog', x, y, 118);
    fog.roam = {
      random,
      target: { ...fog.pos },
      phase: random.range(0, Math.PI * 2),
      speed: random.range(36, 49),
      side: index % 2 === 0 ? 1 : -1,
      retargetAt: 0,
    };
    sampleFogContour(fog, fog.roam.phase);
  });
  layout.accents.forEach(({ x, y }, index) => {
    const kind = themeFor([ids[index + 1]])[0];
    // Each secondary boss adds its own patch. Keep a lethal core circular.
    place(kind, x, y, 78).aspect = 1;
  });
  return patches;
}

/** Separate flows leave dry passages, even when a secondary boss adds a hazard. */
export function generateDragonTerrain(
  ids: MonsterId[],
  seed: number,
  spawns: readonly { pos: Vec2; radius: number }[],
  allocId: () => number,
): TerrainPatch[] {
  const random = new Rng(seed ^ 0x6714b9a3);
  const sites = shuffled(
    random,
    Array.from({ length: 20 }, (_, i) => ({
      x: (ARENA_W * ((i % 5) + 0.5)) / 5 + random.range(-72, 72),
      y: (ARENA_H * (Math.floor(i / 5) + 0.5)) / 4 + random.range(-77, 77),
    })),
  );
  const magmaCount = random.int(3, 4);
  const kinds: TerrainKind[] = [
    ...Array<TerrainKind>(magmaCount).fill('magma'),
    ...Array<TerrainKind>(random.int(2, 3)).fill('ember'),
    ...ids.slice(1).map((id) => themeFor([id])[0]),
  ];
  const patches: TerrainPatch[] = [];
  for (const [indexInLayout, kind] of kinds.entries()) {
    const volcanic = kind === 'magma' || kind === 'ember';
    const radius = volcanic ? random.int(86, 132) : 75;
    const index = sites.findIndex(
      (pos) =>
        spawns.every((actor) => dist(pos, actor.pos) > radius + actor.radius + 76) &&
        patches.every((patch) => dist(pos, patch.pos) > radius + patch.radius + 90),
    );
    if (index < 0) continue;
    const [pos] = sites.splice(index, 1);
    const profile = PROFILES[kind];
    const patch: TerrainPatch = {
      id: allocId(),
      kind,
      pos,
      radius,
      tickAccum: 0,
      damagePerTick: profile.damagePerTick,
      slowMult: profile.slowMult,
      slowDuration: profile.slowDuration,
      variant: random.int(0, 0xffff),
      lethalRadius: profile.lethalFrac && profile.lethalFrac * radius,
    };
    if (volcanic) {
      if (indexInLayout < kinds.length - (ids.length - 1))
        patch.dragonBank = kind === 'magma' ? 'hot' : 'cool';
      const heading = random.range(0, Math.PI * 2);
      const width = random.range(0.36, 0.67);
      patch.contour = Array.from({ length: 19 }, (_, i) => {
        const angle = (i / 19) * Math.PI * 2;
        const reach = radius * random.range(0.69, 0.98);
        const x = Math.cos(angle) * reach;
        const y = Math.sin(angle) * reach * width;
        return contourPoint(
          x * Math.cos(heading) - y * Math.sin(heading),
          x * Math.sin(heading) + y * Math.cos(heading),
        );
      });
    }
    patches.push(patch);
  }
  return patches;
}

const FOG_SAMPLE_ANGLES = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2);

const FOG_TURNS = [0, Math.PI / 8, Math.PI / 4, (3 * Math.PI) / 8, Math.PI / 2, (5 * Math.PI) / 8];

/** Follow independently seeded waypoints, steering wide of masonry and the arena seam. */
export function moveCryptFog(
  t: TerrainPatch,
  elapsed: number,
  dt: number,
  cover: readonly Obstacle[],
): void {
  const roam = t.roam;
  if (!roam) return;
  const edge = t.radius + 12;
  const clear = ({ x, y }: Vec2) =>
    x >= edge &&
    x <= ARENA_W - edge &&
    y >= edge &&
    y <= ARENA_H - edge &&
    cover.every((item) => coverClearance(item, { x, y }) >= t.radius);
  const retarget = () => {
    roam.retargetAt = elapsed + 34;
    for (let i = 0; i < 12; i++) {
      const candidate = {
        x: roam.random.range(edge, ARENA_W - edge),
        y: roam.random.range(edge, ARENA_H - edge),
      };
      if (!clear(candidate)) continue;
      roam.target = candidate;
      return;
    }
    roam.target = { ...t.pos };
  };
  if (
    elapsed >= roam.retargetAt ||
    Math.hypot(roam.target.x - t.pos.x, roam.target.y - t.pos.y) < 20
  )
    retarget();
  const heading = Math.atan2(roam.target.y - t.pos.y, roam.target.x - t.pos.x);
  const distance = roam.speed * dt;
  const lookAhead = Math.max(distance, 14);
  for (const turn of FOG_TURNS) {
    const offsets = turn === 0 ? [0] : [turn * roam.side, -turn * roam.side];
    for (const offset of offsets) {
      const x = Math.cos(heading + offset);
      const y = Math.sin(heading + offset);
      const ahead = { x: t.pos.x + x * lookAhead, y: t.pos.y + y * lookAhead };
      if (
        !clear(ahead) ||
        cover.some((item) => segmentHitsCover(item, t.pos, ahead, t.radius - 1e-6))
      )
        continue;
      t.pos.x += x * distance;
      t.pos.y += y * distance;
      sampleFogContour(t, elapsed * 0.83 + roam.phase);
      return;
    }
  }
  retarget();
  sampleFogContour(t, elapsed * 0.83 + roam.phase);
}

function sampleFogContour(t: TerrainPatch, phase: number): void {
  t.contour = FOG_SAMPLE_ANGLES.map((angle) => {
    const radial =
      t.radius *
      (0.77 +
        0.12 * Math.sin(3 * angle + phase) +
        0.075 * Math.cos(5 * angle - 1.23 * phase) +
        0.035 * Math.sin(2 * angle + 0.7 * phase));
    return contourPoint(radial * Math.cos(angle), radial * Math.sin(angle) * 0.62);
  });
}

type TerrainFootprint = Pick<TerrainPatch, 'pos' | 'radius' | 'aspect' | 'contour'>;

/** Patches include the actor's contact margin. A contour uses circle/polygon overlap. */
export function terrainOverlaps(t: TerrainFootprint, pos: Vec2, margin: number): boolean {
  const delta = sub(pos, t.pos);
  if (t.contour) {
    if (Math.abs(delta.x) > t.radius + margin || Math.abs(delta.y) > t.radius + margin)
      return false;
    return contourBoundary(t.contour, delta).distance <= margin;
  }
  const rx = t.radius + margin;
  const ry = t.radius * (t.aspect ?? 1) + margin;
  return (delta.x / rx) ** 2 + (delta.y / ry) ** 2 <= 1;
}

/** Flee through the closest contour edge, including the requested clearance. */
export function terrainEscape(t: TerrainFootprint, pos: Vec2, margin: number): Vec2 | null {
  const delta = sub(pos, t.pos);
  if (t.contour) {
    if (Math.abs(delta.x) > t.radius + margin || Math.abs(delta.y) > t.radius + margin) return null;
    const { distance, outward } = contourBoundary(t.contour, delta);
    if (distance > margin) return null;
    const strength = margin - distance + 1;
    return { x: outward.x * strength, y: outward.y * strength };
  }
  if (!terrainOverlaps(t, pos, margin)) return null;
  const distance = Math.hypot(delta.x, delta.y);
  if (distance < 1e-6) return { x: 0, y: 0 };
  const strength = Math.max(1, t.radius + margin - distance + 1) / distance;
  return { x: delta.x * strength, y: delta.y * strength };
}

/** Signed distance to a clockwise polygon and the local direction out of it. */
function contourBoundary(contour: Vec2[], point: Vec2): { distance: number; outward: Vec2 } {
  let inside = false;
  let distanceSquared = Infinity;
  let dx = 0;
  let dy = 0;
  let nearestEdgeX = 0;
  let nearestEdgeY = 0;
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i];
    const b = contour[(i + 1) % contour.length];
    const edgeX = b.x - a.x;
    const edgeY = b.y - a.y;
    const edgeLengthSquared = edgeX * edgeX + edgeY * edgeY;
    if (edgeLengthSquared === 0) continue;
    if (a.y > point.y !== b.y > point.y && point.x < a.x + ((point.y - a.y) * edgeX) / edgeY)
      inside = !inside;
    const projection = ((point.x - a.x) * edgeX + (point.y - a.y) * edgeY) / edgeLengthSquared;
    const along = clamp(projection, 0, 1);
    const distanceX = point.x - (a.x + along * edgeX);
    const distanceY = point.y - (a.y + along * edgeY);
    const squared = distanceX * distanceX + distanceY * distanceY;
    if (squared >= distanceSquared) continue;
    distanceSquared = squared;
    dx = distanceX;
    dy = distanceY;
    nearestEdgeX = edgeX;
    nearestEdgeY = edgeY;
  }
  const distance = Math.sqrt(distanceSquared);
  if (distance < 1e-6) {
    const edgeLength = Math.hypot(nearestEdgeX, nearestEdgeY);
    return {
      distance: 0,
      outward: { x: nearestEdgeY / edgeLength, y: -nearestEdgeX / edgeLength },
    };
  }
  const signed = inside ? -distance : distance;
  return { distance: signed, outward: { x: dx / signed, y: dy / signed } };
}

/** Reserved keep-clear anchors: party spawn strip (bottom center) + boss start. */
const SPAWN_ANCHOR: Vec2 = { x: ARENA_W / 2, y: PLAYER_SPAWN_Y };
const BOSS_ANCHOR: Vec2 = { x: ARENA_W / 2, y: 300 };

/**
 * Build the terrain for one run. `seed` is the run seed; `allocId` mints entity
 * ids from the World so terrain shares the id space with everything else. The
 * boss's opening position and the party's spawn strip are kept clear so nobody
 * starts inside a hazard. Accepts every boss of the encounter so twin fights
 * mix both arenas' themes. (A single MonsterId is accepted for compatibility.)
 */
export function generateTerrain(
  monsterIds: MonsterId | MonsterId[],
  seed: number,
  allocId: () => number,
): TerrainPatch[] {
  // Dedicated RNG derived from the run seed so terrain layout is reproducible
  // on clients and does NOT perturb the world's own RNG stream.
  const rng = new Rng((seed ^ 0x9e3779b9) >>> 0);
  const ids = Array.isArray(monsterIds) ? monsterIds : [monsterIds];
  const kinds = themeFor(ids);
  const layout = LAYOUTS[rng.int(0, LAYOUTS.length - 1)];

  const anchors = layoutAnchors(rng, layout);
  const patches: TerrainPatch[] = [];
  for (const a of anchors) {
    if (patches.length >= TERRAIN_MAX_PATCHES) break;
    if (near(a.pos, SPAWN_ANCHOR, a.radius + TERRAIN_SPAWN_CLEARANCE)) continue;
    if (near(a.pos, BOSS_ANCHOR, a.radius + TERRAIN_SPAWN_CLEARANCE)) continue;
    // Scatter keeps patches apart; structured layouts intentionally overlap.
    if (layout === 'scatter' && patches.some((p) => near(a.pos, p.pos, a.radius + p.radius - 30)))
      continue;
    const profile = PROFILES[pickKind(rng, kinds)];
    patches.push({
      id: allocId(),
      kind: profile.kind,
      pos: a.pos,
      radius: a.radius,
      damagePerTick: profile.damagePerTick,
      slowMult: profile.slowMult,
      slowDuration: profile.slowDuration,
      tickAccum: 0,
      variant: rng.int(0, 0xffff),
      lethalRadius: profile.lethalFrac ? a.radius * profile.lethalFrac : undefined,
    });
  }
  // A degenerate roll (every anchor rejected by the clearance rules) falls back
  // to one classic blob at a spot known to satisfy them, so no arena is bare.
  if (patches.length === 0) {
    const profile = PROFILES[pickKind(rng, kinds)];
    patches.push({
      id: allocId(),
      kind: profile.kind,
      pos: { x: ARENA_W * 0.5 + 340, y: ARENA_H * 0.5 },
      radius: TERRAIN_MIN_RADIUS,
      damagePerTick: profile.damagePerTick,
      slowMult: profile.slowMult,
      slowDuration: profile.slowDuration,
      tickAccum: 0,
      variant: rng.int(0, 0xffff),
      lethalRadius: profile.lethalFrac ? TERRAIN_MIN_RADIUS * profile.lethalFrac : undefined,
    });
  }
  return patches.map(fitSurgeGround);
}

/** Candidate patch positions/radii for a layout archetype. */
function layoutAnchors(rng: Rng, layout: TerrainLayout): Array<{ pos: Vec2; radius: number }> {
  const out: Array<{ pos: Vec2; radius: number }> = [];
  const rr = (lo: number, hi: number): number => rng.range(lo, hi);

  switch (layout) {
    case 'scatter': {
      // The classic look: 3-5 independent blobs, generous attempts budget.
      const count = rng.int(3, 5);
      for (let i = 0; i < count * 4 && out.length < count; i++) {
        const radius = rr(TERRAIN_MIN_RADIUS, TERRAIN_MAX_RADIUS);
        out.push({
          pos: { x: rr(radius, ARENA_W - radius), y: rr(radius, ARENA_H - radius) },
          radius,
        });
      }
      break;
    }
    case 'river': {
      // A winding band of hazard crossing the arena horizontally (or vertically),
      // built from a chain of overlapping small patches. Leaves fordable gaps.
      const vertical = rng.next() < 0.4;
      const steps = rng.int(6, 9);
      let t = vertical ? rr(120, ARENA_H * 0.25) : rr(120, ARENA_W * 0.25);
      let cross = vertical ? rr(ARENA_W * 0.25, ARENA_W * 0.75) : rr(ARENA_H * 0.3, ARENA_H * 0.7);
      const advance = ((vertical ? ARENA_H : ARENA_W) - 2 * t) / steps;
      for (let i = 0; i < steps; i++) {
        if (rng.next() < 0.2) {
          // a ford — skip a link so the river is crossable without wading
          t += advance;
          continue;
        }
        cross += rr(-110, 110);
        const radius = rr(TERRAIN_MIN_RADIUS * 0.7, TERRAIN_MIN_RADIUS * 1.15);
        const x = vertical ? cross : t;
        const y = vertical ? t : cross;
        out.push({
          pos: { x: contain(x, radius, ARENA_W), y: contain(y, radius, ARENA_H) },
          radius,
        });
        t += advance;
      }
      break;
    }
    case 'pools': {
      // 2-3 constellations of small pools clustered around hidden anchors.
      const clusters = rng.int(2, 3);
      for (let c = 0; c < clusters; c++) {
        const cx = rr(ARENA_W * 0.18, ARENA_W * 0.82);
        const cy = rr(ARENA_H * 0.2, ARENA_H * 0.8);
        const n = rng.int(2, 4);
        for (let i = 0; i < n; i++) {
          const ang = rr(0, Math.PI * 2);
          const d = rr(40, 150);
          const radius = rr(TERRAIN_MIN_RADIUS * 0.65, TERRAIN_MIN_RADIUS * 1.1);
          out.push({
            pos: {
              x: contain(cx + Math.cos(ang) * d, radius, ARENA_W),
              y: contain(cy + Math.sin(ang) * d, radius, ARENA_H),
            },
            radius,
          });
        }
      }
      break;
    }
    case 'ring': {
      // A broken halo of hazard around the arena's heart — fight inside the
      // eye or skirt the rim, but crossing costs you.
      const cx = ARENA_W / 2 + rr(-120, 120);
      const cy = ARENA_H / 2 + rr(-80, 80);
      const ringR = rr(260, 360);
      const n = rng.int(5, 8);
      const gapAt = rng.int(0, n - 1); // guaranteed doorway
      for (let i = 0; i < n; i++) {
        if (i === gapAt || rng.next() < 0.15) continue;
        const ang = (i / n) * Math.PI * 2 + rr(-0.15, 0.15);
        const radius = rr(TERRAIN_MIN_RADIUS * 0.7, TERRAIN_MIN_RADIUS * 1.05);
        out.push({
          pos: {
            x: contain(cx + Math.cos(ang) * ringR, radius, ARENA_W),
            y: contain(cy + Math.sin(ang) * ringR, radius, ARENA_H),
          },
          radius,
        });
      }
      break;
    }
    case 'crescent': {
      // A sweeping arc through one half of the arena.
      const cx = rr(ARENA_W * 0.3, ARENA_W * 0.7);
      const cy = rr(ARENA_H * 0.35, ARENA_H * 0.65);
      const arcR = rr(280, 420);
      const start = rr(0, Math.PI * 2);
      const sweep = rr(Math.PI * 0.6, Math.PI * 1.1);
      const n = rng.int(4, 6);
      for (let i = 0; i < n; i++) {
        const ang = start + (i / (n - 1)) * sweep;
        const radius = rr(TERRAIN_MIN_RADIUS * 0.75, TERRAIN_MIN_RADIUS * 1.15);
        out.push({
          pos: {
            x: contain(cx + Math.cos(ang) * arcR, radius, ARENA_W),
            y: contain(cy + Math.sin(ang) * arcR, radius, ARENA_H),
          },
          radius,
        });
      }
      break;
    }
  }
  return out;
}

/** Keep a patch fully inside the arena (not a torus wrap — hazards hugging the
 * seam read badly, so layouts stay in the visible field). */
function contain(v: number, radius: number, max: number): number {
  const margin = radius + 6;
  return Math.min(max - margin, Math.max(margin, v));
}

/** Squared-distance proximity test (avoids a sqrt per candidate). */
function near(a: Vec2, b: Vec2, within: number): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy < within * within;
}

export { TERRAIN_TICK_INTERVAL };
