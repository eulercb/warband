import type { Boss, DragonWaveView, Player, Vec2 } from '../core/types';
import type { World } from './world';
import {
  blockBossPulse,
  waveConeReach,
  behindProjectedWaveGuard,
  type WaveGuard,
} from '../combat/projectedGuard';
import { damagePlayer, isFlying } from '../combat/combat';
import { applyImpulse } from '../combat/abilities';
import { dist, pointInCone, sub } from '../core/torus';
import { clamp } from '../core/math';
import {
  DRAGON_BREATH_SWEEP,
  dragonBreathContains,
  dragonBreathOrigin,
  DRAGON_BREATH_DURATION,
  DRAGON_BREATH_ADVANCE,
  DRAGON_LANDING_REACH,
  DRAGON_TAIL_TRAVEL,
  DRAGON_TAIL_EDGE,
} from '../content/dragonAttacks';

export interface DragonWave {
  id: number;
  kind: DragonWaveView['kind'];
  boss: Boss;
  origin: Vec2;
  angle: number;
  halfAngle: number;
  range: number;
  start: number;
  duration: number;
  age: number;
  damage: number;
  push: number;
  contacts: Set<number>;
  shields: WaveGuard[];
}

export function startDragonWaves(
  world: World,
  boss: Boss,
  kind: DragonWave['kind'],
  angle: number,
  range: number,
  halfAngle: number,
  damage: number,
  push = 0,
): DragonWave[] {
  const wave = (
    start: number,
    reach: number,
    duration: number,
    delay: number,
    power: number,
  ): DragonWave => ({
    id: world.allocId(),
    kind,
    boss,
    origin: kind === 'breath' ? dragonBreathOrigin(boss.pos, angle, boss.radius) : { ...boss.pos },
    angle,
    halfAngle,
    range: reach,
    start,
    duration,
    age: -delay,
    damage: damage * power,
    push,
    contacts: new Set(),
    shields: [],
  });
  if (kind === 'landing') {
    return [
      wave(range, range * DRAGON_LANDING_REACH, 0.56, 0.06, 0.37),
      wave(range, range * 1.73, 0.5, 0.35, 0.24),
    ];
  }
  const duration = { breath: DRAGON_BREATH_DURATION, gust: 0.57, tail: DRAGON_TAIL_TRAVEL };
  return [wave(0, range, duration[kind], 0, 1)];
}

function front(wave: DragonWave, age: number): number {
  if (wave.kind === 'tail') return wave.range;
  const progress = clamp(
    age / (wave.duration * (wave.kind === 'breath' ? DRAGON_BREATH_ADVANCE : 1)),
    0,
    1,
  );
  return wave.start + (wave.range - wave.start) * progress;
}

function heading(wave: DragonWave, age: number): number {
  const signedProgress = 2 * clamp(age / wave.duration, 0, 1) - 1;
  if (wave.kind === 'tail')
    return wave.angle - (wave.halfAngle - DRAGON_TAIL_EDGE) * signedProgress;
  return wave.angle + Number(wave.kind === 'breath') * DRAGON_BREATH_SWEEP * signedProgress;
}

function reaches(wave: DragonWave, player: Player, previous: number): boolean {
  if (wave.kind === 'breath' || wave.kind === 'tail') {
    const current = heading(wave, wave.age);
    const prior = heading(wave, previous);
    const half = wave.kind === 'tail' ? DRAGON_TAIL_EDGE : wave.halfAngle;
    const contains = wave.kind === 'breath' ? dragonBreathContains : pointInCone;
    return contains(
      player.pos,
      wave.origin,
      (current + prior) / 2,
      front(wave, wave.age),
      half + Math.abs(current - prior) / 2,
      player.radius,
    );
  }
  if (wave.kind === 'landing' && isFlying(player)) return false;
  const distance = dist(wave.origin, player.pos);
  return (
    distance + player.radius >= front(wave, previous) &&
    distance - player.radius <= front(wave, wave.age)
  );
}

/** Each crest can touch a hero once. Guard shadows persist for that emitted crest. */
export function stepDragonWave(world: World, wave: DragonWave, dt: number): number {
  if (wave.boss.hp <= 0) return 0;
  const previous = wave.age;
  wave.age += dt;
  if (wave.age <= 0 || previous >= wave.duration) return 0;
  const targets = world.players.filter(
    (player) =>
      player.state === 'alive' && !wave.contacts.has(player.id) && reaches(wave, player, previous),
  );
  const exposed = targets.filter(
    (player) => !wave.shields.some((guard) => behindProjectedWaveGuard(guard, wave.origin, player)),
  );
  const sheltered = blockBossPulse(world, wave.origin, exposed, true, (guard) =>
    wave.shields.push(guard),
  );
  let total = 0;
  for (const player of targets) wave.contacts.add(player.id);
  for (const player of exposed) {
    if (sheltered.has(player)) continue;
    const dealt = damagePlayer(world, player, wave.damage, wave.origin);
    total += dealt;
    if (wave.push && dealt > 0)
      applyImpulse(world, player, sub(player.pos, wave.origin), wave.push);
  }
  return total;
}

export function dragonWaveView(world: World, wave: DragonWave): DragonWaveView {
  const angle = heading(wave, wave.age);
  const halfAngle = wave.kind === 'tail' ? DRAGON_TAIL_EDGE : wave.halfAngle;
  return {
    id: wave.id,
    sourceId: wave.boss.id,
    kind: wave.kind,
    origin: wave.origin,
    angle,
    halfAngle,
    radius: front(wave, wave.age),
    progress: wave.age / wave.duration,
    reach: waveConeReach(world, wave.origin, angle, wave.range, halfAngle, wave.shields).map(
      (limit) => limit * wave.range,
    ),
  };
}

/** A short look-ahead lets bots finish crossing a live front instead of stepping back into it. */
export function dragonWaveDanger(world: World, wave: DragonWave, player: Player): Vec2 | null {
  if (wave.age >= wave.duration || wave.contacts.has(player.id) || wave.boss.hp <= 0) return null;
  const ahead = { ...wave, age: Math.min(wave.duration, wave.age + 0.19) };
  if (
    !reaches(ahead, player, wave.age) ||
    wave.shields.some((guard) => behindProjectedWaveGuard(guard, wave.origin, player)) ||
    blockBossPulse(world, wave.origin, [player], false).has(player)
  )
    return null;
  const away = sub(player.pos, wave.origin);
  if (wave.kind === 'breath' || wave.kind === 'tail') {
    const angle = heading(ahead, ahead.age);
    const side = Math.sign(Math.cos(angle) * away.y - Math.sin(angle) * away.x) || 1;
    return { x: -Math.sin(angle) * side, y: Math.cos(angle) * side };
  }
  return away;
}
