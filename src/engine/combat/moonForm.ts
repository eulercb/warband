import { bossHurtVolumes } from './bossHurtVolumes';
/** Moon's temporary combat shape. Spell tables, health pools and input bindings never change. */
import type { Player, Buff, Vec2 } from '../core/types';
import type { PlayerAbilityDef } from '../content/classes';
import type { World } from '../world/world';
import { dist, pointInCone } from '../core/torus';
import { damageBoss, damageAdd, healPlayer, type EventSink } from './combat';
export const MOON_ASPECT = 'moon_aspect';
export const MOON_CLAW_DELAY = 0.22;
export const MOON_CLAW_DAMAGE = 14;
export const MOON_CLAW_RANGE = 95;
const PREFIX = 'subclass:moon:';
export function inMoonForm(p: Player): boolean {
  return (
    p.subclassPassiveId === MOON_ASPECT &&
    p.state === 'alive' &&
    p.hp > 0 &&
    p.buffs.some((b) => b.kind === 'moonForm' && b.remaining > 0)
  );
}
function ready(p: Player, key: string): boolean {
  return (p.subclassPassiveCooldowns?.[key] ?? 0) <= 0;
}
function spend(p: Player, key: string, seconds: number): void {
  p.subclassPassiveCooldowns ??= {};
  p.subclassPassiveCooldowns[key] = seconds;
}
function mend(sink: EventSink, p: Player, effective: number): void {
  if (!inMoonForm(p) || effective <= 0 || p.hp >= p.maxHp || !ready(p, 'moon_mend')) return;
  healPlayer(sink, p, p, Math.max(4, p.maxHp * 0.03));
  spend(p, 'moon_mend', 1);
  sink.events.push({
    t: 'support',
    sourceId: p.id,
    targetId: p.id,
    from: { ...p.pos },
    pos: { ...p.pos },
    kind: 'heal',
  });
}
/** Ordinary positive direct hits can mend nearby, including Maul and Pounce. Never zone healing. */
export function onMoonDirectHit(
  sink: EventSink,
  p: Player,
  target: { pos: Vec2; radius: number },
  effective: number,
  direct?: boolean,
): void {
  if (direct && dist(p.pos, target.pos) <= 130 + target.radius) mend(sink, p, effective);
}
/** Called once per resolved cast on native/composed paths, before that cast's effects. */
function moonClawRange(p: Player): number {
  return p.charUpgradeIds?.includes('dr_moon_g_b') ? 125 : MOON_CLAW_RANGE;
}

export function onMoonAbility(world: World, p: Player, ab: PlayerAbilityDef): void {
  if (
    world.scene !== null ||
    p.subclassPassiveId !== MOON_ASPECT ||
    p.state !== 'alive' ||
    p.hp <= 0
  )
    return;
  if (
    (ab.kind === 'dash' || ab.kind === 'blink') &&
    !ab.steadfastDuration &&
    p.buffs.some((b) => b.kind === 'root' && b.remaining > 0)
  )
    return;
  if (ab.slot !== 'basic') {
    if (!ready(p, MOON_ASPECT)) return;
    p.buffs = p.buffs.filter((b) => !b.source.startsWith(PREFIX));
    const duration = p.charUpgradeIds?.includes('dr_moon_g_a') ? 8 : 6;
    const buffs: Buff[] = [
      { kind: 'moonForm', mult: moonClawRange(p), remaining: duration, source: PREFIX + 'shape' },
      { kind: 'moveSpeed', mult: 1.2, remaining: duration, source: PREFIX + 'stride' },
    ];
    p.buffs.push(...buffs);
    spend(p, MOON_ASPECT, 12);
    world.events.push({
      t: 'support',
      sourceId: p.id,
      targetId: p.id,
      from: { ...p.pos },
      pos: { ...p.pos },
      kind: 'empower',
    });
    return;
  }
  if (!inMoonForm(p)) return;
  const range = moonClawRange(p);
  const angle = Math.atan2(p.aim.y, p.aim.x);
  (p.moonClaws ??= []).push({ at: world.elapsed + MOON_CLAW_DELAY, range });
  world.events.push({ t: 'animalStrike', sourceId: p.id, animal: 'bear', slot: 0, angle });
}

export function resolveMoonClaws(world: World): void {
  for (const p of world.players) {
    const queue = p.moonClaws;
    if (!queue) continue;
    if (world.scene === null && !world.finished && inMoonForm(p)) {
      while (queue[0] && queue[0].at <= world.elapsed + 1e-9) {
        const { range } = queue.shift()!;
        resolveMoonClaw(world, p, Math.atan2(p.aim.y, p.aim.x), range);
      }
      if (queue.length) continue;
    }
    delete p.moonClaws;
  }
}

function resolveMoonClaw(world: World, p: Player, angle: number, range: number): void {
  const half = (Math.PI * 55) / 180;
  world.events.push({ t: 'animalStrike', sourceId: p.id, animal: 'bear', slot: 1, angle });
  world.events.push({
    t: 'skillArea',
    sourceId: p.id,
    side: 'player',
    color: 0xd8c7ff,
    area: {
      kind: 'cone',
      style: 'moonClaw',
      origin: { ...p.pos },
      angle,
      range,
      radius: 0,
      halfAngle: half,
    },
  });
  let dealt = 0;
  for (const boss of world.bosses) {
    if (
      boss.hp <= 0 ||
      !bossHurtVolumes(boss).some((v) => pointInCone(v.pos, p.pos, angle, range, half, v.radius))
    )
      continue;
    const before = boss.hp;
    damageBoss(world, p, boss, MOON_CLAW_DAMAGE);
    dealt += Math.max(0, before - Math.max(0, boss.hp));
  }
  for (const add of world.adds) {
    if (add.hp <= 0 || !pointInCone(add.pos, p.pos, angle, range, half, add.radius)) continue;
    const before = add.hp;
    damageAdd(world, p, add, MOON_CLAW_DAMAGE);
    dealt += Math.max(0, before - Math.max(0, add.hp));
  }
  // One mend attempt for the entire swipe. Supplemental claws do not crit or trigger direct-hit riders.
  mend(world, p, dealt);
  // Claws are supplemental, but explicitly qualify for the prepared close burst.
  world.releaseCloseBurst(p, { pos: p.pos, radius: 0 }, dealt);
}
export function maintainMoonForms(world: World): void {
  for (const p of world.players) {
    const eligible =
      world.scene === null &&
      p.subclassPassiveId === MOON_ASPECT &&
      p.state === 'alive' &&
      p.hp > 0;
    if (p.moonClaws && !inMoonForm(p)) delete p.moonClaws;
    if (!eligible) p.buffs = p.buffs.filter((b) => !b.source.startsWith(PREFIX));
    else if (!inMoonForm(p)) {
      p.buffs = p.buffs.filter((b) => !b.source.startsWith(PREFIX));
      const left = p.subclassPassiveCooldowns?.[MOON_ASPECT] ?? 0;
      if (left > 0)
        p.buffs.push({ kind: 'moonRest', mult: 0, remaining: left, source: PREFIX + 'rest' });
    }
  }
}
