import { describe, it, expect } from 'vitest';
import {
  RewardScene,
  CLAIM_DWELL_S,
  DESCENT_DWELL_S,
  BUY_DWELL_S,
  type RewardOffers,
  type ShopOffer,
} from '../src/ui/state/rewardScene';
import { ARENA_W, ARENA_H, PLAYER_SPAWN_Y } from '../src/engine/core/constants';
import type { InputCommand, RenderState, Vec2 } from '../src/engine/core/types';

/** The hero spawns lower-centre; every interactable must render on the same
 * torus tile as the spawn (within half an arena), or nearest-copy flips it. */
const SPAWN: Vec2 = { x: ARENA_W / 2, y: PLAYER_SPAWN_Y };

/** Build an InputCommand, overriding only the fields a test cares about. */
function inp(over: Partial<InputCommand> = {}): InputCommand {
  return {
    seq: 0,
    move: { x: 0, y: 0 },
    aim: { x: 0, y: -1 },
    buttons: { basic: false, a1: false, a2: false, a3: false, revive: false },
    ...over,
  };
}

/** Two generic + two class offers with throwaway ids/labels. */
function offers(): RewardOffers {
  return {
    generic: [
      { id: 'g1', label: '⚡ Swift', desc: 'faster' },
      { id: 'g2', label: '🛡 Tanky', desc: 'tankier' },
    ],
    char: [
      { id: 'c1', label: '🔥 Fireball', desc: 'boom' },
      { id: 'c2', label: '❄ Frost', desc: 'chill' },
    ],
  };
}

/** Two shop stalls (a single-buy passive + a stackable), both costing 3. */
function shop(): ShopOffer[] {
  return [
    { id: 'speed', label: '💨 Swiftness · 💰3', desc: 'faster', cost: 3 },
    { id: 'potion', label: '🧪 Vial · 💰3', desc: 'heal', cost: 3 },
  ];
}

function heroPos(state: RenderState): Vec2 {
  const id = state.localPlayerId;
  const p = state.players.find((pl) => pl.id === id);
  if (!p) throw new Error('no local hero');
  return p.pos;
}

/**
 * Walk the hero onto `target` and hold there long enough to clear the claim
 * dwell. Drives the scene with real frames (50ms apart) exactly like the app's
 * render loop, computing a fresh move vector toward the target each frame.
 */
function walkOnto(
  scene: RewardScene,
  target: Vec2,
  startMs: number,
  holdS = CLAIM_DWELL_S + 0.15,
): number {
  let now = startMs;
  let state = scene.frame(now);
  let held = 0;
  for (let i = 0; i < 400; i++) {
    const hp = heroPos(state);
    const dx = target.x - hp.x;
    const dy = target.y - hp.y;
    const d = Math.hypot(dx, dy);
    if (d <= 20) {
      scene.setInput(inp({ move: { x: 0, y: 0 } }));
      held += 0.05;
    } else {
      scene.setInput(inp({ move: { x: dx / d, y: dy / d } }));
      held = 0;
    }
    now += 50;
    state = scene.frame(now);
    if (held >= holdS) break;
  }
  return now;
}

describe('RewardScene: construction', () => {
  it('builds a heroes-only reward world with no boss, hazards or totems', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const s = scene.frame(1000);
    expect(s.players).toHaveLength(1);
    expect(s.bosses).toHaveLength(0);
    expect(s.terrain).toHaveLength(0);
    expect(s.obstacles).toHaveLength(0);
    expect(s.totems).toBeUndefined();
  });

  it('lays relics on the floor (one per offer) and an always-open vortex (item 11)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const s = scene.frame(1000);
    expect(s.loot).toHaveLength(4); // 2 generic + 2 char
    const generic = (s.loot ?? []).filter((l) => l.kind === 'generic');
    const chars = (s.loot ?? []).filter((l) => l.kind === 'char');
    expect(generic).toHaveLength(2);
    expect(chars).toHaveLength(2);
    // The vortex is ALWAYS open (item 11) so the room can never soft-lock, but its
    // charge starts below 1 until boons are claimed (a visual nudge, not a gate).
    expect(s.vortex).not.toBeNull();
    expect(s.vortex?.open).toBe(true);
    expect(s.vortex?.charge).toBeLessThan(1);
    expect(scene.vortexOpen()).toBe(true);
  });

  it('keeps every relic + the vortex on the spawn tile (no torus wrap flip)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const s = scene.frame(1000);
    // Anything more than half an arena from the spawn would nearest-copy flip to
    // the far edge and render the room inside-out.
    for (const l of s.loot ?? []) {
      expect(Math.abs(SPAWN.x - l.pos.x)).toBeLessThan(ARENA_W / 2);
      expect(Math.abs(SPAWN.y - l.pos.y)).toBeLessThan(ARENA_H / 2);
    }
    expect(Math.abs(SPAWN.x - s.vortex!.pos.x)).toBeLessThan(ARENA_W / 2);
    expect(Math.abs(SPAWN.y - s.vortex!.pos.y)).toBeLessThan(ARENA_H / 2);
  });

  it('never finishes: the sim keeps stepping', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    scene.frame(1000);
    const a = scene.frame(1200); // +0.2s => 4 ticks
    const b = scene.frame(1400);
    expect(b.tick).toBeGreaterThan(a.tick);
  });

  it('is a no-combat scene: holding attack fires nothing (no cast/projectile)', () => {
    const scene = new RewardScene('Ranger', 'ranger', offers());
    scene.frame(1000);
    // Mash every ability button while aiming up — in a fight this rains arrows.
    scene.setInput(
      inp({
        aim: { x: 0, y: -1 },
        buttons: { basic: true, a1: true, a2: true, a3: true, revive: false },
        autofire: true,
      }),
    );
    let combatEvents = 0;
    let now = 1000;
    for (let i = 0; i < 40; i++) {
      now += 100;
      const s = scene.frame(now);
      combatEvents += s.events.filter(
        (e) => e.t === 'cast' || e.t === 'projectile' || e.t === 'hit',
      ).length;
    }
    expect(combatEvents).toBe(0);
  });
});

describe('RewardScene: claiming relics', () => {
  it('claims the relic the hero dwells on and reports it once', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const first = scene.frame(1000);
    const relic = (first.loot ?? []).find((l) => l.kind === 'generic');
    expect(relic).toBeDefined();

    walkOnto(scene, relic!.pos, 1000);
    const claims = scene.takeClaims();
    expect(claims).toHaveLength(1);
    expect(claims[0].kind).toBe('generic');
    // The relic view carries the offer's label; the claim carries the full offer.
    expect(claims[0].offer.label).toBe(relic!.label);
    expect(['g1', 'g2']).toContain(claims[0].offer.id);

    // Draining is exactly-once: no phantom re-claim on a later frame.
    scene.frame(9000);
    expect(scene.takeClaims()).toHaveLength(0);
  });

  it('locks the other relics of the same kind after a claim (one boon per kind)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const first = scene.frame(1000);
    const relic = (first.loot ?? []).find((l) => l.kind === 'generic')!;
    const now = walkOnto(scene, relic.pos, 1000);

    const s = scene.frame(now + 50);
    const generics = (s.loot ?? []).filter((l) => l.kind === 'generic');
    const claimed = generics.filter((l) => l.claimed);
    const locked = generics.filter((l) => l.locked);
    expect(claimed).toHaveLength(1);
    expect(locked).toHaveLength(1); // the other generic is now locked
    expect(claimed[0].label).toBe(relic.label);
    // The class relics are untouched.
    expect((s.loot ?? []).filter((l) => l.kind === 'char' && (l.claimed || l.locked))).toHaveLength(
      0,
    );
    expect(scene.progress().claimedGeneric).toBe(1);
    expect(scene.progress().allClaimed).toBe(false);
  });

  it('does NOT claim from a brief pass-through (dwell not met)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const first = scene.frame(1000);
    const relic = (first.loot ?? []).find((l) => l.kind === 'generic')!;
    // Move onto the relic then immediately off, never dwelling the full time.
    let now = 1000;
    scene.setInput(inp({ move: { x: 0, y: 0 } }));
    // Nudge toward the relic for a single short frame, well under the dwell.
    const hp = heroPos(first);
    const dir = { x: relic.pos.x - hp.x, y: relic.pos.y - hp.y };
    const mag = Math.hypot(dir.x, dir.y);
    scene.setInput(inp({ move: { x: dir.x / mag, y: dir.y / mag } }));
    now += 100; // 0.1s << CLAIM_DWELL_S
    scene.frame(now);
    expect(scene.takeClaims()).toHaveLength(0);
    expect(scene.progress().claimedGeneric).toBe(0);
  });
});

describe('RewardScene: vortex gating + descent', () => {
  it('keeps the vortex open throughout and fills its charge as boons are claimed (item 11)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    let s = scene.frame(1000);
    const gen = (s.loot ?? []).find((l) => l.kind === 'generic')!;
    const chr = (s.loot ?? []).find((l) => l.kind === 'char')!;

    expect(scene.vortexOpen()).toBe(true); // open from the very start — never gated

    let now = walkOnto(scene, gen.pos, 1000);
    expect(scene.vortexOpen()).toBe(true); // still open with only a generic claimed
    s = scene.frame(now + 50);
    expect(s.vortex?.charge).toBeCloseTo(0.5, 5); // one of two kinds claimed

    now = walkOnto(scene, chr.pos, now + 50);
    expect(scene.vortexOpen()).toBe(true);
    s = scene.frame(now + 50);
    expect(s.vortex?.open).toBe(true);
    expect(s.vortex?.charge).toBeCloseTo(1, 5);
  });

  it('reports standing in the open vortex when the hero walks into it', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    let s = scene.frame(1000);
    const gen = (s.loot ?? []).find((l) => l.kind === 'generic')!;
    const chr = (s.loot ?? []).find((l) => l.kind === 'char')!;
    let now = walkOnto(scene, gen.pos, 1000);
    now = walkOnto(scene, chr.pos, now + 50);

    // Not in the vortex yet.
    expect(scene.standingInVortex()).toBe(false);
    // Walk to the vortex centre.
    const vpos = s.vortex!.pos;
    now = walkOnto(scene, vpos, now + 50);
    expect(scene.standingInVortex()).toBe(true);
    s = scene.frame(now + 50);
    expect(s.vortex?.standing).toBe(true);
  });

  it('lets the hero descend WITHOUT claiming — the vortex never soft-locks (item 11)', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const s = scene.frame(1000);
    // Claim nothing at all; walk straight into the vortex and hold the descent dwell.
    walkOnto(scene, s.vortex!.pos, 1000, DESCENT_DWELL_S + 0.3);
    expect(scene.vortexOpen()).toBe(true);
    expect(scene.standingInVortex()).toBe(true);
    expect(scene.readyToDescend()).toBe(true); // a skipped pick still descends
    // And nothing was force-claimed on the way in.
    expect(scene.progress().claimedGeneric).toBe(0);
    expect(scene.progress().claimedChar).toBe(0);
  });
});

describe('RewardScene: descent dwell + overlay freeze', () => {
  /** Claim one boon of each kind so the vortex is open, returning the wall clock. */
  function claimBoth(scene: RewardScene, start: number): { now: number; vpos: Vec2 } {
    const s = scene.frame(start);
    const gen = (s.loot ?? []).find((l) => l.kind === 'generic')!;
    const chr = (s.loot ?? []).find((l) => l.kind === 'char')!;
    let now = walkOnto(scene, gen.pos, start);
    now = walkOnto(scene, chr.pos, now + 50);
    return { now, vpos: s.vortex!.pos };
  }

  it('requires a descent dwell — the first frame inside the vortex is NOT ready', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const { now: claimedAt, vpos } = claimBoth(scene, 1000);

    let now = claimedAt + 50;
    let state = scene.frame(now);
    let firstInsideReady: boolean | null = null;
    for (let i = 0; i < 400; i++) {
      const hp = heroPos(state);
      const dx = vpos.x - hp.x;
      const dy = vpos.y - hp.y;
      const d = Math.hypot(dx, dy);
      scene.setInput(inp({ move: d <= 12 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d } }));
      now += 50;
      state = scene.frame(now);
      if (scene.standingInVortex() && firstInsideReady === null) {
        firstInsideReady = scene.readyToDescend();
      }
      if (scene.readyToDescend()) break;
    }
    // Clipping the ring does NOT instantly ready — the dwell must elapse first.
    expect(firstInsideReady).toBe(false);
    expect(scene.readyToDescend()).toBe(true);
    expect(scene.descentCharge()).toBeCloseTo(1, 5);
  });

  it('un-readies (charge resets) when the hero leaves the vortex', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const { now, vpos } = claimBoth(scene, 1000);
    walkOnto(scene, vpos, now + 50, DESCENT_DWELL_S + 0.3);
    expect(scene.readyToDescend()).toBe(true);

    // March back toward the hero's spawn (bottom of the arena), well clear.
    walkOnto(scene, { x: vpos.x, y: 820 }, 60000);
    expect(scene.standingInVortex()).toBe(false);
    expect(scene.readyToDescend()).toBe(false);
    expect(scene.descentCharge()).toBe(0);
  });

  it('holds the claim dwell frozen while an overlay is up, resuming when it closes', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const first = scene.frame(1000);
    const relic = (first.loot ?? []).find((l) => l.kind === 'generic')!;

    // Drive the hero onto the relic using FROZEN frames: it moves (input still
    // applies) but the dwell never accrues, so nothing is claimed.
    let now = 1000;
    let state = first;
    for (let i = 0; i < 200; i++) {
      const hp = heroPos(state);
      const dx = relic.pos.x - hp.x;
      const dy = relic.pos.y - hp.y;
      const d = Math.hypot(dx, dy);
      scene.setInput(inp({ move: d <= 12 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d } }));
      now += 50;
      state = scene.frame(now, true); // frozen (overlay up)
    }
    expect(scene.takeClaims()).toHaveLength(0);
    expect(scene.progress().claimedGeneric).toBe(0);

    // Close the overlay: standing still on the relic now claims after the dwell.
    scene.setInput(inp({ move: { x: 0, y: 0 } }));
    for (let i = 0; i < 20; i++) {
      now += 50;
      scene.frame(now, false);
    }
    expect(scene.progress().claimedGeneric).toBe(1);
  });
});

describe('RewardScene: walk-up coin shop (item 2)', () => {
  it('lays a stall per shop offer on the safe row, dimmed until affordable', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    const s = scene.frame(1000);
    const stalls = (s.loot ?? []).filter((l) => l.kind === 'shop');
    expect(stalls).toHaveLength(2);
    expect(stalls.every((l) => l.locked)).toBe(true); // no coins mirrored yet
    for (const l of stalls) {
      expect(Math.abs(SPAWN.y - l.pos.y)).toBeLessThan(ARENA_H / 2);
      expect(Math.abs(SPAWN.x - l.pos.x)).toBeLessThan(ARENA_W / 2);
    }
  });

  it('buys the stall the hero dwells on when affordable (armed-latch: once)', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    scene.setShopState(10, []); // plenty of coins, nothing sold out
    const s = scene.frame(1000);
    const stall = (s.loot ?? []).find((l) => l.kind === 'shop' && /Swiftness/.test(l.label ?? ''))!;
    expect(stall.locked).toBe(false); // affordable now
    walkOnto(scene, stall.pos, 1000, BUY_DWELL_S + 0.2);
    const buys = scene.takeShopBuys();
    expect(buys).toHaveLength(1);
    expect(buys[0].id).toBe('speed');
    // Standing on it does not re-buy (armed until the hero steps off).
    scene.frame(9000);
    expect(scene.takeShopBuys()).toHaveLength(0);
  });

  it('will not buy a stall the hero cannot afford', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    scene.setShopState(1, []); // 1 coin, stalls cost 3
    const s = scene.frame(1000);
    const stall = (s.loot ?? []).find((l) => l.kind === 'shop')!;
    expect(stall.locked).toBe(true);
    walkOnto(scene, stall.pos, 1000, BUY_DWELL_S + 0.2);
    expect(scene.takeShopBuys()).toHaveLength(0);
  });

  it('will not buy a sold-out stall (a single-buy passive already owned)', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    scene.setShopState(10, ['speed']); // affordable, but speed is sold out
    const s = scene.frame(1000);
    const speed = (s.loot ?? []).find((l) => l.kind === 'shop' && /Swiftness/.test(l.label ?? ''))!;
    expect(speed.locked).toBe(true);
    walkOnto(scene, speed.pos, 1000, BUY_DWELL_S + 0.2);
    expect(scene.takeShopBuys()).toHaveLength(0);
  });
});

describe('RewardScene: shop reposition + inspector (item 3)', () => {
  it('places the shop stalls BELOW the spawn, off the spawn→relics→vortex path', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    const s = scene.frame(1000);
    const stalls = (s.loot ?? []).filter((l) => l.kind === 'shop');
    expect(stalls).toHaveLength(2);
    for (const l of stalls) {
      // Y grows downward, so "below spawn" is a LARGER y — the relics + vortex sit
      // ABOVE the spawn, so a stall on this row is never on the up-arena path.
      expect(l.pos.y).toBeGreaterThan(SPAWN.y);
      // …but still inside the half-arena torus budget of the spawn (no wrap flip).
      expect(Math.abs(SPAWN.y - l.pos.y)).toBeLessThan(ARENA_H / 2);
    }
    // The hero spawns clear of every stall, so entering the room never buys one.
    expect(scene.takeShopBuys()).toHaveLength(0);
  });

  it('shopFocus() surfaces the nearest stall (name/desc/cost) when the hero is near', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    scene.setShopState(10, []); // affordable, nothing sold out
    const s = scene.frame(1000);
    const stall = (s.loot ?? []).find((l) => l.kind === 'shop' && /Swiftness/.test(l.label ?? ''))!;
    walkOnto(scene, stall.pos, 1000, 0.1); // step onto it (short hold, below the buy dwell)
    const f = scene.shopFocus();
    expect(f).not.toBeNull();
    expect(f!.offer.id).toBe('speed');
    expect(f!.offer.desc).toBeTruthy(); // what it does — readable without the menu
    expect(f!.offer.label).toMatch(/💰/); // cost is carried in the label
    expect(f!.affordable).toBe(true);
    expect(f!.soldOut).toBe(false);
    expect(f!.dwell).toBeGreaterThan(0); // dwelling toward the buy
    expect(f!.dwell).toBeLessThanOrEqual(1);
  });

  it('shopFocus() reflects unaffordable and sold-out state (still readable)', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    const s = scene.frame(1000);
    const stall = (s.loot ?? []).find((l) => l.kind === 'shop' && /Swiftness/.test(l.label ?? ''))!;
    scene.setShopState(1, []); // 1 coin, stall costs 3
    walkOnto(scene, stall.pos, 1000, 0.1);
    let f = scene.shopFocus();
    expect(f).not.toBeNull();
    expect(f!.affordable).toBe(false); // too poor
    expect(f!.soldOut).toBe(false);
    // Now own it (single-buy sold out) with coins to spare — still shown, not buyable.
    scene.setShopState(10, ['speed']);
    f = scene.shopFocus();
    expect(f!.soldOut).toBe(true);
    expect(f!.affordable).toBe(false);
  });

  it('shopFocus() is null up by the vortex (well clear of the below-spawn shop row)', () => {
    const scene = new RewardScene('Aria', 'knight', offers(), 0, {}, shop());
    scene.setShopState(10, []);
    scene.frame(1000);
    walkOnto(scene, { x: ARENA_W / 2, y: 400 }, 1000, 0.1); // march up to the vortex
    expect(scene.shopFocus()).toBeNull();
  });

  it('shopFocus() is null when the room has no shop stalls at all', () => {
    const scene = new RewardScene('Aria', 'knight', offers()); // no shop offers
    scene.frame(1000);
    expect(scene.shopFocus()).toBeNull();
  });
});

describe('RewardScene: relic inspector focus', () => {
  it('focus() is null clear of the relics, then surfaces the nearest readable one', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    const first = scene.frame(1000);
    expect(scene.focus()).toBeNull(); // spawn is well below the relic row

    const relic = (first.loot ?? []).find((l) => l.kind === 'generic')!;
    let now = 1000;
    let state = first;
    let sawUnclaimed = false;
    for (let i = 0; i < 200; i++) {
      const hp = heroPos(state);
      const dx = relic.pos.x - hp.x;
      const dy = relic.pos.y - hp.y;
      const d = Math.hypot(dx, dy);
      scene.setInput(inp({ move: { x: dx / d, y: dy / d } }));
      now += 50;
      state = scene.frame(now);
      const f = scene.focus();
      if (f && !f.claimed) {
        // The nearest readable relic on the approach is one of the generics.
        expect(f.kind).toBe('generic');
        expect(f.offer.label).toBeTruthy();
        expect(f.dwell).toBeGreaterThanOrEqual(0);
        sawUnclaimed = true;
        break;
      }
    }
    expect(sawUnclaimed).toBe(true);
  });
});

describe('RewardScene: list-view sync + empty sets', () => {
  it('markClaimed claims a relic without emitting a pending claim', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    scene.frame(1000);
    scene.markClaimed('generic', 'g2');
    // No pending claim (the caller already relayed the pick).
    expect(scene.takeClaims()).toHaveLength(0);
    const s = scene.frame(1050);
    const generics = (s.loot ?? []).filter((l) => l.kind === 'generic');
    expect(generics.filter((l) => l.claimed)).toHaveLength(1);
    expect(generics.filter((l) => l.locked)).toHaveLength(1);
    expect(scene.progress().claimedGeneric).toBe(1);
  });

  it('auto-satisfies a kind with no offers so the vortex can still open', () => {
    const scene = new RewardScene('Aria', 'knight', {
      generic: [{ id: 'g1', label: 'g', desc: '' }],
      char: [],
    });
    const s = scene.frame(1000);
    expect((s.loot ?? []).filter((l) => l.kind === 'char')).toHaveLength(0);
    // Claiming the single generic is enough (no class offers to claim).
    walkOnto(scene, (s.loot ?? []).find((l) => l.kind === 'generic')!.pos, 1000);
    expect(scene.vortexOpen()).toBe(true);
  });

  it('opens an empty reward room immediately (no offers of either kind)', () => {
    const scene = new RewardScene('Aria', 'knight', { generic: [], char: [] });
    const s = scene.frame(1000);
    expect(s.loot).toHaveLength(0);
    // kinds === 0 → charge pinned to 1; both empty kinds auto-satisfy the gate.
    expect(s.vortex?.charge).toBe(1);
    expect(s.vortex?.open).toBe(true);
    expect(scene.vortexOpen()).toBe(true);
  });
});

describe('RewardScene: constructor + guard branches', () => {
  it('falls back to the name "Hero" when built with an empty name', () => {
    const scene = new RewardScene('', 'knight', offers());
    const s = scene.frame(1000);
    expect(s.players[0].name).toBe('Hero');
  });

  it('treats a hero-less world as out of range for every relic', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    scene.frame(1000);
    const raw = scene as unknown as {
      world: { players: unknown[] };
      heroPos(): Vec2 | null;
      heroDist(p: Vec2): number;
    };
    raw.world.players = [];
    expect(raw.heroPos()).toBeNull(); // heroPos: p ? p.pos : null
    expect(raw.heroDist({ x: 0, y: 0 })).toBe(Infinity); // heroDist: hp ? … : Infinity
    expect(scene.focus()).toBeNull(); // nothing is readable without a hero
  });

  it('markClaimed is a no-op for an offer id that is not on the floor', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    scene.frame(1000);
    scene.markClaimed('generic', 'nonexistent'); // no matching relic → early return
    expect(scene.progress().claimedGeneric).toBe(0);
    expect(scene.takeClaims()).toHaveLength(0);
  });
});

describe('RewardScene: focus dwell readout', () => {
  it('reports the in-progress claim charge while the hero dwells on a relic', () => {
    const scene = new RewardScene('Aria', 'knight', offers());
    let state = scene.frame(1000);
    const gen = (state.loot ?? []).find((l) => l.kind === 'generic')!;
    let now = 1000;
    let sawDwell = false;
    for (let i = 0; i < 200; i++) {
      const hp = heroPos(state);
      const dx = gen.pos.x - hp.x;
      const dy = gen.pos.y - hp.y;
      const d = Math.hypot(dx, dy);
      scene.setInput(inp({ move: d <= 6 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d } }));
      now += 50;
      state = scene.frame(now);
      const f = scene.focus();
      // Once the hero is on the relic, dwellId === best.id → dwell > 0 (mid-claim).
      if (f && !f.claimed && f.dwell > 0) {
        expect(f.kind).toBe('generic');
        expect(f.dwell).toBeLessThanOrEqual(1);
        sawDwell = true;
        break;
      }
    }
    expect(sawDwell).toBe(true);
  });
});

it('grand board requires a stationary, frozen-aware dwell, re-arms on exit and consumes no boon', () => {
  const scene = new RewardScene('Hero', 'knight', offers(), 0, {}, [], true);
  const raw = scene as unknown as { world: { players: { pos: Vec2 }[] } };
  const view = scene.frame(100);
  const board = view.loot!.find((l) => l.label === '★ Grand selections')!;
  expect(board).toBeTruthy();
  scene.setInput(inp({ move: { x: 0.4, y: 0 } }));
  raw.world.players[0].pos = { ...board.pos };
  for (const now of [10, 20, 30]) scene.frame(100 + now);
  expect(scene.takeGrandBoardOpen()).toBe(false);
  scene.setInput(inp());
  raw.world.players[0].pos = { ...board.pos };
  for (const now of [200, 400, 600]) scene.frame(now, true);
  expect(scene.takeGrandBoardOpen()).toBe(false);
  for (const now of [800, 1000, 1200]) scene.frame(now);
  expect(scene.takeGrandBoardOpen()).toBe(true);
  expect(scene.takeGrandBoardOpen()).toBe(false);
  scene.frame(1400);
  expect(scene.takeGrandBoardOpen()).toBe(false);
  expect(scene.takeClaims()).toEqual([]);
  raw.world.players[0].pos = { x: 800, y: 780 };
  scene.frame(1600);
  raw.world.players[0].pos = { ...board.pos };
  for (const now of [1800, 2000, 2200]) scene.frame(now);
  expect(scene.takeGrandBoardOpen()).toBe(true);
});

describe('RewardScene: rerolls preserve reward ownership', () => {
  it.each(['generic', 'char'] as const)(
    'rerolls only the unresolved category after a %s pick',
    (kind) => {
      const scene = new RewardScene('Aria', 'knight', offers());
      let now = 1000;
      const initial = scene.frame(now);
      const target = initial.loot!.find((l) => l.kind === kind)!;
      now = walkOnto(scene, target.pos, now);
      expect(scene.takeClaims()).toHaveLength(1);
      const before = scene.frame(now);
      const replacement: RewardOffers = {
        generic: [{ id: 'new-g', label: 'New generic', desc: 'new' }],
        char: [{ id: 'new-c', label: 'New class', desc: 'new' }],
      };
      scene.rerollOffers(replacement);
      const after = scene.frame(now);
      expect(heroPos(after)).toEqual(heroPos(before));
      expect(after.loot!.filter((l) => l.kind === kind)).toEqual(
        before.loot!.filter((l) => l.kind === kind),
      );
      const other = kind === 'generic' ? 'char' : 'generic';
      expect(scene.offersFor(other)).toEqual(replacement[other]);
      // Returning to any relic in the claimed category cannot grant another pick.
      for (const relic of after.loot!.filter((l) => l.kind === kind)) {
        now = walkOnto(scene, relic.pos, now);
      }
      expect(scene.takeClaims()).toEqual([]);
      const remaining = scene.frame(now).loot!.find((l) => l.kind === other)!;
      walkOnto(scene, remaining.pos, now);
      expect(scene.takeClaims()).toEqual([{ kind: other, offer: replacement[other][0] }]);
    },
  );
});
