import { coverClearance } from '../world/coverGeometry';
/** Endpoint-based teleportation, never a collision-driven shove. */
import type { World } from '../world/world';
import type { DoorPassageView, InputCommand, Player, Vec2 } from '../core/types';
import { dist, sub, wrapCoord } from '../core/torus';
import { applyBuff, hasBuff, isRooted, makeBuff } from './combat';
import { clipBoundDestination } from './otilukeBind';
import { isSteadfast } from './defense';

export function dimensionDoor(
  world: World,
  player: Player,
  destination: Vec2,
  radius: number,
  sharedPassage = false,
): void {
  const origin = { ...player.pos };
  const end = wrap(world, destination);
  const enemies = [...world.bosses, ...world.adds].filter((e) => e.hp > 0);
  // Snapshot membership before anyone moves. Arrival takes priority when circles overlap;
  // each enemy is processed once, in stable ID order, independently of array order.
  const caught = enemies
    .map((enemy) => ({ enemy, from: { ...enemy.pos }, arrival: dist(enemy.pos, end) <= radius }))
    .filter(({ enemy, arrival }) => arrival || dist(enemy.pos, origin) <= radius)
    .sort((a, b) => Number(a.arrival) - Number(b.arrival) || a.enemy.id - b.enemy.id);
  // Reserve the player's intended arrival while finding enemy pockets, and free
  // the departure point so a centered enemy can truly exchange places with them.
  player.pos = end;
  const moved: Array<{ enemy: (typeof enemies)[number]; from: Vec2 }> = [];
  for (const { enemy, from, arrival } of caught) {
    if (isRooted(enemy) || isSteadfast(enemy)) continue;
    const delta = sub(from, arrival ? end : origin);
    const length = Math.hypot(delta.x, delta.y);
    const angle =
      length > 0.001 ? Math.atan2(delta.y, delta.x) : Math.atan2(player.aim.y, player.aim.x);
    const distance = arrival ? length : Math.max(length + 100, radius + enemy.radius + 12);
    const to = clearLanding(
      world,
      enemy,
      {
        x: origin.x + Math.cos(angle) * distance,
        y: origin.y + Math.sin(angle) * distance,
      },
      (pos) => {
        if (arrival) return true;
        const outward = sub(pos, origin);
        return (
          dist(pos, origin) >= distance &&
          outward.x * Math.cos(angle) + outward.y * Math.sin(angle) > 0
        );
      },
    );
    if (!to || dist(to, from) < 1 || clipBoundDestination(world, enemy, to) !== to) continue;
    enemy.pos = to;
    moved.push({ enemy, from });
  }
  const playerLanding = clearLanding(world, player, end);
  if (!playerLanding) {
    // No partial cast: restore the endpoint snapshot if the caster cannot land.
    for (const { enemy, from } of moved) enemy.pos = from;
    player.pos = origin;
    return;
  }
  for (const { enemy, from } of moved) {
    enemy.shove = null;
    applyBuff(enemy, makeBuff('moveSpeed', 0.65, 2, 'dimensionDisorient'));
    world.events.push({
      t: 'blink',
      id: enemy.id,
      from,
      to: { ...enemy.pos },
      presentation: 'doorRelocation',
    });
  }
  player.pos = playerLanding;
  player.shove = null;
  player.glide = null;
  if (sharedPassage && dist(origin, playerLanding) > 2 * PASSAGE_RADIUS) {
    const passage: DoorPassage = {
      id: world.allocId(),
      from: origin,
      to: { ...playerLanding },
      remaining: PASSAGE_SECONDS,
      radius: PASSAGE_RADIUS,
      used: new Set(),
      inside: new Set(),
    };
    world.doorPassages.push(passage);
    for (const hero of world.players) if (inside(passage, hero.pos)) passage.inside.add(hero.id);
  }
}

const PASSAGE_RADIUS = 32;
const PASSAGE_SECONDS = 4;

export interface DoorPassage extends DoorPassageView {
  used: Set<number>;
  inside: Set<number>;
}

function inside(passage: DoorPassage, pos: Vec2): 'from' | 'to' | undefined {
  if (dist(pos, passage.from) <= passage.radius) return 'from';
  if (dist(pos, passage.to) <= passage.radius) return 'to';
  return undefined;
}

function wrap(world: World, pos: Vec2): Vec2 {
  return { x: wrapCoord(pos.x, world.arena.w), y: wrapCoord(pos.y, world.arena.h) };
}

function clearLanding(
  world: World,
  body: { pos: Vec2; radius: number },
  desired: Vec2,
  allowed: (pos: Vec2) => boolean = () => true,
  maxRings = 10,
): Vec2 | null {
  const occupied = [
    ...world.obstacles,
    ...world.totems,
    ...world.players.filter((p) => p.state !== 'dead'),
    ...world.bosses.filter((b) => b.hp > 0),
    ...world.adds.filter((a) => a.hp > 0),
  ];
  // Only legal endpoint pockets matter. Intervening cover is irrelevant to a teleport.
  for (let ring = 0; ring <= maxRings; ring++) {
    const spokes = ring === 0 ? 1 : 16;
    for (let spoke = 0; spoke < spokes; spoke++) {
      const angle = (spoke * Math.PI * 2) / spokes;
      const pos = wrap(world, {
        x: desired.x + Math.cos(angle) * ring * 24,
        y: desired.y + Math.sin(angle) * ring * 24,
      });
      if (
        allowed(pos) &&
        occupied.every((other) => other === body || coverClearance(other, pos) >= body.radius + 4)
      )
        return pos;
    }
  }
  return null;
}

export function advanceDoorPassages(
  world: World,
  dt: number,
  inputs: Map<string, InputCommand>,
  origins?: Map<number, Vec2>,
) {
  if (!world.doorPassages.length) return;
  const crossed = new Set<number>();
  for (const passage of world.doorPassages) {
    passage.remaining -= dt;
    if (passage.remaining <= 0) continue;
    for (const hero of world.players) {
      const end = inside(passage, hero.pos);
      if (!end) {
        passage.inside.delete(hero.id);
        continue;
      }
      if (passage.inside.has(hero.id)) continue;
      passage.inside.add(hero.id);
      const move = inputs.get(hero.peerId)?.move;
      const previous = origins?.get(hero.id);
      const walked = previous && dist(previous, hero.pos);
      if (
        !walked ||
        walked > PASSAGE_RADIUS ||
        !move ||
        Math.hypot(move.x, move.y) < 0.1 ||
        crossed.has(hero.id) ||
        passage.used.has(hero.id) ||
        hero.state !== 'alive' ||
        isRooted(hero) ||
        hasBuff(hero, 'stun') ||
        hero.glide ||
        hero.shove
      )
        continue;
      const out = end === 'from' ? passage.to : passage.from;
      const landing = clearLanding(world, hero, out, undefined, 4);
      if (!landing) continue;
      const from = { ...hero.pos };
      hero.pos = landing;
      passage.used.add(hero.id);
      crossed.add(hero.id);
      world.events.push({
        t: 'blink',
        id: hero.id,
        from,
        to: { ...landing },
        presentation: 'door',
      });
    }
  }
  world.doorPassages = world.doorPassages.filter((passage) => passage.remaining > 0);
}
