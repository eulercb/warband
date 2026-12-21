import { encounterBrood } from '../src/engine/content/encounterBrood';
import { drawDragonHatchling } from '../src/render/pipeline/dragonHatchling';
import { computeBotInput } from '../src/engine/ai/bot';
import { overlapsActiveTelegraph } from '../src/engine/world/grammar';
import { Graphics, Texture } from 'pixi.js';
import { SnapshotInterpolator } from '../src/render/pipeline/interpolate';
import { drawArenaStrike } from '../src/render/pipeline/arenaStrikeVisual';
import { dist } from '../src/engine/core/torus';
/**
 * Warband — mid-fight corruption events + the pending-strike primitive
 * (world/corruption.ts + world.ts). Corruption is off unless the World is built
 * with `corruption: true`, so these tests opt in and drive the scheduler; the
 * pending-strike tests exercise the primitive directly (no flag needed).
 */
import { describe, it, expect, vi } from 'vitest';
import { World } from '../src/engine/world/world';
import type { CorruptionKind } from '../src/engine/core/types';
import {
  firstCorruptionDelay,
  stepCorruption,
  triggerCorruption,
} from '../src/engine/world/corruption';
import type { Rng } from '../src/engine/core/math';
import {
  CORRUPTION_FIRST_DELAY,
  CORRUPTION_INTERVAL_JITTER,
  CORRUPTION_RAIN_COUNT,
  ARENA_W,
  ARENA_H,
  HARDCORE_TIME_BUDGET,
  HARDCORE_MIN_INTERVAL,
  INTERP_DELAY_MS,
} from '../src/engine/core/constants';
import { applyBuff, buffMult, makeBuff } from '../src/engine/combat/combat';

// These sims run without player input; an empty input map suffices each tick.
const DT = 0.05;

function corruptWorld(seed = 5): World {
  return new World({
    monsterId: 'dragon',
    seed,
    players: [
      { peerId: 'a', name: 'A', classId: 'knight' },
      { peerId: 'b', name: 'B', classId: 'cleric' },
    ],
    corruption: true,
  });
}

describe('corruption gating', () => {
  it('is off by default and never fires without the flag', () => {
    const w = new World({
      monsterId: 'dragon',
      seed: 3,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
    expect(w.corruptionEnabled).toBe(false);
    for (let i = 0; i < 120 && !w.finished; i++) w.step(DT, new Map());
    expect(w.pendingStrikes.length).toBe(0);
  });

  it('never runs in practice or scene worlds even if requested', () => {
    const practice = new World({
      monsterId: 'dragon',
      seed: 3,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
      practice: true,
      corruption: true,
    });
    expect(practice.corruptionEnabled).toBe(false);
    const scene = new World({
      monsterId: 'dragon',
      seed: 3,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
      scene: 'reward',
      corruption: true,
    });
    expect(scene.corruptionEnabled).toBe(false);
  });

  it('waits out a grace delay before the first beat', () => {
    const w = corruptWorld();
    expect(w.corruptionEnabled).toBe(true);
    expect(w.corruptionTimer).toBeGreaterThanOrEqual(CORRUPTION_FIRST_DELAY);
    expect(w.corruptionTimer).toBeLessThanOrEqual(
      CORRUPTION_FIRST_DELAY + CORRUPTION_INTERVAL_JITTER,
    );
    // A couple of ticks shouldn't be anywhere near the delay.
    w.step(DT, new Map());
    expect(w.events.some((e) => e.t === 'corruption')).toBe(false);
  });

  it('firstCorruptionDelay stays within the grace band', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const w = corruptWorld(seed);
      const d = firstCorruptionDelay(w);
      expect(d).toBeGreaterThanOrEqual(CORRUPTION_FIRST_DELAY);
      expect(d).toBeLessThanOrEqual(CORRUPTION_FIRST_DELAY + CORRUPTION_INTERVAL_JITTER);
    }
  });
});

describe('corruption scheduler', () => {
  it('fires a beat when the timer elapses, then reschedules', () => {
    const w = corruptWorld(11);
    w.corruptionTimer = 0.01;
    w.step(DT, new Map());
    expect(w.events.some((e) => e.t === 'corruption')).toBe(true);
    expect(w.corruptionCount).toBe(1);
    expect(w.corruptionTimer).toBeGreaterThan(0); // rescheduled
  });

  it('a beat always produces some in-world effect', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const w = corruptWorld(seed);
      const strikes0 = w.pendingStrikes.length;
      const adds0 = w.adds.length;
      const zones0 = w.groundZones.length;
      w.corruptionTimer = 0.01;
      w.step(DT, new Map());
      const surged = w.corruptionSurgeWindup > 0;
      const changed =
        w.pendingStrikes.length > strikes0 ||
        w.adds.length > adds0 ||
        w.groundZones.length > zones0 ||
        surged;
      expect(changed).toBe(true);
    }
  });

  it('the beat table is fully reachable across seeds (incl. the reward beat)', () => {
    const seen = new Set<CorruptionKind>();
    for (let seed = 1; seed <= 200; seed++) {
      const w = corruptWorld(seed);
      w.corruptionTimer = 0.01;
      w.step(DT, new Map());
      for (const e of w.events) {
        if (e.t === 'corruption') {
          seen.add(e.kind);
          if (e.kind === 'healingRift') expect(e.good).toBe(true);
        }
      }
    }
    for (const kind of [
      'enrageSurge',
      'telegraphRain',
      'healingRift',
      'addSwarm',
      'ventEruption',
      'collapsingArena',
    ] as CorruptionKind[]) {
      expect(seen.has(kind)).toBe(true);
    }
  });

  it('does not fire once every boss is dead', () => {
    const w = corruptWorld(2);
    w.corruptionTimer = 0.01;
    for (const b of w.bosses) b.hp = 0;
    w.step(DT, new Map());
    expect(w.events.some((e) => e.t === 'corruption')).toBe(false);
  });

  it('pickKind falls back to the last beat when the weighted roll overshoots (line 143)', () => {
    // pickKind normally returns as soon as its running roll crosses 0. With an rng
    // whose range() overshoots the weight total, the roll never crosses 0, so the
    // loop runs off the end to its defensive `return src[src.length - 1]`. A real
    // seeded Rng (range ∈ [0,total)) can never reach it, so we prove it by swapping
    // in an rng stand-in (as monsters.test.ts does with its stub rng).
    const w = corruptWorld(3);
    w.rng = {
      range: (): number => 1e9,
      next: (): number => 0,
      int: (): number => 0,
      pick: <T>(a: T[]): T => a[0],
    } as unknown as Rng;
    w.corruptionTimer = 0.01;
    stepCorruption(w, DT);
    const ev = w.events.find((e) => e.t === 'corruption');
    if (ev?.t !== 'corruption') throw new Error('expected a corruption beat to fire');
    // The fallback yields the LAST entry of the beat table — the healing rift.
    expect(ev.kind).toBe('healingRift');
    expect(w.corruptionCount).toBe(1);
  });
});

describe('pending strikes', () => {
  function plainWorld(): World {
    return new World({
      monsterId: 'dragon',
      seed: 1,
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
  }

  it('detonate after their fuse, damaging heroes inside, then vanish', () => {
    const w = plainWorld();
    w.players[0].pos = { x: 500, y: 500 };
    w.addPendingStrike({ pos: { x: 500, y: 500 }, radius: 120, fuse: 0.05, damage: 30 });
    const hp0 = w.players[0].hp;
    w.step(DT, new Map());
    expect(w.players[0].hp).toBeLessThan(hp0);
    expect(w.pendingStrikes.length).toBe(0);
  });

  it('can leave a lingering hazard pool on detonation (vents)', () => {
    const w = plainWorld();
    w.addPendingStrike({
      pos: { x: 500, y: 500 },
      radius: 90,
      fuse: 0.05,
      damage: 0,
      leaveZone: { kind: 'voidZone', duration: 5, tickDamage: 10 },
    });
    w.step(DT, new Map());
    expect(w.groundZones.some((z) => z.side === 'boss')).toBe(true);
  });

  it('serialize as circle telegraphs so clients can dodge them', () => {
    const w = plainWorld();
    w.addPendingStrike({ pos: { x: 400, y: 400 }, radius: 90, fuse: 1.5, damage: 30 });
    const snap = w.serialize();
    expect(snap.telegraphs?.length).toBe(1);
    expect(snap.telegraphs?.[0].kind).toBe('circle');
    expect(snap.telegraphs?.[0].radius).toBe(90);
    // A world with nothing pending omits the channel entirely.
    expect(plainWorld().serialize().telegraphs).toBeUndefined();
  });
});

describe('corruption: hardcore cadence + party-wipe placement', () => {
  function hardcoreWorld(seed = 5): World {
    return new World({
      monsterId: 'dragon',
      seed,
      players: [
        { peerId: 'a', name: 'A', classId: 'knight' },
        { peerId: 'b', name: 'B', classId: 'cleric' },
      ],
      corruption: true,
      hardcore: true,
    });
  }

  it('floors the reschedule interval once a hardcore fight drags past its budget', () => {
    const w = hardcoreWorld(9);
    expect(w.hardcore).toBe(true);
    // Push far past the time budget so the acceleration ramp collapses toward
    // zero and the hardcore branch clamps the next beat to its hard floor.
    w.elapsed = HARDCORE_TIME_BUDGET + 1e7;
    w.corruptionTimer = 0.01;
    w.step(DT, new Map());
    expect(w.corruptionTimer).toBeCloseTo(HARDCORE_MIN_INTERVAL);
  });

  it('never rolls the benevolent healing rift in a hardcore run', () => {
    const seen = new Set<CorruptionKind>();
    for (let seed = 1; seed <= 120; seed++) {
      const w = hardcoreWorld(seed);
      w.corruptionTimer = 0.01;
      w.step(DT, new Map());
      for (const e of w.events) if (e.t === 'corruption') seen.add(e.kind);
    }
    expect(seen.size).toBeGreaterThan(1); // beats really did fire
    expect(seen.has('healingRift')).toBe(false); // the good beat is filtered out
  });

  it('centres a beat on the arena when the whole party is down', () => {
    const w = corruptWorld(7);
    for (const p of w.players) {
      p.hp = 0;
      p.state = 'dead';
    }
    w.corruptionTimer = 0.01;
    w.step(DT, new Map());
    const ev = w.events.find((e) => e.t === 'corruption');
    if (ev?.t !== 'corruption') throw new Error('expected a corruption beat to fire');
    // partyCentroid found no living heroes and fell back to the arena centre.
    expect(ev.pos.x).toBeCloseTo(ARENA_W / 2);
    expect(ev.pos.y).toBeCloseTo(ARENA_H / 2);
  });

  it('scatters riftshards around the arena centre when the whole party is down', () => {
    let covered = false;
    for (let seed = 1; seed <= 400 && !covered; seed++) {
      const w = corruptWorld(seed);
      w.terrain = []; // isolate: only corruption can add pending strikes now
      for (const p of w.players) {
        p.hp = 0;
        p.state = 'dead';
      }
      w.corruptionTimer = 0.01;
      w.step(DT, new Map());
      if (!w.events.some((e) => e.t === 'corruption' && e.kind === 'telegraphRain')) continue;
      expect(w.pendingStrikes.length).toBe(CORRUPTION_RAIN_COUNT);
      for (const s of w.pendingStrikes) {
        expect(Math.hypot(s.pos.x - ARENA_W / 2, s.pos.y - ARENA_H / 2)).toBeLessThan(445);
        expect(s.arenaMark?.kind).toBe('riftshard');
      }
      covered = true;
    }
    expect(covered).toBe(true);
  });

  // corruption.ts:136 `pool.length > 0 ? pool : table` — the `: table` fallback is
  // unreachable: `pool` removes only the single last-fired kind from a table of
  // >=5 distinct kinds, so it can never be emptied. Left as defensive code.
});

describe('readable shared strike footprints', () => {
  const contour = [
    { x: -138, y: -35 },
    { x: 136, y: -36 },
    { x: 141, y: 36 },
    { x: -140, y: 34 },
  ];
  const at = { x: 3, y: 400 };

  it('uses the same seam-crossing warning for damage and the seven-second rubble bed', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.terrain = [];
    w.obstacles = [];
    w.boss!.decisionTimer = 100;
    const [inside, outside] = w.players;
    inside.pos = { x: ARENA_W - 24, y: 400 };
    outside.pos = { x: 3, y: 490 };
    const health = [inside.hp, outside.hp];

    w.addPendingStrike({
      pos: at,
      radius: 145,
      fuse: 0.2,
      damage: 18,
      arenaMark: { kind: 'collapse', contour },
    });
    const warned = w.serialize();
    expect(warned.telegraphs?.[0].arenaMark?.contour).toEqual(contour);
    expect(warned.terrain).toHaveLength(0);
    w.step(0.16, new Map());
    expect(inside.hp).toBe(health[0]);
    w.step(0.05, new Map());
    const contact = w.serialize();
    expect(inside.hp).toBeLessThan(health[0]);
    expect(outside.hp).toBe(health[1]);
    expect(contact.telegraphs).toBeUndefined();
    expect(contact.terrain[0]).toMatchObject({ kind: 'rubble', contour, remaining: 7 });
    expect(buffMult(inside, 'moveSpeed')).toBeCloseTo(0.68);
    expect(buffMult(outside, 'moveSpeed')).toBe(1);

    w.step(6.9, new Map());
    expect(w.terrain).toHaveLength(1);
    w.step(0.11, new Map());
    expect(w.terrain).toHaveLength(0);

    const peer = new SnapshotInterpolator();
    const now = vi.spyOn(performance, 'now').mockReturnValue(100);
    try {
      peer.push(warned);
      now.mockReturnValue(160);
      peer.push(contact);
      const sample = (time: number) =>
        peer.sample(time + INTERP_DELAY_MS, { localPlayerId: null, arena: w.arena })!;
      const early = sample(99);
      expect(early.telegraphs?.[0].arenaMark?.kind).toBe('collapse');
      expect(early.events.some((e) => e.t === 'skillArea')).toBe(false);
      const late = sample(160);
      expect(late.telegraphs).toBeUndefined();
      expect(late.terrain[0].kind).toBe('rubble');
      expect(
        late.events.some((e) => e.t === 'skillArea' && e.area.arenaMark?.kind === 'collapse'),
      ).toBe(true);
      expect(sample(160).events.some((e) => e.t === 'skillArea')).toBe(false);
    } finally {
      now.mockRestore();
    }
  });

  it('gives bot and boss scheduling the polygon and lets flight clear a collapse', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.terrain = [];
    w.obstacles = [];
    const [hero, ally] = w.players;
    const boss = w.boss!;
    boss.pos = { x: 1060, y: 440 };
    boss.decisionTimer = 99;
    hero.pos = { x: 740, y: 422 };
    ally.pos = { x: 740, y: 492 };
    const center = { x: 740, y: 400 };
    w.addPendingStrike({
      pos: center,
      radius: 145,
      fuse: 2,
      damage: 18,
      arenaMark: { kind: 'collapse', contour },
    });
    w.pendingStrikes[0].fuse = 0.1;
    expect(overlapsActiveTelegraph(hero.pos, boss, [boss], w.pendingStrikes, 8)).toBe(true);
    expect(overlapsActiveTelegraph(ally.pos, boss, [boss], w.pendingStrikes, 8)).toBe(false);
    expect(computeBotInput(w, hero, 0).move.y).toBeGreaterThan(0.3);
    computeBotInput(w, ally, 0);
    applyBuff(hero, makeBuff('flight', 1, 3, 'testFlight'));
    computeBotInput(w, hero, 0);
    const hp = hero.hp;
    w.step(0.12, new Map());
    expect(hero.hp).toBe(hp);
    expect(buffMult(hero, 'moveSpeed')).toBe(1);
  });

  it('reaches beyond the local pockets and protects the next Hardcore beat from overlap', () => {
    let w: World | undefined;
    for (let seed = 1; seed < 100; seed++) {
      const candidate = corruptWorld(seed);
      candidate.terrain = [];
      candidate.obstacles = [];
      candidate.players[0].pos = { x: ARENA_W - 20, y: 340 };
      candidate.players[1].pos = { x: 800, y: 1000 };
      candidate.corruptionTimer = 0;
      stepCorruption(candidate, DT);
      if (candidate.lastCorruption === 'telegraphRain') {
        w = candidate;
        break;
      }
    }
    expect(w).toBeDefined();
    const strikes = w!.pendingStrikes;
    expect(strikes.length).toBeGreaterThan(6);
    expect(strikes.length).toBeLessThanOrEqual(CORRUPTION_RAIN_COUNT);
    for (const hero of w!.players) {
      expect(strikes.filter((s) => dist(hero.pos, s.pos) < 200).length).toBeGreaterThan(1);
      expect(strikes.some((s) => dist(hero.pos, s.pos) < 100 && s.arenaMark?.followup)).toBe(true);
    }
    expect(strikes.some((s) => w!.players.every((hero) => dist(hero.pos, s.pos) > 250))).toBe(true);
    expect(strikes.every((s, i) => i === 0 || s.fuse > strikes[i - 1].fuse)).toBe(true);
    expect(strikes.every((s) => s.arenaMark?.kind === 'riftshard')).toBe(true);
    const count = w!.corruptionCount;
    w!.corruptionTimer = 0;
    stepCorruption(w!, DT);
    expect(w!.corruptionCount).toBe(count);
  });

  it('schedules the anchor follow-up after impact and resolves its distinct movement', () => {
    for (const kind of ['collapse', 'riftshard'] as const) {
      const w = corruptWorld();
      w.corruptionEnabled = false;
      w.terrain = [];
      w.obstacles = [];
      w.boss!.decisionTimer = 99;
      const hero = w.players[0];
      hero.pos = { x: 700, y: 415 };
      w.players[1].pos = { x: 950, y: 500 };
      w.addPendingStrike({
        pos: { x: 670, y: 400 },
        radius: 145,
        fuse: 0.05,
        damage: 18,
        arenaMark: { kind, contour, followup: true },
      });
      w.step(0.05, new Map());
      const secondary = w.pendingStrikes[0];
      expect(secondary.fuse).toBe(secondary.totalFuse);
      expect(secondary.arenaMark?.kind).toBe(kind === 'collapse' ? 'aftershock' : 'riftwake');
      const hp = hero.hp;
      w.step(secondary.fuse + 0.01, new Map());
      expect(w.pendingStrikes).toHaveLength(0);
      if (kind === 'collapse') {
        expect(hero.hp).toBeLessThan(hp);
        expect(hero.shove!.vx).toBeGreaterThan(0);
      } else {
        expect(hero.hp).toBe(hp);
        expect(hero.shove!.vx).toBeLessThan(0);
      }
    }
  });

  it('pulls a hero outside the original shard damage footprint', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.terrain = [];
    w.obstacles = [];
    w.boss!.decisionTimer = 99;
    const hero = w.players[0];
    hero.pos = { x: 660, y: 458 };
    w.players[1].pos = { x: 900, y: 650 };
    const hp = hero.hp;
    w.addPendingStrike({
      pos: { x: 650, y: 400 },
      radius: 145,
      fuse: 0.05,
      damage: 18,
      arenaMark: { kind: 'riftshard', contour, followup: true },
    });
    w.step(0.05, new Map());
    expect(hero.hp).toBe(hp);
    const wake = w.pendingStrikes[0];
    expect(wake.radius).toBeCloseTo(145 * 1.45);
    w.step(wake.fuse + 0.01, new Map());
    expect(hero.hp).toBe(hp);
    expect(hero.shove!.vy).toBeLessThan(0);
  });

  it('starts either shared event on demand in an otherwise unscheduled world', () => {
    for (const kind of ['collapsingArena', 'telegraphRain'] as const) {
      const w = corruptWorld();
      w.corruptionEnabled = false;
      triggerCorruption(w, kind);
      expect(w.events.some((e) => e.t === 'corruption' && e.kind === kind)).toBe(true);
      expect(w.pendingStrikes.length).toBeGreaterThan(1);
    }
  });

  it('gives four separate parts of the arena repeated local threats in both events', () => {
    for (const seed of [3, 34, 79]) {
      for (const kind of ['telegraphRain', 'collapsingArena'] as const) {
        const w = new World({
          monsterId: 'dragon',
          seed,
          players: (['knight', 'mage', 'cleric', 'rogue'] as const).map((classId) => ({
            peerId: classId,
            name: classId,
            classId,
          })),
        });
        const spots = [
          { x: 310, y: 280 },
          { x: 1260, y: 290 },
          { x: 340, y: 1100 },
          { x: 1310, y: 1150 },
        ];
        w.players.forEach((hero, i) => {
          hero.pos = spots[i];
        });
        triggerCorruption(w, kind);
        for (const hero of w.players) {
          const local = w.pendingStrikes.filter((s) => dist(hero.pos, s.pos) <= 195);
          expect(local.length, `${seed} ${kind} ${hero.classId}`).toBeGreaterThan(1);
          expect(local.some((s) => s.arenaMark?.followup)).toBe(true);
        }
      }
    }
  });

  it('draws shared event warnings, contact cues and settled rubble', () => {
    const g = new Graphics();
    const art = {
      'rift-crystal': Texture.WHITE,
      'rift-scour': Texture.WHITE,
      'molten-crust': Texture.WHITE,
      'rift-tear': Texture.WHITE,
      'fracture-bed': Texture.WHITE,
    };
    for (const kind of [
      'riftshard',
      'collapse',
      'aftershock',
      'riftwake',
      'vent',
      'burrow',
    ] as const) {
      for (const stage of ['warning', 'impact'] as const) {
        drawArenaStrike(g, { kind, contour }, at, 1, 0.6, stage, art);
        expect(g.context.instructions.length).toBeGreaterThan(8);
        g.clear();
      }
    }
    drawArenaStrike(g, { kind: 'collapse', contour }, at, 0.5, 0.3, 'rubble', art);
    expect(g.context.instructions.length).toBeGreaterThan(50);
    drawArenaStrike(g, { kind: 'riftshard', contour }, at, 1, 0.05, 'warning', art);
    drawArenaStrike(g, { kind: 'riftshard', contour }, at, 1, 0.94, 'warning');
    drawArenaStrike(g, { kind: 'riftwake', contour }, at, 1, 0.45, 'warning');
    drawArenaStrike(g, { kind: 'collapse', contour }, at, 1, 0.2, 'rubble');
    drawArenaStrike(
      g,
      { kind: 'burrow', contour, emergence: { count: 2, role: 'brute' } },
      at,
      1,
      0.85,
      'warning',
      art,
    );
    drawArenaStrike(
      g,
      { kind: 'burrow', contour, emergence: { count: 2, role: 'runner', appearance: 'hatchling' } },
      at,
      1,
      0.7,
      'warning',
      art,
    );
    drawArenaStrike(g, { kind: 'burrow', contour }, at, 1, 0.2, 'impact');
    drawArenaStrike(g, { kind: 'vent', contour }, at, 1, 0.45, 'warning');
    g.destroy();
  });
});

describe('volcanic vents and swarm entrances', () => {
  it('gives vents an irregular impact, a hot traversal phase and a cooler ember phase', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.boss!.decisionTimer = 100;
    w.obstacles = [];
    w.terrain = [];
    triggerCorruption(w, 'ventEruption');
    const strike = w.pendingStrikes[0];
    expect(w.pendingStrikes.length).toBeGreaterThanOrEqual(4);
    expect(w.serialize().telegraphs?.[0].arenaMark).toMatchObject({ kind: 'vent' });
    w.pendingStrikes = [strike];
    const [hero, ally] = w.players;
    hero.pos = { ...strike.pos };
    // A point inside the conservative radius can still be outside the narrow fissure.
    const rim = strike.arenaMark!.contour[0];
    const size = Math.hypot(rim.x, rim.y);
    ally.pos = { x: strike.pos.x + (rim.y * 105) / size, y: strike.pos.y - (rim.x * 105) / size };
    const before = [hero.hp, ally.hp];
    w.step(strike.fuse - 0.02, new Map());
    expect(hero.hp).toBe(before[0]);
    w.step(0.03, new Map());
    expect(hero.hp).toBeLessThan(before[0]);
    expect(ally.hp).toBe(before[1]);
    expect(w.terrain[0].kind).toBe('magma');
    expect(w.terrain[0].contour).toHaveLength(strike.arenaMark!.contour.length);
    const startRadius = w.terrain[0].radius;
    const startFlow = w.serialize().terrain[0].ventFlow!;
    const hotHp = hero.hp;
    w.step(0.5, new Map());
    expect(hero.hp).toBeLessThan(hotHp);
    expect(w.terrain[0].radius).toBeGreaterThan(startRadius);
    expect(w.serialize().terrain[0].ventFlow).toBeGreaterThan(startFlow);
    w.step(3.6, new Map());
    expect(w.terrain[0]).toMatchObject({ kind: 'ember', damagePerTick: 0 });
    expect(w.terrain[0].radius).toBeCloseTo(strike.radius * 1.4);
    expect(w.serialize().terrain[0].ventFlow).toBeUndefined();
    const coolHp = hero.hp;
    w.step(0.65, new Map());
    expect(hero.hp).toBe(coolHp);
    w.step(4, new Map());
    expect(w.terrain).toHaveLength(0);
  });

  it('assigns names and creatures by the lead encounter', () => {
    expect(encounterBrood('dragon')).toEqual({ name: 'Brood Awakens', appearance: 'hatchling' });
    expect(encounterBrood('lich')).toEqual({ name: 'Crypt Uprising', appearance: 'skeleton' });
    expect(encounterBrood('troll')).toEqual({ name: 'Reinforcements' });
  });

  it('warns at separate swarm mouths and releases distinct packs in order', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.boss!.decisionTimer = 100;
    w.terrain = [];
    w.obstacles = [];
    w.players[0].pos = { x: 260, y: 450 };
    w.players[1].pos = { x: 1120, y: 920 };
    triggerCorruption(w, 'addSwarm');
    const [first, ...later] = w.pendingStrikes;
    expect(later).toHaveLength(2);
    expect(w.events.some((e) => e.t === 'corruption' && e.name === 'Brood Awakens')).toBe(true);
    expect(w.serialize().telegraphs?.every((t) => t.arenaMark?.kind === 'burrow')).toBe(true);
    expect(w.adds).toHaveLength(0);
    expect(overlapsActiveTelegraph(first.pos, w.boss!, w.bosses, w.pendingStrikes, 8)).toBe(false);
    const pos = w.players[0].pos;
    w.players[0].pos = { ...first.pos };
    computeBotInput(w, w.players[0], 0);
    w.players[0].pos = pos;
    w.step(first.fuse - 0.02, new Map());
    expect(w.adds).toHaveLength(0);
    w.step(0.03, new Map());
    expect(w.adds.every((a) => a.swarmRole === 'runner' && a.appearance === 'hatchling')).toBe(
      true,
    );
    expect(w.adds).toHaveLength(first.arenaMark!.emergence!.count);
    expect(w.adds.every((a) => dist(a.pos, first.pos) < 35 && a.swarmEmergence! > 0)).toBe(true);
    w.step(1.1, new Map());
    const brute = w.adds.find((a) => a.swarmRole === 'brute')!;
    const runner = w.adds.find((a) => a.swarmRole === 'runner')!;
    expect(w.adds).toHaveLength(5);
    expect(brute.hp).toBeGreaterThan(runner.hp);
    expect(brute.moveSpeed).toBeLessThan(runner.moveSpeed);
    const g = new Graphics();
    for (const add of w.serialize().adds) drawDragonHatchling(g, add, add.pos, 12, 1);
    expect(g.context.instructions.length).toBeGreaterThan(40);
    drawDragonHatchling(
      g,
      {
        id: 9,
        pos: { x: 0, y: 0 },
        hp: 10,
        maxHp: 10,
        buffs: [],
        swarmRole: 'brute',
        swarmEmergence: 0.2,
        skeletonMotion: { distance: 4, swing: 0.18, facing: Math.PI, moving: true },
      },
      { x: 0, y: 0 },
      12,
      1,
    );
    drawDragonHatchling(
      g,
      { id: 9, pos: { x: 0, y: 0 }, hp: 10, maxHp: 10, buffs: [] },
      { x: 0, y: 0 },
      12,
      1,
    );
    g.destroy();
  });
});

describe('corruption buildup, recovery and hatchling facing', () => {
  it('warns before powering up each boss and expires on their actual buff timers', () => {
    const w = new World({
      seed: 44,
      monsterId: 'dragon',
      coBosses: ['lich'],
      players: [{ peerId: 'a', name: 'A', classId: 'knight' }],
    });
    for (const boss of w.bosses) {
      boss.decisionTimer = 100;
      boss.moveSpeed = 0;
    }
    triggerCorruption(w, 'enrageSurge');
    expect(w.serialize().bosses.every((b) => b.corruptionSurge?.warming)).toBe(true);
    w.corruptionTimer = 0;
    const beat = w.corruptionCount;
    stepCorruption(w, 0.05);
    expect(w.corruptionCount).toBe(beat);

    w.step(0.7, new Map());
    expect(w.bosses.every((b) => buffMult(b, 'damageDealt') === 1)).toBe(true);
    w.step(0.71, new Map());
    expect(
      w.bosses.every(
        (b) => buffMult(b, 'damageDealt') === 1.4 && buffMult(b, 'moveSpeed') === 1.25,
      ),
    ).toBe(true);
    expect(w.serialize().bosses.every((b) => b.corruptionSurge?.warming === false)).toBe(true);
    w.step(9.1, new Map());
    expect(w.serialize().bosses.every((b) => !b.corruptionSurge)).toBe(true);
  });

  it('places disjoint healing sources for separated heroes and signals only effective heals', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.terrain = [];
    w.obstacles = [];
    w.boss!.decisionTimer = 100;
    w.players[0].pos = { x: 240, y: 360 };
    w.players[1].pos = { x: 1050, y: 1060 };
    triggerCorruption(w, 'healingRift');
    expect(w.groundZones).toHaveLength(2);
    for (const hero of w.players) {
      const own = w.groundZones.filter(
        (zone) => dist(zone.pos, hero.pos) <= zone.radius + hero.radius,
      );
      expect(own).toHaveLength(1);
      hero.hp -= 50;
    }
    w.step(0.55, new Map());
    expect(w.serialize().groundZones.every((z) => z.healingRift)).toBe(true);
    expect(w.events.filter((e) => e.t === 'heal' && e.riftOrigin)).toHaveLength(2);
    for (const hero of w.players) hero.hp = hero.maxHp;
    w.step(0.5, new Map());
    expect(w.events.some((e) => e.t === 'heal' && e.riftOrigin)).toBe(false);
  });

  it('uses one fallback recovery source when no living hero can seed it', () => {
    const w = corruptWorld();
    w.terrain = [];
    w.obstacles = [];
    for (const hero of w.players) hero.state = 'downed';
    triggerCorruption(w, 'healingRift');
    expect(w.groundZones).toHaveLength(1);
    expect(dist(w.groundZones[0].pos, { x: ARENA_W / 2, y: ARENA_H / 2 })).toBeCloseTo(112);
  });

  it('follows hatchling travel at right angles and interpolates across the heading seam', () => {
    const w = corruptWorld();
    w.corruptionEnabled = false;
    w.terrain = [];
    w.obstacles = [];
    w.boss!.decisionTimer = 100;
    w.spawnAddWave({ x: 650, y: 540 }, 1, {
      minR: 0,
      maxR: 0,
      swarmRole: 'runner',
      appearance: 'hatchling',
    });
    const add = w.adds[0];
    add.swarmEmergence = undefined;
    w.players[1].pos = { x: 1100, y: 1000 };
    w.players[0].pos = { x: 650, y: 340 };
    w.step(0.05, new Map());
    expect(add.skeletonMotion?.facing).toBeCloseTo(-Math.PI / 2);
    w.players[0].pos = { x: 650, y: 760 };
    w.step(0.05, new Map());
    expect(add.skeletonMotion?.facing).toBeCloseTo(Math.PI / 2);
    // An attack at the side must use the same continuous heading as movement.
    w.players[0].pos = { x: add.pos.x - 25, y: add.pos.y };
    add.attackCd = 0;
    w.step(0.05, new Map());
    expect(Math.abs(add.skeletonMotion!.facing)).toBeCloseTo(Math.PI);
    expect(add.skeletonMotion!.swing).toBeGreaterThan(0);

    const peer = new SnapshotInterpolator();
    const now = vi.spyOn(performance, 'now').mockReturnValue(100);
    try {
      add.skeletonMotion!.facing = Math.PI - 0.1;
      peer.push(w.serialize());
      now.mockReturnValue(160);
      w.tick++;
      add.skeletonMotion!.facing = -Math.PI + 0.1;
      peer.push(w.serialize());
      const view = peer.sample(130 + INTERP_DELAY_MS, { localPlayerId: null, arena: w.arena })!;
      expect(Math.abs(view.adds[0].skeletonMotion!.facing)).toBeCloseTo(Math.PI);
    } finally {
      now.mockRestore();
    }
  });
});
