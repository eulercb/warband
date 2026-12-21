import { hasBodyFrost, projectHeldPose, type BodyProjection } from '../pipeline/frozenPose';
import { ADD_RADIUS, DRAGON_COLLAPSE_S, SWARM_EMERGENCE_TIME } from '../../engine/core/constants';
import { whisperAfterimage } from '../pipeline/whisperVisuals';
import { drawCompanion } from '../pipeline/companionVisuals';
import { nearestWhisperTarget } from '../../engine/core/whisperTarget';
import { sub, wrapPos } from '../../engine/core/torus';
import { drawMoonBear } from '../pipeline/moonFormVisuals';
import {
  advanceAnimalMotion,
  type AnimalMotion,
  type AnimalStrike,
} from '../pipeline/animalMotion';
import { celebrationPose } from './celebration';
import { isBladeArea } from '../overlays/meleeVisual';
/**
 * Warband — retained rig layer.
 *
 * The third body-rendering path (alongside immediate geometry and the sprite
 * layer). Owns a `Container` of `CreatureRig`s keyed by `EntityId` and reconciles
 * it against `RenderState` each frame — create on appear, drive on persist, remove
 * on vanish — exactly like `SpriteLayer`. z-index reuses the same category bias +
 * screen-y so rigs interleave correctly with sprites, geometry and projectiles.
 * The rig replaces only the BODY; bars / rings / glows stay in the overlay pass.
 */
import { Container, Graphics, Texture } from 'pixi.js';
import type {
  RenderState,
  EntityId,
  GameEvent,
  PlayerView,
  Telegraph,
  Vec2,
} from '../../engine/core/types';
import type { Camera } from '../pipeline/camera';
import type { Fx } from '../overlays/fx';
import { PLAYER_RADIUS, CLASS_COLORS } from '../../engine/core/constants';
import { getMonster } from '../../engine/content/monsters';
import { CreatureRig } from './rig';
import { makeSphereTexture } from './shading';
import type { RigSpec } from './types';
import { addUsesRig, bossUsesRig, playerUsesRig, bossRigSpec, classRigSpec } from './registry';
import { LIGHTING } from '../lighting/presets';
import type { LightManager, Light } from '../lighting/light';

/** z-index category biases (matches `SpriteLayer`); screen-y is added on top. */
const Z_BIAS = { add: 0, boss: 20000, player: 40000 } as const;

interface Node {
  rig: CreatureRig;
  spec: RigSpec;
  baseRadius: number;
  roomBeat?: number;
  rigAttacking?: boolean;
  lastLivingElevation?: number;
  heldPose?: BodyProjection;
  roomEnteredAt?: number;
  ground?: { world: Vec2; screen: Vec2; scale: number };
}

interface Illusion {
  rig: CreatureRig;
  animal: Graphics;
  motion?: AnimalMotion;
  strike?: AnimalStrike;
  swipe?: AnimalStrike;
  spec: RigSpec;
  owner: number;
  pos: Vec2;
  angle: number;
  kind: 'mirror' | 'phase' | 'mantle' | 'quarry';
  echoUntil?: number;
  retiring?: number;
  broken?: boolean;
  breakAngle?: number;
  ground?: Node['ground'];
}

function castPoseSlot(slot: PlayerView['castSlot']) {
  return slot === 'sub1' || slot === 'sub2' ? 'a1' : slot;
}

function driveCast(rig: CreatureRig | undefined, e: Extract<GameEvent, { t: 'cast' }>) {
  if (!rig) return;
  if (
    e.visualStyle === 'barbarianWhirlwind' ||
    e.visualStyle === 'barbarianLeap' ||
    e.visualStyle === 'berserkerChain'
  )
    return;
  if (
    e.visualStyle === 'monkStrike' ||
    e.visualStyle === 'monkWind' ||
    e.visualStyle === 'monkBurst' ||
    e.visualStyle === 'wavePalm' ||
    e.visualStyle === 'wholeness' ||
    e.visualStyle === 'shadowStep' ||
    e.visualStyle === 'shadowStrike' ||
    e.visualStyle === 'rogueBackstab' ||
    e.visualStyle === 'rogueAssassinate' ||
    e.visualStyle === 'rogueDeathStrike' ||
    e.visualStyle === 'rogueMirrorCut'
  )
    return;
  if (e.visualStyle === 'barbarianRage' || e.visualStyle === 'berserkerFrenzy')
    rig.triggerBarbarianRelease('rage');
  else if (
    e.visualStyle === 'totemBear' ||
    e.visualStyle === 'totemWolf' ||
    e.visualStyle === 'totemMend' ||
    e.visualStyle === 'totemEarth'
  )
    rig.triggerBarbarianRelease(e.visualStyle);
  else if (e.visualStyle === 'fireball' || e.visualStyle === 'frostNova')
    rig.triggerElemental(e.visualStyle);
  else if (e.rangedRelease === 'arrowRain') rig.triggerAttack('a2');
  else if (
    e.visualStyle === 'chaosLance' ||
    e.visualStyle === 'shadowDart' ||
    e.visualStyle === 'shadowCloud'
  )
    rig.triggerAttack(e.slot);
  else if (e.visualStyle === 'quarryArrow' || e.visualStyle === 'hunterVolley')
    rig.triggerAttack('a1');
  else if (e.visualStyle) rig.triggerMageGesture(e.visualStyle);
  else if (e.druidGesture) rig.triggerDruidGesture(e.druidGesture);
  else rig.triggerAttack(e.rangedRelease ? e.slot : undefined, e.rangedRelease === 'arcaneBarrage');
}

export class RigLayer {
  freeHandScreen(id: EntityId): Vec2 | undefined {
    return this.nodes.get(id)?.rig.freeHandScreen();
  }

  dragonMouthScreen(id: EntityId): Vec2 | undefined {
    const node = this.nodes.get(id);
    return node?.heldPose ? undefined : node?.rig.dragonMouthScreen();
  }

  bossElevation(id: EntityId): number {
    return this.nodes.get(id)?.lastLivingElevation ?? 0;
  }

  frostBody(id: EntityId) {
    return this.nodes.get(id)?.rig.bodyView;
  }

  readonly container = new Container();
  private readonly illusions = new Map<string, Illusion>();
  private illusionEvents: GameEvent[] = [];
  private nextIllusion = -1;
  private readonly nodes = new Map<EntityId, Node>();
  private readonly seen = new Set<EntityId>();
  private readonly sphereTex: Texture;

  /** Whether dynamic lighting is live (a manager was supplied + the flag is on). */
  private readonly lit: boolean;
  /** Persistent per-boss "core" glow lights (§7.2), keyed by boss id. */
  private readonly bossGlows = new Map<EntityId, Light>();

  constructor(
    private readonly fx: Fx,
    private readonly lights: LightManager | null = null,
  ) {
    this.container.sortableChildren = true;
    this.sphereTex = makeSphereTexture();
    this.lit = lights != null && LIGHTING.enabled;
  }

  /** ms timestamp the current victory celebration started at, or null. */
  private readonly dragonDeaths = new Map<EntityId, number>();
  private victoryAtMs: number | null = null;

  /** Trigger a weapon/attack swing on the caster's rig for each cast event;
   * a `victory` event starts the whole band's procedural victory dance. */
  ingestEvents(events: GameEvent[]): void {
    this.illusionEvents = events;
    for (const e of events) {
      if (e.t === 'fightStart') {
        this.victoryAtMs = null;
        this.dragonDeaths.clear();
      }
      if (e.t === 'victory') {
        this.victoryAtMs = performance.now() + (e.delay ?? 0) * 1000;
      }
      // Hit-flash light (§7.1): a brief bright pop at each impact. The single
      // largest perceived-quality jump — every hit briefly lights its surroundings.
      // item 77: dropped from intensity 3 to 1.6 — in a 4-member fight hits land
      // near-continuously, and at 3 they compounded (with the core glow + flash
      // tint) past what the shader's soft-clip can hold, flattening bodies to white
      // discs. 1.6 still reads as a clear pop without erasing the silhouette.
      if (e.t === 'hit' && this.lit) {
        this.lights!.add({
          x: e.pos.x,
          y: e.pos.y,
          z: 30,
          radius: 110,
          r: 1,
          g: 1,
          b: 1,
          intensity: 1.6,
          ttl: 0.06,
        });
      }
      if (e.t === 'skillArea' && e.area.style === 'lightning') {
        this.nodes.get(e.sourceId)?.rig.triggerLightning(e.area.angle);
        for (const hit of e.area.contacts ?? []) {
          this.nodes.get(hit.id)?.rig.triggerLightningRecoil(e.area.angle);
        }
      }
      if (e.t === 'skillArea' && !e.area.travellingBarrage && isBladeArea(e.area.style))
        this.nodes
          .get(e.sourceId)
          ?.rig.triggerBlade(
            e.area.style,
            e.area.angle,
            e.area.halfAngle,
            e.area.daggerHand,
            e.area.daggerDuration,
          );
      if (e.t === 'skillArea') {
        if (!e.area.remoteRelease) {
          const rig = this.nodes.get(e.sourceId)?.rig;
          if (e.area.style === 'monkStrike' || e.area.style === 'paralyzingBlow')
            rig?.triggerMonkRelease('strike', e.area.angle);
          if (e.area.style === 'monkBurst' || e.area.style === 'deathTouch')
            rig?.triggerMonkRelease('burst', e.area.angle);
          if (e.area.style === 'monkWindLand') rig?.triggerMonkRelease('land', e.area.angle);
          if (e.area.style === 'wavePalm' || e.area.style === 'returningTide')
            rig?.triggerMonkRelease(e.area.style === 'wavePalm' ? 'wave' : 'tide', e.area.angle);
          if (e.area.style === 'shadowStrike' || e.area.style === 'unerringAmbush')
            rig?.triggerMonkRelease('shadow', e.area.angle);
          if (e.area.style === 'wholeness') rig?.triggerMonkRelease('center', e.area.angle);
          if (
            e.area.style === 'rogueBackstab' ||
            e.area.style === 'rogueAssassinate' ||
            e.area.style === 'rogueDeathStrike' ||
            e.area.style === 'rogueMirrorCut' ||
            e.area.style === 'rogueEchoingCut'
          )
            rig?.triggerRogueStrike(e.area.style, e.area.angle);
        }
        if (e.area.style === 'berserkerChain' || e.area.style === 'bindingChain')
          this.nodes.get(e.sourceId)?.rig.triggerBarbarianRelease('chain', e.area.angle);
        if (
          e.area.style === 'barbarianLeap' ||
          e.area.style === 'thunderousLeap' ||
          e.area.style === 'berserkerSlam' ||
          e.area.style === 'lingeringFault'
        )
          this.nodes
            .get(e.sourceId)
            ?.rig.triggerBarbarianRelease(e.area.remoteRelease ? 'rage' : 'land', e.area.angle);
        if (e.area.style === 'barbarianWhirlwind' || e.area.style === 'cyclonicFury')
          this.nodes
            .get(e.sourceId)
            ?.rig.triggerBarbarianRelease(
              e.area.remoteRelease ? 'rage' : 'whirlwind',
              e.area.angle,
            );
      }
      if (e.t === 'blink') this.nodes.get(e.id)?.rig.triggerBlink(e.presentation === 'mage');
      if (e.t === 'support' && e.defenseContact)
        this.nodes.get(e.targetId)?.rig.recoilDefense(e.defenseContact);
      if (e.t !== 'cast') continue;
      if (!e.echoOrigin) driveCast(this.nodes.get(e.sourceId)?.rig, e);
    }
  }

  celebrationTime(nowMs: number): number | undefined {
    return this.victoryAtMs == null || nowMs < this.victoryAtMs
      ? undefined
      : (nowMs - this.victoryAtMs) / 1000;
  }

  private holdFrozenRig(
    node: Node,
    frozen: boolean,
    screen: Vec2,
    scale: number,
    zBias: number,
  ): boolean {
    if (!frozen) {
      node.heldPose = undefined;
      return false;
    }
    if (!node.ground) return false;
    const view = node.rig.view;
    node.heldPose ??= {
      ground: node.ground.screen,
      position: { x: view.x, y: view.y },
      scale: { x: view.scale.x, y: view.scale.y },
      zoom: node.ground.scale,
    };
    const projected = projectHeldPose(node.heldPose, screen, scale);
    view.position.set(projected.position.x, projected.position.y);
    view.scale.set(projected.scale.x, projected.scale.y);
    view.zIndex = zBias + screen.y;
    return true;
  }

  /** Reconcile + drive one frame. Call after `ingestEvents`, before the overlay pass. */
  update(
    state: RenderState,
    camera: Camera,
    nowMs: number,
    dtMs: number,
    wolfForms?: ReadonlySet<EntityId>,
    druidGestures?: ReadonlyMap<
      EntityId,
      { started: number; angle?: number; halfAngle?: number; duration?: number }
    >,
  ): void {
    this.seen.clear();
    const scale = camera.scale;
    const timeSec = nowMs / 1000;

    // Bosses (twin encounters drive one rig per boss). A felled twin stays in
    // the arena as a collapsed corpse (the 'downed' pose) while its partner
    // fights on.
    for (const b of state.bosses) {
      if (!bossUsesRig(b)) continue;
      const spec = bossRigSpec(b.monsterId);
      if (!spec) continue;
      const def = getMonster(b.monsterId);
      const node = this.ensure(b.id, spec, def.radius);
      const scr = camera.worldToScreen(b.pos);
      const dead = b.hp <= 0;
      if (this.holdFrozenRig(node, !dead && b.buffs.some(hasBodyFrost), scr, scale, Z_BIAS.boss)) {
        this.seen.add(b.id);
        continue;
      }
      if (dead && spec.id === 'dragon' && !this.dragonDeaths.has(b.id))
        this.dragonDeaths.set(b.id, nowMs);
      const collapseAt = this.dragonDeaths.get(b.id);
      const collapse =
        collapseAt === undefined
          ? undefined
          : Math.min(1, (nowMs - collapseAt) / (1000 * DRAGON_COLLAPSE_S));
      // item 7 — a FLYING boss (constant flyer OR a live flight buff) lifts off the
      // ground so its airborne state reads at a glance; z-order keeps the ground pos.
      const flying =
        !dead && (def.flying === true || (b.buffs?.some((bf) => bf.kind === 'flight') ?? false));
      const landing = !dead && b.abilityId === 'dragonLanding' && b.action === 'windup';
      const breath = state.dragonWaves?.find(
        (wave) => wave.sourceId === b.id && wave.kind === 'breath',
      );
      const dragonCast =
        !dead && spec.id === 'dragon' && b.abilityId
          ? { id: b.abilityId, progress: b.actionProgress ?? 0, releasing: b.action === 'recover' }
          : undefined;
      const liftOff =
        dragonCast?.id === 'takeFlight'
          ? dragonCast.releasing
            ? 0.36 + 0.64 * (1 - (1 - dragonCast.progress) ** 2)
            : 0.36 * Math.max(0, (dragonCast.progress - 0.68) / 0.32) ** 2
          : undefined;
      const elevation =
        collapse === undefined
          ? landing
            ? 1 - (telegraphProgress(b.telegraph) ?? 0)
            : (liftOff ?? Number(flying))
          : (node.lastLivingElevation ?? 0) * (1 - Math.min(1, collapse / 0.46));
      if (!dead) node.lastLivingElevation = elevation;
      const bodyScr = { x: scr.x, y: scr.y - def.radius * scale * 0.45 * elevation };
      if (node.ground && spec.id === 'dragon') {
        node.rig.reprojectFeet(
          node.ground.screen,
          camera.worldToScreen(node.ground.world),
          scale / node.ground.scale,
        );
      }
      node.ground = { world: { ...b.pos }, screen: scr, scale };
      node.rig.update(bodyScr, b.facing, scale, dtMs, timeSec, {
        dragonGreeting: state.entryGreeting,
        dragonCollapse: collapse,
        dragonCast,
        dragonBreathYaw: breath?.angle,
        dragonBreathCharge: breath
          ? Math.min(1, Math.max(0, (1.13 - breath.progress) * 4))
          : dragonCast?.id === 'fireball' && dragonCast.releasing
            ? Math.max(0, 1 - dragonCast.progress * 1.8)
            : dragonCast && (dragonCast.id === 'fireBreath' || dragonCast.id === 'fireball')
              ? dragonCast.progress
              : undefined,
        dragonPose:
          spec.id === 'dragon'
            ? {
                elevation,
                landing,
                spreading:
                  b.action === 'windup' &&
                  (b.abilityId === 'takeFlight' || b.abilityId === 'wingGust'),
              }
            : undefined,
        color: def.color,
        flash: this.fx.flashAmount(b.id),
        enraged: !dead && b.phase === 'enraged',
        action: dead ? 'idle' : state.entryGreeting ? 'windup' : b.action,
        telegraphT: dead
          ? 0
          : state.entryGreeting && spec.id !== 'dragon'
            ? Math.sin(state.entryGreeting * Math.PI)
            : telegraphProgress(b.telegraph),
        state: dead ? 'downed' : undefined,
      });
      node.rig.view.zIndex = Z_BIAS.boss + scr.y;
      if (this.lit) {
        this.updateBossGlow(
          b.id,
          b.pos,
          def.color,
          dead,
          telegraphProgress(b.telegraph) ?? 0,
          def.radius,
        );
      }
      this.seen.add(b.id);
    }

    for (const add of state.adds) {
      if (!add.echoOf || !addUsesRig(add)) continue;
      const spec = bossRigSpec(add.echoOf);
      if (!spec) continue;
      const node = this.ensure(add.id, spec, ADD_RADIUS * 1.06);
      const scr = camera.worldToScreen(add.pos);
      if (!this.holdFrozenRig(node, add.buffs.some(hasBodyFrost), scr, scale, Z_BIAS.add)) {
        const emerge = 1 - (add.swarmEmergence ?? 0) / SWARM_EMERGENCE_TIME;
        const facing = add.skeletonMotion?.facing ?? Math.PI / 2;
        if (add.skeletonMotion?.swing && !node.rigAttacking) node.rig.triggerAttack();
        node.rigAttacking = (add.skeletonMotion?.swing ?? 0) > 0;
        node.ground = { world: { ...add.pos }, screen: scr, scale };
        node.rig.update(scr, facing, scale * (0.48 + emerge * 0.52), dtMs, timeSec, {
          color: getMonster(add.echoOf).color,
          flash: this.fx.flashAmount(add.id),
          enraged: false,
          action: 'idle',
        });
        node.rig.view.zIndex = Z_BIAS.add + scr.y;
      }
      this.seen.add(add.id);
    }

    const cheer = this.celebrationTime(nowMs);

    // Players.
    for (const p of state.players) {
      if (!playerUsesRig(p)) continue;
      const spec = classRigSpec(p.classId);
      if (!spec) continue;
      const node = this.ensure(p.id, spec, PLAYER_RADIUS);
      const scr = camera.worldToScreen(p.pos);
      if (
        this.holdFrozenRig(
          node,
          p.state === 'alive' && p.buffs.some(hasBodyFrost),
          scr,
          scale,
          Z_BIAS.player,
        )
      ) {
        this.seen.add(p.id);
        continue;
      }
      if (node.ground) {
        node.rig.reprojectFeet(
          node.ground.screen,
          camera.worldToScreen(node.ground.world),
          scale / node.ground.scale,
        );
      }
      node.ground = { world: { ...p.pos }, screen: scr, scale };
      // item 7 — a flying hero (Dragon Wings & co.) lifts off the ground too.
      const flying = p.state === 'alive' && (p.buffs?.some((bf) => bf.kind === 'flight') ?? false);
      const bodyScr = flying ? { x: scr.x, y: scr.y - PLAYER_RADIUS * scale * 0.45 } : scr;
      const pose =
        cheer != null && p.state === 'alive' ? celebrationPose(p.classId, cheer) : undefined;
      const sweep = druidGestures?.get(p.id);
      const maulProgress = sweep?.duration
        ? Math.min(1, (nowMs - sweep.started) / sweep.duration)
        : undefined;
      const facing =
        maulProgress !== undefined && sweep?.angle !== undefined
          ? sweep.angle + (sweep.halfAngle ?? Math.PI) * (2 * maulProgress - 1)
          : Math.atan2(p.aim.y, p.aim.x) + (pose?.turn ?? 0);
      node.rig.view.visible = !wolfForms?.has(p.id);
      node.rig.view.alpha =
        (p.departureAlpha ?? 1) *
        (p.buffs.some(
          (b) => (b.visual === 'phaseShift' || b.visual === 'infernalPhase') && b.remaining > 0,
        )
          ? 0.48
          : 1);
      node.rig.presentWeaponWindup(cheer == null ? p.weaponWindup : undefined, dtMs / 1000);
      node.rig.update(bodyScr, facing, scale, dtMs, timeSec, {
        celestialWings:
          flying && p.buffs.some((b) => b.visual === 'celestialWings' && b.remaining > 0),
        rallyWings: flying && p.buffs.some((b) => b.visual === 'rallyFlight' && b.remaining > 0),
        dragonWings: flying && p.buffs.some((b) => b.visual === 'dragonWings' && b.remaining > 0),
        scaleArmor:
          (p.buffs.find((b) => b.visual === 'scaleArmor' && b.remaining > 0)?.mult ?? 0) /
          (0.5 * p.maxHp),
        color: CLASS_COLORS[p.classId] ?? 0xffffff,
        flash: Math.max(
          this.fx.flashAmount(p.id),
          state.campSelection && p.id === state.localPlayerId
            ? Math.max(0, 0.65 - state.campSelection.age * 1.5)
            : 0,
        ),
        enraged: false,
        state: p.state,
        knightWall: p.buffs.some((b) => b.visual === 'knightWall' && b.remaining > 0 && b.mult > 0),
        guarding: p.buffs.some((b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0),
        magicGuard: p.buffs.some(
          (b) => b.visual === 'crossingWard' && b.remaining > 0 && b.mult > 0,
        ),
        parrying: p.buffs.some((b) => b.kind === 'parryReady' && b.remaining > 0),
        armedStrike: p.buffs.some(
          (b) =>
            b.remaining > 0 &&
            (b.kind === 'counter' ||
              b.kind === 'covenantCounter' ||
              b.kind === 'auraStrike' ||
              b.kind === 'oathStrike' ||
              b.kind === 'rescueStrike' ||
              b.kind === 'precision' ||
              b.kind === 'radiantCharge' ||
              b.kind === 'evocation' ||
              b.kind === 'rampage'),
        ),
        rogueSpellblade: p.buffs.some((b) => b.kind === 'spellblade' && b.remaining > 0),
        rogueVenom: p.buffs.some((b) => b.kind === 'venomReady' && b.remaining > 0),
        // A charged cast drives the cast pose. Sub slots have no dedicated pose, so they
        // fall back to the a1 cast pose; the cast bar over the head carries the progress.
        castSlot: state.entryReady ? 'a1' : p.echoWindup ? undefined : castPoseSlot(p.castSlot),
        castT: state.entryReady
          ? 0.55 * Math.sin(state.entryReady * Math.PI)
          : p.echoWindup
            ? undefined
            : castProgress(p),
        sculpting: p.sculpting,
        drawingProjectile: p.drawingProjectile,
        drawProjectileCount: p.drawProjectileCount,
        mobileRelease: p.mobileRelease,
        rangerRoll: p.rangerRoll,
        druidPounce: p.druidPounce,
        barbarianLeap: p.barbarianLeap,
        monkWind: p.monkWind,
        monkBurstWindup: p.monkBurstWindup?.progress,
        palmSweep: p.palmSweep,
        whirlwindWindup: p.whirlwindWindup?.progress,
        maulProgress,
        aim: p.aim,
        cheer: pose,
      });
      node.rig.view.zIndex = Z_BIAS.player + scr.y;
      this.seen.add(p.id);
    }

    for (const station of state.stations ?? []) {
      if (station.kind !== 'class' && !station.actor) continue;
      const id = station.actor?.classId ?? (station.refId as PlayerView['classId']);
      const spec = classRigSpec(id);
      if (!spec) continue;
      const key = -station.id;
      const node = this.ensure(key, spec, PLAYER_RADIUS);
      const activity = station.actor?.activity;
      const clock = nowMs / 1000 + station.id * 0.81;
      const shift = activity && activity !== 'depart' ? Math.sin(clock * 1.4) : 0;
      const world = { x: station.pos.x + shift * 8, y: station.pos.y };
      const point = camera.worldToScreen(world);
      const angle = (station.actor?.facing ?? Math.PI / 2) + shift * 0.27;
      const beat = Math.floor(clock / 5);
      if (activity && node.roomBeat !== undefined && node.roomBeat !== beat) {
        if (activity === 'sparring') {
          const style = id === 'monk' ? 'monkPalm' : id === 'barbarian' ? 'axeSwing' : 'cleave';
          node.rig.triggerBlade(
            style,
            angle,
            0.65,
            id === 'monk' ? (beat % 2 === 0 ? 0 : 1) : undefined,
            0.55,
          );
        } else if (activity !== 'prepare' && activity !== 'depart') {
          const gesture = {
            ranger: 'mindBlast',
            rogue: 'mindBlast',
            bard: 'bardInspiration',
            paladin: 'lightRadiance',
            cleric: 'clericHeal',
            druid: 'lightRadiance',
            mage: 'mageTransfer',
            sorcerer: 'sorcererMirror',
            warlock: 'darkBlessing',
          } as const;
          if (id in gesture) node.rig.triggerMageGesture(gesture[id as keyof typeof gesture]);
        }
      }
      node.roomBeat = beat;
      node.roomEnteredAt ??= nowMs;
      const cheerAge = ((nowMs - node.roomEnteredAt) / 1000) % 7;
      const cheer =
        activity === 'prepare' && cheerAge < 1.1 ? celebrationPose(id, cheerAge) : undefined;
      if (node.ground)
        node.rig.reprojectFeet(
          node.ground.screen,
          camera.worldToScreen(node.ground.world),
          scale / node.ground.scale,
        );
      node.ground = { world, screen: point, scale };
      node.rig.view.alpha = station.actor?.departureAlpha ?? (station.disabled ? 0.55 : 1);
      node.rig.update(point, angle, scale, dtMs, nowMs / 1000, {
        color: CLASS_COLORS[id],
        flash: station.active ? 0.12 : 0,
        cheer,
        enraged: false,
      });
      node.rig.view.zIndex = Z_BIAS.player + point.y - 0.5;
      this.seen.add(key);
    }
    this.updateIllusions(state, camera, nowMs, dtMs, wolfForms);

    // Remove vanished rigs (death FX is handled by particles / the geometry ghost).
    for (const [id, node] of this.nodes) {
      if (this.seen.has(id)) continue;
      this.container.removeChild(node.rig.view);
      node.rig.destroy();
      this.nodes.delete(id);
      const glow = this.bossGlows.get(id);
      if (glow) {
        this.lights?.remove(glow);
        this.bossGlows.delete(id);
      }
    }
  }

  private updateIllusions(
    state: RenderState,
    camera: Camera,
    now: number,
    dtMs: number,
    wolfForms?: ReadonlySet<EntityId>,
  ) {
    const live = new Set<string>();
    const events = this.illusionEvents;
    this.illusionEvents = [];
    const shatters = new Map<number, Extract<GameEvent, { t: 'mirrorShatter' }>[]>();
    const echoes = new Map<number, Extract<GameEvent, { t: 'support' }>>();

    for (const e of events) {
      if (e.t === 'support' && e.bardArt === 'whisperEcho') echoes.set(e.sourceId, e);
      if (e.t !== 'mirrorShatter' || e.targetId === undefined) continue;
      const list = shatters.get(e.targetId) ?? [];
      list.push(e);
      shatters.set(e.targetId, list);
    }
    for (const p of state.players) {
      const spec = classRigSpec(p.classId);
      if (!spec || p.state !== 'alive') continue;
      const aim = Math.atan2(p.aim.y, p.aim.x);
      const mirror = p.buffs.find((b) => b.kind === 'mirrorImages' && b.remaining > 0);
      const count = Math.min(5, Math.ceil(mirror?.mult ?? 0));
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const angle = Math.PI * 0.5 + side * (0.55 + Math.floor(i / 2) * 0.54);
        const distance = 41 + Math.floor(i / 2) * 17;
        const pos = wrapPos({
          x: p.pos.x + Math.cos(angle) * distance,
          y: p.pos.y + Math.sin(angle) * distance,
        });
        const key = `${p.id}:mirror:${i}`;
        live.add(key);
        const copy = this.illusion(key, p.id, spec, pos, aim, 'mirror');
        copy.retiring = undefined;
        copy.broken = false;
      }
      const mantle = p.buffs.find((b) => b.kind === 'whisperRefrain');
      const image = mantle && whisperAfterimage(mantle);
      const echo = echoes.get(p.id);
      const anchor = echo?.from ?? image?.anchor;
      if (anchor) {
        const key = `${p.id}:mantle`;
        const previous = this.illusions.get(key);
        const recipient =
          image &&
          nearestWhisperTarget(
            anchor,
            image.radius,
            [...state.bosses, ...state.adds].filter(
              (foe) =>
                foe.hp > 0 &&
                !foe.buffs.some(
                  (b) => (b.kind === 'beguiling' || b.kind === 'invuln') && b.remaining > 0,
                ),
            ),
          );
        const direction = recipient && sub(recipient.pos, anchor);
        const facing = direction ? Math.atan2(direction.y, direction.x) : (previous?.angle ?? 0);
        if (echo) {
          const dir = sub(echo.pos, echo.from);
          const copy = this.illusion(
            key,
            p.id,
            spec,
            echo.from,
            Math.atan2(dir.y, dir.x),
            'mantle',
          );
          copy.echoUntil = now + 360;
          copy.rig.triggerAttack('basic');
        } else if (image && (!previous?.echoUntil || previous.echoUntil <= now)) {
          this.illusion(key, p.id, spec, anchor, facing, 'mantle');
        }
        if (image) live.add(key);
      }
      const key = `${p.id}:phase`;
      const release = events.find((e) => e.t === 'cast' && e.sourceId === p.id && e.echoOrigin);
      if (release?.t === 'cast' && release.echoOrigin) {
        const copy = this.illusion(
          key,
          p.id,
          spec,
          release.echoOrigin.pos,
          release.echoOrigin.angle,
          'phase',
        );
        copy.retiring = now + 210;
        driveCast(copy.rig, release);
      } else if (p.echoWindup) {
        const { pos, angle } = p.echoWindup;
        const copy = this.illusion(key, p.id, spec, pos, angle, 'phase');
        copy.retiring = undefined;
        live.add(key);
      } else if (p.guidanceOrigin) {
        const dir = sub(p.guidanceOrigin.target, p.guidanceOrigin.pos);
        const copy = this.illusion(
          key,
          p.id,
          spec,
          p.guidanceOrigin.pos,
          Math.atan2(dir.y, dir.x),
          'phase',
        );
        copy.retiring = undefined;
        live.add(key);
      }
    }
    const quarryPositions = new Set<string>();
    for (const quarry of state.apparitions ?? []) {
      if (quarry.mode !== 'lure') continue;
      const key = `${quarry.ownerId}:quarry:${quarry.pos.x}:${quarry.pos.y}`;
      if (quarryPositions.has(key)) continue;
      const mantleKey = `${quarry.ownerId}:mantle`;
      const mantle = this.illusions.get(mantleKey);
      if (
        mantle &&
        (live.has(mantleKey) || (mantle.echoUntil ?? 0) > now) &&
        mantle.pos.x === quarry.pos.x &&
        mantle.pos.y === quarry.pos.y
      )
        continue;
      const owner = state.players.find((p) => p.id === quarry.ownerId);
      const spec = owner && classRigSpec(owner.classId);
      const enemy = [...state.bosses, ...state.adds].find((e) => e.id === quarry.enemyId);
      if (!spec || !enemy) continue;
      quarryPositions.add(key);
      live.add(key);
      const dir = sub(enemy.pos, quarry.pos);
      this.illusion(key, quarry.ownerId, spec, quarry.pos, Math.atan2(dir.y, dir.x), 'quarry');
    }
    for (const [key, copy] of this.illusions) {
      const owner = state.players.find((p) => p.id === copy.owner);
      const phase = copy.kind === 'phase';
      const mantle = copy.kind === 'mantle';
      const independent = mantle || copy.kind === 'quarry';
      if (mantle && (copy.echoUntil ?? 0) > now) live.add(key);
      if (live.has(key) && independent) copy.retiring = undefined;
      if (!live.has(key) && copy.retiring === undefined) {
        copy.retiring = now;
        const broken = copy.kind === 'mirror' && shatters.get(copy.owner)?.shift();
        if (broken) {
          copy.broken = true;
          copy.breakAngle = broken.angle;
          this.fx.processEvents([{ ...broken, targetId: undefined, pos: copy.pos }], camera);
        }
      }
      const age = copy.retiring === undefined ? 0 : Math.max(0, now - copy.retiring);
      const lifetime = copy.broken ? 190 : 350;
      if (!owner || age >= lifetime) {
        copy.rig.destroy();
        copy.animal.destroy();
        this.illusions.delete(key);
        continue;
      }
      if (!phase && !independent)
        for (const e of events) {
          if (!('sourceId' in e) || e.sourceId !== copy.owner) continue;
          if (e.t === 'cast') driveCast(copy.rig, e);
          if (e.t === 'animalStrike' && e.animal === 'bear') {
            const beat = { angle: e.angle, started: now };
            if (e.slot === 0) copy.strike = beat;
            else copy.swipe = beat;
          }
          if (e.t === 'skillArea' && e.area.style === 'savageBite')
            copy.strike = { angle: e.area.angle, started: now };
          if (e.t === 'skillArea' && !e.area.travellingBarrage && isBladeArea(e.area.style))
            copy.rig.triggerBlade(
              e.area.style,
              e.area.angle,
              e.area.halfAngle,
              e.area.daggerHand,
              e.area.daggerDuration,
            );
        }
      const anchor = camera.worldToScreen(copy.pos);
      const drift = copy.broken ? (age / lifetime) * 16 * camera.scale : 0;
      const screen = {
        x: anchor.x - Math.cos(copy.breakAngle ?? 0) * drift,
        y: anchor.y - Math.sin(copy.breakAngle ?? 0) * drift - (age / lifetime) * 6,
      };
      if (copy.ground)
        copy.rig.reprojectFeet(
          copy.ground.screen,
          camera.worldToScreen(copy.ground.world),
          camera.scale / copy.ground.scale,
        );
      copy.ground = { world: { ...copy.pos }, screen: anchor, scale: camera.scale };
      const alpha = (independent ? 0.79 : phase ? 0.68 : 0.54) * (1 - age / lifetime);
      const bear = !phase && !independent && owner.form === 'moonBear';
      const wolf = !phase && !independent && !!wolfForms?.has(owner.id);
      copy.rig.view.visible = !bear && !wolf;
      copy.animal.visible = bear || wolf;
      copy.rig.view.alpha = copy.animal.alpha = alpha;
      copy.rig.view.zIndex = copy.animal.zIndex = Z_BIAS.player + screen.y - 0.25;
      if (bear) {
        copy.animal.clear();
        copy.motion = advanceAnimalMotion(copy.motion, copy.pos, now, copy.angle);
        drawMoonBear(
          copy.animal,
          owner,
          screen,
          camera.scale * 0.78,
          now / 1000,
          copy.motion,
          copy.strike,
          copy.swipe,
        );
      } else if (wolf) {
        copy.animal.clear();
        const motion = advanceAnimalMotion(copy.motion, copy.pos, now, copy.angle);
        copy.motion = motion;
        drawCompanion(
          copy.animal,
          { pos: copy.pos, facing: copy.angle, attacking: false, bondReady: false },
          screen,
          camera.scale,
          1.25,
          () => motion,
          0,
          () => copy.strike,
          now,
          { hero: true, preparing: owner.weaponWindup?.progress },
        );
      } else {
        copy.rig.presentWeaponWindup(
          phase || independent ? undefined : owner.weaponWindup,
          dtMs / 1000,
        );
        copy.rig.update(
          screen,
          copy.angle,
          camera.scale * (independent ? 1 : phase ? 0.92 : 0.78),
          dtMs,
          now / 1000,
          {
            dragonWings:
              !phase &&
              !independent &&
              owner.buffs.some((b) => b.visual === 'dragonWings' && b.remaining > 0),
            color: 0xc4a4ff,
            flash: copy.broken ? 1 - age / lifetime : 0,
            enraged: false,
            aim: { x: Math.cos(copy.angle), y: Math.sin(copy.angle) },
            guarding:
              !phase &&
              !independent &&
              owner.buffs.some((buff) => buff.kind === 'frontGuard' && buff.remaining > 0),
            castSlot:
              !independent && phase === !!owner.echoWindup
                ? castPoseSlot(owner.castSlot)
                : undefined,
            castT: !independent && phase === !!owner.echoWindup ? castProgress(owner) : undefined,
          },
        );
      }
    }
    for (const misses of shatters.values())
      for (const e of misses) this.fx.processEvents([{ ...e, targetId: undefined }], camera);
  }

  private illusion(
    key: string,
    owner: number,
    spec: RigSpec,
    pos: Vec2,
    angle: number,
    kind: Illusion['kind'],
  ): Illusion {
    const old = this.illusions.get(key);
    if (old?.spec === spec) {
      old.pos = pos;
      old.angle = angle;
      return old;
    }
    old?.rig.destroy();
    old?.animal.destroy();
    const rig = new CreatureRig(spec, this.nextIllusion--, this.sphereTex, PLAYER_RADIUS, null);
    const animal = new Graphics();
    animal.tint = 0xcbb3ff;
    if (kind === 'mantle' || kind === 'quarry') rig.view.tint = 0xc3a2ff;
    this.container.addChild(rig.view, animal);
    const copy = { rig, animal, spec, owner, pos, angle, kind };
    this.illusions.set(key, copy);
    return copy;
  }

  /**
   * Drive a boss's persistent core glow: a coloured point light anchored to the
   * boss (§7.2) that ramps its intensity + reach with the telegraph windup (§7.3),
   * so the arena physically brightens as an attack charges — readable in
   * peripheral vision. Created on first sight, removed when the boss vanishes.
   */
  private updateBossGlow(
    id: EntityId,
    pos: { x: number; y: number },
    color: number,
    dead: boolean,
    tele: number,
    bodyR: number,
  ): void {
    let glow = this.bossGlows.get(id);
    if (!glow) {
      glow = this.lights!.add({
        x: pos.x,
        y: pos.y,
        z: 46,
        radius: bodyR * 2.2,
        r: 1,
        g: 1,
        b: 1,
        intensity: 1,
      });
      this.bossGlows.set(id, glow);
    }
    glow.x = pos.x;
    glow.y = pos.y;
    glow.r = ((color >> 16) & 0xff) / 255;
    glow.g = ((color >> 8) & 0xff) / 255;
    glow.b = (color & 0xff) / 255;
    const t = dead ? 0 : tele;
    glow.intensity = dead ? 0.15 : 0.85 + 1.9 * t; // felled twin dims to an ember
    glow.radius = bodyR * (2.2 + 3.0 * t);
  }

  destroy(): void {
    for (const copy of this.illusions.values()) {
      copy.rig.destroy();
      copy.animal.destroy();
    }
    this.illusions.clear();
    for (const glow of this.bossGlows.values()) this.lights?.remove(glow);
    this.bossGlows.clear();
    for (const [, node] of this.nodes) node.rig.destroy();
    this.nodes.clear();
    // Guard the shared-singleton fallback: makeSphereTexture returns Texture.WHITE
    // if a 2D canvas context is unavailable, and that global must not be freed.
    if (this.sphereTex !== Texture.WHITE) this.sphereTex.destroy(true);
    this.container.destroy();
  }

  private ensure(id: EntityId, spec: RigSpec, baseRadius: number): Node {
    const existing = this.nodes.get(id);
    // Reuse only when the spec AND base radius match. A gauntlet rebuilds the
    // World with a reset id counter, so a boss id can persist across stages while
    // the monster (and its radius) changes — recreate so the size is refreshed.
    if (existing && existing.spec === spec && existing.baseRadius === baseRadius) return existing;
    if (existing) {
      this.container.removeChild(existing.rig.view);
      existing.rig.destroy();
    }
    const rig = new CreatureRig(spec, id, this.sphereTex, baseRadius, this.lights);
    this.container.addChild(rig.view);
    const node: Node = { rig, spec, baseRadius };
    this.nodes.set(id, node);
    return node;
  }
}

/** 0..1 windup fill from a telegraph, or undefined when there's no telegraph. */
function telegraphProgress(tg: Telegraph | null): number | undefined {
  if (!tg || tg.totalWindup <= 0) return undefined;
  const p = 1 - tg.remainingWindup / tg.totalWindup;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/** 0..1 rooted-cast progress for a player, or undefined when not mid-cast. The full
 * duration crosses the wire (castTimerMax), so this is accurate under Focus and needs
 * no per-class base-castTime lookup. */
function castProgress(p: PlayerView): number | undefined {
  if (p.castTimer <= 0 || p.castTimerMax <= 0) return undefined;
  const t = 1 - p.castTimer / p.castTimerMax;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
