import { clamp, Rng } from '../core/math';
import { dist, pointInSegment, sub, wrapPos } from '../core/torus';
import type { DragonSluice, HoardFrontView, TerrainPatch, Vec2 } from '../core/types';
import type { World } from './world';
import { terrainEscape, terrainOverlaps } from './terrain';

export const SLUICE_RECHARGE = 33;
export const RIVER_COOL_TIME = 4;

const WARNING = 3;
export const HOARD_ARRIVAL = 6.4;
const HOT_END = 7.5;
export const HOARD_BEAT = 11.5;
const WIDTH = 57;
const MAX_RIVERS = 2;

interface Channel {
  id: number;
  origin: Vec2;
  angle: number;
  length: number;
  bank?: number;
  drain?: DragonSluice;
  spill?: boolean;
}

export interface HoardBreaks {
  age: number;
  lanes: [Channel, Channel];
  patch?: TerrainPatch;
  released?: number;
}

export interface HoardRiver {
  lane: Channel;
  patch: TerrainPatch;
}

export interface HoardDrain {
  age: number;
  lane: Channel;
  river: HoardRiver;
  patch: TerrainPatch;
}

function point(lane: Channel, along: number, across = 0): Vec2 {
  const x = Math.cos(lane.angle);
  const y = Math.sin(lane.angle);
  return { x: x * along - y * across, y: y * along + x * across };
}

function alongChannel(lane: Channel, along: number, across = 0): Vec2 {
  const offset = point(lane, along, across);
  return wrapPos({ x: lane.origin.x + offset.x, y: lane.origin.y + offset.y });
}

export function hoardFrontContour(lane: Channel, length: number): Vec2[] {
  const width = lane.drain ? 27 : WIDTH;
  return [
    point(lane, 0, -width * 0.61),
    point(lane, length * 0.22, -width * 0.95),
    point(lane, length * 0.58, -width * 0.81),
    point(lane, length * 0.85, -width),
    point(lane, length, -width * 0.49),
    point(lane, length, width * 0.42),
    point(lane, length * 0.86, width * 0.86),
    point(lane, length * 0.61, width * 0.73),
    point(lane, length * 0.36, width),
    point(lane, 0, width * 0.52),
  ];
}

function channelTo(origin: TerrainPatch, end: Vec2, bank?: number): Channel {
  const delta = sub(end, origin.pos);
  return {
    id: origin.id,
    origin: origin.pos,
    angle: Math.atan2(delta.y, delta.x),
    length: Math.hypot(delta.x, delta.y),
    bank,
  };
}

function distanceToChannel(lane: Channel, pos: Vec2): number {
  const offset = sub(pos, lane.origin);
  const axis = point(lane, 1);
  const projection = clamp(offset.x * axis.x + offset.y * axis.y, 0, lane.length);
  return Math.hypot(offset.x - axis.x * projection, offset.y - axis.y * projection);
}

function safeChannel(world: World, lane: Channel, ignoredRiver?: TerrainPatch): boolean {
  if (lane.length < (lane.drain ? 68 : 145) || lane.length > 790) return false;
  const end = alongChannel(lane, lane.length);
  const width = lane.drain ? 27 : WIDTH;
  const rocks = world.obstacles;
  const terrain = world.terrain.filter(
    (patch) => patch.id !== lane.id && patch.id !== lane.bank && patch !== ignoredRiver,
  );
  if (rocks.some((rock) => pointInSegment(rock.pos, lane.origin, end, rock.radius + width + 14)))
    return false;
  if (
    terrain.some((patch) =>
      patch.dragonFlow
        ? [0.2, 0.5, 0.8].some((part) =>
            terrainOverlaps(patch, alongChannel(lane, lane.length * part), width),
          )
        : pointInSegment(patch.pos, lane.origin, end, patch.radius + width + 10),
    )
  )
    return false;
  if (lane.drain && lane.length <= 195) return true;
  return [0.3, 0.55, 0.77].every((part) =>
    [-1, 1].some((side) => {
      const exit = alongChannel(lane, lane.length * part, side * (width + 44));
      return (
        rocks.every((rock) => dist(rock.pos, exit) > rock.radius + 18) &&
        world.terrain.every((patch) => patch === ignoredRiver || !terrainOverlaps(patch, exit, 18))
      );
    }),
  );
}

function gateRoute(
  world: World,
  lane: Channel,
  gate: DragonSluice,
  river?: HoardRiver,
): Channel | undefined {
  const source = world.terrain.find((patch) => patch.id === lane.id);
  if (!source) return;
  const route = { ...channelTo(source, gate.pos), drain: gate };
  if (river) {
    for (const part of [0.38, 0.68]) {
      const branch = {
        ...channelTo(
          { ...source, pos: alongChannel(river.lane, river.lane.length * part) },
          gate.pos,
        ),
        drain: gate,
      };
      if (safeChannel(world, branch, river.patch)) return branch;
    }
  }
  return safeChannel(world, route, river?.patch) ? route : undefined;
}

function armChannel(world: World, lane: Channel): Channel {
  const gate = world.dragonSluices.find((sluice) => sluice.status === 'armed');
  if (!gate || world.hoardRivers.length === 0) return lane;
  const route = gateRoute(world, lane, gate);
  if (!route) return lane;
  gate.status = 'draining';
  gate.remaining = HOT_END;
  return route;
}

function makeCandidates(world: World): Channel[] {
  const banks = world.terrain.filter((patch) => patch.dragonBank && patch.expiresAt == null);
  const candidates: Channel[] = [];
  for (const source of banks) {
    for (const target of world.hoardRivers.length < MAX_RIVERS ? banks : []) {
      if (target === source) continue;
      if (
        world.hoardRivers.some(
          ({ lane }) =>
            (lane.id === source.id && lane.bank === target.id) ||
            (lane.id === target.id && lane.bank === source.id),
        )
      )
        continue;
      const lane = channelTo(source, target.pos, target.id);
      if (safeChannel(world, lane)) candidates.push(lane);
    }
    for (const prop of world.dragonHoard) {
      if (prop.kind !== 'wreck' && prop.kind !== 'vault') continue;
      const lane = channelTo(source, prop.pos);
      if (safeChannel(world, lane)) candidates.push(lane);
    }
    // A dry spill is the fallback when all named endpoints are blocked.
    for (let i = 0; i < 12; i++) {
      const angle = (source.variant ?? source.id) * 2.399963 + (i * Math.PI) / 6;
      const lane = { id: source.id, origin: source.pos, angle, length: 345, spill: true };
      if (safeChannel(world, lane)) candidates.push(lane);
    }
  }
  return candidates;
}

export function startHoardBreaks(world: World): HoardBreaks | undefined {
  const dragon = world.bosses[0];
  if (dragon?.monsterId !== 'dragon' || dragon.hp <= 0 || dragon.hp > dragon.maxHp * 0.6)
    return undefined;
  if (
    world.elapsed < 12 ||
    dragon.action.kind !== 'recover' ||
    world.pendingStrikes.some((strike) => strike.arenaMark?.terrainSurge?.material !== 'cinderwash')
  )
    return undefined;
  if (dragon.dragonLandingPending || world.dragonWaves.length) return undefined;
  if (world.corruptionEnabled && world.corruptionTimer < 4) return undefined;
  if (world.bosses.some((boss) => boss.hp > 0 && ['windup', 'channel'].includes(boss.action.kind)))
    return undefined;
  const heroes = world.players.filter((player) => player.state === 'alive');
  if (!heroes.length) return undefined;
  const candidates = makeCandidates(world);
  const canPair = (a: Channel, b: Channel) =>
    a.id !== b.id &&
    a.id !== b.bank &&
    a.bank !== b.id &&
    (a.bank == null || a.bank !== b.bank) &&
    dist(a.origin, b.origin) >= 275 &&
    [0, 0.25, 0.5, 0.75, 1].every(
      (part) => distanceToChannel(a, alongChannel(b, b.length * part)) > WIDTH * 2 + 30,
    );
  const random = new Rng(world.seed ^ Math.floor(world.elapsed * 10) ^ 0x1643a);
  const ranked = (positions: Vec2[], riverBias: number) =>
    candidates
      .map((lane) => ({
        lane,
        distance:
          Math.min(...positions.map((pos) => distanceToChannel(lane, pos))) +
          random.range(0, 48) -
          (lane.bank != null ? riverBias : lane.spill ? -950 : 42),
      }))
      .sort((a, b) => a.distance - b.distance);
  const positions = heroes.map((hero) => hero.pos);
  const gate = world.dragonSluices.find((sluice) => sluice.status === 'armed');
  const ordered = ranked(positions, world.hoardRivers.length ? 115 : 365);
  const firstOptions = ordered.filter(({ lane }) =>
    candidates.some((other) => canPair(lane, other)),
  );
  const divertible =
    gate &&
    firstOptions.find(({ lane }) => {
      const diverted = gateRoute(world, lane, gate);
      return diverted && candidates.some((other) => canPair(diverted, other));
    });
  const picked = divertible || firstOptions[0];
  if (!picked) return undefined;
  const first = divertible ? armChannel(world, picked.lane) : picked.lane;
  const remote = positions.filter((pos) => distanceToChannel(first, pos) > 180);
  const seconds = ranked(remote.length ? remote : positions, 220).filter(({ lane }) =>
    canPair(first, lane),
  );
  const bankSlots = MAX_RIVERS - world.hoardRivers.length - Number(first.bank != null);
  const second = (
    bankSlots > 0 ? seconds[0] : (seconds.find(({ lane }) => lane.bank == null) ?? seconds[0])
  ).lane;
  world.events.push({ t: 'lairEvent', name: 'The Hoard Breaks', pos: { ...first.origin } });
  return { age: 0, lanes: [first, second] };
}

export function hoardFront(event: HoardBreaks): HoardFrontView | undefined {
  if (event.age >= 2 * HOARD_BEAT) return undefined;
  const index = Number(event.age >= HOARD_BEAT) as 0 | 1;
  const lane = event.lanes[index];
  const age = event.age - index * HOARD_BEAT;
  const phase = age < WARNING ? 'warning' : age < HOT_END ? 'molten' : 'cooling';
  const length =
    phase === 'molten'
      ? lane.length * clamp((age - WARNING) / (HOARD_ARRIVAL - WARNING), 0.02, 1)
      : lane.length;
  return {
    id: lane.id,
    origin: lane.origin,
    angle: lane.angle,
    index,
    phase,
    age,
    length,
    contour: hoardFrontContour(lane, length),
    spill: lane.spill,
  };
}

function newFlow(world: World, lane: Channel): TerrainPatch {
  const patch: TerrainPatch = {
    id: world.allocId(),
    kind: 'magma',
    tickAccum: 0,
    pos: lane.origin,
    radius: 0,
    damagePerTick: 19 * world.bossDamageScalar(),
    slowMult: 0.82,
    slowDuration: 0.38,
  };
  world.terrain.push(patch);
  return patch;
}

function updateFlow(patch: TerrainPatch, lane: Channel, length: number, cooling?: number) {
  patch.radius = length + WIDTH;
  patch.contour = hoardFrontContour(lane, length);
  patch.dragonFlow = {
    angle: lane.angle,
    length,
    cooling,
    rising: length < lane.length,
    spillLength: lane.spill ? lane.length : undefined,
  };
  if (cooling != null) {
    patch.kind = 'ember';
    patch.damagePerTick = 0;
    patch.slowMult = 1;
  }
}

function syncBanks(world: World, wet?: Channel, destination = false) {
  for (const patch of world.terrain) {
    if (patch.dragonBank !== 'cool') continue;
    const connected = world.hoardRivers.some(
      ({ lane }) => lane.id === patch.id || lane.bank === patch.id,
    );
    const hot = connected || wet?.id === patch.id || (destination && wet?.bank === patch.id);
    patch.kind = hot ? 'magma' : 'ember';
    patch.damagePerTick = hot ? 9 : 0;
    patch.slowMult = hot ? 0.6 : 0.7;
  }
}

function removePatch(world: World, patch: TerrainPatch | undefined) {
  if (patch) world.terrain = world.terrain.filter((terrain) => terrain !== patch);
}

export function stepHoardBreaks(world: World, event: HoardBreaks, dt: number): boolean {
  const previous = event.age;
  event.age += dt;
  const alive = world.bosses[0].hp > 0;
  if (previous < HOARD_BEAT && event.age >= HOARD_BEAT) {
    removePatch(world, event.patch);
    event.patch = undefined;
    event.lanes[1] = armChannel(world, event.lanes[1]);
  }
  const view = alive && hoardFront(event);
  if (!view) {
    removePatch(world, event.patch);
    event.patch = undefined;
    syncBanks(world);
    return false;
  }
  const lane = event.lanes[view.index];
  if (view.phase !== 'warning') {
    const reached = view.age >= HOARD_ARRIVAL;
    if (event.released !== view.index) {
      event.patch ??= newFlow(world, lane);
      const establishesRiver =
        reached && lane.bank != null && world.hoardRivers.length < MAX_RIVERS;
      const cooling =
        view.phase === 'cooling' && !establishesRiver
          ? (view.age - HOT_END) / (HOARD_BEAT - HOT_END)
          : undefined;
      updateFlow(event.patch, lane, view.length, cooling);
      if (establishesRiver) {
        event.patch.damagePerTick = 9 * world.bossDamageScalar();
        world.hoardRivers.push({ lane, patch: event.patch });
        event.patch = undefined;
        event.released = view.index;
      }
    }
    syncBanks(world, view.phase === 'molten' ? lane : undefined, reached);
  } else syncBanks(world);
  if (event.age >= 2 * HOARD_BEAT - 2)
    world.bosses[0].decisionTimer = Math.max(
      world.bosses[0].decisionTimer,
      2 * HOARD_BEAT - event.age,
    );
  return true;
}

export function activateRiverSluice(world: World, gate: DragonSluice): boolean {
  if (
    (world.boss?.hp ?? 0) <= 0 ||
    world.hoardDrain ||
    world.dragonSluices.some((s) => s.status === 'armed' || s.status === 'draining')
  )
    return false;
  if (world.hoardRivers.length > 1) {
    const eligible = [...world.hoardRivers].sort(
      (a, b) => distanceToChannel(a.lane, gate.pos) - distanceToChannel(b.lane, gate.pos),
    );
    for (const river of eligible) {
      const reverse = { ...river.lane, id: river.lane.bank! };
      const lane =
        gateRoute(world, river.lane, gate, river) ?? gateRoute(world, reverse, gate, river);
      if (!lane) continue;
      const patch = newFlow(world, lane);
      updateFlow(patch, lane, lane.length, 0);
      patch.dragonFlow!.warning = 0.05;
      world.hoardDrain = { age: 0, lane, river, patch };
      gate.status = 'draining';
      gate.remaining = HOT_END;
      return true;
    }
    return false;
  }
  if (!world.hoardRivers.length) return false;
  gate.status = 'armed';
  gate.remaining = 35;
  return true;
}

export function advanceDragonSluices(world: World, dt: number): void {
  for (const gate of world.dragonSluices) {
    if (gate.status === 'ready') continue;
    gate.remaining = Math.max(0, gate.remaining - dt);
    if (gate.remaining > 0) continue;
    if (gate.status === 'draining') {
      gate.status = 'recharging';
      gate.remaining = SLUICE_RECHARGE;
    } else gate.status = 'ready';
  }
  const drain = world.hoardDrain;
  if (!drain) return;
  drain.age += dt;
  if (drain.age < WARNING && world.bosses[0].hp > 0) {
    drain.patch.dragonFlow!.warning = 0.05 + drain.age / WARNING;
    return;
  }
  if (drain.age < HOT_END && world.bosses[0].hp > 0) {
    const length =
      drain.lane.length * clamp((drain.age - WARNING) / (HOARD_ARRIVAL - WARNING), 0.02, 1);
    drain.patch.kind = 'magma';
    drain.patch.damagePerTick = 19 * world.bossDamageScalar();
    drain.patch.slowMult = 0.82;
    updateFlow(drain.patch, drain.lane, length);
    return;
  }
  if (world.bosses[0].hp > 0) {
    updateFlow(drain.patch, drain.lane, drain.lane.length, 0);
    drain.patch.expiresAt = world.elapsed + RIVER_COOL_TIME;
  } else removePatch(world, drain.patch);
  if (world.hoardRivers.length > 1 && world.bosses[0].hp > 0) {
    const river = drain.river;
    updateFlow(river.patch, river.lane, river.lane.length, 0);
    river.patch.expiresAt = world.elapsed + RIVER_COOL_TIME;
    world.hoardRivers = world.hoardRivers.filter((river) => river !== drain.river);
    world.events.push({
      t: 'lairEvent',
      name: 'Lava river drained',
      pos: alongChannel(drain.lane, drain.lane.length),
    });
  }
  world.hoardDrain = undefined;
  syncBanks(world);
}

export function hoardWarningEscape(world: World, pos: Vec2, margin: number): Vec2 | null {
  const front = world.hoardBreaks && hoardFront(world.hoardBreaks);
  if (front?.phase === 'warning') {
    const step = terrainEscape(
      { pos: front.origin, radius: front.length + WIDTH, contour: front.contour },
      pos,
      margin,
    );
    if (step) return step;
  }
  const drain = world.hoardDrain;
  return drain && drain.age < WARNING ? terrainEscape(drain.patch, pos, margin) : null;
}

export function hoardReservesCorruption(event: HoardBreaks): boolean {
  const age = event.age % HOARD_BEAT;
  return age < 3.6;
}
