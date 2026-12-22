import { terrainOverlaps } from '../src/engine/world/terrain';
import { queueSplitting } from '../src/engine/world/splitting';
import { addUsesRig } from '../src/render/rig/registry';
import { dist } from '../src/engine/core/torus';
/**
 * Warband — boss AFFIX behaviour in the live World (world.ts hooks). Affixes are
 * off unless the World is built with `bossAffixes`, so these tests opt in per
 * boss and drive the sim to observe each affix's effect. Mirrors the chaos.test
 * conventions (local inp()/buttons()/DT, forcing a boss action by hand).
 */
import { describe, it, expect } from 'vitest';
import { World } from '../src/engine/world/world';
import type { BossAction, AffixId } from '../src/engine/core/types';
import {
  AFFIX_MOLTEN_INTERVAL,
  AFFIX_SPLIT_INTERVAL,
  AFFIX_VOLATILE_ARM_TIME,
  AFFIX_WARD_INTERVAL,
  AFFIX_WARD_DURATION,
  AFFIX_BARBED_INTERVAL,
  AFFIX_ACCEL_MAX,
  AFFIX_OVERCHARGE_SCALE,
} from '../src/engine/core/constants';
import { buffMult, applyBuff, makeBuff } from '../src/engine/combat/combat';
import { AFFIXES } from '../src/engine/content/affixes';

// These sims run without player input; an empty input map suffices each tick.
const DT = 0.05;

function world(affixes: AffixId[], monster: 'dragon' | 'lich' = 'dragon'): World {
  return new World({
    monsterId: monster,
    seed: 7,
    players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    bossAffixes: [affixes],
  });
}

/** Force a boss action to windup and step once so it executes this tick. */
function windup(
  abilityId: string,
  aimAngle: number,
  targetPos: { x: number; y: number },
): BossAction {
  return {
    kind: 'windup',
    abilityId,
    remaining: 0.01,
    total: 0.01,
    targetId: null,
    targetPos,
    aimAngle,
    channelAccum: 0,
  };
}

describe('affix application', () => {
  it('spawns bosses carrying the rolled affixes (and over the wire)', () => {
    const w = world(['vampiric', 'frenzied']);
    expect(w.boss?.affixes).toEqual(['vampiric', 'frenzied']);
    expect(w.serialize().bosses[0]?.affixes).toEqual(['vampiric', 'frenzied']);
  });

  it('a plain boss carries no affixes', () => {
    const w = new World({
      monsterId: 'dragon',
      seed: 7,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
    expect(w.boss?.affixes).toBeUndefined();
    expect(w.serialize().bosses[0]?.affixes).toBeUndefined();
  });
});

describe('vampiric', () => {
  it('heals the boss a fraction of the damage its attack deals', () => {
    const w = world(['vampiric']);
    const boss = w.boss!;
    boss.hp = 1000; // below max so the heal is visible
    // A hero directly below the boss, inside the fire-breath cone (aim +y).
    w.players[0].pos = { x: boss.pos.x, y: boss.pos.y + 200 };
    boss.action = windup('fireBreath', Math.PI / 2, { x: boss.pos.x, y: boss.pos.y + 200 });
    w.step(DT, new Map());
    expect(boss.hp).toBe(1000);
    w.step(0.3, new Map());
    expect(boss.hp).toBeGreaterThan(1000);
    expect(w.players[0].hp).toBeLessThan(w.players[0].maxHp); // hero was hit
    expect(w.events.some((e) => e.t === 'heal' && e.targetId === boss.id)).toBe(true);
  });

  it('links a real projectile hit to its living caster and gives no heal after death', () => {
    const w = world(['vampiric'], 'lich');
    const boss = w.boss!;
    const hero = w.players[0];
    boss.hp *= 0.7;
    boss.action = windup('shadowBolt', 0, hero.pos);
    w.step(DT, new Map());
    const bolt = w.projectiles[0];
    expect(bolt.ownerId).toBe(boss.id);
    const before = boss.hp;
    w.resolveHostileContact(bolt, hero);
    expect(boss.hp).toBeGreaterThan(before);
    expect(w.events).toContainEqual(
      expect.objectContaining({
        t: 'heal',
        targetId: boss.id,
        vampiricFrom: [hero.pos],
      }),
    );
    boss.hp = 0;
    w.resolveHostileContact(bolt, hero);
    expect(boss.hp).toBe(0);
  });

  it('a non-vampiric boss does not heal from its hits', () => {
    const w = world([]);
    const boss = w.boss!;
    boss.hp = 1000;
    w.players[0].pos = { x: boss.pos.x, y: boss.pos.y + 200 };
    boss.action = windup('fireBreath', Math.PI / 2, { x: boss.pos.x, y: boss.pos.y + 200 });
    w.step(DT, new Map());
    w.step(0.3, new Map());
    expect(w.players[0].hp).toBeLessThan(w.players[0].maxHp);
    expect(boss.hp).toBeLessThanOrEqual(1000);
  });
});

describe('frenzied', () => {
  it('publishes the actual ramp below half health and clears it above the threshold', () => {
    const w = world(['frenzied']);
    const boss = w.boss!;
    expect(w.serialize().bosses[0].affixFrenzyCooldown).toBe(1);
    boss.hp = boss.maxHp * 0.3;
    expect(w.serialize().bosses[0].affixFrenzyCooldown).toBeLessThan(1);
    boss.hp = boss.maxHp * 0.6;
    expect(w.serialize().bosses[0].affixFrenzyCooldown).toBe(1);
    expect(world([]).serialize().bosses[0].affixFrenzyCooldown).toBeUndefined();
  });

  it('shortens cooldowns as HP falls below half', () => {
    const mk = (affixes: AffixId[]): number => {
      const w = world(affixes);
      const boss = w.boss!;
      boss.hp = boss.maxHp * 0.4; // below 50% (frenzy) but above 25% (no enrage yet)
      boss.action = windup('fireball', Math.PI / 2, { x: boss.pos.x, y: boss.pos.y + 100 });
      w.step(DT, new Map());
      return boss.cooldowns.fireball;
    };
    expect(mk(['frenzied'])).toBeGreaterThan(0);
    expect(mk(['frenzied'])).toBeLessThan(mk([])); // frenzied attacks come faster
  });
});

describe('volatile', () => {
  it('boosts the original Fireball impact by 8 percent before the crater ignites', () => {
    function impact(affixes: AffixId[]) {
      const w = world(affixes);
      const boss = w.boss!;
      const hero = w.players[0];
      w.terrain = [];
      w.obstacles = [];
      boss.decisionTimer = 100;
      hero.pos = { x: boss.pos.x + 150, y: boss.pos.y };
      boss.action = windup('fireball', 0, hero.pos);
      const hp = hero.hp;
      w.step(DT, new Map());
      w.step(0.26, new Map());
      return hp - hero.hp;
    }
    const plain = impact([]);
    expect(plain).toBeGreaterThan(0);
    expect(impact(['volatile'])).toBeCloseTo(plain * 1.08);
  });

  it('erupts at a charge stopped by cover and skips a rooted charge', () => {
    const w = new World({
      monsterId: 'minotaur',
      seed: 7,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
      bossAffixes: [['volatile']],
    });
    const boss = w.boss!;
    boss.pos = { x: 600, y: 600 };
    const target = { x: 1000, y: 600 };
    w.terrain = [];
    w.obstacles = [{ id: 901, pos: { x: 800, y: 600 }, radius: 44, kind: 'pillar' }];
    boss.action = windup('gore', 0, target);
    w.step(DT, new Map());
    const [rupture] = w.groundZones;
    expect(rupture.affixHazard).toBe('volatile');
    expect(rupture.pos).toEqual(boss.pos);
    expect(rupture.pos.x).toBeLessThan(800);

    applyBuff(boss, makeBuff('root', 0, 3, 'test'));
    boss.action = windup('gore', 0, target);
    w.step(DT, new Map());
    expect(w.groundZones).toEqual([rupture]);
  });

  it('leaves a lingering pool where a telegraphed impact lands', () => {
    const w = world(['volatile']);
    const boss = w.boss!;
    const target = { x: boss.pos.x + 150, y: boss.pos.y };
    boss.decisionTimer = 100;
    w.terrain = [];
    w.obstacles = [];
    expect(w.groundZones.length).toBe(0);
    boss.action = windup('fireball', 0, target);
    w.step(DT, new Map());
    expect(w.groundZones).toHaveLength(0);
    w.step(0.26, new Map());
    const pool = w.groundZones.find((z) => z.side === 'boss');
    expect(pool).toBeTruthy();
    expect(Math.hypot(pool!.pos.x - target.x, pool!.pos.y - target.y)).toBeLessThan(80);
    expect(pool!.color).toBe(AFFIXES.volatile.color);
    expect(w.serialize().groundZones).toEqual([
      expect.objectContaining({
        affixHazard: 'volatile',
        armRemaining: AFFIX_VOLATILE_ARM_TIME,
        color: AFFIXES.volatile.color,
      }),
    ]);
    const hero = w.players[0];
    hero.pos = { ...pool!.pos };
    const hp = hero.hp;
    for (let i = 0; i < 12; i++) w.step(DT, new Map());
    expect(hero.hp).toBe(hp);
    expect(pool!.remaining).toBe(pool!.duration);
    const dryGap = Array.from({ length: 64 }, (_, i) => {
      const angle = (i / 64) * Math.PI * 2;
      return {
        x: pool!.pos.x + Math.cos(angle) * pool!.radius,
        y: pool!.pos.y + Math.sin(angle) * pool!.radius,
      };
    }).find((point) => !terrainOverlaps(pool!, point, hero.radius));
    expect(dryGap).toBeDefined();
    hero.pos = dryGap!;
    for (let i = 0; i < 16; i++) w.step(DT, new Map());
    expect(hero.hp).toBe(hp);
    hero.pos = { ...pool!.pos };
    for (let i = 0; i < 11; i++) w.step(DT, new Map());
    expect(hero.hp).toBeLessThan(hp);
  });
});

it('publishes only the active Warding mitigation window', () => {
  const w = world(['warding']);
  const boss = w.boss!;
  boss.decisionTimer = 100;
  expect(w.serialize().bosses[0].affixWardRemaining).toBeUndefined();
  boss.affixTimers = { warding: AFFIX_WARD_INTERVAL };
  w.step(DT, new Map());
  const warded = w.serialize().bosses[0];
  expect(warded.affixWardRemaining).toBeCloseTo(AFFIX_WARD_DURATION);
  expect(warded.buffs).toContainEqual(expect.objectContaining({ visual: 'bossWarding' }));
  for (let i = 0; i < 82; i++) w.step(DT, new Map());
  expect(w.serialize().bosses[0].affixWardRemaining).toBeUndefined();
});

describe('molten', () => {
  it('keeps co-located bosses’ beds separate when renewing the trail', () => {
    const w = new World({
      monsterId: 'troll',
      coBosses: ['minotaur'],
      seed: 7,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
      bossAffixes: [['molten'], ['molten']],
    });
    const center = { x: 620, y: 500 };
    for (const boss of w.bosses) {
      boss.pos = { ...center };
      boss.decisionTimer = 100;
      boss.moveSpeed = 0;
      boss.affixTimers = { molten: AFFIX_MOLTEN_INTERVAL };
    }
    w.step(DT, new Map());
    expect(w.groundZones.map((bed) => bed.ownerId)).toEqual(w.bosses.map((boss) => boss.id));
  });

  it('kindles separate beds along a trail and refreshes one bed while stationary', () => {
    const w = world(['molten']);
    const boss = w.boss!;
    boss.decisionTimer = 100;
    boss.moveSpeed = 0;
    boss.affixTimers = { molten: AFFIX_MOLTEN_INTERVAL };
    w.step(DT, new Map());
    const [bed] = w.groundZones;
    expect(bed.ownerId).toBe(boss.id);
    expect(w.serialize().groundZones[0]).toMatchObject({
      affixHazard: 'molten',
      pos: boss.pos,
    });
    expect(bed.armRemaining).toBeGreaterThan(0);
    for (let i = 0; i < 21; i++) w.step(DT, new Map());
    expect(w.groundZones).toEqual([bed]);
    expect(bed.armRemaining).toBe(0);
    expect(bed.remaining).toBeGreaterThan(3.5);
    expect(bed.radius).toBeGreaterThan(boss.radius);

    const departure = { ...bed.pos };
    boss.pos = { x: departure.x + 92, y: departure.y };
    boss.affixTimers.molten = AFFIX_MOLTEN_INTERVAL;
    w.step(DT, new Map());
    expect(w.groundZones).toHaveLength(2);
    expect(bed.pos).toEqual(departure);
    expect(w.groundZones[1].pos).toEqual(boss.pos);
  });
});

describe('splitting', () => {
  it('warns each entrance on the cadence before releasing hatchlings', () => {
    const w = world(['splitting']);
    w.boss!.affixTimers = { splitting: AFFIX_SPLIT_INTERVAL };
    w.step(DT, new Map());
    expect(w.adds).toHaveLength(0);
    const warned = w.serialize().telegraphs!.filter((t) => t.arenaMark?.kind === 'burrow');
    expect(warned).toHaveLength(2);
    expect(warned[0].arenaMark!.emergence?.appearance).toBe('hatchling');
    w.step(1.26, new Map());
    expect(w.adds).toHaveLength(1);
    expect(w.adds[0].appearance).toBe('hatchling');
    w.step(0.22, new Map());
    expect(w.adds).toHaveLength(2);
  });

  it('uses the calling boss for its summons and cancels only a dead caller’s entrances', () => {
    const w = new World({
      seed: 7,
      monsterId: 'lich',
      coBosses: ['spider'],
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
      bossAffixes: [['splitting'], ['splitting']],
    });
    w.terrain = [];
    w.obstacles = [];
    w.bosses[0].pos = { x: 300, y: 320 };
    w.bosses[1].pos = { x: 1050, y: 1020 };
    for (const boss of w.bosses) {
      boss.affixTimers = { splitting: AFFIX_SPLIT_INTERVAL };
      boss.decisionTimer = 100;
      boss.moveSpeed = 0;
    }
    w.step(DT, new Map());
    expect(w.pendingStrikes.filter((s) => s.splitSource === w.bosses[0].id)).toHaveLength(2);
    expect(w.pendingStrikes.filter((s) => s.splitSource === w.bosses[1].id)).toHaveLength(2);
    expect(w.pendingStrikes.some((s) => s.arenaMark?.emergence?.appearance === 'skeleton')).toBe(
      true,
    );
    w.bosses[0].hp = 0;
    expect(w.serialize().telegraphs).toHaveLength(2);
    const starts = w.pendingStrikes
      .filter((s) => s.splitSource === w.bosses[1].id)
      .map((s) => s.pos);
    w.step(1.2, new Map());
    w.step(0.06, new Map());
    w.step(0.19, new Map());
    expect(w.adds).toHaveLength(2);
    expect(w.serialize().adds.every(addUsesRig)).toBe(true);
    for (const add of w.adds) {
      expect(add.echoOf).toBe('spider');
      expect(add.hp).toBeCloseTo(42);
      expect(starts).toContainEqual(add.pos);
    }
  });

  it('finds dry openings away from occupied ground', () => {
    const w = new World({
      seed: 7,
      monsterId: 'dragon',
      coBosses: ['lich'],
      players: ['a', 'b', 'c'].map((peerId) => ({ peerId, name: peerId, classId: 'knight' })),
    });
    const boss = w.boss!;
    boss.pos = { x: 600, y: 600 };
    w.bosses[1].pos = { x: 600, y: 750 };
    w.rng.range = () => 0;
    const reach = boss.radius + 77;
    w.players[0].pos = { x: 600 + reach, y: 600 };
    w.players[1].pos = { x: 700, y: 350 };
    w.players[2].pos = { x: 900, y: 900 };
    const aimed = (angle: number) => ({
      x: 600 + Math.cos(angle) * reach,
      y: 600 + Math.sin(angle) * reach,
    });
    w.obstacles = [{ id: 9000, pos: aimed(2.399963), radius: 25, kind: 'pillar' }];
    w.terrain = [
      {
        id: 9001,
        pos: aimed(4.799926),
        radius: 32,
        kind: 'magma',
        damagePerTick: 1,
        slowMult: 1,
        slowDuration: 0,
        tickAccum: 0,
      },
    ];
    queueSplitting(w, boss);
    expect(w.pendingStrikes).toHaveLength(3);
    for (const strike of w.pendingStrikes) {
      expect(dist(strike.pos, w.terrain[0].pos)).toBeGreaterThan(66);
      expect(dist(strike.pos, w.obstacles[0].pos)).toBeGreaterThan(60);
      expect(w.players.every((p) => dist(p.pos, strike.pos) >= 57)).toBe(true);
    }
  });

  it.each(['archlich', 'deathknight'] as const)('raises skeletons from a %s', (monsterId) => {
    const w = new World({
      seed: 7,
      monsterId,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
    w.terrain = [];
    w.obstacles = [];
    queueSplitting(w, w.boss!);
    expect(w.pendingStrikes).toHaveLength(2);
    expect(w.pendingStrikes.every((s) => s.arenaMark?.emergence?.appearance === 'skeleton')).toBe(
      true,
    );
  });
});

describe('warding', () => {
  it('periodically raises a damage-absorbing ward', () => {
    const w = world(['warding']);
    w.boss!.affixTimers = { warding: AFFIX_WARD_INTERVAL };
    w.step(DT, new Map());
    expect(buffMult(w.boss!, 'damageTaken')).toBeLessThan(1);
    expect(w.boss!.buffs.some((b) => b.source === 'affixWard')).toBe(true);
  });
});

describe('accelerating', () => {
  it('ramps move speed with fight time, capped', () => {
    const w = world(['accelerating']);
    w.step(DT, new Map());
    const b = w.boss!;
    expect(buffMult(b, 'moveSpeed')).toBeGreaterThan(1);
    // Force a long elapsed time and confirm the ramp saturates at the cap.
    w.elapsed = 1000;
    w.step(DT, new Map());
    expect(buffMult(w.boss!, 'moveSpeed')).toBeCloseTo(AFFIX_ACCEL_MAX, 5);
    const capped = w.serialize().bosses[0];
    expect(capped.affixMoveSpeed).toBe(AFFIX_ACCEL_MAX);
    expect(capped.buffs).toContainEqual(expect.objectContaining({ visual: 'bossAccelerating' }));
  });
});

describe('barbed', () => {
  it('retaliates for damage recently soaked, hitting nearby heroes', () => {
    const w = world(['barbed']);
    const boss = w.boss!;
    boss.recentDamageTaken = 400;
    boss.affixTimers = { barbed: AFFIX_BARBED_INTERVAL };
    w.players[0].pos = { x: boss.pos.x + 20, y: boss.pos.y }; // point-blank
    const hp0 = w.players[0].hp;
    w.step(DT, new Map());
    expect(w.players[0].hp).toBeLessThan(hp0);
  });
});

describe('teleporting', () => {
  it('lets a non-blinker blink away from a crowding hero', () => {
    const w = world(['teleporting']); // dragon can't normally blink
    const boss = w.boss!;
    boss.blinkTimer = 0; // ready
    w.players[0].pos = { x: boss.pos.x + 40, y: boss.pos.y }; // inside threaten range
    w.step(DT, new Map());
    expect(w.events.some((e) => e.t === 'blink')).toBe(true);
  });

  it('opens both mouths at the actual endpoints when the straight landing contains cover', () => {
    const w = world(['teleporting']);
    const boss = w.boss!;
    boss.pos = { x: 650, y: 500 };
    boss.blinkTimer = 0;
    boss.moveSpeed = 0;
    boss.decisionTimer = 100;
    w.terrain = [];
    w.obstacles = [{ id: 900, pos: { x: 950, y: 500 }, radius: 48, kind: 'pillar' }];
    w.players[0].pos = { x: 610, y: 500 };
    w.step(DT, new Map());
    expect(w.events).toContainEqual(
      expect.objectContaining({
        t: 'blink',
        presentation: 'affixRift',
        bodyRadius: boss.radius,
        from: { x: 650, y: 500 },
        to: boss.pos,
      }),
    );
    expect(dist(boss.pos, w.obstacles[0].pos)).toBeGreaterThan(boss.radius + 48);
  });

  it('waits to blink when every safe landing angle is blocked', () => {
    const w = world(['teleporting']);
    const boss = w.boss!;
    boss.pos = { x: 650, y: 500 };
    boss.blinkTimer = 0;
    boss.moveSpeed = 0;
    boss.decisionTimer = 100;
    w.terrain = [];
    w.obstacles = [0, 0.44, -0.44, 0.82, -0.82].map((angle, index) => ({
      id: 900 + index,
      pos: { x: 650 + Math.cos(angle) * 300, y: 500 + Math.sin(angle) * 300 },
      radius: 48,
      kind: 'pillar',
    }));
    w.players[0].pos = { x: 610, y: 500 };
    w.step(DT, new Map());
    expect(boss.pos).toEqual({ x: 650, y: 500 });
    expect(boss.blinkTimer).toBe(0);
    expect(w.events.some((event) => event.t === 'blink')).toBe(false);
  });

  it('a ROOTED boss cannot teleport away (item 9)', () => {
    const w = world(['teleporting']);
    const boss = w.boss!;
    boss.blinkTimer = 0; // ready to blink…
    applyBuff(boss, makeBuff('root', 0, 2, 'zoneRoot')); // …but rooted
    w.players[0].pos = { x: boss.pos.x + 40, y: boss.pos.y }; // inside threaten range
    const before = { ...boss.pos };
    w.step(DT, new Map());
    expect(w.events.some((e) => e.t === 'blink')).toBe(false); // no teleport while rooted
    expect(boss.pos).toEqual(before); // and it didn't relocate
  });
});

describe('overcharged', () => {
  it('swells the telegraph (and thus the hit) beyond the base size', () => {
    const base = new World({
      monsterId: 'dragon',
      seed: 7,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
    base.boss!.action = windup('fireball', 0, { x: base.boss!.pos.x + 100, y: base.boss!.pos.y });
    base.boss!.action.remaining = 1; // keep it winding up so the telegraph is live
    const baseR = base.serialize().bosses[0]?.telegraph?.radius ?? 0;

    const oc = world(['overcharged']);
    oc.boss!.action = windup('fireball', 0, { x: oc.boss!.pos.x + 100, y: oc.boss!.pos.y });
    oc.boss!.action.remaining = 1;
    const warning = oc.serialize().bosses[0]?.telegraph;
    const ocR = warning?.radius ?? 0;
    expect(warning?.overcharged).toBe(true);

    expect(baseR).toBeGreaterThan(0);
    expect(ocR).toBeCloseTo(baseR * AFFIX_OVERCHARGE_SCALE, 3);
    oc.boss!.action.remaining = 0.01;
    oc.step(DT, new Map());
    expect(oc.serialize().telegraphs).toContainEqual(
      expect.objectContaining({
        dragonFireball: true,
        overcharged: true,
        radius: ocR,
      }),
    );
  });
});
