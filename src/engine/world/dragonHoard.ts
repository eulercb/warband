import type { EntityId, HoardProp, Vec2 } from '../core/types';
import type { World } from './world';
import type { KeepClear } from './obstacles';
import { ARENA_H, ARENA_W } from '../core/constants';
import { Rng, shuffled } from '../core/math';
import { dist } from '../core/torus';
import { healPlayer } from '../combat/combat';

export const HOARD_URN_RADIUS = 19;
export const HOARD_DRAUGHT_RADIUS = 41;

/** Four seed-driven clusters. Low ruins and scattered treasure leave crossings open. */
export function generateDragonHoard(
  seed: number,
  avoid: readonly KeepClear[],
  allocId: () => EntityId,
): HoardProp[] {
  const rng = new Rng(seed ^ 0x5072ead);
  const candidates = shuffled(
    rng,
    Array.from({ length: 30 }, (_, i) => ({
      x: ARENA_W * (((i % 6) + 0.5) / 6) + rng.range(-38, 38),
      y: ARENA_H * ((Math.floor(i / 6) + 0.5) / 5) + rng.range(-47, 47),
    })),
  );
  const clusters: Vec2[] = [];
  const pieces: HoardProp[] = [];
  for (const site of candidates) {
    if (avoid.some((item) => dist(site, item.pos) < item.radius + 117)) continue;
    if (clusters.some((other) => dist(site, other) < 265)) continue;
    clusters.push(site);
    const angle = rng.range(0, Math.PI * 2);
    const at = (x: number, y: number) => ({
      x: site.x + x * Math.cos(angle) - y * Math.sin(angle),
      y: site.y + x * Math.sin(angle) + y * Math.cos(angle),
    });
    const make = (kind: HoardProp['kind'], pos: Vec2): HoardProp => ({
      id: allocId(),
      kind,
      pos,
      variant: rng.int(0, 65535),
      angle,
      state: 'sealed',
    });
    pieces.push(make('vault', site), make('coins', at(47, -22)), make('coins', at(-66, 20)));
    pieces.push(make('urn', at(57, 47)));
    if (clusters.length === 4) break;
  }
  // Fill broad gaps with remains of earlier expeditions. These are low, walkable dressing.
  const scatter = new Rng(seed ^ 0x7a26619);
  const sites = Array.from({ length: 80 }, (_, i) => ({
    x: (ARENA_W * ((i % 10) + scatter.range(0.15, 0.85))) / 10,
    y: (ARENA_H * (Math.floor(i / 10) + scatter.range(0.15, 0.85))) / 8,
  })).filter((site) => avoid.every((item) => dist(site, item.pos) > item.radius + 76));
  for (let i = 0; i < 6; i++) {
    let best = 148;
    let pos: Vec2 | undefined;
    for (const site of sites) {
      const clearance = Math.min(...pieces.map((item) => dist(site, item.pos)));
      if (clearance <= best) continue;
      best = clearance;
      pos = site;
    }
    if (!pos) break;
    pieces.push({
      id: allocId(),
      kind: 'wreck',
      pos,
      angle: scatter.range(0, Math.PI * 2),
      variant: scatter.int(0, 65535),
      state: 'sealed',
    });
  }
  return pieces;
}

/** Props respond to resolved attack geometry. Their state is owned by the host. */
export function breakHoardUrns(
  world: World,
  sourceId: EntityId,
  contact: (pos: Vec2, radius: number) => boolean,
): void {
  for (const prop of world.dragonHoard) {
    if (prop.kind !== 'urn' || prop.state !== 'sealed' || !contact(prop.pos, HOARD_URN_RADIUS))
      continue;
    prop.state = 'open';
    world.events.push({
      t: 'skillArea',
      sourceId,
      side: 'player',
      color: 0xe59f62,
      area: {
        style: 'hoardBreak',
        kind: 'circle',
        origin: { ...prop.pos },
        radius: 43,
        angle: prop.angle,
        range: 0,
        halfAngle: 0,
      },
    });
  }
}

export function collectHoardDraughts(world: World): void {
  for (const prop of world.dragonHoard) {
    if (prop.kind !== 'urn' || prop.state !== 'open') continue;
    // Prefer the nearest wounded hero; equal distances resolve by stable roster order.
    let best = HOARD_DRAUGHT_RADIUS;
    let recipient: World['players'][number] | undefined;
    for (const hero of world.players) {
      if (hero.state !== 'alive' || hero.hp >= hero.maxHp) continue;
      const distance = dist(hero.pos, prop.pos);
      if (distance >= best) continue;
      best = distance;
      recipient = hero;
    }
    if (!recipient) continue;
    prop.state = 'spent';
    healPlayer(world, null, recipient, recipient.maxHp * 0.12);
  }
}
