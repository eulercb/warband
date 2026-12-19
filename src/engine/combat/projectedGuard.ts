import {
  dragonAttackSector,
  dragonBreathContains,
  dragonBreathOrigin,
} from '../content/dragonAttacks';
import { coverEntry } from '../world/coverGeometry';
import { canReflect } from './reflection';
/** Swept projected-shield contact, ordered against bodies and cover on the same shot path. */
import type { Boss, BossAction, Buff, Player, Projectile, Vec2 } from '../core/types';
import type { World } from '../world/world';
import type { BossAbilityDef } from '../content/monsters';
import { dist, pointInCircle, pointInCone, sub, wrapPos } from '../core/torus';
import { apertureBulwarks } from './infernalAperture';
import { activeFrontGuard, consumeFrontGuard, isPhased } from './defense';
import { onGuardedDamage } from './martial';
const EPS = 1e-7;

function circleTime(origin: Vec2, step: Vec2, radius: number): number | undefined {
  const c = origin.x * origin.x + origin.y * origin.y - radius * radius;
  if (c <= 0) return 0;
  const a = step.x * step.x + step.y * step.y;
  if (a < EPS) return undefined;
  const b = origin.x * step.x + origin.y * step.y;
  const d = b * b - a * c;
  if (d < 0) return undefined;
  const t = (-b - Math.sqrt(d)) / a;
  return t >= 0 && t <= 1 ? t : undefined;
}
function shieldTime(
  p: Player,
  guard: Buff,
  shot: Projectile,
  from: Vec2,
  step: Vec2,
): number | undefined {
  return projectedRayContact(p, guard.projectedGuard!, from, step, shot.vel, shot.hitRadius);
}

/** Fraction along an incoming ray at the finite, one-sided shield face. */
export function projectedRayContact(
  defender: { pos: Vec2; aim: Vec2 },
  shape: { reach: number; halfWidth: number },
  from: Vec2,
  step: Vec2,
  velocity = step,
  radius = 0,
): number | undefined {
  const length = Math.hypot(defender.aim.x, defender.aim.y);
  if (length < EPS) return undefined;
  const nx = defender.aim.x / length,
    ny = defender.aim.y / length;
  if (velocity.x * nx + velocity.y * ny >= 0) return undefined;
  const rel = sub(from, defender.pos);
  const start = { x: rel.x * nx + rel.y * ny - shape.reach, y: -rel.x * ny + rel.y * nx };
  const delta = { x: step.x * nx + step.y * ny, y: -step.x * ny + step.y * nx };
  const r = radius;
  if (start.x < -r) return undefined; // already behind the projected face
  const candidates: number[] = [];
  for (const end of [-shape.halfWidth, shape.halfWidth]) {
    const t = circleTime({ x: start.x, y: start.y - end }, delta, r);
    if (t !== undefined) candidates.push(t);
  }
  if (Math.abs(start.y) <= shape.halfWidth && Math.abs(start.x) <= r) candidates.push(0);
  if (delta.x < -EPS) {
    const t = (r - start.x) / delta.x;
    if (t >= 0 && t <= 1 && Math.abs(start.y + delta.y * t) <= shape.halfWidth) candidates.push(t);
  }
  return candidates.length ? Math.min(...candidates) : undefined;
}
type Contact =
  | { t: number; kind: 'shield'; player: Player; guard: Buff }
  | { t: number; kind: 'body'; player: Player }
  | { t: number; kind: 'cover' };

/** Returns false when no projected shield intersects: ordinary projectile routing stays authoritative. */
export function sweepProjectedGuard(w: World, shot: Projectile, from: Vec2): boolean {
  if (w.scene !== null || shot.side !== 'boss' || shot.damage <= 0) return false;
  // The projectile's new position is not wrapped until after collision resolution.
  const step = { x: shot.pos.x - from.x, y: shot.pos.y - from.y };
  let hit: Contact | undefined;
  for (const p of w.players) {
    if (p.state !== 'alive' || p.hp <= 0 || isPhased(p)) continue;
    if (canReflect(w, p, shot)) {
      const t = circleTime(sub(from, p.pos), step, p.radius + shot.hitRadius);
      if (t !== undefined && (!hit || t < hit.t)) hit = { t, kind: 'body', player: p };
    }
    const guard = activeFrontGuard(p, true);
    if (!guard) continue;
    const t = shieldTime(p, guard, shot, from, step);
    if (
      t !== undefined &&
      (!hit ||
        t < hit.t - EPS ||
        (Math.abs(t - hit.t) <= EPS && hit.kind === 'shield' && p.id < hit.player.id))
    )
      hit = { t, kind: 'shield', player: p, guard };
  }
  if (!hit) return false;
  // A shield cannot save someone whose body was reached first, nor spend behind cover.
  for (const cover of [...w.obstacles, ...apertureBulwarks(w)]) {
    const t = coverEntry(
      cover,
      from,
      shot.pos,
      shot.hitRadius,
      () => circleTime(sub(from, cover.pos), step, cover.radius + shot.hitRadius) ?? null,
    );
    if (t !== null && t <= hit.t) hit = { t, kind: 'cover' };
  }
  for (const p of w.players) {
    if (p.state !== 'alive' || isPhased(p)) continue;
    const t = circleTime(sub(from, p.pos), step, p.radius + shot.hitRadius);
    if (
      t !== undefined &&
      (t < hit.t - EPS ||
        (Math.abs(t - hit.t) <= EPS &&
          hit.kind !== 'cover' &&
          (hit.kind === 'shield' || p.id < hit.player.id)))
    )
      hit = { t, kind: 'body', player: p };
  }
  const contact = wrapPos({ x: from.x + step.x * hit.t, y: from.y + step.y * hit.t });
  shot.pos = contact;
  if (hit.kind === 'body') return !w.resolveHostileContact(shot, hit.player);
  else if (hit.kind === 'shield') {
    // Interception is a physical guarded contact even when the owner has i-frames.
    consumeFrontGuard(hit.player, hit.guard, 1.3);
    onGuardedDamage(hit.player);
    w.events.push({
      t: 'support',
      sourceId: hit.player.id,
      targetId: hit.player.id,
      from: { ...hit.player.pos },
      pos: contact,
      kind: 'protect',
      defenseContact: 'block',
    });
  }
  return true;
}

export function bossPulseTargets(
  players: readonly Player[],
  boss: Boss,
  ab: BossAbilityDef,
  action: BossAction,
): Player[] {
  switch (ab.shape) {
    case 'cone':
      if (ab.id === 'fireBreath') {
        const origin = dragonBreathOrigin(boss.pos, action.aimAngle, boss.radius);
        return players.filter((p) =>
          dragonBreathContains(
            p.pos,
            origin,
            action.aimAngle,
            ab.range!,
            (ab.halfAngleDeg! * Math.PI) / 180,
            p.radius,
          ),
        );
      }
      return players.filter((p) =>
        pointInCone(
          p.pos,
          boss.pos,
          action.aimAngle,
          ab.range ?? 300,
          ((ab.halfAngleDeg ?? 30) * Math.PI) / 180,
          p.radius,
        ),
      );
    case 'pbaoe':
      if (ab.id === 'tailSweep') {
        const rear = dragonAttackSector(ab.id, action.aimAngle, 0);
        return players.filter((p) =>
          pointInCone(p.pos, boss.pos, rear.angle, ab.radius!, rear.halfAngle, p.radius),
        );
      }
      return players.filter((p) => pointInCircle(p.pos, boss.pos, ab.radius ?? 160, p.radius));
    case 'beam':
      return players.filter(
        (p) => p.id === action.targetId && dist(boss.pos, p.pos) <= (ab.range ?? 500),
      );
    default:
      return [];
  }
}

/** Broad waves need tall cover; low rubble only catches projectiles. */
function waveObstacles(w: World) {
  return [
    ...w.obstacles.filter((o) =>
      ['pillar', 'monolith', 'crystal', 'totem'].includes(o.kind ?? 'rock'),
    ),
    ...apertureBulwarks(w),
  ];
}

function solidWaveEntry(solid: ReturnType<typeof waveObstacles>, source: Vec2, step: Vec2): number {
  const end = { x: source.x + step.x, y: source.y + step.y };
  let first = Infinity;
  for (const obstacle of solid) {
    const hit = coverEntry(
      obstacle,
      source,
      end,
      0,
      () => circleTime(sub(source, obstacle.pos), step, obstacle.radius) ?? null,
    );
    if (hit !== null) first = Math.min(first, hit);
  }
  return first;
}

export interface WaveGuard {
  pos: Vec2;
  aim: Vec2;
  reach: number;
  halfWidth: number;
}

export function behindProjectedWaveGuard(guard: WaveGuard, source: Vec2, player: Player): boolean {
  const step = sub(player.pos, source);
  const distance = Math.hypot(step.x, step.y);
  if (distance < EPS || projectedRayContact(guard, guard, source, step) === undefined) return false;
  const edge = { x: (-step.y / distance) * player.radius, y: (step.x / distance) * player.radius };
  return [-1, 1].every(
    (sign) =>
      projectedRayContact(guard, guard, source, {
        x: step.x + edge.x * sign,
        y: step.y + edge.y * sign,
      }) !== undefined,
  );
}

/** Sample the visible wave front in world space before damage spends any shields. */
export function waveConeReach(
  w: World,
  source: Vec2,
  angle: number,
  range: number,
  halfAngle: number,
  captured: readonly WaveGuard[] = [],
): number[] {
  const solid = waveObstacles(w);
  const guards = w.players.flatMap((p) => {
    if (p.state !== 'alive' || p.hp <= 0) return [];
    const guard = activeFrontGuard(p, true)?.projectedGuard;
    return guard ? [{ p, guard }] : [];
  });
  return Array.from({ length: 37 }, (_, i) => {
    const ray = angle + (i / 18 - 1) * halfAngle;
    const step = { x: Math.cos(ray) * range, y: Math.sin(ray) * range };
    let first = Math.min(1, solidWaveEntry(solid, source, step));
    for (const { p, guard } of guards) {
      first = Math.min(first, projectedRayContact(p, guard, source, step) ?? 1);
    }
    for (const guard of captured)
      first = Math.min(first, projectedRayContact(guard, guard, source, step) ?? 1);
    return first;
  });
}

/** One emitted pulse: snapshot every recipient before spending any shared block. */
export function blockBossPulse(
  w: World,
  source: Vec2,
  targets: Player[],
  spend = true,
  capture?: (guard: WaveGuard) => void,
): Set<Player> {
  const covered = new Set<Player>();
  if (w.scene !== null) return covered;
  const reserved = new Map<Player, Buff>();
  const solid = waveObstacles(w);
  for (const target of targets) {
    const step = sub(target.pos, source);
    if (solidWaveEntry(solid, source, step) <= 1) {
      covered.add(target);
      continue;
    }
    let nearest: { p: Player; guard: Buff; t: number } | undefined;
    for (const p of w.players) {
      if (p.state !== 'alive' || p.hp <= 0) continue;
      const guard = activeFrontGuard(p, true);
      if (!guard) continue;
      // Both silhouette edges must fit behind the finite face.
      const len = Math.hypot(step.x, step.y);
      if (len < EPS) continue;
      const t = shieldTime(p, guard, { vel: step, hitRadius: 0 } as Projectile, source, step);
      if (t === undefined) continue;
      const edge = { x: (-step.y / len) * target.radius, y: (step.x / len) * target.radius };
      if (
        [-1, 1].some(
          (sign) =>
            shieldTime(p, guard, { vel: step, hitRadius: 0 } as Projectile, source, {
              x: step.x + edge.x * sign,
              y: step.y + edge.y * sign,
            }) === undefined,
        )
      )
        continue;
      if (
        !nearest ||
        t < nearest.t - EPS ||
        (Math.abs(t - nearest.t) <= EPS && p.id < nearest.p.id)
      )
        nearest = { p, guard, t };
    }
    if (nearest) {
      covered.add(target);
      reserved.set(nearest.p, nearest.guard);
    }
  }
  // A personal frontal block reached by the same wave shares this reservation.
  for (const p of reserved.keys()) {
    const toward = sub(source, p.pos);
    const denominator = Math.hypot(toward.x, toward.y) * Math.hypot(p.aim.x, p.aim.y);
    if (
      targets.includes(p) &&
      denominator > EPS &&
      (toward.x * p.aim.x + toward.y * p.aim.y) / denominator >= 0.5
    )
      covered.add(p);
  }
  if (!spend) return covered;
  for (const [p, guard] of reserved) {
    capture?.({ pos: { ...p.pos }, aim: { ...p.aim }, ...guard.projectedGuard! });
    consumeFrontGuard(p, guard, 1.3);
    onGuardedDamage(p);
    w.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: p.id,
      from: { ...p.pos },
      pos: { ...p.pos },
      kind: 'protect',
      defenseContact: 'block',
    });
  }
  return covered;
}
