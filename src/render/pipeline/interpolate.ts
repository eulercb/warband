import { angleDelta } from '../../engine/core/math';
/**
 * Warband — client-side snapshot interpolation.
 *
 * The host streams authoritative `Snapshot`s at ~20 Hz. To hide jitter and
 * packet timing, clients render `INTERP_DELAY_MS` in the past and linearly
 * interpolate entity positions between the two buffered snapshots that bracket
 * that render time. Non-positional state (hp, action, facing, zones) comes from the newer snapshot.
 * Boss-bound telegraph coordinates follow the displayed caster/victim; placed
 * world targets retain their authoritative coordinates.
 *
 * `net/client.ts` depends on this EXACT public interface.
 */
import type {
  Snapshot,
  PlayerView,
  BossView,
  AddView,
  ProjectileView,
  ZoneView,
  TerrainView,
  ObstacleView,
  RenderState,
  GameEvent,
  Vec2,
  EntityId,
  Telegraph,
  BuffView,
} from '../../engine/core/types';
import { INTERP_DELAY_MS } from '../../engine/core/constants';
import { nearestCopy, wrapPos, sub } from '../../engine/core/torus';

interface Buffered {
  snap: Snapshot;
  recvMs: number;
}

function liveBuffVisual(b: BuffView): boolean {
  return (
    b.kind === 'mirrorImages' ||
    b.kind === 'whisperRefrain' ||
    b.visual === 'rallyFlight' ||
    b.kind === 'rallyPassage' ||
    b.kind === 'rallyingBeat' ||
    // A single absorption pool can change its art on refresh. Replace it atomically.
    b.kind === 'absorption' ||
    b.kind === 'flow' ||
    b.visual === 'barbarianRage' ||
    b.visual === 'undyingRage' ||
    b.visual === 'galeSpeed' ||
    b.visual === 'galeWard' ||
    b.visual === 'crossingWard' ||
    b.visual === 'flowguard' ||
    b.visual === 'shadowGuard' ||
    b.visual === 'shadowCounter' ||
    b.visual === 'shadowRhythm' ||
    b.visual === 'shadowPrecision' ||
    b.visual === 'shelteredCrossing' ||
    b.visual === 'wholeInSpirit'
  );
}

/** How long to keep snapshots around (ms) and a hard cap on buffer length. */
const MAX_AGE_MS = 1000;
const MAX_BUFFERED = 20;

export interface SampleOpts {
  localPlayerId: EntityId | null;
  arena: { w: number; h: number };
  predictedLocalPos?: Vec2 | null;
}

export class SnapshotInterpolator {
  /** Buffered snapshots, kept in ascending `recvMs` (arrival) order. */
  private buffer: Buffered[] = [];
  /** Highest snapshot tick whose events have already been emitted. */
  private arenaImpacts: { tick: number; event: GameEvent }[] = [];
  private lastEmittedTick = -1;

  /** Store an incoming snapshot; prune stale / excess entries. */
  push(snap: Snapshot): void {
    const recvMs = performance.now();
    this.buffer.push({ snap, recvMs });
    const cutoff = recvMs - MAX_AGE_MS;
    while (this.buffer.length > 0 && this.buffer[0].recvMs < cutoff) {
      this.buffer.shift();
    }
    if (this.buffer.length > MAX_BUFFERED) {
      this.buffer.splice(0, this.buffer.length - MAX_BUFFERED);
    }
  }

  /** The most recent view of the local player (by peerId) — used for prediction. */
  latestOwnView(selfId: string): PlayerView | null {
    for (let i = this.buffer.length - 1; i >= 0; i--) {
      const p = this.buffer[i].snap.players.find((pl) => pl.peerId === selfId);
      if (p) return p;
    }
    return null;
  }

  /**
   * Produce a `RenderState` for the given wall-clock time. Returns null if no
   * snapshots are buffered yet.
   */
  sample(nowMs: number, opts: SampleOpts): RenderState | null {
    if (this.buffer.length === 0) return null;

    const renderTime = nowMs - INTERP_DELAY_MS;

    // Find the pair bracketing renderTime by arrival time.
    let older: Buffered | null = null;
    let newer: Buffered | null = null;
    for (let i = 0; i < this.buffer.length; i++) {
      const b = this.buffer[i];
      if (b.recvMs <= renderTime) {
        older = b;
      } else {
        newer = b;
        break;
      }
    }

    // Decide which snapshot carries authoritative data and whether we lerp.
    let carry: Snapshot;
    let from: Snapshot | null;
    let t: number;
    if (older && newer) {
      // Bracketed: lerp positions older->newer, carry the rest from newer.
      carry = newer.snap;
      from = older.snap;
      const span = newer.recvMs - older.recvMs;
      t = span > 1e-6 ? (renderTime - older.recvMs) / span : 1;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    } else if (older) {
      // Render time past the newest buffered snapshot: clamp to newest.
      carry = older.snap;
      from = null;
      t = 1;
    } else {
      // Render time before the oldest buffered snapshot: use it directly.
      carry = (newer as Buffered).snap;
      from = null;
      t = 0;
    }

    const players = this.lerpPlayers(from, carry, t);
    // Contact events are drained from the latest snapshot, ahead of position interpolation.
    const latest = indexById(this.buffer[this.buffer.length - 1].snap.players);
    for (const p of players) {
      const current = latest.get(p.id);
      p.weaponWindup = current?.weaponWindup;
      p.drawingProjectile = current?.drawingProjectile;
      p.drawProjectileCount = current?.drawProjectileCount;
      p.rangerRoll = current?.rangerRoll;
      p.rangerPounce = current?.rangerPounce;
      p.druidPounce = current?.druidPounce;
      p.barbarianLeap = current?.barbarianLeap;
      p.monkWind = current?.monkWind;
      p.form = current?.form;
      if (current) {
        p.flowingReadySlots = current.flowingReadySlots;
        p.flowingQueuedSlot = current.flowingQueuedSlot;
        p.shadowCommits = current.shadowCommits;
        p.guidanceOrigin = current.guidanceOrigin;
        if (
          p.echoWindup ||
          current.echoWindup ||
          p.tentacleWindup ||
          current.tentacleWindup ||
          p.whirlwindWindup ||
          current.whirlwindWindup ||
          p.monkBurstWindup ||
          current.monkBurstWindup
        ) {
          p.castSlot = current.castSlot;
          p.castTimer = current.castTimer;
          p.castTimerMax = current.castTimerMax;
          p.meteorCharge = current.meteorCharge;
        }
        if (p.mobileRelease || current.mobileRelease) {
          p.castSlot = current.castSlot;
          p.castTimer = current.castTimer;
          p.castTimerMax = current.castTimerMax;
        }
        p.mobileRelease = current.mobileRelease;
        p.echoWindup = current.echoWindup;
        p.tentacleWindup = current.tentacleWindup;
        p.whirlwindWindup = current.whirlwindWindup;
        p.monkBurstWindup = current.monkBurstWindup;
        p.buffs = p.buffs
          .filter((b) => !liveBuffVisual(b))
          .concat(current.buffs.filter(liveBuffVisual));
      }
    }
    // Client-side prediction override for the local player.
    if (!carry.entering && opts.predictedLocalPos && opts.localPlayerId != null) {
      for (const p of players) {
        if (p.id === opts.localPlayerId) {
          // Walking prediction has no knowledge of a fixed-direction ability glide.
          if (!p.palmSweep?.active)
            p.pos = { x: opts.predictedLocalPos.x, y: opts.predictedLocalPos.y };
          break;
        }
      }
    }

    const bosses = this.lerpBosses(from, carry, t, players);
    const adds = this.lerpAdds(from, carry, t);
    const projectiles = this.lerpProjectiles(from, carry, t);

    const groundZones: ZoneView[] = carry.groundZones.map((z) => ({ ...z }));
    const terrain = this.lerpTerrain(from, carry, t);
    const obstacles: ObstacleView[] = carry.obstacles.map((o) => ({ ...o }));
    const telegraphs = carry.telegraphs ? carry.telegraphs.map((t) => ({ ...t })) : undefined;
    const events = this.collectEvents(carry.tick);

    return {
      tick: carry.tick,
      entering: carry.entering,
      entryReady: carry.entryReady,
      entryReveal: carry.entryReveal,
      entryGreeting: carry.entryGreeting,
      seed: carry.seed,
      players,
      bosses,
      adds,
      projectiles,
      groundZones,
      doorPassages: carry.doorPassages,
      refuges: carry.refuges?.map((r) => ({ ...r, pos: { ...r.pos } })),
      fontRescues: carry.fontRescues?.map((r) => ({ ...r, pos: { ...r.pos } })),
      guidedBursts: carry.guidedBursts?.map((b) => ({
        ...b,
        pos: this.lerpVec(from?.guidedBursts?.find((old) => old.id === b.id)?.pos, b.pos, t),
      })),
      apparitions: carry.apparitions?.map((a) => ({ ...a, pos: { ...a.pos } })),
      terrain,
      obstacles,
      telegraphs,
      dragonHoard: carry.dragonHoard,
      dragonSluices: carry.dragonSluices,
      hoardFront: carry.hoardFront,
      dragonWaves: carry.dragonWaves?.map((wave) => {
        const old = from?.dragonWaves?.find((previous) => previous.id === wave.id);
        if (!old) return wave;
        return {
          ...wave,
          radius: old.radius + (wave.radius - old.radius) * t,
          angle: old.angle + (wave.angle - old.angle) * t,
          progress: old.progress + (wave.progress - old.progress) * t,
        };
      }),
      events,
      localPlayerId: opts.localPlayerId,
      arena: opts.arena,
    };
  }

  reset(): void {
    this.buffer = [];
    this.lastEmittedTick = -1;
    this.arenaImpacts = [];
  }

  // --- internals -----------------------------------------------------------

  private lerpVec(a: Vec2 | undefined, b: Vec2, t: number): Vec2 {
    if (!a) return { x: b.x, y: b.y };
    // Interpolate the SHORT way across the torus seam: an entity that wrapped
    // from one edge to the other between snapshots must slide across the seam,
    // not the whole arena.
    const nb = nearestCopy(b, a);
    return wrapPos({ x: a.x + (nb.x - a.x) * t, y: a.y + (nb.y - a.y) * t });
  }

  private lerpTerrain(from: Snapshot | null, carry: Snapshot, t: number): TerrainView[] {
    const prev = from ? indexById(from.terrain) : null;
    return carry.terrain.map((patch) => {
      const old = prev?.get(patch.id);
      const oldContour = old?.contour;
      const contour = patch.contour;
      return {
        ...patch,
        pos: this.lerpVec(old?.pos, patch.pos, t),
        // Vertices are local offsets. Only the shared origin wraps across the seam.
        contour:
          old?.kind === patch.kind && oldContour && contour?.length === oldContour.length
            ? contour.map((point, i) => ({
                x: oldContour[i].x + (point.x - oldContour[i].x) * t,
                y: oldContour[i].y + (point.y - oldContour[i].y) * t,
              }))
            : contour,
      };
    });
  }

  private lerpPlayers(from: Snapshot | null, carry: Snapshot, t: number): PlayerView[] {
    const prev = from ? indexById(from.players) : null;
    return carry.players.map((p) => ({
      ...p,
      pos: this.lerpVec(prev?.get(p.id)?.pos, p.pos, t),
      palmSweep: prev ? this.lerpPalmSweep(prev.get(p.id)?.palmSweep, p.palmSweep, t) : p.palmSweep,
      ...(p.spiritCompanion
        ? {
            spiritCompanion: {
              ...p.spiritCompanion,
              ...(p.spiritCompanion.flankers
                ? {
                    flankers: p.spiritCompanion.flankers.map((wolf, i) => ({
                      ...wolf,
                      pos: this.lerpVec(
                        prev?.get(p.id)?.spiritCompanion?.flankers?.[i]?.pos,
                        wolf.pos,
                        t,
                      ),
                    })),
                  }
                : {}),
              pos: this.lerpVec(prev?.get(p.id)?.spiritCompanion?.pos, p.spiritCompanion.pos, t),
            },
          }
        : {}),
    }));
  }

  private lerpPalmSweep(
    previous: PlayerView['palmSweep'],
    current: PlayerView['palmSweep'],
    t: number,
  ): PlayerView['palmSweep'] {
    if (!previous?.active || !current?.active) return previous;
    const before = previous.progress ?? 0;
    const after = current.progress ?? 0;
    if (previous.slot !== current.slot || before > after) return previous;
    const progress = before * (1 - t) + after * t;
    const beat =
      previous.hand === current.hand
        ? (previous.beatProgress ?? 0) * (1 - t) + (current.beatProgress ?? 0) * t
        : previous.beatProgress;
    return {
      ...current,
      progress,
      distance: previous.distance * (1 - t) + current.distance * t,
      hand: previous.hand,
      beatProgress: beat,
    };
  }

  private lerpBosses(
    from: Snapshot | null,
    carry: Snapshot,
    t: number,
    players: PlayerView[],
  ): BossView[] {
    const prev = from ? indexById(from.bosses) : null;
    return carry.bosses.map((b) => {
      const pos = this.lerpVec(prev?.get(b.id)?.pos, b.pos, t);
      const delta = sub(pos, b.pos);
      const anchor = (shape: Telegraph): Telegraph => ({
        ...shape,
        origin: wrapPos({ x: shape.origin.x + delta.x, y: shape.origin.y + delta.y }),
        target:
          shape.anchor === 'self' || shape.anchor === 'path'
            ? wrapPos({ x: shape.target.x + delta.x, y: shape.target.y + delta.y })
            : shape.anchor === 'tracking'
              ? {
                  ...(players.find((p) => p.id === shape.targetId && p.state === 'alive')?.pos ??
                    shape.target),
                }
              : { ...shape.target },
      });
      return {
        ...b,
        pos,
        telegraph: b.telegraph ? anchor(b.telegraph) : null,
        ...(b.revealed?.shape
          ? { revealed: { ...b.revealed, shape: anchor(b.revealed.shape) } }
          : {}),
        ...(b.forethought?.preview?.shape
          ? {
              forethought: {
                ...b.forethought,
                preview: { ...b.forethought.preview, shape: anchor(b.forethought.preview.shape) },
              },
            }
          : {}),
      };
    });
  }

  private lerpAdds(from: Snapshot | null, carry: Snapshot, t: number): AddView[] {
    const prev = from ? indexById(from.adds) : null;
    return carry.adds.map((a) => {
      const old = prev?.get(a.id);
      const last = old?.skeletonMotion;
      const motion = a.skeletonMotion;
      return {
        ...a,
        pos: this.lerpVec(old?.pos, a.pos, t),
        skeletonMotion:
          (a.appearance === 'hatchling' || a.echoOf != null) && motion && last
            ? {
                ...motion,
                facing: last.facing + angleDelta(motion.facing, last.facing) * t,
                distance: last.distance + (motion.distance - last.distance) * t,
              }
            : motion,
      };
    });
  }

  private lerpProjectiles(from: Snapshot | null, carry: Snapshot, t: number): ProjectileView[] {
    const prev = from ? indexById(from.projectiles) : null;
    return carry.projectiles.map((pr) => ({
      ...pr,
      pos: this.lerpVec(prev?.get(pr.id)?.pos, pr.pos, t),
    }));
  }

  /** Emit each snapshot's events exactly once across the whole buffer. */
  private collectEvents(carryTick: number): GameEvent[] {
    const events: GameEvent[] = [];
    let newest = this.lastEmittedTick;
    for (const b of this.buffer) {
      if (b.snap.tick > this.lastEmittedTick) {
        for (const e of b.snap.events) {
          if (e.t === 'skillArea' && e.area.arenaMark)
            this.arenaImpacts.push({ tick: b.snap.tick, event: e });
          else events.push(e);
        }
        if (b.snap.tick > newest) newest = b.snap.tick;
      }
    }
    this.lastEmittedTick = newest;
    this.arenaImpacts = this.arenaImpacts.filter(({ tick, event }) => {
      if (tick > carryTick) return true;
      events.push(event);
      return false;
    });
    return events;
  }
}

/** Build an id->entity lookup for a list of entities that carry an `id`. */
function indexById<E extends { id: EntityId }>(list: E[]): Map<EntityId, E> {
  const m = new Map<EntityId, E>();
  for (const e of list) m.set(e.id, e);
  return m;
}
