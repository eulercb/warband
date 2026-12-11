import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { damagePlayer } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type {
  BuffView,
  ExtSlot,
  ProjectileView,
  SkillArea,
  ZoneView,
} from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import {
  drawRogueArea,
  drawRogueBindingWeb,
  drawRogueBuff,
  drawRogueField,
  drawRogueGuard,
  drawRogueProjectile,
} from '../src/render/overlays/rogueVisuals';
import { rogueStrikePose } from '../src/render/rig/math/rogueMotion';

const zero = { x: 0, y: 0 };
const aim = { x: 1, y: 0 };

function setup(subSkills: string[], charUpgrades: string[], composed = false) {
  const world = new World({
    seed: 31,
    monsterId: 'lich',
    players: [
      { peerId: 'rogue', name: 'Rogue', classId: 'rogue', subSkills, charUpgrades },
      { peerId: 'ally', name: 'Ally', classId: 'ranger' },
    ],
  });
  world.scene = null;
  world.obstacles = [];
  world.terrain = [];
  const [hero, ally] = world.players;
  const foe = world.boss!;
  hero.pos = { x: 600, y: 440 };
  hero.critChance = 0;
  ally.pos = { x: 610, y: 470 };
  foe.pos = { x: 653, y: 440 };
  foe.facing = Math.PI;
  foe.moveSpeed = 0;
  foe.hp = foe.maxHp = 10000;
  foe.decisionTimer = 1000;
  if (composed) {
    const ability = hero.subAbilities!.sub1!;
    hero.subAbilities!.sub1 = recompose(decompose(ability), ability);
  }
  const areas = (style: SkillArea['style']) =>
    world.events.flatMap((event) =>
      event.t === 'skillArea' && event.area.style === style ? [event.area] : [],
    );
  function step(slot?: ExtSlot, count = 1) {
    for (let i = 0; i < count; i++)
      world.step(
        0.02,
        new Map([
          [
            hero.peerId,
            {
              seq: world.tick,
              aim,
              move: zero,
              buttons: {
                basic: false,
                a1: false,
                a2: false,
                a3: false,
                revive: false,
                ...(slot && { [slot]: true }),
              },
            },
          ],
        ]),
      );
    return world.serialize();
  }
  return { world, hero, ally, foe, areas, step };
}

it.each([false, true])(
  'shows the actual Death Strike opening, with grand and Forge=%s',
  (grand) => {
    const { hero, foe, step, areas } = setup(
      ['ro_assassin_strike'],
      grand ? ['ro_assassin_strike_g', 'ro_assassin_g_a'] : [],
      grand,
    );
    foe.hp = 4100;
    step('a2');
    foe.pos = { x: hero.pos.x + 58, y: hero.pos.y };
    const origin = { ...hero.pos };
    step('sub1');
    expect(foe.hp).toBeLessThan(4100);
    expect(areas('rogueDeathStrike')[0]).toMatchObject({ range: 58, origin });
    expect(areas('rogueBladeContact')[0]).toMatchObject({ amplified: true });
    expect(areas('rogueExecution')).toHaveLength(grand ? 1 : 0);
    expect(foe.buffs.some((buff) => buff.kind === 'grandOpening')).toBe(grand);
    if (grand) step('a1');
    expect(foe.buffs.some((buff) => buff.kind === 'grandOpening')).toBe(false);
  },
);

it.each([
  ['ro_assassin_throw', 'rogueDeadlyThrow', 'rogueSeekingBlade', 'rogueBladeContact'],
  ['ro_trickster_bolt', 'rogueMageHand', 'rogueThreadingBolt', 'rogueBoltContact'],
] as const)('animates %s in flight and on a positive contact', (skill, base, upgraded, style) => {
  for (const grand of [false, true]) {
    const { hero, foe, step, areas } = setup([skill], grand ? [skill + '_g'] : [], grand);
    foe.pos.x += 90;
    const release = step('sub1');
    expect(foe.hp).toBe(10000);
    expect(release.projectiles[0].presentation).toBe(grand ? upgraded : base);
    for (let i = 0; i < 22 && foe.hp === 10000; i++) step();
    expect(foe.hp).toBeLessThan(10000);
    expect(areas(style)[0]).toMatchObject({ amplified: grand });
    expect(hero.buffs.some((b) => b.kind === 'precision')).toBe(skill === 'ro_trickster_bolt');
    const hit = step();
    expect(hit.projectiles.length).toBe(grand ? 1 : 0);
  }
});

it.each([false, true])(
  'shows Coated Blade preparation and the applied poison, grand=%s',
  (grand) => {
    const skill = 'ro_assassin_poison';
    const { foe, step, areas } = setup([skill], grand ? [skill + '_g'] : [], grand);
    const ready = step('sub1').players[0].buffs;
    expect(ready.some((b) => b.kind === 'venomReady')).toBe(true);
    expect(ready.some((b) => b.kind === 'precision')).toBe(grand);
    expect(areas('rogueCoatContact')).toHaveLength(0);
    const spent = step('a1').players[0].buffs;
    expect(spent.some((b) => b.kind === 'venomReady')).toBe(false);
    expect(areas('rogueCoatContact')[0]).toMatchObject({ amplified: grand });
    expect(foe.buffs.find((b) => b.kind === 'venom')?.remaining).toBeGreaterThan(grand ? 4 : 3);
  },
);

it('shows One with Shadow on the actual prepared weapon and poison recipient', () => {
  const { hero, foe, step, areas } = setup(['ro_assassin_poison'], ['ro_assassin_g_b']);
  expect(step('a2').players[0].buffs).toEqual(
    expect.arrayContaining([expect.objectContaining({ kind: 'venomReady', mult: 12 })]),
  );
  foe.pos = { x: hero.pos.x + 48, y: hero.pos.y };
  step('a1');
  expect(areas('rogueCoatContact')[0]).toMatchObject({ amplified: true });
  expect(foe.buffs.some((b) => b.kind === 'venom')).toBe(true);
});

it.each([
  ['ro_assassin_smoke', 'smoke', 'cover'],
  ['ro_trickster_snare', 'snare', 'livingSnare'],
] as const)(
  'keeps %s placement, actual ally haste and rooted recipient',
  (skill, base, upgraded) => {
    for (const grand of [false, true]) {
      const { ally, foe, step } = setup([skill], grand ? [skill + '_g'] : [], grand);
      const web = skill === 'ro_trickster_snare';
      const zone = step('sub1').groundZones[0];
      expect(zone.rogueField).toBe(grand ? upgraded : base);
      expect((zone.armRemaining ?? 0) > 0).toBe(web && !grand);
      foe.pos = { ...zone.pos };
      if (web && !grand) ally.pos = { x: zone.pos.x + 10, y: zone.pos.y + 10 };
      const active = step(undefined, 65);
      const buffs = active.players[1].buffs;
      if (web) {
        expect(active.bosses[0].buffs.some((b) => b.visual === 'rogueWeb')).toBe(true);
        expect(buffs.some((b) => b.visual === 'rogueWebSpeed')).toBe(grand);
      } else {
        expect(buffs.find((b) => b.visual === 'rogueSmokeSpeed')?.mult).toBe(grand ? 1.4 : 1.25);
      }
    }
  },
);

it.each([false, true])('shows a prepared Mirror Cut phase and actual echo, grand=%s', (grand) => {
  const skill = 'ro_trickster_step';
  const { foe, step, areas } = setup(
    [skill, 'ro_trickster_shield'],
    grand ? [skill + '_g'] : [],
    grand,
  );
  step('sub2');
  const contact = step('sub1');
  expect(foe.hp).toBeLessThan(10000);
  expect(areas(grand ? 'rogueEchoingCut' : 'rogueMirrorCut')[0]).toMatchObject({ range: 85 });
  expect(areas('rogueEchoContact')).toHaveLength(grand ? 1 : 0);
  expect(areas('rogueSpellbladeContact')).toHaveLength(1);
  expect(contact.players[0].buffs.some((b) => b.visual === 'rogueMirrorPhase')).toBe(true);
  expect(step(undefined, 22).players[0].buffs.some((b) => b.visual === 'rogueMirrorPhase')).toBe(
    false,
  );
});

it.each([false, true])(
  'Echoing Cut echoes the first positive hit without granting phase, Forge=%s',
  (composed) => {
    const skill = 'ro_trickster_step';
    const { step, world, foe, areas } = setup([skill], [skill + '_g'], composed);
    const contact = step('sub1');
    const hits = world.events.flatMap((event) =>
      event.t === 'hit' && event.targetId === foe.id ? [event] : [],
    );
    expect(hits).toHaveLength(2);
    expect(hits[0].echoingCut).toBeUndefined();
    expect(hits[1].echoingCut).toBe(true);
    expect(hits[1].amount).toBeCloseTo(hits[0].amount * 0.35);
    expect(areas('rogueEchoContact')).toHaveLength(1);
    expect(contact.players[0].buffs.some((b) => b.visual === 'rogueMirrorPhase')).toBe(false);
  },
);

it.each([false, true])('projects and spends the actual Shield Spell charges, grand=%s', (grand) => {
  const skill = 'ro_trickster_shield';
  const { world, hero, step, areas } = setup([skill], grand ? [skill + '_g'] : [], grand);
  const first = step('sub1');
  expect(first.players[0].buffs.find((b) => b.visual === 'rogueSpellShield')?.mult).toBe(
    grand ? 2 : 1,
  );
  expect(damagePlayer(world, hero, 10, { x: hero.pos.x - 100, y: hero.pos.y })).toBeGreaterThan(0);
  expect(areas('rogueShieldContact')).toHaveLength(0);
  expect(damagePlayer(world, hero, 10, { x: hero.pos.x + 100, y: hero.pos.y })).toBe(0);
  expect(areas('rogueShieldContact')).toHaveLength(1);
  const after = world.serialize().players[0].buffs;
  expect(after.some((b) => b.visual === 'rogueSpellShield')).toBe(grand);
  if (grand) expect(damagePlayer(world, hero, 10, { x: hero.pos.x + 100, y: hero.pos.y })).toBe(0);
  expect(world.serialize().players[0].buffs.some((b) => b.visual === 'rogueSpellShield')).toBe(
    false,
  );
});

it('shows the distinct successful Cunning and Sleight Spellblade recipients', () => {
  const cunning = setup(['ro_trickster_bolt'], ['ro_trickster_g_a']);
  cunning.step('sub1');
  for (let i = 0; i < 15 && cunning.foe.hp === 10000; i++) cunning.step();
  expect(cunning.areas('rogueSpellbladeContact')).toHaveLength(1);
  expect(cunning.foe.buffs).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: 'moveSpeed', source: 'cunningSpellbladeMove' }),
      expect.objectContaining({ kind: 'castSlow', source: 'cunningSpellblade' }),
    ]),
  );
  expect(cunning.world.serialize().bosses[0].buffs.some((b) => b.visual === 'rogueCunning')).toBe(
    true,
  );

  const sleight = setup(['ro_trickster_bolt'], ['ro_trickster_g_b']);
  sleight.step('sub1');
  sleight.step(undefined, 12);
  expect(sleight.hero.buffs.some((b) => b.kind === 'spellblade')).toBe(true);
  const pay = sleight.step('a1');
  expect(sleight.areas('rogueSpellbladeContact')).toHaveLength(1);
  expect(pay.players[0].buffs.some((b) => b.visual === 'rogueSleightSpeed')).toBe(true);
  expect(pay.players[0].buffs.some((b) => b.visual === 'rogueSleight')).toBe(true);
  expect(damagePlayer(sleight.world, sleight.hero, 10, { x: 700, y: 440 })).toBe(0);
  expect(sleight.areas('rogueShieldContact')[0]).toMatchObject({ amplified: true });
});

it('starts the same contact frame at extension and withdraws through a separate pose', () => {
  const backstab = rogueStrikePose('rogueBackstab', 0);
  const heavy = rogueStrikePose('rogueAssassinate', 0);
  const precise = rogueStrikePose('rogueDeathStrike', 0);
  const mirror = rogueStrikePose('rogueMirrorCut', 0);
  expect(backstab.drive).toBe(1);
  expect(backstab.braceY).toBeLessThan(-1);
  expect(heavy.lean).toBeGreaterThan(backstab.lean);
  expect(precise.lean).toBeLessThan(backstab.lean);
  expect(mirror.wristSide).toBeGreaterThan(backstab.wristSide);
  expect(rogueStrikePose('rogueBackstab', 0.18).withdraw).toBeGreaterThan(0.8);
  expect(rogueStrikePose('rogueBackstab', 0.35).drive).toBe(0);
});

it('draws moving projectile, field, contact and recipient textures without generic fallbacks', () => {
  const g = new Graphics();
  const drawFrame = (draw: () => unknown) => {
    g.clear();
    draw();
    return JSON.stringify(
      g.context.instructions.flatMap(({ action, data }) =>
        'path' in data
          ? [[action, data.path.instructions, data.style.color, data.style.alpha]]
          : [],
      ),
    );
  };
  const advances = (draw: (time: number) => unknown) => {
    const first = drawFrame(() => draw(0.2));
    expect(first).not.toBe('[]');
    expect(drawFrame(() => draw(0.4))).not.toBe(first);
  };
  const projectile: ProjectileView = {
    id: 1,
    kind: 'arcaneBolt',
    side: 'player',
    pos: zero,
    vel: aim,
  };
  for (const presentation of [
    'rogueDeadlyThrow',
    'rogueSeekingBlade',
    'rogueMageHand',
    'rogueThreadingBolt',
  ] as const)
    advances((time) => drawRogueProjectile(g, { ...projectile, presentation }, zero, 1, time));
  expect(drawRogueProjectile(g, projectile, zero, 1, 0)).toBe(false);
  const zone: ZoneView = {
    id: 1,
    pos: zero,
    kind: 'smoke',
    side: 'player',
    radius: 120,
    duration: 4,
    remaining: 3.95,
  };
  for (const rogueField of ['smoke', 'cover', 'snare', 'livingSnare'] as const)
    advances((time) => drawRogueField(g, { ...zone, rogueField }, zero, 1, time));
  advances((time) =>
    drawRogueField(g, { ...zone, rogueField: 'smoke', remaining: 0.22 }, zero, 1, time),
  );
  advances((time) =>
    drawRogueField(
      g,
      { ...zone, rogueField: 'snare', armTotal: 0.6, armRemaining: 0.4, armFrom: aim },
      zero,
      1,
      time,
    ),
  );
  const area: SkillArea = {
    kind: 'circle',
    origin: zero,
    radius: 24,
    angle: 0,
    range: 60,
    halfAngle: 0.5,
  };
  for (const style of [
    'rogueDeathStrike',
    'rogueMirrorCut',
    'rogueEchoingCut',
    'rogueBladeContact',
    'rogueBoltContact',
    'rogueCoatContact',
    'rogueEchoContact',
    'rogueSpellbladeContact',
    'rogueExecution',
    'rogueShieldContact',
  ] as const)
    advances((time) => drawRogueArea(g, zero, { ...area, style, amplified: true }, 1, time));
  advances((time) => drawRogueArea(g, zero, { ...area, style: 'rogueBladeContact' }, 1, time));
  const echo = { ...area, style: 'rogueEchoingCut' } as const;
  drawFrame(() => drawRogueArea(g, zero, echo, 1, 0.05));
  const firstSlash = g.context.instructions.length;
  drawFrame(() => drawRogueArea(g, zero, echo, 1, 0.29));
  expect(g.context.instructions.length).toBeGreaterThan(firstSlash);
  advances((time) => drawRogueArea(g, zero, { ...area, style: 'rogueShieldContact' }, 1, time));
  expect(drawRogueArea(g, zero, area, 1, 0.2)).toBe(false);
  for (const visual of [
    'rogueMirrorPhase',
    'rogueCunning',
    'rogueSleightSpeed',
    'rogueSmokeSpeed',
    'rogueWebSpeed',
  ] as const)
    advances((time) =>
      drawRogueBuff(g, zero, 16, { kind: 'moveSpeed', remaining: 1, mult: 1, visual }, time),
    );
  advances((time) => drawRogueBindingWeb(g, zero, 16, time, 1));
  const web = drawFrame(() => drawRogueBindingWeb(g, zero, 16, 0.3, 1));
  expect(g.getLocalBounds().minY).toBeLessThan(-14);
  expect(g.getLocalBounds().maxY).toBeGreaterThan(12);
  expect(drawFrame(() => drawRogueBindingWeb(g, zero, 16, 0.3, 0.05))).not.toBe(web);
  advances((time) =>
    drawRogueBuff(g, zero, 16, { kind: 'grandOpening', remaining: 2, mult: 1.25 }, time),
  );
  expect(drawRogueBuff(g, zero, 16, { kind: 'venom', remaining: 2, mult: 1.25 }, 0.2)).toBe(false);
  const guards: BuffView[] = [
    { kind: 'frontGuard', visual: 'rogueSpellShield', remaining: 2, mult: 2 },
    { kind: 'frontGuard', visual: 'rogueSleight', remaining: 1, mult: 1 },
  ];
  advances((time) => drawRogueGuard(g, zero, 16, Math.PI / 2, time, guards));
  const multiple = g.context.instructions.length;
  drawFrame(() => drawRogueGuard(g, zero, 16, 0, 0.4, [{ ...guards[0], mult: 1 }]));
  expect(g.context.instructions.length).toBeGreaterThan(0);
  expect(g.context.instructions.length).toBeLessThan(multiple);
  expect(drawFrame(() => drawRogueGuard(g, zero, 16, 0, 0.4, []))).toBe('[]');
  g.destroy();
});
