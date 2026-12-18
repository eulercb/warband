import { dist, wrapPos } from '../core/torus';
import { coverClearance } from './coverGeometry';
import type { World } from './world';

const FIRST_VENT_FUSE = 2;
const SECOND_VENT_FUSE = 2.55;
const VENT_RADIUS = 78;
const VENT_DAMAGE = 32;
const VENT_COLOR = 0xff913e;

/** On the Dragon's first safe recovery below 60%, arm two different lava banks. */
export function queueFaultVents(world: World): boolean {
  const dragon = world.bosses[0];
  if (dragon?.monsterId !== 'dragon' || dragon.hp <= 0 || dragon.hp > dragon.maxHp * 0.6)
    return false;
  if (world.elapsed < 12 || dragon.action.kind !== 'recover' || world.pendingStrikes.length > 0)
    return false;
  if (world.corruptionEnabled && world.corruptionTimer < SECOND_VENT_FUSE + 1) return false;
  if (world.bosses.some((boss) => boss.hp > 0 && ['windup', 'channel'].includes(boss.action.kind)))
    return false;

  const heroes = world.players.filter((player) => player.state === 'alive');
  if (!heroes.length) return false;
  const banks = world.terrain
    .filter((patch) => patch.kind === 'magma' && patch.contour)
    .flatMap((patch) =>
      patch.contour!.map((point) => {
        const pos = wrapPos({ x: patch.pos.x + point.x, y: patch.pos.y + point.y });
        const distance = Math.min(...heroes.map((hero) => dist(hero.pos, pos)));
        return { patch, pos, distance };
      }),
    )
    .filter(({ pos }) =>
      world.obstacles.every((cover) => coverClearance(cover, pos) > VENT_RADIUS + 18),
    )
    .sort((a, b) => a.distance - b.distance);
  const first = banks[0];
  if (!first) return false;
  const second = banks.find(
    (bank) => bank.patch !== first.patch && dist(bank.pos, first.pos) > 2 * VENT_RADIUS + 48,
  );
  if (!second) return false;

  world.events.push({ t: 'lairEvent', name: 'Fault Vents', pos: { ...first.pos } });
  for (const [bank, fuse] of [
    [first, FIRST_VENT_FUSE],
    [second, SECOND_VENT_FUSE],
  ] as const) {
    world.addPendingStrike({
      pos: bank.pos,
      radius: VENT_RADIUS,
      fuse,
      damage: VENT_DAMAGE * world.bossDamageScalar(),
      color: VENT_COLOR,
      faultVent: true,
    });
  }
  return true;
}
