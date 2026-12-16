/**
 * Warband — the walkable MUSTER HALL. A small local scene (the engine `World` in
 * `war` mode: heroes only, no combat) layered behind the lobby panel: step onto
 * the muster rune to ready up, and — if you host — onto the war-horn to start the
 * fight. Mirrors WarScene: it wraps a World, steps it, and projects the hall's
 * stations into the RenderState. No networking of its own — readiness relays
 * through setReady and the start through startFight, exactly as the panel buttons
 * do. A station stays "armed" after firing until the hero steps off it, so simply
 * standing on the rune can't flip-flop readiness.
 */
import { World } from '../../engine/world/world';
import { SIM_DT, CLASS_COLORS, MUSTER_DEPARTURE_MS } from '../../engine/core/constants';
import { getClass } from '../../engine/content/classes';
import { dist } from '../../engine/core/torus';
import type {
  ClassId,
  GameEvent,
  InputCommand,
  RenderState,
  StationKind,
  StationView,
  Vec2,
} from '../../engine/core/types';

import { MUSTER_RECRUITS } from './musterLayout';

const LOCAL_PEER = 'local:muster';

/** Seconds to dwell on the rune (ready) / war-horn (start) before it fires. */
export const MUSTER_DWELL_S = 0.4;
export const START_DWELL_S = 0.7;
/** Dwell to add a bot from a class effigy (item 1) — a quick, repeatable tap. */
export const ADDBOT_DWELL_S = 0.4;
/** Dwell to remove a bot from its band marker — a touch longer than adding, so
 *  walking through the band area doesn't cull a bot by accident. */
export const REMOVEBOT_DWELL_S = 0.5;

const BOT_EFFIGY_RADIUS = 28;
const BOT_EFFIGY_TRIGGER = 46;

// "Your band" removal markers (host only): one per added bot, in a centred row in
// the open band just ABOVE the spawn — its own area, clear of the top add-bot row,
// the right rune/war-horn column, and the left-docked lobby panel.
//
// Keep the band and recruit stations within half a tile of each other so the
// camera can show them together using their nearest wrapped copies.
//
//
// CASCADE SAFETY: spacing 200 ≫ 2·trigger. A re-centre when one bot leaves shifts each
// survivor by exactly spacing/2 = 100u; the hero may dwell up to a trigger radius (46u)
// off a marker's centre, so the worst-case closest approach of a survivor to the
// standing hero is 100 − 46 = 54u > 46u trigger — a survivor can never slide into the
// hero's trigger, so removing one bot can't cascade into removing another. (Do NOT
// shrink the spacing below ~185 without re-checking this.) A same-frame drop of two
// bots — only reachable by racing a DOM removal against a walkable one — is caught
// separately by the re-lay arming guard in setBots.
const REMOVE_ROW_Y = 700;
const REMOVE_ROW_CX = 800;
const REMOVE_ROW_SPACING = 200;
const REMOVE_BOT_RADIUS = 28;
const REMOVE_BOT_TRIGGER = 46;
/** Station-id base for removal markers — clear of the rune/horn (1,2), the add-bot
 *  effigies (100+) and the world entity ids. */
const REMOVE_BOT_ID_BASE = 200;

const ZERO_INPUT: InputCommand = {
  seq: 0,
  move: { x: 0, y: 0 },
  aim: { x: 0, y: -1 },
  buttons: { basic: false, a1: false, a2: false, a3: false, revive: false },
};

// Placed right-of-centre so the left-docked lobby panel never covers them.
const RUNE_POS: Vec2 = { x: 1140, y: 636 };
const HORN_POS: Vec2 = { x: 1220, y: 474 };
const PORTAL_RADIUS = 46;
const PORTAL_TRIGGER = 88;

export interface MusterTrigger {
  kind: StationKind;
  /** For an 'addbot' effigy: the ClassId of the bot to add (item 1). */
  refId?: string;
}

interface MusterStation {
  id: number;
  kind: StationKind;
  pos: Vec2;
  radius: number;
  triggerRadius: number;
  label: string;
  color: number;
  dwell: number;
  /** Selection payload — the ClassId for an 'addbot' effigy (item 1). */
  refId?: string;
  actor?: StationView['actor'];
}

export class MusterScene {
  private world: World;
  private lastMs = 0;
  private acc = 0;
  private input: InputCommand = ZERO_INPUT;
  private pendingEvents: GameEvent[] = [];

  private readonly name: string;
  private readonly isHost: boolean;
  private classId: ClassId;
  private ready = false;
  private canStart = false;
  /** item 1: the warband is full — the add-bot effigies grey out. */
  private partyFull = false;
  /** Signature of the last bot list projected into removal markers, so setBots only
   *  rebuilds the markers when the band actually changes (keeps ids/dwell stable). */
  private lastBotsKey = '';

  private readonly stations: MusterStation[] = [];
  private dwellId: number | null = null;
  private dwellS = 0;
  /** A station that just fired; skipped until the hero steps off it. */
  private armedId: number | null = null;
  private pendingTriggers: MusterTrigger[] = [];

  constructor(name: string, classId: ClassId, isHost: boolean) {
    this.name = name;
    this.isHost = isHost;
    this.classId = classId;
    this.world = this.build(null);
    this.stations.push({
      id: 1,
      kind: 'muster',
      pos: { ...RUNE_POS },
      radius: PORTAL_RADIUS,
      triggerRadius: PORTAL_TRIGGER,
      label: 'GATHER HERE — READY UP',
      color: 0x5bbf7a,
      dwell: MUSTER_DWELL_S,
    });
    this.stations.push({
      id: 3,
      kind: 'campExit',
      pos: { x: 505, y: 780 },
      radius: 32,
      triggerRadius: 58,
      label: 'RETURN TO CAMP',
      color: 0xe6b77a,
      dwell: 0.85,
    });
    if (isHost) {
      this.stations.push({
        id: 2,
        kind: 'start',
        pos: { ...HORN_POS },
        radius: PORTAL_RADIUS,
        triggerRadius: PORTAL_TRIGGER,
        label: 'DEPARTURE GATE',
        color: 0xf2c14e,
        dwell: START_DWELL_S,
      });
      this.layoutBotEffigies();
    }
  }

  /** Walk-up recruit stations distributed around the hall's facilities. */
  private layoutBotEffigies(): void {
    MUSTER_RECRUITS.forEach(({ classId: id, pos, activity, facing }, i) => {
      this.stations.push({
        id: 100 + i, // clear of the rune/horn (1,2) and world entity ids
        kind: 'addbot',
        pos,
        refId: id,
        actor: { classId: id, activity, facing },
        radius: BOT_EFFIGY_RADIUS,
        triggerRadius: BOT_EFFIGY_TRIGGER,
        label: `+ ${getClass(id).name}`,
        color: CLASS_COLORS[id] ?? 0xffffff,
        dwell: ADDBOT_DWELL_S,
      });
    });
  }

  private build(keepPos: Vec2 | null): World {
    const w = new World({
      monsterId: 'dummy',
      seed: (Math.random() * 2 ** 31) | 0,
      players: [{ peerId: LOCAL_PEER, name: this.name || 'Hero', classId: this.classId }],
      scene: 'war',
    });
    if (keepPos && w.players[0]) w.players[0].pos = keepPos;
    return w;
  }

  get localPlayerId(): number | null {
    return this.world.playerIdByPeer(LOCAL_PEER);
  }

  /** Swap the hero's class in place (rebuilds the world, keeps the position). */
  setClass(classId: ClassId): void {
    if (classId === this.classId) return;
    this.classId = classId;
    const prev = this.world.players[0];
    this.world = this.build(prev ? { x: prev.pos.x, y: prev.pos.y } : null);
  }

  setInput(cmd: InputCommand): void {
    this.input = cmd;
  }

  /** Mirror the store's readiness so the rune stays lit while ready. */
  setReady(on: boolean): void {
    this.ready = on;
  }

  /** Mirror whether the host may start (the war-horn greys out until then). */
  setCanStart(on: boolean): void {
    this.canStart = on;
  }

  /** item 1: mirror whether the warband is full (add-bot effigies grey out). */
  setPartyFull(on: boolean): void {
    this.partyFull = on;
  }

  /**
   * Project the live bot roster (host only) into a data-driven row of "your band"
   * removal markers — one per bot, labelled by class. Walking onto a marker removes
   * THAT bot (via the removebot trigger). Fed every frame from MusterHall; a cheap
   * signature guards against rebuilding (and resetting the in-progress dwell) when
   * the band is unchanged. Non-host callers add nothing (only the host adds/removes).
   */
  setBots(bots: readonly { peerId: string; classId: ClassId }[], departing = false): void {
    if (!this.isHost && !departing) bots = [];
    const key = bots.map((b) => `${b.peerId}:${b.classId}`).join(',');
    if (key === this.lastBotsKey) return;
    this.lastBotsKey = key;
    // Drop the old markers, then lay one per current bot, centred so a removal
    // re-centres the rest without sliding any marker onto the standing hero.
    for (let i = this.stations.length - 1; i >= 0; i--) {
      if (this.stations[i].kind === 'removebot') this.stations.splice(i, 1);
    }
    const n = bots.length;
    bots.forEach((b, i) => {
      const x = REMOVE_ROW_CX + (i - (n - 1) / 2) * REMOVE_ROW_SPACING;
      this.stations.push({
        id: REMOVE_BOT_ID_BASE + i,
        kind: 'removebot',
        pos: { x, y: REMOVE_ROW_Y },
        refId: b.peerId,
        actor: { classId: b.classId, activity: 'prepare', facing: Math.PI / 2 },
        radius: REMOVE_BOT_RADIUS,
        triggerRadius: REMOVE_BOT_TRIGGER,
        label: `✕ ${getClass(b.classId).name}`,
        color: CLASS_COLORS[b.classId] ?? 0xffffff,
        dwell: REMOVEBOT_DWELL_S,
      });
    });
    // If this re-lay drops a marker onto the exact spot where the hero is already
    // standing, arm it so it can't auto-commit until the hero steps off and walks
    // back on. A single add/remove re-centres survivors ≥54u clear of the standing
    // hero (see CASCADE SAFETY above), so this only bites when the roster jumps by
    // more than one between frames — e.g. a DOM removal racing a walkable one — which
    // could otherwise centre a survivor under the hero and cull it after the dwell.
    const hp = this.heroPos();
    if (hp) {
      const under = this.stations.find(
        (s) => s.kind === 'removebot' && dist(hp, s.pos) <= s.triggerRadius,
      );
      if (under) this.armedId = under.id;
    }
  }

  private departureAt: number | undefined;
  private departureFrom: Vec2 | undefined;

  frame(
    nowMs: number,
    frozen = false,
    departing = false,
    guests: readonly { classId: ClassId }[] = [],
  ): RenderState {
    if (this.lastMs === 0) this.lastMs = nowMs;
    const dt = Math.min((nowMs - this.lastMs) / 1000, 0.25);
    this.acc += dt;
    this.lastMs = nowMs;
    const inputs = new Map([[LOCAL_PEER, this.input]]);
    while (this.acc >= SIM_DT) {
      this.world.step(SIM_DT, inputs);
      this.pendingEvents.push(...this.world.events);
      this.acc -= SIM_DT;
    }
    this.updateDwell(frozen ? 0 : Math.max(0, dt));
    const state = this.world.toRenderState(this.localPlayerId);
    state.events = this.pendingEvents;
    this.pendingEvents = [];
    state.stations = this.stations.map((s) => this.stationView(s));
    if (departing) {
      this.departureAt ??= nowMs;
      const hero = state.players[0];
      this.departureFrom ??= hero.pos;
      const elapsed = nowMs - this.departureAt;
      const gate = { x: HORN_POS.x, y: HORN_POS.y - 18 };
      state.transitionShade = Math.max(
        0,
        Math.min(1, (elapsed - (MUSTER_DEPARTURE_MS - 350)) / 230),
      );
      if (!this.isHost) {
        state.stations.push({
          id: 2,
          kind: 'start',
          pos: HORN_POS,
          radius: PORTAL_RADIUS,
          triggerRadius: PORTAL_TRIGGER,
          label: 'DEPARTURE GATE',
          color: 0xf2c14e,
          portal: true,
          active: true,
        });
      }
      const march = (from: Vec2, index: number) => {
        const queue = { x: gate.x, y: gate.y + 100 + 39 * index };
        const approach = Math.min(1, elapsed / 1050);
        const t = approach * approach * (3 - 2 * approach);
        const through = Math.max(0, elapsed - 1050);
        const y = queue.y - Math.min(queue.y - gate.y, through * 0.174);
        const fade = Math.min(1, Math.max(0, (gate.y + 41 - y) / 41));
        const heading =
          approach < 1 ? Math.atan2(queue.y - from.y, queue.x - from.x) : -Math.PI / 2;
        return {
          pos: { x: from.x + (queue.x - from.x) * t, y: from.y + (y - from.y) * t },
          aim: { x: Math.cos(heading), y: Math.sin(heading) },
          departureAlpha: 1 - fade,
        };
      };
      Object.assign(hero, march(this.departureFrom, 0));
      guests.forEach(({ classId }, index) => {
        state.stations!.push({
          id: 900 + index,
          kind: 'removebot',
          pos: { x: RUNE_POS.x + 62 * (index - 1), y: RUNE_POS.y + 64 },
          radius: 24,
          triggerRadius: 0,
          actor: { classId, facing: 0, activity: 'depart' },
        });
      });
      let follower = 0;
      for (const station of state.stations) {
        if (station.kind !== 'removebot' || !station.actor) continue;
        const step = march(station.pos, ++follower);
        station.pos = step.pos;
        station.actor = {
          ...station.actor,
          activity: 'depart',
          departureAlpha: step.departureAlpha,
          facing: Math.atan2(step.aim.y, step.aim.x),
        };
        station.label = '';
      }
    } else {
      this.departureAt = undefined;
      this.departureFrom = undefined;
    }
    return state;
  }

  takeTriggers(): MusterTrigger[] {
    if (this.pendingTriggers.length === 0) return [];
    const out = this.pendingTriggers;
    this.pendingTriggers = [];
    return out;
  }

  private heroPos(): Vec2 | null {
    const p = this.world.players[0];
    return p ? p.pos : null;
  }

  /** Clear the armed latch once the hero has stepped fully off it. Runs every
   * frame (even while moving) so looping off-and-back re-arms the rune. */
  private clearArmedLatch(): void {
    if (this.armedId == null) return;
    const hp = this.heroPos();
    if (!hp) return;
    const armed = this.stations.find((s) => s.id === this.armedId);
    if (!armed || dist(hp, armed.pos) > armed.triggerRadius) this.armedId = null;
  }

  /** The station the hero is committing to (nearest within trigger), or null. */
  private stationUnder(): MusterStation | null {
    const hp = this.heroPos();
    if (!hp) return null;
    let best: MusterStation | null = null;
    let bestFrac = 1;
    for (const s of this.stations) {
      if (s.id === this.armedId) continue;
      if (s.kind === 'removebot' && !this.isHost) continue;
      if (s.kind === 'start' && !this.canStart) continue; // war-horn sealed until ready
      if (s.kind === 'addbot' && this.partyFull) continue; // item 1: no room for more bots
      const d = dist(hp, s.pos);
      if (d > s.triggerRadius) continue;
      const frac = d / s.triggerRadius;
      if (frac <= bestFrac) {
        bestFrac = frac;
        best = s;
      }
    }
    return best;
  }

  private updateDwell(dt: number): void {
    this.clearArmedLatch(); // re-arm even while traversing off the rune/horn
    const moving = Math.hypot(this.input.move.x, this.input.move.y) > 0.35;
    const target = moving ? null : this.stationUnder();
    if (!target) {
      this.dwellId = null;
      this.dwellS = 0;
      return;
    }
    if (this.dwellId !== target.id) {
      this.dwellId = target.id;
      this.dwellS = 0;
    }
    this.dwellS += dt;
    if (this.dwellS >= target.dwell) {
      this.dwellId = null;
      this.dwellS = 0;
      this.armedId = target.id; // don't re-fire until the hero steps off
      this.pendingTriggers.push({ kind: target.kind, refId: target.refId });
    }
  }

  private stationView(s: MusterStation): StationView {
    const hp = this.heroPos();
    const near = hp != null && dist(hp, s.pos) <= s.triggerRadius;
    const channel = this.dwellId === s.id ? Math.min(1, this.dwellS / s.dwell) : 0;
    const selected = s.kind === 'muster' ? this.ready : false;
    const disabled =
      (s.kind === 'start' && !this.canStart) || (s.kind === 'addbot' && this.partyFull);
    let label = s.label;
    if (s.kind === 'muster') label = this.ready ? 'READY ✓ — STAND DOWN' : 'GATHER HERE — READY UP';
    else if (s.kind === 'start') label = disabled ? 'WAITING FOR THE BAND' : 'DEPARTURE GATE';
    else if (s.kind === 'removebot' && !this.isHost) label = s.label.replace('✕ ', '');
    else if (s.kind === 'addbot') label = disabled ? 'BAND FULL' : s.label;
    return {
      id: s.id,
      kind: s.kind,
      pos: { ...s.pos },
      radius: s.radius,
      triggerRadius: s.triggerRadius,
      refId: s.refId,
      actor: s.actor,
      label,
      color: s.color,
      // The rune / war-horn are walk-INTO portals; the bot effigies + removal
      // markers are pedestals.
      portal: s.kind === 'muster' || s.kind === 'start',
      selected,
      disabled,
      active: near && !disabled,
      channel,
    };
  }
}
