import { drawArenaStrike } from './arenaStrikeVisual';
import { drawHoardLava, drawHoardFront } from './hoardFrontVisual';
import { drawDragonSluice } from './dragonSluiceVisual';
import { drawDragonHoard } from './dragonHoardVisual';
import { dragonBreathOrigin } from '../../engine/content/dragonAttacks';
import { hasBodyFrost } from './frozenPose';
import { arenaTextScale } from './arenaTextSize';
import { BossAffixCoat } from './bossAffixCoat';
import { FrostCoat } from './frostCoat';
import { affixPrefix } from '../../engine/content/affixes';
import { MUSTER_FACILITIES, MUSTER_SIGN } from '../../ui/state/musterLayout';
import { drawMusterFacility, drawMusterSign } from './campVisuals';
import { drawProjectedCover } from './projectedCover';
import { drawTentacleArms } from '../overlays/tentacleVisual';
import { drawRallyWings } from '../rig/rallyWings';
import { drawDragonWings } from '../rig/draconicArmor';
import type { DruidGesture } from '../../engine/core/types';
import {
  MOON_BASIC_POSE_MS,
  advanceAnimalMotion,
  type AnimalMotion,
  type AnimalStrike,
} from './animalMotion';
import { playerVisualHeadroom } from '../rig/mageGarment';
import { drawRefuge } from './refugeVisuals';
import { drawFont, drawFontFootprint } from './fontVisuals';
import { drawReflectionWard } from './reflectionVisuals';
import { drawGuidance, drawGuidedBurst } from './guidanceVisuals';
import { drawDispelTarget } from './wardingVisuals';
import { drawFieldTransplant } from './transplantVisuals';
import { drawReturningShot } from './returningVisuals';
import { drawShadowCommit } from './shadowCommitVisuals';
import { drawPalmSweep } from './palmVisuals';
import { drawAncestralRelay } from './ancestralVisuals';
import { drawManeuverArrow } from './maneuverVisuals';
import { drawForesight } from './foresightVisuals';
import { forethoughtLabel } from '../../engine/content/forethought';
import { drawInfernalAperture } from './apertureVisuals';
import { drawShadowAnchor } from './shadowVisuals';
import { drawBorrowedAlly } from './perceptionVisuals';
import { drawMoonBear } from './moonFormVisuals';
import { drawWhisperAfterimage } from './whisperVisuals';
import { drawCompanion } from './companionVisuals';
import { drawTauntState, drawProjectedShield, drawSilenceMarker } from './defenseVisuals';
import { ADD_RADIUS, AFFIX_ACCEL_MAX, AFFIX_FRENZY_MAX_CDR } from '../../engine/core/constants';
import { drawOpportunityMarker } from '../overlays/opportunityMarker';
import { drawEnemyDebuffs } from './enemyDebuffs';
/**
 * Warband — PixiJS v8 renderer.
 *
 * Immediate-mode: one `Graphics` per layer, cleared and fully redrawn from the
 * `RenderState` every frame. Entity counts are tiny, so this is the simplest
 * correct model. The renderer owns the camera, the FX system, and pooled `Text`
 * for entity name/boss labels. It knows nothing about net / input / UI.
 *
 * Bodies can migrate from immediate-mode geometry to retained sprites per actor
 * category (see `SpriteLayer` + `SPRITE_FLAGS`); a category whose flag is off
 * keeps drawing into `entitiesLayer`, one whose flag is on is drawn by
 * `SpriteLayer` with its crisp vector overlay (bars/rings) in `overlayLayer`.
 * Particle VFX augment the geometric `Fx` bursts.
 *
 * Layer z-order (back -> front):
 *   floor -> zones -> telegraph -> entities(geometry) -> sprites -> overlay ->
 *   projectiles -> fx -> particles -> fxText -> labels
 */
import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  TilingSprite,
  Texture,
} from 'pixi.js';
import type { Spritesheet } from 'pixi.js';
import type { RenderState, TerrainKind, Vec2 } from '../../engine/core/types';
import {
  PLAYER_RADIUS,
  CLASS_COLORS,
  ARENA_W,
  ARENA_H,
  ROOM_FRAME_W,
  ROOM_FRAME_H,
} from '../../engine/core/constants';
import { dist as arenaDistance, nearestCopy, wrapPos, sub } from '../../engine/core/torus';
import { getMonster } from '../../engine/content/monsters';
import { getClass } from '../../engine/content/classes';
import { isTerrainSurgeKind, themeFor } from '../../engine/world/terrain';
import { Camera } from './camera';
import { topBandFade, staggerOffset, rewardMarker, menuMarker } from './labelLayout';
import { METEOR_LANE_SPACING } from '../../engine/combat/spellCombos';
import { Fx, MATERIAL_TEXTURE_NAMES, type MaterialTextures } from '../overlays/fx';
import { drawRogueBindingWeb } from '../overlays/rogueVisuals';
import { Balloons } from '../overlays/balloons';
import {
  drawPlayer,
  drawBoss,
  drawAdd,
  drawProjectile,
  drawZone,
  drawTerrain,
  drawObstacle,
  drawTotem,
  drawLoot,
  drawVortex,
  drawStation,
  drawPlayerOverlay,
  drawBossOverlay,
  drawAddOverlay,
} from './entityView';
import { SpriteLayer } from '../sprites/spriteLayer';
import { Particles } from '../sprites/particles';
import { SPRITE_FLAGS, SPRITE_ATLAS_URL } from '../sprites/manifest';
import { drawAffixHazard } from './affixHazardVisual';
import { RigLayer } from '../rig/rigLayer';
import { bossUsesRig, playerUsesRig, addUsesRig } from '../rig/registry';
import { buffBadges, buffLabel } from '../overlays/buffGlyphs';
import { LightManager } from '../lighting/light';
import { LIGHTING, AMBIENT_BY_THEME } from '../lighting/presets';
import { pickMaxLights, probeDeviceCaps } from '../lighting/deviceTier';

const ARENA_ART = [
  'flagstones',
  'expedition',
  'earth',
  'rime',
  'death-fog',
  'basalt-floor',
  'molten-crust',
  'dragon-current',
  'rift-crystal',
  'rift-scour',
  'rift-tear',
  'fracture-bed',
  'surge-tide',
  'surge-bloodmire',
  'surge-brimstone',
  'surge-abyss',
  'surge-cinderwash',
] as const;
type ArenaArt = Partial<Record<(typeof ARENA_ART)[number], Texture>>;

export class Renderer {
  readonly app: Application;
  readonly camera: Camera;

  private readonly root: Container;

  private readonly floorLayer = new Graphics();
  private readonly arenaFloor = new TilingSprite({ texture: Texture.WHITE });
  private readonly terrainArt = new Container();
  private readonly terrainSprites: Sprite[] = [];
  private readonly terrainLayer = new Graphics();
  private readonly obstaclesLayer = new Graphics();
  private readonly zonesLayer = new Graphics();
  private readonly telegraphLayer = new Graphics();
  private readonly foresightLayer = new Graphics();
  private readonly aimLayer = new Graphics();
  private readonly claimLayer = new Graphics();
  private readonly entitiesLayer = new Graphics();
  private readonly overlayLayer = new Graphics();
  private readonly apparitionLayer = new Graphics();
  private readonly projectilesLayer = new Graphics();
  private readonly materialLayer = new Container();
  private readonly fieldMaterialLayer = new Container();
  private readonly fxLayer = new Graphics();
  private readonly enemyConditionLayer = new Graphics();
  private readonly enemyStatusLayer = new Graphics();
  private readonly fxTextLayer = new Container();
  private readonly labelLayer = new Container();

  private readonly fx: Fx;
  private readonly balloons: Balloons;
  private readonly edgeLayer = new Graphics();
  private readonly hoardCue = new Text({
    text: '',
    style: {
      fontFamily: 'system-ui, sans-serif',
      fontSize: 14,
      fontWeight: 'bold',
      fill: 0xffce96,
      stroke: { color: 0x25151a, width: 5 },
    },
  });
  private readonly transitionLayer = new Graphics();
  private separated = false;
  private readonly sprites: SpriteLayer;
  private readonly rigs: RigLayer;
  private readonly particles: Particles;
  private readonly lights: LightManager;
  private readonly labels: Text[] = [];
  private readonly frost = new FrostCoat();
  private readonly bossAffixCoat = new BossAffixCoat();
  private affixBossMotion = new Map<number, { pos: Vec2; velocity: Vec2 }>();
  private readonly frozenGeometry = new Graphics();
  private frozenBodies = new Map<
    number,
    { time: number; flash: number; motion?: RenderState['adds'][number]['skeletonMotion'] }
  >();
  private rangerBites = new Map<number, AnimalStrike>();
  private wolfForms = new Set<number>();
  private moonForms = new Set<number>();
  private druidGestures = new Map<
    number,
    {
      gesture: DruidGesture;
      started: number;
      angle?: number;
      halfAngle?: number;
      duration?: number;
    }
  >();
  private animalStrikes = new Map<string, AnimalStrike>();
  private animalMotion = new Map<string, AnimalMotion>();

  private lastRenderMs = 0;

  private constructor(
    app: Application,
    private readonly arena: { w: number; h: number },
    sheet: Spritesheet | null,
    materialTextures: MaterialTextures,
    private readonly arenaArt: ArenaArt,
  ) {
    this.app = app;
    this.camera = new Camera(arena.w, arena.h);

    this.root = new Container();
    app.stage.addChild(this.root);

    this.fx = new Fx(
      this.fxTextLayer,
      this.materialLayer,
      materialTextures,
      this.fieldMaterialLayer,
      arenaArt,
    );
    this.balloons = new Balloons();
    // Shared dynamic-light buffer. Every lit rig mesh — and every lit sprite body
    // (the `textured` normal-map path) — references this manager's uniform groups,
    // so one update per frame lights the whole arena.
    this.lights = new LightManager(LIGHTING.maxLights);
    this.sprites = new SpriteLayer(sheet, this.fx, app.renderer, this.lights);
    this.rigs = new RigLayer(this.fx, this.lights);
    this.particles = new Particles(app.renderer);

    this.root.addChild(
      this.floorLayer,
      this.arenaFloor,
      this.terrainArt,
      this.terrainLayer, // per-run hazards, under the action
      this.fieldMaterialLayer,
      this.obstaclesLayer, // solid cover, above terrain
      this.zonesLayer,
      this.telegraphLayer,
      this.aimLayer, // local player's subtle aim/attack-area preview
      this.entitiesLayer,
      this.frozenGeometry, // geometry bodies (flag-off actors)
      this.sprites.container, // retained sprite bodies (flag-on actors)
      this.rigs.container, // retained articulated rig bodies (rig-opted actors)
      this.enemyConditionLayer, // body-bound conditions sit below labels and damage numbers
      this.overlayLayer, // vector bars/rings for sprite- and rig-driven actors
      this.projectilesLayer,
      this.materialLayer,
      this.fxLayer,
      this.particles.container,
      this.fxTextLayer,
      this.foresightLayer, // forecasts remain readable above bodies and particles
      this.enemyStatusLayer, // readable above damage numbers and particles
      this.apparitionLayer, // fear/decoy anchors stay readable above combat effects
      this.claimLayer, // actionable local target, never buried under bodies or damage numbers
      this.labelLayer,
      this.balloons.container, // ability speech balloons, above everything
    );

    this.hoardCue.anchor.set(0.5, 0);
    this.hoardCue.visible = false;
    app.stage.addChild(this.edgeLayer, this.hoardCue, this.transitionLayer);
    this.camera.fit(app.screen.width, app.screen.height);
  }

  static async create(container: HTMLElement, arena: { w: number; h: number }): Promise<Renderer> {
    const app = new Application();
    await app.init({
      // Force WebGL (§4.0): Pixi 8 defaults to WebGPU-with-WebGL-fallback, but the
      // lit-mesh programs are GLSL-only for v1, so pin the WebGL renderer. A WGSL
      // port (re-enabling WebGPU) is a deliberate follow-up.
      preference: 'webgl',
      background: '#0e0e14',
      antialias: true,
      resizeTo: container,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });
    container.appendChild(app.canvas);

    // #46 (brief M6): pick this device's light budget ONCE, before the
    // LightManager — and thus every lit mesh's compiled `MAX_LIGHTS` — is sized
    // from `LIGHTING.maxLights` in the Renderer constructor below. Desktop GPUs
    // get the 16-light variant; phones/tablets keep the 8-light floor. This is a
    // detect-and-pick: the shader source is already parameterized by the budget,
    // so no new shader code. A WebGL renderer exposes its context as `.gl`;
    // anything else (or a probe failure) leaves the safe floor in place.
    const glReader = (app.renderer as { gl?: unknown }).gl ?? null;
    LIGHTING.maxLights = pickMaxLights(probeDeviceCaps(glReader));

    // Load the sprite atlas if one is configured; otherwise SpriteLayer renders
    // procedural placeholder silhouettes. Failure is non-fatal (placeholders).
    let sheet: Spritesheet | null = null;
    if (SPRITE_ATLAS_URL) {
      try {
        sheet = await Assets.load<Spritesheet>(SPRITE_ATLAS_URL);
      } catch (err) {
        console.warn('[warband] sprite atlas failed to load; using placeholders', err);
      }
    }

    const materialTextures: MaterialTextures = {};
    const arenaArt: ArenaArt = {};
    await Promise.all([
      ...MATERIAL_TEXTURE_NAMES.map(async (name) => {
        const texture = await Assets.load<Texture>(
          `${import.meta.env.BASE_URL}fx/${name}.png`,
        ).catch(() => null);
        if (texture) materialTextures[name] = texture;
      }),
      ...ARENA_ART.map(async (name) => {
        const texture = await Assets.load<Texture>(
          `${import.meta.env.BASE_URL}arena/${name}.png`,
        ).catch(() => null);
        if (texture) arenaArt[name] = texture;
      }),
    ]);
    return new Renderer(app, arena, sheet, materialTextures, arenaArt);
  }

  /** Draw one frame from the given render state. Caller drives the cadence. */
  render(
    state: RenderState,
    presentation: {
      compactRewardLabels?: boolean;
      compactMenuLabels?: boolean;
      musterHall?: boolean;
      fixedRoomFraming?: boolean;
    } = {},
  ): void {
    const now = performance.now();
    const dtMs = this.lastRenderMs === 0 ? 16 : Math.min(100, now - this.lastRenderMs);
    this.lastRenderMs = now;

    // Frame the party and bosses until their spread exceeds the combat view.
    // Keep the local player in frame and use edge markers for remaining targets.
    const roomFraming = presentation.fixedRoomFraming || presentation.musterHall;
    const combat = !roomFraming && !state.loot && !state.vortex && state.bosses.length > 0;
    this.camera.fit(
      this.app.screen.width,
      this.app.screen.height,
      roomFraming ? ROOM_FRAME_W : undefined,
      roomFraming ? ROOM_FRAME_H : undefined,
      combat,
    );
    const frame = frameOf(state);
    const nearby = state.entering ? frameOf({ ...state, bosses: [] }) : frame;
    const introduce = state.entryReveal ?? 0;
    const eased = introduce * introduce * (3 - 2 * introduce);
    const shift = sub(frame.center, nearby.center);
    const entranceCenter = {
      x: nearby.center.x + eased * shift.x,
      y: nearby.center.y + eased * shift.y,
    };
    const local = state.players.find((p) => p.id === state.localPlayerId && p.state !== 'dead');
    const { x: width, y: height } = this.camera.viewSize;
    const scale = this.camera.widestScale;
    const padding = this.separated ? 65 : 42;
    this.separated = !!(
      combat &&
      local &&
      frame.points.some((point) => {
        const offset = sub(point, frame.center);
        return (
          Math.abs(offset.x) * scale > width / 2 - padding ||
          Math.abs(offset.y) * scale > height / 2 - padding
        );
      })
    );
    this.camera.follow(
      state.entering ? entranceCenter : this.separated && local ? local.pos : frame.center,
      dtMs,
    );
    this.camera.frameGroup(
      state.entering
        ? nearby.halfSpan + eased * (frame.halfSpan - nearby.halfSpan)
        : this.separated
          ? Infinity
          : frame.halfSpan,
    );
    this.camera.update(dtMs);
    if (combat && local) this.camera.keepVisible(local.pos, 38);
    this.drawEdgeIndicators(state, combat && !state.entering);
    this.transitionLayer.clear();
    const shade = state.transitionShade ?? (state.entering ? this.entryShade(dtMs) : 0);
    if (!state.entering) this.entryFadeMs = 0;
    if (shade > 0)
      this.transitionLayer.rect(0, 0, width, height).fill({ color: 0x09080d, alpha: shade });
    // Bake screen shake into the root container so world<->screen stays camera-only.
    this.root.position.set(this.camera.shakeOffset.x, this.camera.shakeOffset.y);

    // Spawn floaters / bursts / flashes + shake, and feed the same event stream
    // to the sprite attack triggers and the particle emitter, BEFORE drawing.
    for (const [key, strike] of this.animalStrikes)
      if (now - strike.started >= MOON_BASIC_POSE_MS) this.animalStrikes.delete(key);
    const moonForms = new Set<number>();
    for (const player of state.players) {
      const inForm = player.form === 'moonBear' && player.state === 'alive';
      if (inForm) moonForms.add(player.id);
      if (inForm === this.moonForms.has(player.id) || player.state !== 'alive') continue;
      this.fx.processEvents(
        [
          {
            t: 'skillArea',
            sourceId: player.id,
            side: 'player',
            color: inForm ? 0xcfd4ff : 0xffdf9a,
            area: {
              kind: 'circle',
              style: 'moonFormShift',
              origin: player.pos,
              angle: Math.atan2(player.aim.y, player.aim.x),
              radius: 42,
              range: 0,
              halfAngle: 0,
            },
          },
        ],
        this.camera,
      );
    }
    this.moonForms = moonForms;
    for (const [id, pose] of this.druidGestures)
      if (now - pose.started >= (pose.duration ?? 500)) this.druidGestures.delete(id);
    for (const e of state.events) {
      if (e.t === 'fightStart') this.druidGestures.clear();
      if (e.t === 'cast' && e.druidGesture)
        this.druidGestures.set(e.sourceId, { gesture: e.druidGesture, started: now });
      if (e.t === 'fightStart') this.rangerBites.clear();
      if (e.t === 'skillArea' && e.area.style === 'druidMaul') {
        this.druidGestures.set(e.sourceId, {
          gesture: 'maul',
          started: now,
          angle: e.area.angle,
          halfAngle: e.area.halfAngle,
          duration: e.area.sweepDuration && e.area.sweepDuration * 1000,
        });
      }
      if (e.t === 'skillArea' && e.area.style === 'druidPounce')
        this.druidGestures.set(e.sourceId, { gesture: 'land', started: now, angle: e.area.angle });
      if (e.t === 'skillArea' && (e.area.style === 'savageBite' || e.area.style === 'beastPounce'))
        this.rangerBites.set(e.sourceId, { angle: e.area.angle, started: now });
      if (e.t === 'animalStrike')
        this.animalStrikes.set(`${e.sourceId}:${e.animal}:${e.slot}`, {
          angle: e.angle,
          started: now,
        });
    }
    this.fx.update(dtMs);
    this.fx.processEvents(state.events, this.camera);
    this.sprites.ingestEvents(state.events, now);
    this.rigs.ingestEvents(state.events);
    const won = this.rigs.celebrationTime(now) !== undefined;
    this.wolfForms.clear();
    for (const p of state.players) {
      if (p.state !== 'alive' || p.classId !== 'ranger') {
        this.rangerBites.delete(p.id);
        continue;
      }
      const bite = this.rangerBites.get(p.id);
      if (bite && now - bite.started >= 580 && !won) this.rangerBites.delete(p.id);
      if (
        p.rangerPounce ||
        this.rangerBites.has(p.id) ||
        (!won && p.weaponWindup?.style === 'savageBite')
      )
        this.wolfForms.add(p.id);
    }
    this.particles.processEvents(state.events);
    this.balloons.ingest(state.events);

    this.drawFloor(state, presentation.musterHall);
    this.drawTerrain(state, now);
    this.drawObstacles(state, now, presentation.musterHall);
    this.drawZones(state, now / 1000);
    this.drawApparitions(state, now / 1000);
    this.drawTelegraph(state);
    this.drawAimPreview(state);
    this.frost.begin(now / 1000);
    const frozenBodies = new Map<
      (typeof state.players)[number]['id'],
      { time: number; flash: number; motion?: RenderState['adds'][number]['skeletonMotion'] }
    >();
    for (const actor of [...state.players, ...state.bosses, ...state.adds]) {
      if (actor.hp > 0 && actor.buffs.some(hasBodyFrost))
        frozenBodies.set(
          actor.id,
          this.frozenBodies.get(actor.id) ?? {
            time: now,
            flash: this.fx.flashAmount(actor.id),
            motion: 'skeletonMotion' in actor ? actor.skeletonMotion : undefined,
          },
        );
    }
    this.frozenBodies = frozenBodies;
    this.drawEntities(state, now); // geometry for flag-off, non-rig actors
    this.sprites.update(state, this.camera, now, dtMs); // sprites for flag-on actors
    this.rigs.update(state, this.camera, now, dtMs, this.wolfForms, this.druidGestures); // articulated rigs for rig-opted actors
    this.updateLights(dtMs); // cull + project the shared light set (after rig glows settle)
    this.drawOverlays(state, now); // vector bars/rings for sprite- and rig-driven actors
    if (this.frozenGeometry.context.instructions.length > 0) this.frost.apply(this.frozenGeometry);
    this.drawProjectiles(state, now / 1000); // geometry for flag-off projectiles
    this.enemyStatusLayer.clear();
    this.enemyConditionLayer.clear();

    for (const player of state.players) {
      const rig = this.rigs.bodyFor(player.id) ?? this.sprites.bodyFor(player.id);
      if (rig && player.buffs.some(hasBodyFrost)) this.frost.apply(rig);
    }
    for (const target of [...state.bosses, ...state.adds]) {
      if (target.hp <= 0) continue;
      const at = this.camera.worldToScreen(target.pos);
      const radius = 'monsterId' in target ? getMonster(target.monsterId).radius : ADD_RADIUS;
      if (target.buffs.some((buff) => buff.visual === 'natureRoot' && buff.remaining > 0)) {
        const r = Math.max(8, radius * this.camera.scale);
        for (const side of [-1, 1])
          this.enemyStatusLayer
            .moveTo(at.x + side * r * 0.91, at.y + r * 0.69)
            .quadraticCurveTo(
              at.x + side * r * 0.8,
              at.y + r * 0.05,
              at.x + side * r * 0.28,
              at.y + r * 0.16,
            )
            .stroke({ color: 0xafce76, width: Math.max(1.4, r * 0.1), alpha: 0.88, cap: 'round' });
      }
      if (target.prisonWeakened) {
        const px = at.x + Math.max(13, radius * this.camera.scale * 0.77);
        const py = at.y + Math.max(11, radius * this.camera.scale * 0.58);
        this.enemyStatusLayer
          .circle(px, py, 8)
          .fill({ color: 0x271428, alpha: 0.94 })
          .stroke({ color: 0xf8afe1, width: 1.8 });
        for (const dy of [-2, 2])
          this.enemyStatusLayer
            .moveTo(px - 4, py + dy - 2)
            .lineTo(px, py + dy + 1)
            .lineTo(px + 4, py + dy - 2)
            .stroke({ color: 0xffddf3, width: 1.7, cap: 'round' });
      }
      if (target.buffs.some((buff) => buff.kind === 'luckExposure' && buff.remaining > 0)) {
        const x = at.x - Math.max(13, radius * this.camera.scale * 0.71);
        const y = at.y + Math.max(11, radius * this.camera.scale * 0.58);
        this.enemyStatusLayer
          .poly([x, y - 7, x + 6, y, x, y + 7, x - 6, y])
          .fill({ color: 0x392043, alpha: 0.94 })
          .stroke({ color: 0xffd79b, width: 1.7 });
        this.enemyStatusLayer.circle(x, y, 1.8).fill(0xffead0);
      }
      const bodyR = Math.max(9, radius * this.camera.scale);
      if (target.buffs.some(hasBodyFrost)) {
        const body = this.rigs.bodyFor(target.id) ?? this.sprites.bodyFor(target.id);
        if (body) this.frost.apply(body);
      }
      const web = target.buffs.find((buff) => buff.visual === 'rogueWeb' && buff.remaining > 0);
      if (web) drawRogueBindingWeb(this.enemyConditionLayer, at, bodyR, now / 1000, web.remaining);
    }
    this.drawBossAffixCoats(state, now / 1000, dtMs);
    for (const player of state.players) {
      if (
        player.state !== 'alive' ||
        !player.buffs.some((buff) => buff.kind === 'wildWeave' && buff.remaining > 0)
      )
        continue;
      const at = this.camera.worldToScreen(player.pos);
      const r = Math.max(12, this.camera.scale * 19);
      const phase = now * 0.0023;
      const g = this.enemyStatusLayer;
      for (const side of [-1, 1]) {
        const d = Math.sin(phase) * r * 0.22;
        g.moveTo(at.x - r * 0.82, at.y - side * r * 0.32 + d)
          .quadraticCurveTo(
            at.x,
            at.y + side * r * 0.51,
            at.x + r * 0.82,
            at.y - side * r * 0.32 - d,
          )
          .stroke({ color: side > 0 ? 0xffd0aa : 0xd4afff, alpha: 0.86, width: 1.6, cap: 'round' });
      }
    }
    for (const player of state.players) {
      const surge = player.buffs.find((b) => b.kind === 'spellSurge' && b.remaining > 0);
      if (!surge || player.state !== 'alive') continue;
      const at = this.camera.worldToScreen(player.pos);
      const count = Math.min(3, Math.floor(surge.mult));
      for (let i = 0; i < count; i++) {
        const x = at.x + (i - (count - 1) / 2) * 9;
        const y = at.y + 18;
        this.enemyStatusLayer
          .poly([x, y - 4, x + 3, y, x, y + 4, x - 3, y])
          .fill({ color: 0xeed2ff, alpha: 0.87 })
          .stroke({ color: 0xa360d9, width: 1 });
      }
    }
    for (const player of state.players) {
      if (player.tentacleWindup && player.castTimer > 0) {
        drawTentacleArms(
          this.enemyStatusLayer,
          this.camera.worldToScreen(player.pos),
          player.tentacleWindup.radius * this.camera.scale,
          1 - player.castTimer / player.castTimerMax,
          player.tentacleWindup.grand,
          false,
        );
      }
      if (!player.meteorCharge || player.castTimer <= 0) continue;
      const origin = player.echoWindup;
      const at = this.camera.worldToScreen(origin?.pos ?? player.pos);
      const angle = origin?.angle ?? Math.atan2(player.aim.y, player.aim.x);
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const charge = 1 - player.castTimer / player.castTimerMax;
      const spacing = METEOR_LANE_SPACING * this.camera.scale;
      for (let i = 0; i < player.meteorCharge; i++) {
        const offset = (i - (player.meteorCharge - 1) / 2) * spacing;
        const x = at.x + dx * spacing - dy * offset;
        const y = at.y + dy * spacing + dx * offset - spacing * (0.25 + charge * 0.35);
        const r = Math.max(3, spacing * (0.2 + charge * 0.19));
        this.enemyStatusLayer
          .poly([
            x + r,
            y - r * 0.35,
            x + r * 0.42,
            y + r,
            x - r,
            y + r * 0.28,
            x - r * 0.67,
            y - r,
          ])
          .fill({ color: 0x50364a, alpha: 0.9 })
          .stroke({ color: 0xffba91, width: 1.7, alpha: 0.6 + charge * 0.4 });
      }
    }
    for (const player of state.players) {
      if (player.state !== 'alive') continue;
      const { x, y } = this.camera.worldToScreen(player.pos);
      const r = Math.max(9, PLAYER_RADIUS * this.camera.scale);
      const barrier = player.buffs.find((buff) => buff.kind === 'absorption' && buff.remaining > 0);
      const visual = barrier?.visual;
      if (visual === 'arcaneShield' || visual === 'arcaneWard' || visual === 'transferBarrier') {
        const pool = Math.min(1, (barrier?.mult ?? 0) / (player.maxHp * 0.5));
        const color =
          visual === 'transferBarrier' ? 0xacffe1 : visual === 'arcaneWard' ? 0xa8bbff : 0x8ceaff;
        const rotation = now * 0.0014 + (visual === 'arcaneShield' ? 0.7 : 0);
        const radius = r * 1.42;
        for (let i = 0; i < (visual === 'arcaneShield' ? 4 : 6); i++) {
          const a = rotation + i * (visual === 'arcaneShield' ? Math.PI / 2 : Math.PI / 3);
          const b = a + 0.52 + pool * 0.22;
          this.enemyStatusLayer
            .moveTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius * 0.76)
            .quadraticCurveTo(
              x + Math.cos((a + b) * 0.5) * radius * 1.12,
              y + Math.sin((a + b) * 0.5) * radius * 0.87,
              x + Math.cos(b) * radius,
              y + Math.sin(b) * radius * 0.76,
            )
            .stroke({ color, width: 1.6 + pool, alpha: 0.69 + pool * 0.28 });
        }
      }
      const cadence = player.buffs.some((buff) => buff.kind === 'evocation' && buff.remaining > 0);
      const rescue = player.buffs.some(
        (buff) => buff.kind === 'rescueStrike' && buff.remaining > 0,
      );
      if (cadence || rescue) {
        const cy = y + r * 1.13;
        const cx = x + (cadence ? -r : r) * 0.79;
        const color = cadence ? 0xcdb1ff : 0xabfbd5;
        const size = Math.max(4.5, r * 0.35);
        this.enemyStatusLayer
          .moveTo(cx - size, cy + size * 0.3)
          .lineTo(cx, cy - size)
          .lineTo(cx + size, cy + size * 0.3)
          .stroke({ color, width: 1.8, alpha: 0.88, cap: 'round' });
        this.enemyStatusLayer.circle(cx, cy, 1.8).fill({ color, alpha: 0.78 });
      }
    }
    for (const player of state.players) {
      const nature = player.buffs.find(
        (buff) =>
          buff.remaining > 0 && (buff.visual === 'natureBarrier' || buff.visual === 'natureWard'),
      );
      const bramble = player.buffs.find(
        (buff) => buff.visual === 'natureBramble' && buff.remaining > 0,
      );
      if (player.state !== 'alive' || !(nature || (bramble && player.classId === 'druid')))
        continue;
      const at = this.camera.worldToScreen(player.pos);
      const r = Math.max(10, 17 * this.camera.scale);
      for (let i = 0; i < 3; i++) {
        const a = now * (nature ? 0.0012 : 0.0019) + (i * Math.PI * 2) / 3;
        const x = at.x + Math.cos(a) * r * 1.42;
        const y = at.y + Math.sin(a) * r * 0.7;
        const size = Math.max(3, r * 0.25);
        this.enemyStatusLayer
          .moveTo(x - size, y)
          .quadraticCurveTo(x, y - size * 1.3, x + size, y - size * 0.5)
          .quadraticCurveTo(x + size * 0.55, y + size * 0.65, x - size, y)
          .fill({ color: nature ? 0xffdf91 : 0xc2df8d, alpha: 0.89 });
      }
    }
    for (const player of state.players) {
      const ready = player.buffs.find(
        (buff) =>
          (buff.visual === 'sculptedRetort' || buff.visual === 'moltenRetort') &&
          buff.remaining > 0,
      );
      if (!ready) continue;
      const molten = ready.visual === 'moltenRetort';
      const { x, y } = this.camera.worldToScreen(player.pos);
      const r = Math.max(8, this.camera.scale * 12);
      const pulse = Math.sin(now / 190) * 2;
      for (const side of [-1, 1]) {
        const px = x + side * (r * 1.8 + pulse);
        this.enemyStatusLayer
          .poly([px, y - r, px + r * 0.39, y, px, y + r * 0.48, px - r * 0.39, y])
          .fill({ color: molten ? 0xc05742 : 0xc599ef, alpha: 0.8 })
          .stroke({ color: molten ? 0xffba81 : 0xffdffc, width: 1.6, alpha: 0.92 });
      }
    }
    for (const player of state.players) {
      if (player.state !== 'alive') continue;
      const ready = player.buffs.find((b) => b.kind === 'rebuke' && b.remaining > 0);
      const blessing = player.buffs.find(
        (b) => b.remaining > 0 && (b.visual === 'darkBlessing' || b.visual === 'eternalPact'),
      );
      const phase = player.buffs.some((b) => b.visual === 'infernalPhase' && b.remaining > 0);
      const infernal = ready?.visual === 'hellishRetort' || ready?.visual === 'infernalRetort';
      const barrier = player.buffs.find(
        (b) => b.remaining > 0 && (b.visual === 'fiendBarrier' || b.visual === 'soulBastion'),
      );
      if (!infernal && !blessing && !phase && !barrier) continue;
      const { x, y } = this.camera.worldToScreen(player.pos);
      const r = Math.max(9, this.camera.scale * 15);
      const g = this.enemyStatusLayer;
      for (const side of [-1, 1]) {
        if (infernal) {
          const tip = Math.sin(now * 0.013 + side) * r * 0.15;
          const px = x + side * r * 1.6;
          g.moveTo(px, y - r * 0.34)
            .quadraticCurveTo(px + side * r * 0.76, y - r * 0.78, px + side * tip, y - r * 1.65)
            .quadraticCurveTo(px + side * r * 0.36, y - r * 1.08, px, y - r * 0.34)
            .fill({ color: ready.visual === 'infernalRetort' ? 0xffaa62 : 0xe780a3, alpha: 0.87 });
        }
        const { x: dx, y: dy } = player.aim;
        if (blessing || phase) {
          // Flame roots turn with the hero; only their tips flicker in screen space.
          const mantle = blessing?.visual === 'eternalPact';
          const px = x - dy * side * r * 0.94 - dx * r * 0.2;
          const py = y + dx * side * r * 0.57 - dy * r * 0.2 - r * 0.36;
          for (let i = 0; i < (mantle ? 3 : 2); i++) {
            const sway = Math.sin(now * 0.012 + side + i * 1.7);
            const h = r * (0.66 + i * 0.26 + sway * 0.14);
            const offset = (i - 0.5) * r * 0.24;
            const qx = px - dy * offset,
              qy = py + dx * offset;
            g.moveTo(qx - r * 0.17, qy)
              .quadraticCurveTo(qx - r * 0.26, qy - h * 0.48, qx + sway * r * 0.31, qy - h)
              .quadraticCurveTo(qx + r * 0.29, qy - h * 0.44, qx + r * 0.12, qy)
              .fill({ color: phase ? 0xffe3bb : mantle ? 0xff955f : 0xd364a2, alpha: 0.73 });
          }
        }
        if (barrier) {
          const bastion =
            barrier.visual === 'soulBastion' &&
            player.buffs.some((b) => b.kind === 'frontGuard' && b.remaining > 0 && b.mult > 0);
          const px = x + r * (dx * (bastion ? 1.1 : 0.35) - dy * side * 0.95);
          const py = y + r * (dy * (bastion ? 1.1 : 0.35) + dx * side * 0.65 - 0.45);
          const size = r * (bastion ? 0.7 : 0.4);
          g.poly([
            px,
            py - size,
            px + size * 0.63,
            py - size * 0.26,
            px + size * 0.44,
            py + size * 0.52,
            px,
            py + size,
            px - size * 0.5,
            py + size * 0.33,
            px - size * 0.62,
            py - size * 0.4,
          ])
            .fill({ color: 0x301c31, alpha: 0.88 })
            .stroke({ color: bastion ? 0xffbb73 : 0xd98a94, width: 1.35, alpha: 0.9 });
        }
      }
    }
    for (const player of state.players) {
      if (!player.faithWound) continue;
      const at = this.camera.worldToScreen(player.pos);
      const radius = Math.max(18, 32 * this.camera.scale);
      const color = player.faithWound.amount >= player.hp ? 0xff665c : 0xffca70;
      const angle = -Math.PI / 2;
      const end = angle + 2 * Math.PI * Math.min(1, player.faithWound.remaining / 3);
      this.enemyStatusLayer.circle(at.x, at.y, radius).stroke({ color, width: 2, alpha: 0.38 });
      this.enemyStatusLayer
        .moveTo(at.x, at.y - radius)
        .arc(at.x, at.y, radius, angle, end)
        .stroke({ color, width: 4, alpha: 0.95 });
    }
    for (const player of state.players) {
      drawProjectedShield(
        this.enemyStatusLayer,
        player,
        this.camera.worldToScreen(player.pos),
        this.camera.scale,
      );
    }
    const localManeuver = state.players.find((p) => p.id === state.localPlayerId);
    const pursuit = localManeuver?.vengeancePursuit;
    if (localManeuver && pursuit) {
      const from = this.camera.worldToScreen(localManeuver.pos);
      const end = this.camera.worldToScreen(pursuit.end);
      const target = this.camera.worldToScreen(pursuit.target);
      const color = pursuit.blocked ? 0xfd8a77 : 0xffd782;
      this.enemyStatusLayer
        .moveTo(from.x, from.y)
        .lineTo(end.x, end.y)
        .stroke({ color, width: 2, alpha: 0.65 });
      this.enemyStatusLayer.circle(target.x, target.y, 19).stroke({ color, width: 2, alpha: 0.9 });
    }
    const prepared = localManeuver?.maneuver;
    if (localManeuver && prepared?.phase === 'ready') {
      const target =
        prepared.mode === 'step'
          ? localManeuver
          : [...state.bosses, ...state.adds].find(
              (e) => e.id === prepared.targetId && e.hp > 0 && !e.maneuver,
            );
      if (target) {
        const targetBoss = state.bosses.find((b) => b.id === target.id);
        const radius = targetBoss
          ? getMonster(targetBoss.monsterId).radius
          : 'classId' in target
            ? 'form' in target && target.form === 'moonBear'
              ? 25
              : PLAYER_RADIUS
            : ADD_RADIUS;
        const delta =
          prepared.dir.x || prepared.dir.y
            ? prepared.dir
            : prepared.mode === 'push'
              ? sub(target.pos, localManeuver.pos)
              : { x: 0, y: 0 };
        drawManeuverArrow(
          this.enemyStatusLayer,
          this.camera.worldToScreen(target.pos),
          radius * this.camera.scale,
          delta,
          prepared.distance * this.camera.scale,
          false,
          true,
          prepared.mode === 'push',
        );
      }
    }
    for (const foe of [...state.bosses, ...state.adds]) {
      if (foe.hp <= 0 || !foe.maneuver) continue;
      const targetBoss = state.bosses.find((b) => b.id === foe.id);
      const radius = targetBoss ? getMonster(targetBoss.monsterId).radius : ADD_RADIUS;
      drawManeuverArrow(
        this.enemyStatusLayer,
        this.camera.worldToScreen(foe.pos),
        radius * this.camera.scale,
        foe.maneuver.dir,
        foe.maneuver.remaining * this.camera.scale,
        foe.maneuver.phase === 'queued',
        foe.maneuver.ownerId === state.localPlayerId,
      );
    }
    for (const boss of state.bosses) {
      if (boss.hp <= 0) continue;
      const pos = this.camera.worldToScreen(boss.pos);
      const taunter =
        boss.taunt && boss.taunt.remaining > 0
          ? state.players.find(
              (p) => p.id === boss.taunt!.targetId && p.state === 'alive' && p.hp > 0,
            )
          : undefined;
      if (taunter)
        drawTauntState(
          this.enemyStatusLayer,
          pos,
          this.camera.worldToScreen(taunter.pos),
          getMonster(boss.monsterId).radius * this.camera.scale,
          taunter.id === state.localPlayerId,
          this.camera.viewSize,
        );
      drawEnemyDebuffs(
        this.enemyStatusLayer,
        boss.buffs,
        state.localPlayerId,
        pos.x,
        pos.y,
        getMonster(boss.monsterId).radius * this.camera.scale,
        false,
        this.camera.viewSize,
      );
    }
    for (const add of state.adds) {
      if (add.hp <= 0) continue;
      const pos = this.camera.worldToScreen(add.pos);
      drawEnemyDebuffs(
        this.enemyStatusLayer,
        add.buffs,
        state.localPlayerId,
        pos.x,
        pos.y,
        ADD_RADIUS * this.camera.scale,
        true,
        this.camera.viewSize,
      );
    }

    for (const player of state.players) {
      if (player.state !== 'alive') continue;
      const guarded = player.buffs.some(
        (b) => b.visual === 'propheticWard' && b.mult > 0 && b.remaining > 0,
      );
      const ready =
        player.classId === 'warlock' &&
        player.buffs.some((b) => b.kind === 'spellSurge' && b.remaining > 0);
      if (!guarded && !ready) continue;
      const { x, y } = this.camera.worldToScreen(player.pos);
      const { x: dx, y: dy } = player.aim;
      const r = Math.max(8, PLAYER_RADIUS * this.camera.scale);
      const g = this.enemyStatusLayer;
      if (guarded) {
        const px = x + dx * r * 1.4,
          py = y + dy * r * 1.4 - r * 0.43;
        const width = r * 0.9;
        g.moveTo(px - width, py)
          .quadraticCurveTo(px, py - r, px + width, py)
          .quadraticCurveTo(px, py + r * 0.6, px - width, py)
          .fill({ color: 0x4b346a, alpha: 0.84 })
          .stroke({ color: 0xbdede1, width: 2 });
        g.ellipse(px, py - r * 0.08, Math.max(2, r * 0.21), r * 0.28).fill({
          color: 0xd0f9e9,
          alpha: 0.95,
        });
      }
      if (ready) {
        for (const side of [-1, 1]) {
          const px = x + side * r * 1.38;
          const py = y - r * (0.83 + 0.15 * Math.sin(now * 0.009 + side));
          g.moveTo(px - r * 0.22, py - r * 0.22)
            .lineTo(px + r * 0.14, py)
            .lineTo(px - r * 0.11, py + r * 0.34)
            .stroke({ color: 0xf2bdec, width: 2.4, cap: 'round' });
        }
      }
    }

    for (const enemy of [...state.bosses, ...state.adds]) {
      if (enemy.hp <= 0 || !enemy.buffs.some((b) => b.visual === 'mindWindup' && b.remaining > 0))
        continue;
      const { x, y } = this.camera.worldToScreen(enemy.pos);
      const r = Math.max(
        11,
        this.camera.scale *
          ('monsterId' in enemy ? getMonster(enemy.monsterId).radius : ADD_RADIUS),
      );
      const g = this.enemyStatusLayer;
      for (const side of [-1, 1]) {
        const px = x + side * r * 0.58;
        const py = y - r * (0.88 + Math.sin(now * 0.007) * 0.12);
        g.moveTo(px - r * 0.23, py)
          .quadraticCurveTo(px, py - r * 0.24, px + r * 0.23, py)
          .stroke({ color: 0xc9a9f0, width: 2.1, alpha: 0.86 });
      }
    }

    for (const player of state.players) {
      const call = player.buffs.find(
        (b) => b.visual === 'bulwarkCall' && b.remaining > 0 && b.mult > 0,
      );
      if (player.state !== 'alive' || !call) continue;
      const at = this.camera.worldToScreen(player.pos);
      const r = Math.max(12, this.camera.scale * 22);
      const g = this.enemyStatusLayer;
      const aim = Math.atan2(player.aim.y, player.aim.x);
      for (let i = 0; i < 3; i++) {
        const a = aim + (i - 1) * 1.47;
        const x = at.x + Math.cos(a) * r;
        const y = at.y + Math.sin(a) * r * 0.72;
        const width = r * 0.29;
        const lift = Math.sin(now * 0.009 + i) * r * 0.14;
        g.moveTo(x - width, y + lift - r * 0.38)
          .lineTo(x + width, y + lift - r * 0.38)
          .quadraticCurveTo(x + width, y + lift + r * 0.19, x, y + lift + r * 0.51)
          .quadraticCurveTo(x - width, y + lift + r * 0.19, x - width, y + lift - r * 0.38)
          .fill({ color: i === 1 ? 0x304d70 : 0x2a4360, alpha: 0.72 })
          .stroke({ color: 0xbadeff, width: Math.max(1.8, r * 0.1), alpha: 0.9 });
        g.moveTo(x - width * 0.52, y + lift)
          .lineTo(x, y + lift + r * 0.17)
          .lineTo(x + width * 0.52, y + lift)
          .stroke({ color: 0xd7c281, width: Math.max(1.3, r * 0.072) });
      }
    }

    for (const player of state.players) {
      const barrier = player.buffs.find(
        (b) =>
          (b.visual === 'lifeBarrier' || b.visual === 'lightBarrier') &&
          b.remaining > 0 &&
          b.mult > 0,
      );
      if (player.state !== 'alive' || !barrier) continue;
      const life = barrier.visual === 'lifeBarrier';
      const { x, y } = this.camera.worldToScreen(player.pos);
      const r = Math.max(11, this.camera.scale * 22);
      const g = this.enemyStatusLayer;
      for (const side of [-1, 1]) {
        const pulse = Math.sin(now * 0.007 + side) * r * 0.15;
        const px = x + side * r * 0.97,
          py = y - r * 0.58 + pulse;
        g.moveTo(px - side * r * 0.22, py - r * 0.64)
          .quadraticCurveTo(
            px + side * r * 0.61,
            py - r * 0.08,
            px - side * r * 0.08,
            py + r * 0.63,
          )
          .quadraticCurveTo(px + side * r * 0.16, py, px - side * r * 0.22, py - r * 0.64)
          .fill({ color: life ? 0xc5f0c5 : 0xffe6aa, alpha: 0.93 });
      }
    }

    // Disruptive status badges stay above action arrows and other actor symbols.
    for (const player of state.players) {
      drawSilenceMarker(
        this.enemyStatusLayer,
        player,
        this.camera.worldToScreen(player.pos),
        (player.form === 'moonBear' ? 25 : PLAYER_RADIUS) * this.camera.scale,
        this.camera.viewSize,
      );
    }

    this.fx.draw(
      this.fxLayer,
      this.camera,
      state.players,
      state.groundZones,
      now / 1000,
      state.guidedBursts,
      (id) =>
        state.bosses.find((boss) => boss.id === id)?.pos ??
        state.adds.find((add) => add.id === id)?.pos,
      (id) => this.rigs.freeHandScreen(id),
    );
    for (const boss of state.bosses) {
      if (boss.corruptionSurge)
        this.fx.drawCorruptionSurge(
          this.fxLayer,
          this.camera,
          boss.pos,
          getMonster(boss.monsterId).radius,
          boss.corruptionSurge,
          boss.facing,
          now / 1000,
          this.rigs.bossElevation(boss.id),
        );
    }
    for (const patch of state.terrain) {
      if (patch.ventFlow != null && patch.contour)
        this.fx.drawVentOverflow(
          this.fxLayer,
          this.camera,
          patch.pos,
          patch.contour,
          patch.ventFlow,
          now / 1000,
        );
      if (patch.ventCooling != null)
        this.fx.drawVentCooling(
          this.camera,
          patch.pos,
          patch.radius,
          patch.ventCooling,
          now / 1000,
        );
    }
    for (const wave of state.dragonWaves ?? []) {
      const boss = state.bosses.find((actor) => actor.id === wave.sourceId);
      const mouth =
        wave.kind === 'breath' &&
        boss &&
        arenaDistance(
          dragonBreathOrigin(boss.pos, boss.facing, getMonster(boss.monsterId).radius),
          wave.origin,
        ) < 28
          ? this.rigs.dragonMouthScreen(boss.id)
          : undefined;
      this.fx.drawDragonWave(this.fxLayer, wave, this.camera, mouth);
    }
    for (const shot of state.projectiles) {
      if (shot.loft === undefined) continue;
      const at = this.camera.worldToScreen(shot.pos);
      at.y -= shot.loft * this.camera.scale;
      this.fx.drawDragonFireball(
        at,
        Math.atan2(shot.vel.y, shot.vel.x),
        this.camera.scale,
        now / 1000,
      );
    }
    const falseQuarries = new Map<string, NonNullable<RenderState['apparitions']>[number]>();
    const directedOrigins = new Set<string>();
    for (const apparition of state.apparitions ?? []) {
      if (apparition.mode === 'lure') {
        const key = `${apparition.ownerId}:${apparition.pos.x}:${apparition.pos.y}`;
        const prior = falseQuarries.get(key);
        if (!prior || prior.remaining < apparition.remaining) falseQuarries.set(key, apparition);
        continue;
      }
      const target = [...state.bosses, ...state.adds].find((e) => e.id === apparition.enemyId);
      if (!target || target.hp <= 0) continue;
      if (apparition.directed) {
        const key = `${apparition.ownerId}:${apparition.pos.x}:${apparition.pos.y}`;
        if (!directedOrigins.has(key)) {
          directedOrigins.add(key);
          this.fx.drawDreadOrigin(
            this.camera.worldToScreen(apparition.pos),
            now / 1000,
            apparition.remaining,
            this.camera.scale,
          );
        }
      }
      const radius = 'monsterId' in target ? getMonster(target.monsterId).radius : ADD_RADIUS;
      this.fx.drawPrivateNightmare(
        this.camera.worldToScreen(target.pos),
        radius * this.camera.scale,
        now / 1000,
        apparition.remaining,
        apparition.pending,
      );
    }
    for (const quarry of falseQuarries.values())
      this.fx.drawQuarry(
        this.camera.worldToScreen(quarry.pos),
        now / 1000,
        quarry.remaining,
        this.camera.scale,
      );
    const camp = state.campSelection;
    if (camp) {
      const at = this.camera.worldToScreen(camp.pos);
      const t = Math.min(1, camp.age / 0.55);
      const lift = 46 * this.camera.scale;
      for (let i = 0; i < 14; i++) {
        const phase = i * 2.39996 + t * 1.8;
        const spread = (0.16 + 0.54 * t) * (0.65 + (i % 4) * 0.12) * lift;
        const x = at.x + Math.cos(phase) * spread;
        const y = at.y + Math.sin(phase) * spread * 0.35 - t * lift * (0.43 + (i % 5) * 0.1);
        this.fxLayer
          .ellipse(x, y, 1.8 * (1 - t) + 0.6, 2.4 * (1 - t) + 0.5)
          .fill({ color: i % 3 === 0 ? 0xffedb9 : camp.color, alpha: (1 - t) ** 1.6 });
      }
    }
    this.balloons.update(state, this.camera, dtMs);

    // Live-projectile particle trails, then advance + draw the particle pool.
    if (state.projectiles.length > 0) {
      for (const pr of state.projectiles)
        if (pr.presentation === 'bardPsychicBlade' || pr.presentation === 'bardShatteringSecret') {
          this.fx.drawPsychicTrail(
            this.camera.worldToScreen(pr.pos),
            Math.atan2(pr.vel.y, pr.vel.x),
            this.camera.scale,
            now / 1000,
            pr.presentation === 'bardShatteringSecret',
          );
        } else if (!pr.returnPhase) this.particles.trail(pr.pos, pr.kind, pr.color);
    }
    this.particles.update(dtMs);
    this.particles.draw(this.camera);

    this.updateLabels(
      state,
      presentation.compactRewardLabels ?? false,
      presentation.compactMenuLabels ?? false,
      presentation.musterHall ?? false,
    );
  }

  /**
   * Cull the shared lights to the budget and project them into the shader's
   * space. This codebase projects world→screen on the CPU (see `Camera`), so no
   * GPU container carries the camera transform and the shader's `vScenePos` is
   * SCREEN space (§4.4, the "drifts" case — knowable here by construction). Lights
   * are therefore transformed to screen px, z/radius scaled by the zoom, and the
   * root screen-shake added so they stay locked to bodies during a hit. Verified
   * against PixiJS 8.19.0 (2026-07); revisit if the scene graph is restructured.
   */
  private updateLights(dtMs: number): void {
    if (!LIGHTING.enabled) return;
    const cam = this.camera;
    this.lights.update(dtMs / 1000, cam.center, (l) => {
      const s = cam.worldToScreen(l);
      return {
        x: s.x + cam.shakeOffset.x,
        y: s.y + cam.shakeOffset.y,
        z: l.z * cam.scale,
        radius: l.radius * cam.scale,
      };
    });
  }

  worldToScreen(v: Vec2): Vec2 {
    return this.camera.worldToScreen(v);
  }

  /** Refit the camera to the current (already-resized) canvas. */
  resize(): void {
    this.camera.fit(this.app.screen.width, this.app.screen.height);
  }

  dispose(): void {
    this.sprites.destroy();
    this.rigs.destroy();
    this.particles.destroy();
    this.balloons.destroy();
    this.frost.destroy();
    this.bossAffixCoat.destroy();
    this.app.destroy(true);
  }

  // --- Layer drawing --------------------------------------------------------

  private groundTheme?: TerrainKind;

  private drawFloor(state: RenderState, musterHall = false): void {
    const cam = this.camera;
    const boss = state.bosses[0]?.monsterId;
    const crypt = boss === 'lich';
    const theme = boss ? (themeFor([boss])[0] ?? 'ember') : 'ember';
    const previousTheme = this.groundTheme;
    this.groundTheme = theme;
    if (theme !== previousTheme && LIGHTING.enabled) {
      const ambient = AMBIENT_BY_THEME[theme];
      if (ambient) this.lights.setAmbient(...ambient);
    }
    const { x: width, y: height } = cam.viewSize;
    const floor = this.arenaFloor;
    const stone = crypt
      ? this.arenaArt.flagstones
      : boss
        ? boss === 'dragon'
          ? (this.arenaArt['basalt-floor'] ?? this.arenaArt.earth)
          : this.arenaArt.earth
        : this.arenaArt.expedition;
    floor.visible = !!stone;
    this.floorLayer.clear().rect(0, 0, width, height).fill(GROUND_PALETTES[theme]);
    if (!stone) return;
    floor.texture = stone;
    floor.tint = crypt
      ? [0xffffff, 0xbdd2e4, 0xe4ceba][(state.seed >>> 0) % 3]
      : !boss
        ? musterHall
          ? 0xbbb4a7
          : 0xffffff
        : boss === 'dragon'
          ? 0xffffff
          : GROUND_TINTS[theme];
    floor.width = width;
    floor.height = height;
    // Use an integral number of tile periods on each wrapped axis.
    const tileW =
      crypt || !boss ? state.arena.w : state.arena.w / Math.max(1, Math.round(state.arena.w / 480));
    const tileH =
      crypt || !boss ? state.arena.h : state.arena.h / Math.max(1, Math.round(state.arena.h / 480));
    floor.tileScale.set((tileW * cam.scale) / stone.width, (tileH * cam.scale) / stone.height);
    const origin = cam.toScreen(
      !boss
        ? { x: ROOM_FRAME_W / 2 - tileW / 2, y: (musterHall ? 518 : 700) - tileH / 2 }
        : crypt
          ? { x: 0, y: 0 }
          : {
              x: (state.seed % 31) * 7,
              y: (state.seed % 47) * 9,
            },
    );
    floor.tilePosition.set(origin.x, origin.y);
  }

  /** Draw each static copy that intersects the viewport, including wide seam views. */
  private drawTiled(pos: Vec2, worldRadius: number, cb: (screen: Vec2) => void): void {
    const scale = this.camera.scale;
    const padding = worldRadius * scale + 4;
    const { x: width, y: height } = this.camera.viewSize;
    const origin = this.camera.toScreen(pos);
    const stepX = this.arena.w * scale;
    const stepY = this.arena.h * scale;
    const firstX = Math.ceil((-padding - origin.x) / stepX);
    const lastX = Math.floor((width + padding - origin.x) / stepX);
    const firstY = Math.ceil((-padding - origin.y) / stepY);
    const lastY = Math.floor((height + padding - origin.y) / stepY);
    for (let i = firstX; i <= lastX; i++)
      for (let j = firstY; j <= lastY; j++)
        cb({ x: origin.x + i * stepX, y: origin.y + j * stepY });
  }

  private drawTerrain(state: RenderState, nowMs: number): void {
    const g = this.terrainLayer;
    g.clear();
    let used = 0;
    const timeSec = nowMs / 1000;
    for (const t of state.terrain) {
      const texture =
        t.kind === 'ice'
          ? this.arenaArt.rime
          : t.kind === 'deathfog'
            ? this.arenaArt['death-fog']
            : t.contour && (t.kind === 'magma' || t.kind === 'ember')
              ? this.arenaArt['molten-crust']
              : undefined;
      this.drawTiled(t.pos, t.radius * Math.max(1, t.aspect ?? 1), (screen) => {
        if (t.dragonFlow && t.contour) {
          drawHoardLava(
            g,
            t.dragonFlow,
            t.contour,
            screen,
            this.camera.scale,
            timeSec,
            this.arenaArt['molten-crust'],
            this.arenaArt['dragon-current'],
            t.dragonFlow.warning,
          );
          return;
        }
        if (t.contour && isTerrainSurgeKind(t.kind)) {
          drawArenaStrike(
            g,
            {
              kind: 'terrainSurge',
              contour: t.contour,
              terrainSurge: { material: t.kind, lethalRadius: t.lethalRadius ?? 0 },
            },
            screen,
            this.camera.scale,
            timeSec * 0.19 + t.id * 0.382,
            'idle',
            this.arenaArt,
          );
          return;
        }
        if (texture && !t.contour) {
          let sprite = this.terrainSprites[used];
          if (!sprite) {
            sprite = new Sprite(texture);
            sprite.anchor.set(0.5);
            this.terrainSprites.push(sprite);
            this.terrainArt.addChild(sprite);
          }
          used++;
          sprite.texture = texture;
          sprite.position.set(screen.x, screen.y);
          sprite.width = t.radius * this.camera.scale * 2;
          sprite.height = sprite.width * (t.aspect ?? 1);
          sprite.rotation =
            t.aspect !== undefined ? 0 : t.id + (t.kind === 'deathfog' ? timeSec * 0.1 : 0);
          sprite.visible = true;
        }
        if (t.kind === 'rubble' && t.contour) {
          const dissolve = Math.max(0, 1 - (t.remaining ?? 7) / 0.8);
          drawArenaStrike(
            g,
            { kind: 'collapse', contour: t.contour },
            screen,
            this.camera.scale,
            dissolve,
            'rubble',
            this.arenaArt,
          );
        } else drawTerrain(g, t, screen, this.camera.scale, timeSec, texture);
      });
    }
    for (const sluice of state.dragonSluices ?? []) {
      this.drawTiled(sluice.pos, 76, (screen) =>
        drawDragonSluice(g, sluice, screen, this.camera.scale, timeSec),
      );
    }
    const front = state.hoardFront;
    if (front?.phase === 'warning') {
      this.drawTiled(front.origin, front.length + 90, (screen) =>
        drawHoardFront(
          g,
          front,
          screen,
          this.camera.scale,
          timeSec,
          this.arenaArt['molten-crust'],
          this.arenaArt['dragon-current'],
        ),
      );
    }
    for (let i = used; i < this.terrainSprites.length; i++) this.terrainSprites[i].visible = false;
  }

  private entryFadeMs = 0;
  private entryShade(dtMs: number): number {
    this.entryFadeMs += dtMs;
    return Math.max(0, 1 - this.entryFadeMs / 420);
  }

  private drawEdgeIndicators(state: RenderState, combat: boolean): void {
    const g = this.edgeLayer;
    g.clear();
    this.hoardCue.visible = false;
    if (!combat) return;
    const { x: width, y: height } = this.camera.viewSize;
    const insetX = Math.min(26, width * 0.12);
    const insetY = Math.min(64, height * 0.16);
    const bottomInset = width < 640 ? Math.min(120, height * 0.24) : insetY;
    const markers: {
      pos: Vec2;
      color: number;
      boss?: boolean;
      downed?: boolean;
      lava?: boolean;
    }[] = [
      ...state.bosses
        .filter((b) => b.hp > 0)
        .map((b) => ({ pos: b.pos, color: 0xffa261, boss: true, downed: false })),
      ...state.players
        .filter((p) => p.state !== 'dead' && p.id !== state.localPlayerId)
        .map((p) => ({
          pos: p.pos,
          color: p.state === 'downed' ? 0xff7589 : CLASS_COLORS[p.classId],
          boss: false,
          downed: p.state === 'downed',
        })),
    ];
    const front = state.hoardFront;
    if (front?.phase === 'warning' || front?.phase === 'molten') {
      let offscreen = true;
      this.drawTiled(front.origin, front.length + 90, (origin) => {
        const contour = front.contour.map(({ x, y }) => ({
          x: origin.x + x * this.camera.scale,
          y: origin.y + y * this.camera.scale,
        }));
        offscreen &&=
          contour.every((p) => p.x < 0) ||
          contour.every((p) => p.x > width) ||
          contour.every((p) => p.y < 0) ||
          contour.every((p) => p.y > height);
      });
      if (offscreen) {
        markers.unshift({ pos: front.origin, color: 0xffb278, lava: true });
        this.hoardCue.text = `The Hoard Breaks · Wave ${front.index + 1}/2`;
        this.hoardCue.style.fontSize = Math.min(width < 500 ? 15 : 19, 13 * arenaTextScale());
        this.hoardCue.position.set(width / 2, Math.min(100, height * 0.19));
        this.hoardCue.visible = true;
      }
    }
    const occupied: Vec2[] = [];
    for (const marker of markers) {
      const point = this.camera.worldToScreen(marker.pos);
      if (point.x >= 0 && point.y >= 0 && point.x <= width && point.y <= height) continue;
      const dx = point.x - width / 2;
      const dy = point.y - height / 2;
      const fraction = Math.min(
        (width / 2 - insetX) / Math.abs(dx),
        (height / 2 - (dy > 0 ? bottomInset : insetY)) / Math.abs(dy),
      );
      const angle = Math.atan2(dy, dx);
      const anchor = { x: width / 2 + dx * fraction, y: height / 2 + dy * fraction };
      let { x, y } = anchor;
      for (let row = 0; occupied.some((p) => Math.hypot(x - p.x, y - p.y) < 24); row++) {
        x = anchor.x - Math.cos(angle) * 26 * (row + 1);
        y = anchor.y - Math.sin(angle) * 26 * (row + 1);
      }
      occupied.push({ x, y });
      const tip = (a: number, radius: number) => ({
        x: x + Math.cos(a) * radius,
        y: y + Math.sin(a) * radius,
      });
      g.circle(x, y, 11)
        .fill({ color: 0x131624, alpha: 0.92 })
        .stroke({ width: 2, color: marker.color });
      g.poly([tip(angle, 17), tip(angle - 0.54, 10), tip(angle + 0.54, 10)]).fill(marker.color);
      if (marker.lava) {
        g.moveTo(x - 4, y + 5)
          .quadraticCurveTo(x - 8, y + 1, x - 1, y - 5)
          .quadraticCurveTo(x - 1, y + 1, x + 2, y - 1)
          .lineTo(x + 3, y - 7)
          .quadraticCurveTo(x + 10, y + 2, x + 4, y + 5)
          .closePath()
          .fill(marker.color);
      } else if (marker.boss) g.poly([x, y - 6, x + 5, y, x, y + 6, x - 5, y]).fill(marker.color);
      else if (marker.downed) {
        g.rect(x - 5, y - 1.5, 10, 3).fill(marker.color);
        g.rect(x - 1.5, y - 5, 3, 10).fill(marker.color);
      } else {
        g.circle(x, y - 3, 2.5).fill(marker.color);
        g.roundRect(x - 4, y + 1, 8, 4, 2).fill(marker.color);
      }
    }
  }

  private drawObstacles(state: RenderState, nowMs: number, musterHall = false): void {
    const g = this.obstaclesLayer;
    g.clear();
    const totems = state.totems ?? [];
    const loot = state.loot ?? [];
    const vortex = state.vortex ?? null;
    const stations = state.stations ?? [];
    if (
      !state.dragonHoard?.length &&
      state.obstacles.length === 0 &&
      totems.length === 0 &&
      loot.length === 0 &&
      vortex === null &&
      stations.length === 0
    ) {
      return;
    }
    for (const prop of state.dragonHoard ?? []) {
      this.drawTiled(prop.pos, 96, (screen) =>
        drawDragonHoard(g, prop, screen, this.camera.scale, nowMs / 1000),
      );
    }
    if (musterHall) {
      drawMusterSign(g, this.camera.worldToScreen(MUSTER_SIGN), this.camera.scale);
      for (const facility of MUSTER_FACILITIES)
        this.drawTiled(facility.pos, 95, (screen) =>
          drawMusterFacility(g, facility.kind, screen, this.camera.scale, nowMs / 1000),
        );
    }
    for (const o of state.obstacles) {
      drawObstacle(g, o, this.camera.worldToScreen(o.pos), this.camera.scale);
    }
    const timeSec = nowMs / 1000;
    for (const t of totems) {
      this.drawTiled(t.pos, t.triggerRadius, (s) => drawTotem(g, t, s, this.camera.scale, timeSec));
    }
    // Reward-room furniture (local scene worlds only): the descent vortex under
    // the relics, then each relic pickup on top.
    if (vortex) {
      this.drawTiled(vortex.pos, vortex.activeRadius, (s) =>
        drawVortex(g, vortex, s, this.camera.scale, timeSec),
      );
    }
    for (const l of loot) {
      this.drawTiled(l.pos, l.pickupRadius, (s) => drawLoot(g, l, s, this.camera.scale, timeSec));
    }
    for (const st of stations) {
      this.drawTiled(st.pos, st.triggerRadius, (s) =>
        drawStation(g, st, s, this.camera.scale, timeSec),
      );
    }
  }

  private drawApparitions(state: RenderState, time: number): void {
    const g = this.apparitionLayer;
    g.clear();
    for (const p of state.players) {
      if (p.infernalAperture)
        drawInfernalAperture(
          g,
          p.infernalAperture,
          this.camera.worldToScreen(p.infernalAperture.entry),
          this.camera.worldToScreen(p.infernalAperture.exit),
          this.camera.scale,
          p.id === state.localPlayerId,
          p.infernalAperture.bulwark
            ? this.camera.worldToScreen(p.infernalAperture.bulwark.pos)
            : undefined,
        );
      for (const c of p.shadowCommits ?? [])
        drawShadowCommit(
          g,
          c,
          (pos) => this.camera.worldToScreen(pos),
          this.camera.scale,
          p.id === state.localPlayerId,
        );
      if (p.palmSweep)
        drawPalmSweep(
          g,
          p.palmSweep,
          p.pos,
          (pos) => this.camera.worldToScreen(pos),
          this.camera.scale,
          p.id === state.localPlayerId,
        );
      if (p.ancestralRelay)
        drawAncestralRelay(
          g,
          p.ancestralRelay,
          (pos) => this.camera.worldToScreen(pos),
          this.camera.scale,
          p.id === state.localPlayerId,
          this.camera.worldToScreen(p.pos),
          time,
        );
      if (p.shadowReprise)
        drawShadowAnchor(
          g,
          p.shadowReprise,
          this.camera.worldToScreen(p.shadowReprise.anchor),
          this.camera.scale,
          p.id === state.localPlayerId,
          this.camera.worldToScreen(p.pos),
          time,
        );
    }
    for (const add of state.adds)
      if (add.buffs.some((b) => b.kind === 'beguiling' && b.remaining > 0))
        drawBorrowedAlly(g, this.camera.worldToScreen(add.pos), this.camera.scale);
  }

  private drawZones(state: RenderState, time: number): void {
    const g = this.zonesLayer;
    g.clear();
    for (const passage of state.doorPassages ?? []) {
      const r = passage.radius * this.camera.scale;
      const used = state.localPlayerId !== null && passage.usedBy?.includes(state.localPlayerId);
      const alpha = Math.min(1, passage.remaining / 0.55) * (used ? 0.36 : 1);
      for (const endpoint of [passage.from, passage.to]) {
        const at = this.camera.worldToScreen(endpoint);
        const h = r * (1.25 + 0.07 * Math.sin(time * 5));
        g.ellipse(at.x, at.y, r, r * 0.62)
          .fill({ color: 0x514cb7, alpha: alpha * 0.27 })
          .stroke({ color: 0xaea2ff, width: 1.9, alpha: alpha * 0.82 });
        g.moveTo(at.x - r * 0.67, at.y)
          .lineTo(at.x - r * 0.67, at.y - h * 0.72)
          .quadraticCurveTo(at.x, at.y - h * 1.33, at.x + r * 0.67, at.y - h * 0.72)
          .lineTo(at.x + r * 0.67, at.y)
          .stroke({
            color: 0xbde9ff,
            width: Math.max(1.7, r * 0.1),
            alpha: alpha * 0.88,
            cap: 'round',
          });
        for (const dir of [-1, 1]) {
          g.moveTo(at.x - r * 0.26, at.y + dir * r * 0.2)
            .lineTo(at.x, at.y + dir * r * 0.36)
            .lineTo(at.x + r * 0.26, at.y + dir * r * 0.2)
            .stroke({ color: 0xd8cbff, width: 1.4, alpha: alpha * 0.9 });
        }
      }
    }
    for (const rescue of state.fontRescues ?? [])
      drawFontFootprint(g, this.camera.worldToScreen(rescue.pos), rescue.radius, this.camera.scale);
    for (const z of state.groundZones) {
      const at = this.camera.worldToScreen(z.pos);
      if (z.affixHazard && z.contour) {
        drawAffixHazard(g, z, at, this.camera.scale, time, this.arenaArt);
        continue;
      }
      drawZone(g, z, at, this.camera.scale, time);
      if (z.revivalFont) drawFont(g, this.camera.worldToScreen(z.pos), this.camera.scale, false);
    }
    for (const r of state.refuges ?? [])
      drawRefuge(g, this.camera.worldToScreen(r.pos), r.radius, this.camera.scale);
    for (const p of state.players) {
      if (p.fontRecovery) drawFont(g, this.camera.worldToScreen(p.pos), this.camera.scale, true);
      if (p.reflectionWard)
        drawReflectionWard(
          g,
          this.camera.worldToScreen(p.pos),
          p.reflectionWard.remaining,
          this.camera.scale,
        );
      const o = p.guidanceOrigin;
      if (!o) continue;
      const at = this.camera.worldToScreen(o.pos);
      const edge = {
        x: Math.max(16, Math.min(this.app.screen.width - 16, at.x)),
        y: Math.max(115, Math.min(this.app.screen.height - 145, at.y)),
      };
      if (edge.x !== at.x || edge.y !== at.y)
        drawGuidance(
          g,
          edge,
          Math.atan2(at.y - edge.y, at.x - edge.x),
          (o.remaining / 4) * 1.25,
          0.6,
          10,
        );
    }
    for (const b of state.guidedBursts ?? [])
      drawGuidedBurst(
        g,
        this.camera.worldToScreen(b.pos),
        b.radius,
        this.camera.scale,
        b.remaining,
        b.angle,
        b.queued,
        b.guided,
      );
  }

  /**
   * Local-only targeting: a faint melee cone and one opportunity badge per Claim target.
   * Claim IDs come from the same authoritative query that gates the cast.
   */
  private drawAimPreview(state: RenderState): void {
    const g = this.aimLayer;
    g.clear();
    const claim = this.claimLayer;
    claim.clear();
    const localId = state.localPlayerId;
    if (localId == null) return;
    const p = state.players.find((pl) => pl.id === localId);
    if (!p || p.state !== 'alive') return;
    if (p.guidance)
      drawGuidance(
        g,
        this.camera.worldToScreen(p.pos),
        p.guidance.angle,
        p.guidance.remaining,
        this.camera.scale,
        PLAYER_RADIUS + 20,
      );
    for (const field of p.dispelFields ?? []) {
      const at = this.camera.worldToScreen(field.pos);
      drawDispelTarget(g, at, field.radius, this.camera.scale);
    }
    for (const t of p.fieldTransplants ?? []) {
      if (p.shadowReprise?.slot === t.slot && p.shadowReprise.armed) continue;
      if (p.infernalAperture?.slot === t.slot && p.infernalAperture.emberReady) continue;
      drawFieldTransplant(
        g,
        t,
        this.camera.worldToScreen(t.from),
        this.camera.worldToScreen(t.to),
        this.camera.scale,
        { width: this.app.screen.width, height: this.app.screen.height },
      );
    }

    const claimIds = new Set(
      Object.entries(p.infernalClaimTargets ?? {})
        .filter(
          ([slot, id]) => id != null && (p.cooldowns[slot as keyof typeof p.cooldowns] ?? 0) <= 0,
        )
        .map(([, id]) => id),
    );
    for (const id of claimIds) {
      const boss = state.bosses.find((b) => b.id === id);
      const target = boss ?? state.adds.find((a) => a.id === id);
      if (!target || target.hp <= 0) continue;
      const pos = this.camera.worldToScreen(target.pos);
      drawOpportunityMarker(
        claim,
        {
          ...pos,
          radius: (boss ? getMonster(boss.monsterId).radius : ADD_RADIUS) * this.camera.scale,
        },
        { w: this.app.screen.width, h: this.app.screen.height },
      );
    }

    const ab = getClass(p.classId).abilities.basic;
    if (ab.kind !== 'meleeCone' || ab.basicPresentation) return;
    const s = this.camera.scale;
    const scr = this.camera.worldToScreen(p.pos);
    const ang = Math.atan2(p.aim.y, p.aim.x);
    const color = CLASS_COLORS[p.classId] ?? 0xffffff;

    const R = (ab.range ?? 70) * s;
    const half = ((ab.halfAngleDeg ?? 45) * Math.PI) / 180;
    g.moveTo(scr.x, scr.y)
      .arc(scr.x, scr.y, R, ang - half, ang + half)
      .lineTo(scr.x, scr.y)
      .stroke({ width: 1.5, color, alpha: 0.28 });
  }

  private drawTelegraph(state: RenderState): void {
    const g = this.telegraphLayer;
    g.clear();
    this.foresightLayer.clear();
    for (const boss of state.bosses) {
      const foresight = this.foresightLayer;
      drawForesight(foresight, boss, this.camera);
      if (boss.telegraph) {
        this.fx.drawTelegraph(g, boss.telegraph, this.camera);
        drawProjectedCover(g, boss.telegraph, state.players, boss.id, this.camera);
      }
      const read = boss.forethought;
      const index = boss.revealed?.index ?? (read?.preview ? read.index : undefined);
      if (!index) continue;
      const b = this.camera.worldToScreen(boss.pos);
      const y = b.y - getMonster(boss.monsterId).radius * this.camera.scale - 45;
      for (let i = 0; i < 2; i++) {
        const active = i === index - 1;
        foresight
          .circle(b.x - 4 + i * 8, y, active ? 2.45 : 1.65)
          .fill({ color: 0xd3a5ff, alpha: active ? 1 : 0.37 });
      }
    }
    // World-level corruption telegraphs (rain / vents / collapsing ring) that
    // aren't owned by any boss action — drawn with the same countdown fill.
    if (state.telegraphs) {
      for (const tg of state.telegraphs) this.fx.drawTelegraph(g, tg, this.camera);
    }
  }

  private drawBossAffixCoats(state: RenderState, time: number, dtMs: number): void {
    this.bossAffixCoat.begin();
    const motionByBoss = new Map<number, { pos: Vec2; velocity: Vec2 }>();
    const dt = Math.max(0.001, dtMs / 1000);
    const blend = 1 - Math.exp(-dt / 0.085);
    for (const boss of state.bosses) {
      if (boss.hp <= 0) continue;
      const body = this.rigs.bodyFor(boss.id) ?? this.sprites.bodyFor(boss.id);
      if (!body) continue;
      const prev = this.affixBossMotion.get(boss.id);
      const travel = prev ? sub(boss.pos, prev.pos) : { x: 0, y: 0 };
      const sampleScale = Math.hypot(travel.x, travel.y) < 70 ? 1 / dt : 0;
      const velocity = {
        x: (prev?.velocity.x ?? 0) * (1 - blend) + travel.x * sampleScale * blend,
        y: (prev?.velocity.y ?? 0) * (1 - blend) + travel.y * sampleScale * blend,
      };
      motionByBoss.set(boss.id, { pos: boss.pos, velocity });
      const speed = Math.hypot(velocity.x, velocity.y);
      const motionScale = 1 / Math.max(speed, 1e-6);
      const haste = ((boss.affixMoveSpeed ?? 1) - 1) / (AFFIX_ACCEL_MAX - 1);
      this.bossAffixCoat.apply(body, time, {
        ward: Math.min(1, (boss.affixWardRemaining ?? 0) / 0.35),
        frenzy: (1 - (boss.affixFrenzyCooldown ?? 1)) / AFFIX_FRENZY_MAX_CDR,
        haste: haste * Math.min(1, speed / 75),
        motion: { x: velocity.x * motionScale, y: velocity.y * motionScale },
      });
    }
    this.affixBossMotion = motionByBoss;
    this.bossAffixCoat.end();
  }

  private drawEntities(state: RenderState, nowMs: number): void {
    const g = this.entitiesLayer;
    g.clear();
    this.frozenGeometry.clear();
    const scale = this.camera.scale;
    const timeSec = nowMs / 1000;

    if (!SPRITE_FLAGS.add) {
      for (const a of state.adds) {
        if (addUsesRig(a)) continue;
        const held = this.frozenBodies.get(a.id);
        drawAdd(
          held ? this.frozenGeometry : g,
          held ? { ...a, skeletonMotion: held.motion } : a,
          this.camera.worldToScreen(a.pos),
          scale,
          held?.flash ?? this.fx.flashAmount(a.id),
          held ? held.time / 1000 : timeSec,
        );
      }
    }
    // Bosses below players so downed/standing players stay readable on top.
    if (!SPRITE_FLAGS.boss) {
      for (const boss of state.bosses) {
        if (bossUsesRig(boss)) continue;
        drawBoss(
          boss.buffs.some(hasBodyFrost) ? this.frozenGeometry : g,
          boss,
          this.camera.worldToScreen(boss.pos),
          scale,
          this.frozenBodies.get(boss.id)?.flash ?? this.fx.flashAmount(boss.id),
          (this.frozenBodies.get(boss.id)?.time ?? nowMs) / 1000,
        );
      }
    }
    if (!SPRITE_FLAGS.player) {
      for (const p of state.players) {
        if (p.form || playerUsesRig(p) || this.wolfForms.has(p.id)) continue; // rig draws the body (dead → geometry ghost here)
        drawPlayer(
          p.buffs.some(hasBodyFrost) ? this.frozenGeometry : g,
          p,
          this.camera.worldToScreen(p.pos),
          scale,
          p.id === state.localPlayerId,
          this.frozenBodies.get(p.id)?.flash ?? this.fx.flashAmount(p.id),
          (this.frozenBodies.get(p.id)?.time ?? nowMs) / 1000,
        );
      }
    }
  }

  /** Crisp vector overlays (HP bars, rings, facing) for sprite-driven actors. */
  private drawOverlays(state: RenderState, nowMs: number): void {
    const g = this.overlayLayer;
    g.clear();
    const scale = this.camera.scale;
    const timeSec = nowMs / 1000;

    const cheer = this.rigs.celebrationTime(nowMs);
    const previousAnimals = this.animalMotion;
    this.animalMotion = new Map();
    const track = (key: string, pos: Vec2, facing: number): AnimalMotion => {
      const held = this.frozenBodies.get(Number(key.split(':', 1)[0]));
      const prior = previousAnimals.get(key);
      const motion =
        held && prior ? prior : advanceAnimalMotion(prior, pos, held?.time ?? nowMs, facing);
      this.animalMotion.set(key, motion);
      return motion;
    };
    for (const a of state.adds) {
      if (SPRITE_FLAGS.add || addUsesRig(a)) {
        drawAddOverlay(g, a, this.camera.worldToScreen(a.pos), scale, timeSec);
      }
    }
    for (const boss of state.bosses) {
      if (SPRITE_FLAGS.boss || bossUsesRig(boss)) {
        drawBossOverlay(g, boss, this.camera.worldToScreen(boss.pos), scale, timeSec);
      }
    }
    for (const p of state.players) {
      if (p.state === 'alive')
        for (const b of p.buffs)
          if (b.whisperRefrain)
            drawWhisperAfterimage(
              g,
              b,
              this.camera.worldToScreen(b.whisperRefrain.anchor),
              scale,
              p.id === state.localPlayerId,
            );
      const held = this.frozenBodies.get(p.id);
      const poseClock = held?.time ?? nowMs;
      const rally =
        p.state === 'alive' && p.buffs.some((b) => b.visual === 'rallyFlight' && b.remaining > 0);
      const flight =
        p.state === 'alive' && p.buffs.some((b) => b.visual === 'dragonWings' && b.remaining > 0);
      const animal = this.wolfForms.has(p.id) || p.form === 'moonBear';
      const ground = this.camera.worldToScreen(p.pos);
      const lift = (flight || rally) && animal ? PLAYER_RADIUS * scale * 0.45 : 0;
      const body = { x: ground.x, y: ground.y - lift };
      if ((flight || rally) && (animal || !playerUsesRig(p))) {
        const angle = Math.atan2(p.aim.y, p.aim.x);
        const r = (p.form === 'moonBear' ? 25 : PLAYER_RADIUS) * scale;
        const drawWings = flight ? drawDragonWings : drawRallyWings;
        drawWings(
          held ? this.frozenGeometry : g,
          (x, y, h) => ({
            x: body.x + (x * Math.cos(angle) - y * Math.sin(angle)) * r,
            y: body.y + ((x * Math.sin(angle) + y * Math.cos(angle)) * 0.63 - h) * r,
          }),
          r,
          poseClock / 1000,
        );
      }
      if (this.wolfForms.has(p.id)) {
        const bite = this.rangerBites.get(p.id);
        const aim =
          p.druidPounce?.angle ??
          bite?.angle ??
          p.weaponWindup?.angle ??
          Math.atan2(p.aim.y, p.aim.x);
        drawCompanion(
          p.buffs.some(hasBodyFrost) ? this.frozenGeometry : g,
          { pos: p.pos, facing: aim, attacking: false, bondReady: false },
          p.rangerPounce
            ? {
                ...body,
                y: body.y - Math.sin(Math.PI * (p.druidPounce?.progress ?? 0)) * 21 * scale,
              }
            : body,
          scale,
          1.68,
          (_, pos, facing) => track(`${p.id}:biteWolf`, pos, facing),
          0,
          () => bite,
          poseClock,
          {
            hero: true,
            cheer: bite && nowMs - bite.started >= 580 ? cheer : undefined,
            preparing: bite ? undefined : p.weaponWindup?.progress,
          },
        );
      }
      if (p.form === 'moonBear' && p.state === 'alive') {
        const pose = held ? undefined : this.druidGestures.get(p.id);
        drawMoonBear(
          p.buffs.some(hasBodyFrost) ? this.frozenGeometry : g,
          p,
          body,
          scale,
          poseClock / 1000,
          track(`${p.id}:bear`, p.pos, Math.atan2(p.aim.y, p.aim.x)),
          this.animalStrikes.get(`${p.id}:bear:0`),
          this.animalStrikes.get(`${p.id}:bear:1`),
          cheer,
          pose && {
            gesture: pose.gesture,
            angle: pose.angle,
            halfAngle: pose.halfAngle,
            strength: Math.max(0, 1 - (nowMs - pose.started) / (pose.duration ?? 500)),
            sweepProgress: pose.duration
              ? Math.min(1, (nowMs - pose.started) / pose.duration)
              : undefined,
          },
        );
      }

      if (p.state === 'alive' && p.spiritCompanion)
        drawCompanion(
          g,
          p.spiritCompanion,
          this.camera.worldToScreen(p.spiritCompanion.pos),
          scale,
          1,
          (slot, position, facing) => track(`${p.id}:wolf:${slot}`, position, facing),
          0,
          (slot) => this.animalStrikes.get(`${p.id}:wolf:${slot}`),
          nowMs,
          { cheer },
        );
      if (p.form || SPRITE_FLAGS.player || playerUsesRig(p)) {
        drawPlayerOverlay(
          g,
          p,
          this.camera.worldToScreen(p.pos),
          scale,
          p.id === state.localPlayerId,
          timeSec,
        );
      }
    }
  }

  private drawProjectiles(state: RenderState, time: number): void {
    const g = this.projectilesLayer;
    g.clear();
    for (const pr of state.projectiles) {
      const at = this.camera.worldToScreen(pr.pos);
      at.y -= (pr.loft ?? 0) * this.camera.scale;
      if (pr.reflected)
        g.circle(at.x, at.y, 12 * this.camera.scale).stroke({ color: 0xffe690, width: 3 });
      if (pr.guidance)
        drawGuidance(
          g,
          this.camera.worldToScreen(pr.pos),
          pr.guidance.angle,
          pr.guidance.remaining,
          this.camera.scale,
        );
      if (pr.returnPhase) {
        drawReturningShot(g, pr, this.camera.worldToScreen(pr.pos), this.camera.scale);
        continue;
      }
      if (SPRITE_FLAGS.projectile && !pr.presentation) continue;
      drawProjectile(g, pr, at, this.camera.scale, time);
    }
  }

  // --- Labels (pooled Text) -------------------------------------------------

  private ensureLabels(n: number): void {
    while (this.labels.length < n) {
      const t = new Text({
        text: '',
        style: new TextStyle({
          fontFamily: 'system-ui, sans-serif',
          fontSize: 12,
          fill: 0xffffff,
          align: 'center',
          stroke: { color: 0x000000, width: 3 },
        }),
      });
      t.anchor.set(0.5, 1);
      t.visible = false;
      this.labelLayer.addChild(t);
      this.labels.push(t);
    }
  }

  private updateLabels(
    state: RenderState,
    compactRewardLabels: boolean,
    compactMenuLabels: boolean,
    musterHall: boolean,
  ): void {
    const totems = state.totems ?? [];
    const loot = state.loot ?? [];
    const vortex = state.vortex ?? null;
    const stations = state.stations ?? [];
    const textScale = arenaTextScale();
    const guided = state.players.find((p) => p.id === state.localPlayerId && p.guidance);
    const nightmares = (state.apparitions ?? []).filter((a) => a.mode === 'fear');
    const quarryLabels = new Map<string, Vec2>();
    for (const a of state.apparitions ?? []) {
      if (a.mode === 'lure') quarryLabels.set(`${a.ownerId}:${a.pos.x}:${a.pos.y}`, a.pos);
    }
    const rallyingBeats = state.players.filter(
      (p) =>
        p.state === 'alive' && p.buffs.some((b) => b.kind === 'rallyingBeat' && b.remaining > 0),
    );
    this.ensureLabels(
      nightmares.length +
        quarryLabels.size +
        rallyingBeats.length +
        (state.refuges?.length ?? 0) +
        state.bosses.length * 4 +
        state.players.filter((p) => p.fontRecovery).length +
        state.players.filter((p) => p.faithWound || p.faithProtected).length +
        state.groundZones.filter((z) => z.revivalFont || z.rally).length +
        state.players.filter((p) => p.reflectionWard).length +
        (guided ? 1 : 0) +
        state.players.length +
        state.bosses.length +
        totems.length +
        loot.length +
        (vortex ? 1 : 0) +
        stations.length +
        Number(musterHall),
    );
    const scale = this.camera.scale;
    for (const label of this.labels) label.scale.set(textScale);
    const nameplates: { x: number; y: number; width: number; height: number }[] = [];
    const placeHeroLabel = (text: Text, center: Vec2) => {
      const width = text.width + 4;
      const height = text.height + 3;
      const x = Math.max(width / 2, Math.min(this.camera.viewSize.x - width / 2, center.x));
      let y = center.y;
      for (let pass = 0; pass < nameplates.length + 1; pass++) {
        const overlap = nameplates.find(
          (plate) =>
            Math.abs(plate.x - x) < (plate.width + width) / 2 &&
            y > plate.y - plate.height &&
            y - height < plate.y,
        );
        if (!overlap) break;
        y = overlap.y - overlap.height;
      }
      nameplates.push({ x, y, width, height });
      text.position.set(x, y);
    };
    let i = 0;

    for (const p of state.players) {
      const t = this.labels[i++];
      // item 78: while a speech balloon owns this entity's anchor, hide the name
      // label so the balloon and the nameplate never render through each other.
      if (this.balloons.isActive(p.id)) {
        t.visible = false;
        continue;
      }
      t.visible = true;
      // Name, with a compact buff/debuff readout (glyph + seconds) beneath it.
      const badges =
        p.state === 'alive' ? buffLabel(p.buffs.filter((b) => b.kind !== 'silence')) : '';
      t.text = badges ? `${p.name}\n${badges}` : p.name;
      const s = this.camera.worldToScreen(p.pos);
      placeHeroLabel(t, {
        x: s.x,
        y: s.y - playerVisualHeadroom(p, p.form === 'moonBear' ? 25 : PLAYER_RADIUS) * scale - 14,
      });
      t.alpha = p.departureAlpha ?? (p.state === 'dead' ? 0.4 : 1);
    }

    for (const boss of state.bosses) {
      const def = getMonster(boss.monsterId);
      const t = this.labels[i++];
      const grounded = boss.action === 'recover' && boss.abilityId === 'dragonLanding';
      t.visible = true;
      const name = boss.modName ? `${boss.modName} ${def.name}` : def.name;
      // item 1 — a constant flyer (def.flying) carries no timed 'flight' buff, so
      // surface its permanent airborne state as a no-countdown 🕊️ on the nameplate.
      const badges =
        boss.monsterId === 'dragon' ? '' : buffLabel(boss.buffs, 4, def.flying === true);
      const intent = forethoughtLabel(boss.monsterId, boss.forethought, boss.revealed);
      t.text = [
        name,
        boss.monsterId === 'dragon'
          ? [boss.phase === 'enraged' ? 'Enraged' : '', affixPrefix(boss.affixes)]
              .filter(Boolean)
              .join(' · ')
          : [affixPrefix(boss.affixes), badges].filter(Boolean).join(' · '),
        grounded ? 'Grounded' : intent,
      ]
        .filter(Boolean)
        .join('\n');
      const s = this.camera.worldToScreen(boss.pos);
      t.position.set(s.x, s.y - def.radius * scale - 10);
      t.alpha = boss.hp > 0 ? 1 : 0.4; // a felled twin's corpse label fades
      if (boss.monsterId === 'dragon' && boss.hp > 0) {
        const statuses = boss.buffs
          .filter((buff) => buff.remaining > 0)
          .flatMap((buff) => buffBadges([buff], 1).map((badge) => ({ buff, ...badge })))
          .slice(0, 4);
        const y = t.y + 14 * textScale;
        for (const [index, status] of statuses.entries()) {
          const x = s.x + (index - (statuses.length - 1) / 2) * 30 * textScale;
          const label = this.labels[i++];
          label.visible = true;
          label.alpha = 1;
          label.text = status.glyph + status.secs;
          label.position.set(x, y);
          const f = Math.min(1, status.buff.remaining / (status.buff.duration ?? 5));
          this.enemyStatusLayer
            .roundRect(x - 11 * textScale, y + 2, 22 * textScale, 3 * textScale, 1)
            .fill(0x25222b);
          this.enemyStatusLayer
            .roundRect(x - 11 * textScale, y + 2, 22 * f * textScale, 3 * textScale, 1)
            .fill(status.color);
        }
      }
    }

    for (const tot of totems) {
      const t = this.labels[i++];
      t.visible = true;
      t.text = compactMenuLabels
        ? { host: 'Host', join: 'Join', class: 'Hero', controls: 'Keys' }[tot.kind]
        : TOTEM_LABELS[tot.kind];
      const s = this.camera.worldToScreen(tot.pos);
      t.position.set(s.x, s.y - tot.radius * scale - 26);
      t.alpha = tot.active ? 1 : 0.75;
    }

    // Reward-room relic captions (icon + name), dim once claimed/locked.
    // item 78: stagger alternate relics' captions onto a lifted row so two
    // horizontally-adjacent names never merge into one string.
    let lootIdx = 0;
    const ordinals = { generic: 0, char: 0, shop: 0 };
    for (const l of loot) {
      const t = this.labels[i++];
      t.visible = true;
      const caption = compactRewardLabels
        ? rewardMarker(l.kind, ++ordinals[l.kind])
        : (l.label ?? '');
      t.text = l.claimed ? `${caption} ✓` : caption;
      const s = this.camera.worldToScreen(l.pos);
      t.position.set(s.x, s.y - l.radius * scale - 24 - staggerOffset(lootIdx++, LABEL_STAGGER));
      t.alpha = l.claimed ? 0.85 : l.locked ? 0.3 : l.active ? 1 : 0.7;
    }

    // Reward-room vortex caption.
    if (vortex) {
      const t = this.labels[i++];
      t.visible = true;
      t.text = compactRewardLabels ? '↓' : vortex.open ? '🌀 DESCEND' : '🌀 CLAIM YOUR BOONS';
      const s = this.camera.worldToScreen(vortex.pos);
      t.position.set(s.x, s.y - vortex.radius * scale - 30);
      t.alpha = vortex.open ? 1 : 0.6;
    }

    // Menu / war-room station captions (class effigy + boss effigy names, etc.).
    // The selected one shows a check so the current pick reads at a glance.
    // item 78: stagger alternates so a packed effigy row doesn't mash into soup.
    let stationIdx = 0;
    const menuOrdinals: Partial<Record<import('../../engine/core/types').StationKind, number>> = {};
    for (const st of stations) {
      const t = this.labels[i++];
      t.visible = true;
      const ordinal = (menuOrdinals[st.kind] ?? 0) + 1;
      menuOrdinals[st.kind] = ordinal;
      const recruit = st.kind === 'class' || Boolean(st.actor);
      const caption = compactMenuLabels && !recruit ? menuMarker(st, ordinal) : (st.label ?? '');
      t.text = st.selected ? `${caption} ✓` : caption;
      const s = this.camera.worldToScreen(st.pos);
      t.position.set(
        s.x,
        s.y - st.radius * scale - 22 - (recruit ? 0 : staggerOffset(stationIdx++, LABEL_STAGGER)),
      );
      t.alpha = st.selected ? 1 : st.active ? 1 : 0.7;
    }

    if (musterHall) {
      const t = this.labels[i++];
      const sign = this.camera.worldToScreen(MUSTER_SIGN);
      t.text = 'Muster Yard';
      t.position.set(sign.x, sign.y - 1.5 * scale);
      t.alpha = 1;
      t.visible = true;
    }

    if (guided?.guidance) {
      const t = this.labels[i++],
        at = this.camera.worldToScreen(guided.pos);
      t.visible = true;
      const name =
        guided.guidance.name.length > 24
          ? `${guided.guidance.name.slice(0, 23)}…`
          : guided.guidance.name;
      t.text = `Steering ${name} · ${guided.guidance.remaining.toFixed(1)}s`;
      const halfWidth = t.width / 2 + 8;
      t.position.set(
        Math.max(halfWidth, Math.min(this.app.screen.width - halfWidth, at.x)),
        Math.max(112, Math.min(this.app.screen.height - 140, at.y + PLAYER_RADIUS * scale + 24)),
      );
      t.alpha = 1;
    }

    for (const p of state.players)
      if (p.reflectionWard) {
        const t = this.labels[i++],
          at = this.camera.worldToScreen(p.pos);
        t.visible = true;
        t.text = `Reflect 1 · ${p.reflectionWard.remaining.toFixed(1)}s`;
        t.position.set(
          Math.max(t.width / 2 + 8, Math.min(this.app.screen.width - t.width / 2 - 8, at.x)),
          Math.max(125, Math.min(this.app.screen.height - 145, at.y + PLAYER_RADIUS * scale + 58)),
        );
        t.alpha = 1;
      }
    for (const z of state.groundZones)
      if (z.revivalFont || z.rally) {
        const t = this.labels[i++],
          at = this.camera.worldToScreen(z.pos);
        t.visible = true;
        const compactRally = z.rally && this.app.screen.width <= 640;
        t.text = z.rally
          ? `Rally · ${compactRally ? '' : 'Flight + Passage · '}${z.remaining.toFixed(1)}s`
          : z.revivalFont === 'rebirth'
            ? 'Song of Rebirth · 1 rescue'
            : `Rescue font · ${z.revivalFont === 'sanctuary' ? 'all' : 'one'} · 1`;
        t.alpha = 1;
        const y = Math.max(
          125,
          Math.min(this.app.screen.height - 145, at.y - z.radius * scale - 10),
        );
        // Above a northward pickup, leave room for the compact party roster and entrant's buffs.
        const left =
          compactRally && y < 84 + state.players.length * 64
            ? Math.min(150, this.app.screen.width * 0.42) + 18
            : 8;
        const labelX = compactRally ? at.x + z.radius * scale * 0.9 : at.x;
        t.position.set(
          Math.max(left + t.width / 2, Math.min(this.app.screen.width - t.width / 2 - 8, labelX)),
          y,
        );
      }
    for (const p of rallyingBeats) {
      const label = this.labels[i++];
      const at = this.camera.worldToScreen(p.pos);
      label.visible = true;
      label.alpha = 1;
      label.text = 'Next special ↻';
      const half = label.width / 2 + 5;
      label.position.set(
        Math.max(half, Math.min(this.app.screen.width - half, at.x)),
        at.y + PLAYER_RADIUS * scale + 25,
      );
    }
    for (const pos of quarryLabels.values()) {
      const label = this.labels[i++];
      const at = this.camera.worldToScreen(pos);
      label.visible = true;
      label.alpha = 1;
      label.text = 'False Quarry';
      const half = label.width / 2 + 5;
      label.position.set(
        Math.max(half, Math.min(this.app.screen.width - half, at.x)),
        at.y + PLAYER_RADIUS * scale + 33,
      );
    }
    for (const nightmare of nightmares) {
      const enemy = [...state.bosses, ...state.adds].find((e) => e.id === nightmare.enemyId);
      if (!enemy || enemy.hp <= 0) continue;
      const label = this.labels[i++];
      const at = this.camera.worldToScreen(enemy.pos);
      const radius = 'monsterId' in enemy ? getMonster(enemy.monsterId).radius : ADD_RADIUS;
      label.visible = true;
      label.alpha = 1;
      label.text = nightmare.pending
        ? `Fear queued · ${nightmare.remaining.toFixed(1)}s`
        : `Fear · ${nightmare.remaining.toFixed(1)}s`;
      label.position.set(at.x, at.y + radius * scale + 15);
    }
    for (const p of state.players)
      if (p.fontRecovery) {
        const t = this.labels[i++],
          at = this.camera.worldToScreen(p.pos);
        t.visible = true;
        t.text = `${p.fontRecovery.family === 'rebirth' ? 'Rebirth' : 'Font rescue'} · ${Math.round(p.fontRecovery.progress * 100)}%`;
        t.alpha = 1;
        t.position.set(
          Math.max(t.width / 2 + 8, Math.min(this.app.screen.width - t.width / 2 - 8, at.x)),
          Math.max(125, Math.min(this.app.screen.height - 145, at.y + PLAYER_RADIUS * scale + 58)),
        );
      }
    for (const p of state.players) {
      if (!p.faithWound && !p.faithProtected) continue;
      const t = this.labels[i++];
      const at = this.camera.worldToScreen(p.pos);
      t.visible = true;
      t.alpha = 1;
      t.text = p.faithWound
        ? `Due ${Math.ceil(p.faithWound.amount)} HP · ${p.faithWound.remaining.toFixed(1)}s`
        : 'Faith ready';
      t.position.set(
        Math.max(t.width / 2 + 8, Math.min(this.app.screen.width - t.width / 2 - 8, at.x)),
        Math.max(125, Math.min(this.app.screen.height - 145, at.y + PLAYER_RADIUS * scale + 38)),
      );
    }
    for (const r of state.refuges ?? []) {
      const t = this.labels[i++],
        at = this.camera.worldToScreen(r.pos);
      t.visible = true;
      t.alpha = 1;
      t.text = `Refuge · ${r.remaining.toFixed(1)}s`;
      t.position.set(
        Math.max(t.width / 2 + 8, Math.min(this.app.screen.width - t.width / 2 - 8, at.x)),
        Math.max(125, Math.min(this.app.screen.height - 145, at.y + r.radius * scale - 20)),
      );
    }
    // item 78: a final declutter pass — fade any visible label sliding into the top
    // HUD band (boss bar / HP readout) so world text thins out under the HUD
    // instead of colliding with it.
    for (let j = 0; j < i; j++) {
      const t = this.labels[j];
      if (t.visible) t.alpha *= topBandFade(t.position.y, LABEL_TOP_BAND);
    }

    for (; i < this.labels.length; i++) this.labels[i].visible = false;
  }
}

/** item 78: viewport-top band (px) the fixed boss bar/HP readout occupies; world
 *  labels fade out as they cross into it. And the lifted row height for staggering
 *  a packed row of relic/effigy captions so neighbours never merge. */
const LABEL_TOP_BAND = 92;
const LABEL_STAGGER = 15;

/** Floating captions over the playground totems. */
const TOTEM_LABELS: Record<string, string> = {
  host: '⚔ HOST A GAME',
  join: '🌀 JOIN A GAME',
  class: '🛡 CHANGE HERO',
  controls: '🎮 CONTROLS',
};

// Floor brightness stays below hazards and above the darkest projectile cores.
const GROUND_PALETTES: Record<TerrainKind, number> = {
  rubble: 0x26201b,
  magma: 0x261b19,
  ember: 0x26201b,
  swamp: 0x1b251d,
  bog: 0x24271c,
  ice: 0x1d2734,
  deathfog: 0x252132,
  tide: 0x172733,
  abyss: 0x222031,
  bloodmire: 0x2c1c22,
  brimstone: 0x2e201b,
};
const GROUND_TINTS: Record<TerrainKind, number> = {
  rubble: 0x6e6052,
  magma: 0x73574e,
  ember: 0x6e6052,
  swamp: 0x53665c,
  bog: 0x636953,
  ice: 0x586a7b,
  deathfog: 0x635b78,
  tide: 0x526a78,
  abyss: 0x5b5873,
  bloodmire: 0x71545f,
  brimstone: 0x755e4d,
};

/**
 * The world point the camera should follow and how far the framed group spreads.
 * The centre is the torus-average of the living party AND the boss (so the enemy
 * stays in frame, not just the host), computed with nearest-copy so it doesn't
 * jump across the wrap seam. `halfSpan` is the farthest framed point from that
 * centre, which drives the dynamic zoom-out.
 */
function frameOf(state: RenderState): { center: Vec2; halfSpan: number; points: Vec2[] } {
  const alive = state.players.filter((p) => p.state !== 'dead');
  const pts: Vec2[] = (alive.length > 0 ? alive : state.players).map((p) => p.pos);
  for (const boss of state.bosses) if (boss.hp > 0) pts.push(boss.pos);
  // Reward room: with no boss to widen the shot, frame the relics + vortex too so
  // the whole chamber reads as a diorama instead of a keyhole around the hero.
  if (state.loot) for (const l of state.loot) pts.push(l.pos);
  if (state.vortex) pts.push(state.vortex.pos);
  // Menu camp: keep the diegetic stations (class effigies…) in frame too.
  if (state.stations) for (const st of state.stations) pts.push(st.pos);
  if (pts.length === 0)
    return { center: { x: ARENA_W / 2, y: ARENA_H / 2 }, halfSpan: 0, points: pts };

  const base = pts[0];
  let sx = 0;
  let sy = 0;
  const copies = pts.map((p) => {
    const c = nearestCopy(p, base);
    sx += c.x;
    sy += c.y;
    return c;
  });
  const avg = { x: sx / copies.length, y: sy / copies.length };
  let halfSpan = 0;
  for (const c of copies) {
    const d = Math.hypot(c.x - avg.x, c.y - avg.y);
    if (d > halfSpan) halfSpan = d;
  }
  return { center: wrapPos(avg), halfSpan, points: pts };
}
