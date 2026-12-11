import { Container, Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { Camera } from '../src/render/pipeline/camera';
import { drawZone } from '../src/render/pipeline/entityView';
import { drawDefenseState } from '../src/render/pipeline/defenseVisuals';
import { Fx } from '../src/render/overlays/fx';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { applyBuff, makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { ExtSlot, GameEvent } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';

function setup(upgrades: string[], composed: boolean) {
  const world = new World({
    monsterId: 'lich',
    seed: 31,
    players: [
      {
        peerId: 'bard',
        name: 'Bard',
        classId: 'bard',
        subSkills: ['ba_valor_blade'],
        charUpgrades: upgrades,
      },
      { peerId: 'ally', name: 'Ally', classId: 'knight' },
      { peerId: 'far', name: 'Far', classId: 'ranger' },
    ],
  });
  world.scene = null;
  world.obstacles = [];
  world.terrain = [];
  const [bard, ally, far] = world.players;
  bard.pos = { x: 500, y: 450 };
  ally.pos = { x: 545, y: 450 };
  far.pos = { x: 1050, y: 450 };
  const foe = world.boss!;
  foe.pos = { x: 590, y: 450 };
  foe.hp = foe.maxHp = 10000;
  foe.moveSpeed = 0;
  foe.decisionTimer = 1000;
  if (composed)
    for (const slot of ['a1', 'a2', 'a3'] as const) {
      const ab = bard.abilities![slot];
      bard.abilities![slot] = recompose(decompose(ab), ab);
    }
  const cast = (slot: ExtSlot) => resolvePlayerAbility(world, bard, slot, { x: 0, y: 0 });
  const support = () =>
    world.events.filter(
      (event): event is Extract<GameEvent, { t: 'support' }> =>
        event.t === 'support' && !!event.bardArt,
    );
  const areas = () =>
    world.events.flatMap((event) => (event.t === 'skillArea' ? [event.area] : []));
  return { world, bard, ally, far, foe, cast, support, areas };
}

it.each([false, true])(
  'marks Inspiration recipients and only real shelter grants through Forge=%s',
  (composed) => {
    for (const grand of [false, true]) {
      const { world, bard, ally, far, cast, support } = setup(
        grand ? ['ba_gk_a1_b'] : [],
        composed,
      );
      ally.hp -= 70;
      cast('a1');
      expect(
        support()
          .filter((event) => event.bardArt === 'inspiration')
          .map((event) => event.targetId),
      ).toEqual(composed ? [bard.id, bard.id, ally.id, ally.id] : [ally.id, ally.id]);
      expect(support().some((event) => event.targetId === far.id)).toBe(false);
      expect(
        support()
          .filter((event) => event.bardArt === 'shelter')
          .map((event) => event.targetId),
      ).toEqual(grand ? [ally.id] : []);
      expect(world.serialize().players[1].buffs.some((buff) => buff.visual === 'bardShelter')).toBe(
        grand,
      );
      world.events = [];
      cast('a1');
      expect(support().some((event) => event.bardArt === 'shelter')).toBe(false);
    }
  },
);

it.each(['hy_inspire_g_a', 'hy_inspire_g_b'])(
  'Borrowed Anthem keeps the score on the actual ally under graft upgrade %s',
  (grand) => {
    const world = new World({
      monsterId: 'lich',
      seed: 31,
      players: [
        {
          peerId: 'ranger',
          name: 'Ranger',
          classId: 'ranger',
          charUpgrades: ['hy_inspire', grand],
        },
        { peerId: 'ally', name: 'Knight', classId: 'knight' },
      ],
    });
    world.scene = null;
    const [ranger, ally] = world.players;
    ranger.pos = { x: 500, y: 450 };
    ally.pos = { x: grand === 'hy_inspire_g_b' ? 1015 : 700, y: 450 };
    ally.hp -= 70;
    resolvePlayerAbility(world, ranger, 'a1', { x: 0, y: 0 });
    expect(world.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          t: 'support',
          kind: 'empower',
          targetId: ally.id,
          bardArt: 'inspiration',
        }),
      ]),
    );
    expect(world.serialize().players[1].buffs.some((buff) => buff.visual === 'bardShelter')).toBe(
      false,
    );
  },
);

it.each([false, true])(
  'attaches the heal and the Rebirth field to the healed ally through Forge=%s',
  (composed) => {
    for (const grand of [false, true]) {
      const { world, ally, cast, support } = setup(grand ? ['ba_gk_a2_a'] : [], composed);
      cast('a2');
      expect(support()).toHaveLength(0);
      expect(world.groundZones).toHaveLength(0);
      ally.hp -= 100;
      world.events = [];
      cast('a2');
      expect(support()).toEqual([
        expect.objectContaining({
          targetId: ally.id,
          pos: ally.pos,
          kind: 'heal',
          bardArt: grand ? 'rebirth' : 'healingWord',
        }),
      ]);
      expect(world.events.find((event) => event.t === 'heal')).toMatchObject({ bardReceipt: true });
      if (grand) {
        expect(world.serialize().groundZones[0]).toMatchObject({
          bardField: 'rebirth',
          pos: ally.pos,
          radius: 90,
          duration: 3,
          supportKinds: ['heal'],
        });
        const afterCast = ally.hp;
        world.step(0.6, new Map());
        expect(ally.hp).toBeGreaterThan(afterCast);
        world.step(3, new Map());
        expect(world.serialize().groundZones).toHaveLength(0);
      } else expect(world.groundZones).toHaveLength(0);
    }
  },
);

it.each([false, true])(
  'uses resolved damage reach, pull and effective leech through Forge=%s',
  (composed) => {
    for (const grand of [false, true]) {
      const { bard, foe, cast, areas } = setup(
        ['ba_thunder', 'ba_valor_g_a', ...(grand ? ['ba_gk_a3_a'] : [])],
        composed,
      );
      bard.hp -= 100;
      const before = bard.hp;
      cast('a3');
      expect(foe.hp).toBeLessThan(foe.maxHp);
      expect(bard.hp).toBeGreaterThan(before);
      expect(areas()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            style: grand ? 'bardCrescendo' : 'bardWhispers',
            radius: 175,
            origin: bard.pos,
          }),
          expect.objectContaining({
            style: grand ? 'bardPullContact' : 'bardDiscordContact',
            angle: grand ? Math.PI : 0,
          }),
          expect.objectContaining({ style: 'bardLeech', origin: bard.pos }),
        ]),
      );
      expect(!!foe.shove).toBe(grand);
    }
  },
);

it('displays a ready full-health Harmony and later grants Rally passage to an entrant', () => {
  const { world, bard, ally, cast, support, areas } = setup(['ba_valor_g_b', 'ba_gk_a1_b'], false);
  bard.aim = { x: 1, y: 0 };
  cast('a3');
  world.events = [];
  cast('a2');
  expect(areas()).toEqual([expect.objectContaining({ style: 'bardHarmony', origin: bard.pos })]);
  expect(support()).toHaveLength(0);
  world.events = [];
  cast('a1');
  expect(
    support()
      .filter((event) => event.bardArt === 'chorus')
      .map((event) => event.targetId),
  ).toEqual([bard.id, ally.id]);
  expect(support().some((event) => event.bardArt === 'rally')).toBe(false);
  const rally = world.serialize().groundZones[0];
  expect(rally).toMatchObject({ rally: true, radius: 95, pos: { x: 700, y: 450 }, duration: 4 });
  ally.pos = { ...rally.pos };
  world.events = [];
  world.step(0.02, new Map());
  expect(support().find((event) => event.bardArt === 'rally')).toMatchObject({
    targetId: ally.id,
    from: rally.pos,
  });
  expect(ally.buffs.some((buff) => buff.kind === 'flight')).toBe(true);
  expect(ally.buffs.some((buff) => buff.kind === 'rallyPassage')).toBe(true);
  expect(world.serialize().players[1].buffs.some((buff) => buff.visual === 'rallyFlight')).toBe(
    true,
  );
  applyBuff(ally, makeBuff('flight', 0, 5, 'otherFlight'));
  world.step(3.1, new Map());
  expect(ally.buffs.some((buff) => buff.kind === 'rallyPassage')).toBe(false);
  expect(ally.buffs.some((buff) => buff.kind === 'flight')).toBe(true);
  expect(world.serialize().players[1].buffs.some((buff) => buff.visual === 'rallyFlight')).toBe(
    false,
  );
});

function animatedScene(world: World) {
  const fx = new Fx(new Container());
  const camera = new Camera(1280, 800);
  const g = new Graphics();
  const instructions = () =>
    (
      g.context as unknown as {
        instructions: { action: string; data: { path: { instructions: unknown[] } } }[];
      }
    ).instructions.map((item) => ({ action: item.action, path: item.data.path.instructions }));
  const drawFx = () => {
    fx.draw(
      g,
      camera,
      world.serialize().players,
      undefined,
      0,
      undefined,
      (id) => world.bosses.find((enemy) => enemy.id === id)?.pos,
    );
    return JSON.stringify(instructions());
  };
  const checkMotion = () => {
    fx.processEvents(world.events, camera);
    const first = drawFx();
    expect(instructions().length).toBeGreaterThan(4);
    fx.update(180);
    expect(drawFx()).not.toEqual(first);
    fx.update(850);
    g.clear();
    drawFx();
    expect(instructions()).toHaveLength(0);
    world.events = [];
  };
  return { g, instructions, checkMotion };
}

it('renders moving authored receipt and contact geometry, including independent persistent fields', () => {
  const { world, bard, ally, cast } = setup(
    ['ba_gk_a1_b', 'ba_gk_a2_a', 'ba_gk_a3_a', 'ba_valor_g_b'],
    false,
  );
  const { g, instructions, checkMotion } = animatedScene(world);
  bard.aim = { x: 1, y: 0 };
  ally.hp -= 100;
  cast('a2');
  checkMotion();
  cast('a3');
  checkMotion();
  cast('a1');
  checkMotion();
  const fields = world.serialize().groundZones;
  const [rebirth, rally] = fields;
  drawZone(g, rebirth, { x: 400, y: 450 }, 0.7, 0.2);
  const recovery = JSON.stringify(instructions());
  g.clear();
  drawZone(g, rally, { x: 400, y: 450 }, 0.7, 0.2);
  expect(instructions().length).toBeGreaterThan(6);
  expect(JSON.stringify(instructions())).not.toBe(recovery);

  ally.pos = { x: rally.pos.x + rally.radius - 4, y: rally.pos.y };
  world.step(0.02, new Map());
  g.clear();
  drawDefenseState(g, world.serialize().players[1], 400, 450, 12, 0.23);
  expect(instructions().length).toBeGreaterThan(4);
  checkMotion();
});

it('renders base notes, recoil and actual Valor lifesteal after a full-health cast', () => {
  const { world, bard, ally, cast } = setup(['ba_valor_g_a'], true);
  const { checkMotion } = animatedScene(world);
  ally.hp -= 44;
  cast('a2');
  checkMotion();
  cast('a1');
  checkMotion();
  cast('a3');
  checkMotion();
  bard.hp -= 60;
  cast('a3');
  checkMotion();
});

it('animates the full-health Harmony only when Discord powers the Rhapsody route', () => {
  const { world, cast } = setup(['ba_valor_g_b'], true);
  const { checkMotion } = animatedScene(world);
  cast('a3');
  world.events = [];
  cast('a2');
  checkMotion();
});

it('distinguishes a foe already at Crescendo center from a real inward shove', () => {
  const { world, bard, foe, cast, areas } = setup(['ba_gk_a3_a'], false);
  foe.pos = { ...bard.pos };
  world.adds.push({
    id: world.allocId(),
    pos: { x: bard.pos.x + 70, y: bard.pos.y + 50 },
    radius: 18,
    hp: 75,
    maxHp: 75,
    moveSpeed: 0,
    attackCd: 1000,
    targetId: null,
    buffs: [],
  });
  applyBuff(foe, makeBuff('invuln', 0, 2, 'test'));
  cast('a3');
  expect(areas().filter((area) => area.style === 'bardDiscordContact')).toHaveLength(0);
  expect(areas().find((area) => area.style === 'bardPullContact')).toMatchObject({
    origin: world.adds[0].pos,
  });
  const { checkMotion } = animatedScene(world);
  checkMotion();
});
