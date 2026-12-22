import { dist, pointInSegment, sub, wrapPos } from '../core/torus';
import { clamp } from '../core/math';
import type { HoardFrontView, TerrainPatch, Vec2 } from '../core/types';
import type { World } from './world';
import { terrainEscape, terrainOverlaps } from './terrain';

const WARNING = 3;
const ARRIVAL = 5.2;
const HOT_END = 7.2;
const BEAT = 8;
const END = 18;
const WIDTH = 72;

interface Channel {
  id: number;
  origin: Vec2;
  angle: number;
  length: number;
}

export interface HoardBreaks {
  age: number;
  lanes: [Channel, Channel];
  diverted: boolean;
  patch?: TerrainPatch;
}

function point(lane: Channel, along: number, across = 0): Vec2 {
  const x = Math.cos(lane.angle);
  const y = Math.sin(lane.angle);
  return { x: x * along - y * across, y: y * along + x * across };
}

/** Shared local footprint, from the fissure to the current ragged edge. */
export function hoardFrontContour(lane: Channel, length: number): Vec2[] {
  return [
    point(lane, 0, -WIDTH * 0.6),
    point(lane, length * 0.23, -WIDTH * 0.93),
    point(lane, length * 0.58, -WIDTH * 0.81),
    point(lane, length * 0.85, -WIDTH),
    point(lane, length * 0.96, -WIDTH * 0.71),
    point(lane, length, -WIDTH * 0.21),
    point(lane, length * 0.982, WIDTH * 0.39),
    point(lane, length * 0.93, WIDTH * 0.81),
    point(lane, length * 0.66, WIDTH * 0.91),
    point(lane, length * 0.36, WIDTH),
    point(lane, length * 0.12, WIDTH * 0.76),
    point(lane, 0, WIDTH * 0.49),
  ];
}

function distanceToChannel(lane: Channel, pos: Vec2): number {
  const offset = sub(pos, lane.origin);
  const axis = point(lane, 1);
  const projection = clamp(offset.x * axis.x + offset.y * axis.y, 0, lane.length);
  return Math.hypot(offset.x - axis.x * projection, offset.y - axis.y * projection);
}

export function startHoardBreaks(world: World): HoardBreaks | undefined {
  const dragon = world.bosses[0];
  if (dragon?.monsterId !== 'dragon' || dragon.hp <= 0 || dragon.hp > dragon.maxHp * 0.6)
    return undefined;
  if (world.elapsed < 12 || dragon.action.kind !== 'recover' || world.pendingStrikes.length)
    return undefined;
  if (dragon.dragonLandingPending || world.dragonWaves.length) return undefined;
  if (world.corruptionEnabled && world.corruptionTimer < 4) return undefined;
  if (world.bosses.some((boss) => boss.hp > 0 && ['windup', 'channel'].includes(boss.action.kind)))
    return undefined;
  const heroes = world.players.filter((player) => player.state === 'alive');
  if (!heroes.length) return undefined;
  const banks = world.terrain.filter(
    (patch) => patch.kind === 'magma' && patch.contour && patch.expiresAt == null,
  );
  const candidates: Channel[] = [];
  for (const bank of banks) {
    for (let i = 0; i < 12; i++) {
      const angle = (bank.variant ?? bank.id) * 2.399963 + (i * Math.PI) / 6;
      const origin = wrapPos({
        x: bank.pos.x + Math.cos(angle) * 36,
        y: bank.pos.y + Math.sin(angle) * 36,
      });
      const lane = { id: bank.id, origin, angle, length: 438 };
      const offset = point(lane, lane.length);
      const end = wrapPos({ x: origin.x + offset.x, y: origin.y + offset.y });
      const blocks = world.obstacles.some((rock) =>
        pointInSegment(rock.pos, origin, end, rock.radius + WIDTH + 16),
      );
      const overlaps = world.terrain.some(
        (patch) =>
          patch !== bank && pointInSegment(patch.pos, origin, end, patch.radius + WIDTH + 12),
      );
      if (blocks || overlaps) continue;
      const openSide = [145, 275, 380].every((along) =>
        [-1, 1].some((side) => {
          const offset = point(lane, along, 102 * side);
          const exit = wrapPos({ x: origin.x + offset.x, y: origin.y + offset.y });
          return (
            world.obstacles.every((rock) => dist(rock.pos, exit) > rock.radius + 18) &&
            world.terrain.every((patch) => !terrainOverlaps(patch, exit, 18))
          );
        }),
      );
      if (!openSide) continue;
      candidates.push(lane);
    }
  }
  const canPair = (a: Channel, b: Channel) => a.id !== b.id && dist(a.origin, b.origin) >= 300;
  const ranked = (positions: Vec2[]) =>
    candidates
      .map((lane) => ({
        lane,
        distance: Math.min(...positions.map((pos) => distanceToChannel(lane, pos))),
      }))
      .sort((a, b) => a.distance - b.distance);
  const positions = heroes.map((hero) => hero.pos);
  const first = ranked(positions).find(({ lane }) =>
    candidates.some((other) => canPair(lane, other)),
  )?.lane;
  if (!first) return undefined;
  const remote = positions.filter((pos) => distanceToChannel(first, pos) > 180);
  const second = ranked(remote.length ? remote : positions).find(({ lane }) =>
    canPair(first, lane),
  )!.lane;
  world.events.push({ t: 'lairEvent', name: 'The Hoard Breaks', pos: { ...first.origin } });
  return { age: 0, lanes: [first, second], diverted: false };
}

export function hoardFront(event: HoardBreaks): HoardFrontView | undefined {
  if (event.age >= 2 * BEAT) return undefined;
  const index = Number(event.age >= BEAT) as 0 | 1;
  const lane = event.lanes[index];
  const age = event.age - index * BEAT;
  const phase =
    age < WARNING
      ? 'warning'
      : index === 0 && event.diverted
        ? 'diverted'
        : age < HOT_END
          ? 'molten'
          : 'cooling';
  const length =
    phase === 'molten'
      ? lane.length * clamp((age - WARNING) / (ARRIVAL - WARNING), 0.02, 1)
      : lane.length;
  return { ...lane, index, phase, age, length, contour: hoardFrontContour(lane, length) };
}

export function stepHoardBreaks(world: World, event: HoardBreaks, dt: number): boolean {
  const dragon = world.bosses[0];
  const wasWarning = event.age < WARNING;
  event.age += dt;
  if (wasWarning && event.age >= WARNING && world.dragonSluice?.remaining != null) {
    event.diverted = true;
    world.events.push({
      t: 'lairEvent',
      name: 'First surge diverted',
      pos: { ...world.dragonSluice.pos },
    });
  }
  const alive = dragon.hp > 0;
  const view = alive && hoardFront(event);
  if (view && view.phase === 'molten') {
    if (!event.patch) {
      event.patch = {
        id: world.allocId(),
        kind: 'magma',
        tickAccum: 0,
        pos: view.origin,
        radius: view.length + WIDTH,
        damagePerTick: 22 * world.bossDamageScalar(),
        slowMult: 0.8,
        slowDuration: 0.3,
      };
      world.terrain.push(event.patch);
    }
    event.patch.radius = view.length + WIDTH;
    event.patch.contour = view.contour;
  } else if (event.patch) {
    const patch = event.patch;
    world.terrain = world.terrain.filter((terrain) => terrain !== patch);
    event.patch = undefined;
  }
  if (alive && event.age >= 2 * BEAT) {
    // Give melee a short opening once any already-committed attack resolves.
    dragon.decisionTimer = Math.max(dragon.decisionTimer, Math.min(2, END - event.age));
  }
  return alive && event.age < END;
}

export function hoardWarningEscape(world: World, pos: Vec2, margin: number): Vec2 | null {
  const front = world.hoardBreaks && hoardFront(world.hoardBreaks);
  if (!front || front.phase !== 'warning') return null;
  return terrainEscape(
    {
      pos: front.origin,
      radius: front.length + WIDTH,
      contour: front.contour,
    },
    pos,
    margin,
  );
}

/** Leave shared encounters a window between the announced releases. */
export function hoardReservesCorruption(event: HoardBreaks): boolean {
  return event.age < 3.6 || (event.age >= 6 && event.age < 11.6);
}
