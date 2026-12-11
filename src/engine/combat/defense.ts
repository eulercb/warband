/** Directional charges and control resistance are separate from percentage mitigation. */
import type { Buff, GameEvent, Player, Vec2 } from '../core/types';
import { sub } from '../core/torus';
import { rogueContactCue } from './roguePresentation';

const MAX_FRONT_GUARD_CHARGES = 6;

export function isPhased(p: Player): boolean {
  return p.buffs.some((b) => b.source === 'phaseShift' && b.remaining > 0);
}

export function isSteadfast(entity: { buffs?: Buff[] }): boolean {
  return !!entity.buffs?.some((b) => b.kind === 'steadfast' && b.remaining > 0);
}
export function blockFromFront(
  p: Player,
  origin: Vec2 | undefined,
  damage: number,
  events?: GameEvent[],
): boolean {
  const guard = activeFrontGuard(p);
  if (!guard || !origin || damage <= 0) return false;
  const delta = sub(origin, p.pos);
  const distance = Math.hypot(delta.x, delta.y);
  const aim = Math.hypot(p.aim.x, p.aim.y);
  if (distance < 1e-6 || aim < 1e-6 || delta.x * p.aim.x + delta.y * p.aim.y < distance * aim * 0.5)
    return false;
  const art = guard.frontGuardArt;
  if (events && (art === 'rogueSpellShield' || art === 'rogueSleight'))
    rogueContactCue(
      { events },
      p,
      'rogueShieldContact',
      Math.atan2(delta.y, delta.x),
      art === 'rogueSleight',
    );
  const totem = art === 'totemGuard';
  if (totem || art === 'flowguard' || art === 'shadowGuard' || art === 'crossingWard')
    events?.push({
      t: 'skillArea',
      sourceId: p.id,
      side: 'player',
      color: 0xffe1ad,
      area: {
        kind: 'circle',
        style: totem ? 'totemGuardContact' : 'monkGuardContact',
        origin: { ...p.pos },
        radius: p.radius * 2.1,
        range: 0,
        angle: Math.atan2(delta.y, delta.x),
        halfAngle: 0,
        amplified: art === 'shadowGuard',
      },
    });
  return consumeFrontGuard(p, guard);
}
/** Body blocks and projected interceptions consume exactly the same finite pool. */
export function consumeFrontGuard(p: Player, guard: Buff, counterOverride?: number): boolean {
  const counterMult = Math.max(guard.blockCounter ?? 0, counterOverride ?? 0);
  if (counterMult) {
    const source = guard.source === 'frontGuard' ? 'blockCounter' : `blockCounter:${guard.source}`;
    const counter = p.buffs.find((b) => b.source === source && b.remaining > 0);
    if (!counter)
      p.buffs.push({
        kind: 'counter',
        mult: counterMult,
        remaining: 4,
        source,
        ...(guard.frontGuardArt === 'shadowGuard' && { monkVisual: 'shadowCounter' }),
      });
    else {
      counter.mult = Math.max(counter.mult, counterMult);
      counter.remaining = Math.max(counter.remaining, 4);
    }
  }
  guard.mult--;
  if (guard.mult <= 0) p.buffs.splice(p.buffs.indexOf(guard), 1);
  return true;
}
export function cleanseMovement(target: { buffs: Buff[] }): void {
  target.buffs = target.buffs.filter(
    (b) =>
      !(
        b.kind === 'stun' ||
        b.kind === 'root' ||
        b.kind === 'silence' ||
        (b.kind === 'moveSpeed' && b.mult < 1) ||
        (b.kind === 'castSlow' && b.mult > 1)
      ),
  );
}

/** Images intercept direct contact before absorption; immunity/front blocks preserve them. */
export function mirrorDamage(p: Player, origin: Vec2 | undefined, damage: number): number {
  if (!origin || damage <= 0) return damage;
  const images = p.buffs.find((b) => b.kind === 'mirrorImages' && b.remaining > 0 && b.mult > 0);
  if (!images) return damage;
  images.mult--;
  if (images.mult <= 0) p.buffs.splice(p.buffs.indexOf(images), 1);
  return damage * 0.4;
}

export function activeFrontGuard(p: Player, projected = false): Buff | undefined {
  return p.buffs
    .filter(
      (b) =>
        b.kind === 'frontGuard' &&
        b.remaining > 0 &&
        b.mult > 0 &&
        (!projected || (b.projectedGuard && b.projectedGuardClass === p.classId)),
    )
    .sort((a, b) => a.remaining - b.remaining)[0];
}

/** Each source owns its charges and expiry. Recasting never banks the same grant twice. */
export function grantFrontGuard(
  p: Player,
  charges: number,
  duration: number,
  counter?: number,
  projection?: { reach: number; halfWidth: number },
  frontGuardArt?: Buff['frontGuardArt'],
  source = 'frontGuard',
): void {
  const old = p.buffs.find(
    (b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0 && b.source === source,
  );
  if (old && (old.mult > charges || (old.mult === charges && old.remaining >= duration))) {
    old.blockCounter = Math.max(old.blockCounter ?? 0, counter ?? 0) || undefined;
    return;
  }
  p.buffs = p.buffs.filter((b) => b.kind !== 'frontGuard' || b.source !== source);
  p.buffs.push({
    kind: 'frontGuard',
    mult: charges,
    remaining: duration,
    source,
    frontGuardArt,
    blockCounter: Math.max(old?.blockCounter ?? 0, counter ?? 0) || undefined,
    ...(projection ? { projectedGuard: { ...projection }, projectedGuardClass: p.classId } : {}),
  });
  const live = p.buffs
    .filter((b) => b.kind === 'frontGuard' && b.remaining > 0)
    .sort((a, b) => a.remaining - b.remaining);
  let overflow = live.reduce((sum, b) => sum + b.mult, 0) - MAX_FRONT_GUARD_CHARGES;
  for (const guard of live) {
    if (overflow <= 0) break;
    const removed = Math.min(guard.mult, overflow);
    guard.mult -= removed;
    overflow -= removed;
    if (guard.mult === 0) p.buffs.splice(p.buffs.indexOf(guard), 1);
  }
}
