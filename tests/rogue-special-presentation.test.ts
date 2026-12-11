import { expect, it } from 'vitest';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ExtSlot, SkillArea } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';

const right = { x: 1, y: 0 };

function setup(slot: ExtSlot, grand: string | undefined, composed: boolean) {
  const world = new World({
    seed: 31,
    monsterId: 'lich',
    players: [{ peerId: 'a', name: 'Rogue', classId: 'rogue', charUpgrades: grand ? [grand] : [] }],
  });
  world.scene = null;
  world.obstacles = [];
  world.terrain = [];
  const [player] = world.players;
  player.pos = { x: 600, y: 440 };
  player.aim = right;
  player.hp -= 45;
  const target = world.boss!;
  target.pos = { x: 660, y: 440 };
  target.facing = 0;
  target.hp = target.maxHp = 10000;
  const key = slot as 'a1' | 'a2' | 'a3';
  const ability = player.abilities![key];
  if (composed) player.abilities![key] = recompose(decompose(ability), ability);
  const cast = () => resolvePlayerAbility(world, player, slot, { x: 0, y: 0 });
  const areas = (style: SkillArea['style']) =>
    world.events.flatMap((event) =>
      event.t === 'skillArea' && event.area.style === style ? [event.area] : [],
    );
  return { world, player, target, cast, areas };
}

it.each([false, true])(
  'uses actual Backstab contacts and Assassinate recovery through Forge=%s',
  (composed) => {
    for (const grand of [undefined, 'ro_envenom', 'ro_gk_a1_a']) {
      const assassinate = grand === 'ro_gk_a1_a';
      const { player, target, cast, areas } = setup('a1', grand, composed);
      const before = player.hp;
      cast();
      expect(target.hp).toBeLessThan(10000);
      expect(areas(assassinate ? 'rogueAssassinate' : 'rogueBackstab')[0]).toMatchObject({
        origin: player.pos,
        angle: 0,
        range: 58,
      });
      expect(areas('rogueContact')[0]).toMatchObject({ origin: target.pos, amplified: true });
      expect(player.hp > before).toBe(!!grand);
      expect(areas('rogueLeech')).toHaveLength(grand ? 1 : 0);
    }
  },
);

it.each([false, true])(
  'keeps Shadowstep endpoints, precision and its grand through Forge=%s',
  (composed) => {
    for (const grand of [undefined, 'ro_gk_a2_b']) {
      const { world, player, cast } = setup('a2', grand, composed);
      const oldHp = player.hp;
      cast();
      expect(world.events.find((event) => event.t === 'blink')).toMatchObject({
        from: { x: 600, y: 440 },
        to: player.pos,
        presentation: grand ? 'rogueDeath' : 'rogueShadow',
      });
      expect(player.buffs.find((buff) => buff.kind === 'precision')?.remaining).toBe(grand ? 5 : 4);
      expect(player.hp > oldHp).toBe(!!grand);
    }
  },
);

it.each([false, true])(
  'shows the actual Poison Vial field and grand venom payload through Forge=%s',
  (composed) => {
    for (const grand of [undefined, 'ro_poison', 'ro_grand_venom']) {
      const grandVenom = grand === 'ro_grand_venom';
      const { world, player, cast } = setup('a3', grand, composed);
      cast();
      const zone = world.serialize().groundZones[0];
      expect(zone.rogueVial).toBe(grandVenom ? 'grand' : 'base');
      expect(zone.armFrom).toEqual(player.pos);
      expect(zone.armRemaining).toBeGreaterThan(0);
      expect(world.groundZones[0].zonePoison?.share).toBe(grandVenom ? 0.4 : grand ? 0 : undefined);
    }
  },
);
