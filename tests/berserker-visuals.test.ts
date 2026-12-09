import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { resolvePlayerAbility } from '../src/engine/combat/abilities';
import { makeBuff } from '../src/engine/combat/combat';
import { decompose, recompose } from '../src/engine/content/forge';
import type { SkillArea, Vec2 } from '../src/engine/core/types';
import { World } from '../src/engine/world/world';
import {
  drawBerserkerChain,
  drawBerserkerCleave,
  drawBerserkerFault,
} from '../src/render/overlays/berserkerVisual';
import { barbarianPose } from '../src/render/rig/math/barbarianMotion';

const still: Vec2 = { x: 0, y: 0 };
const right: Vec2 = { x: 1, y: 0 };

function fixture(skill: string, grand: boolean, composed = false) {
  const id = `bb_berserker_${skill}`;
  const w = new World({
    seed: 31,
    monsterId: 'lich',
    players: [
      {
        peerId: 'p',
        name: 'Berserker',
        classId: 'barbarian',
        subSkills: [id],
        charUpgrades: grand ? [`${id}_g`] : [],
      },
    ],
  });
  const p = w.players[0];
  const foe = w.boss!;
  w.scene = null;
  w.obstacles = [];
  w.terrain = [];
  p.pos = { x: 600, y: 400 };
  p.aim = right;
  p.critChance = 0;
  foe.pos = { x: 691, y: 400 };
  foe.hp = foe.maxHp = 10000;
  foe.moveSpeed = 0;
  foe.decisionTimer = 100;
  if (composed)
    p.subAbilities!.sub1 = recompose(decompose(p.subAbilities!.sub1!), p.subAbilities!.sub1!);
  const areas = (style: SkillArea['style']) =>
    w.events.flatMap((event) =>
      event.t === 'skillArea' && event.area.style === style ? [event.area] : [],
    );
  return { w, p, foe, areas };
}

describe('Berserker visual delivery', () => {
  it.each([false, true])('ties Frenzy and its grand to the granted buffs (grand=%s)', (grand) => {
    for (const composed of [false, true]) {
      const { w, p, areas } = fixture('frenzy', grand, composed);
      resolvePlayerAbility(w, p, 'sub1', still);
      expect(areas(grand ? 'measuredMadness' : 'berserkerFrenzy')).toHaveLength(1);
      expect(
        w
          .serialize()
          .players[0].buffs.some(
            (buff) => buff.kind === 'bloodRage' && buff.visual === 'berserkerFrenzy',
          ),
      ).toBe(true);
      expect(p.buffs.find((b) => b.kind === 'frontGuard')?.mult).toBe(grand ? 1 : undefined);
    }
  });

  it.each([false, true])(
    'matches the two-handed cleave to the resolved arc (grand=%s)',
    (grand) => {
      const { w, foe, areas } = fixture('reckless', grand, true);
      const releases: SkillArea[] = [];
      for (let i = 0; i < 5; i++) {
        w.step(
          0.04,
          new Map([
            [
              'p',
              {
                seq: w.tick,
                aim: right,
                move: still,
                buttons: {
                  basic: false,
                  a1: false,
                  a2: false,
                  a3: false,
                  sub1: i === 0,
                  revive: false,
                },
              },
            ],
          ]),
        );
        releases.push(...areas('axeSwing'));
      }
      expect(foe.hp).toBeLessThan(10000);
      expect(releases[0]?.halfAngle).toBeCloseTo(grand ? Math.PI : Math.PI / 3);
      expect(releases[0]?.heavyAxe).toBe(true);
    },
  );

  it.each([false, true])(
    'only leaves a slowing fissure after Ground Slam spends Momentum (grand=%s)',
    (grand) => {
      const { w, p, foe, areas } = fixture('slam', grand, true);
      const style = grand ? 'lingeringFault' : 'berserkerSlam';
      resolvePlayerAbility(w, p, 'sub1', still);
      expect(w.groundZones).toHaveLength(0);
      expect(foe.hp).toBeLessThan(10000);
      p.buffs.push(makeBuff('momentum', 2, 5, 'test'), makeBuff('rageRhythm', 0, 5, 'rhythm'));
      resolvePlayerAbility(w, p, 'sub1', still);
      expect(areas(style)[1]).toMatchObject({ radius: 170, origin: p.pos });
      expect(w.groundZones[0]).toMatchObject({
        natureArt: 'berserkerFault',
        damagePerTick: grand ? 14 : 8,
      });
    },
  );

  it('reads new aim when the cleave releases', () => {
    const { w, p, foe, areas } = fixture('reckless', false);
    const press = (first: boolean) =>
      w.step(
        0.04,
        new Map([
          [
            'p',
            {
              seq: w.tick,
              aim: first ? right : { x: -1, y: 0 },
              move: still,
              buttons: {
                basic: false,
                a1: false,
                a2: false,
                a3: false,
                sub1: first,
                revive: false,
              },
            },
          ],
        ]),
      );
    foe.pos.x = p.pos.x - 85;
    press(true);
    expect(foe.hp).toBe(10000);
    const releases: SkillArea[] = [];
    for (let i = 0; i < 4; i++) {
      press(false);
      releases.push(...areas('axeSwing'));
    }
    expect(foe.hp).toBeLessThan(10000);
    expect(releases[0].angle).toBeCloseTo(Math.PI);
  });

  it('moves during the chain throw setup and first deals damage on release', () => {
    const { w, p, foe, areas } = fixture('chain', true);
    const step = (press: boolean) =>
      w.step(
        0.05,
        new Map([
          [
            'p',
            {
              seq: w.tick,
              move: { x: -1, y: 0 },
              aim: right,
              buttons: {
                basic: false,
                a1: false,
                a2: false,
                a3: false,
                sub1: press,
                revive: false,
              },
            },
          ],
        ]),
      );
    const start = p.pos.x;
    step(true);
    expect(w.serialize().players[0].mobileRelease).toBe('berserkerChain');
    expect(foe.hp).toBe(10000);
    expect(p.pos.x).toBeLessThan(start);
    const releases: SkillArea[] = [];
    for (let i = 0; i < 5; i++) {
      step(false);
      releases.push(...areas('bindingChain'));
    }
    expect(releases[0].contacts?.[0].id).toBe(foe.id);
    expect(foe.hp).toBeLessThan(10000);
  });

  it('records every Chain Pull contact, including summons', () => {
    const { w, p, foe, areas } = fixture('chain', true);
    const add = {
      id: w.allocId(),
      pos: { x: 753, y: 421 },
      hp: 120,
      maxHp: 120,
      moveSpeed: 0,
      radius: 12,
      targetId: null,
      attackCd: 0,
      buffs: [],
    };
    w.adds.push(add);
    resolvePlayerAbility(w, p, 'sub1', still);
    expect(areas('bindingChain')[0]?.contacts?.map((hit) => hit.id)).toEqual([foe.id, add.id]);
  });

  it.each([false, true])(
    'draws Chain Pull to actual contacts and excludes a miss (grand=%s)',
    (grand) => {
      const { w, p, foe, areas } = fixture('chain', grand, true);
      const style = grand ? 'bindingChain' : 'berserkerChain';
      const hit = { ...foe.pos };
      resolvePlayerAbility(w, p, 'sub1', still);
      expect(areas(style)[0]?.contacts).toEqual([{ id: foe.id, pos: hit, radius: foe.radius }]);
      expect(foe.shove).toBeDefined();
      foe.pos = { x: 150, y: 400 };
      resolvePlayerAbility(w, p, 'sub1', still);
      expect(areas(style)[1]?.contacts).toEqual([]);
    },
  );
});

it('draws the hooked chain and lasting fracture with their alternate materials', () => {
  const g = new Graphics();
  drawBerserkerChain(g, still, still, 1, 0.2, false);
  expect(g.context.instructions).toHaveLength(0);
  for (const grand of [false, true]) {
    drawBerserkerChain(g, still, { x: 125, y: 45 }, 1, 0.2, grand);
    drawBerserkerFault(g, still, 150, 0.4, 0.6, grand);
    drawBerserkerCleave(g, still, 100, 0, grand ? Math.PI : Math.PI / 3, 0.5, 0.8);
  }
  expect(g.context.instructions.length).toBeGreaterThan(60);
  expect(barbarianPose(0, undefined, undefined, { kind: 'chain', angle: 0, age: 0 })?.shout).toBe(
    -1,
  );
  expect(
    barbarianPose(0, undefined, undefined, { kind: 'chain', angle: 0, age: 0.79 }),
  ).toBeUndefined();
  g.destroy();
});
