import { drawArenaStrike, type ArenaStrikeArt } from '../pipeline/arenaStrikeVisual';
import { DRAGON_BREATH_SWEEP } from '../../engine/content/dragonAttacks';
import { MOMENTUM_HOLD } from '../../engine/content/martialRules';
import { drawFlurryContact, drawFlowMantle, drawMomentumSparks } from './martialResourceVisual';
import { drawBerserkerChain, drawBerserkerCleave, drawBerserkerFault } from './berserkerVisual';
import { drawCrossingWind, drawMonkSubclassArea } from './monkSubclassVisuals';
import { drawRogueArea } from './rogueVisuals';
import { whisperAfterimage } from '../pipeline/whisperVisuals';
import { drawBardArea, drawBardSupport } from './bardVisuals';
import { drawTentacleArms } from './tentacleVisual';
import { bladeSweepSeconds, drawMeleeReach, isBladeArea, isHeavyStrike } from './meleeVisual';
import {
  BLINK_ARRIVE_TTL,
  BLINK_DEPART_TTL,
  drawBlinkEndpoint,
  type BlinkVariant,
} from './blinkVisual';
import { drawElementalBurst } from './elementalBurst';
import { drawTotemRelease } from './totemVisual';
import {
  drawMonkBurst,
  drawMonkControl,
  drawMonkPull,
  drawMonkState,
  drawMonkStrike,
  drawMonkWind,
  drawMonkWindup,
} from './monkVisual';
import {
  drawForceWake,
  drawLeapContact,
  drawRageEmbers,
  drawWhirlwindCut,
  drawWhirlwindWindup,
} from './barbarianVisual';
import { sub as torusSub } from '../../engine/core/torus';
import { drawSupportSymbol, SUPPORT_COLORS } from '../pipeline/supportVisuals';
/**
 * Warband — visual FX / "juice": telegraphs, floating damage numbers, hit
 * flashes, event bursts and screen shake.
 *
 * Everything is pooled and bounded. The renderer:
 *   1. calls `processEvents(events, camera)` BEFORE drawing the frame,
 *   2. draws entities (querying `flashAmount(id)` for hit-flash intensity),
 *   3. calls `drawTelegraph(...)` for the boss telegraph,
 *   4. calls `update(dtMs)` then `draw(g, camera)` for bursts + damage numbers.
 *
 * Bursts render into a screen-space `Graphics`; damage numbers are pooled `Text`
 * objects living in a container the renderer supplies at construction.
 */
import { MeshSimple, Text, TextStyle, type Texture } from 'pixi.js';
import type { Container, Graphics } from 'pixi.js';
import type {
  GameEvent,
  Telegraph,
  DragonWaveView,
  SkillArea,
  Vec2,
  SupportCueKind,
  BardSupportArt,
  ZoneView,
  GuidedBurstView,
  PlayerView,
} from '../../engine/core/types';
import {
  CORRUPTION_SURGE_WINDUP,
  PLAYER_RADIUS,
  VENT_CRUST_TRANSITION,
} from '../../engine/core/constants';
import { whirlwindRotation } from '../rig/math/barbarianMotion';
import type { Camera } from '../pipeline/camera';
import { clamp } from '../../engine/core/math';

// --- Tunables ---------------------------------------------------------------

const FLOATER_CAP = 80;
const BURST_CAP = 80;
const AREA_FLASH_CAP = 24;

const FLOATER_TTL = 0.8; // s
const FLOATER_RISE_PX = 42; // total rise over its life

const HIT_FLASH_TIME = 0.16; // s
const AREA_FLASH_TTL = 0.45; // s — how long an ability's area cue lingers

function areaFlashTtl(style: SkillArea['style']): number {
  switch (style) {
    case 'bardWhispers':
    case 'bardCrescendo':
    case 'bardShatter':
    case 'bardShatteringRetort':
    case 'bardSecretBreak':
    case 'bardCourage':
      return 0.55;
    case 'barbarianRage':
    case 'undyingRage':
    case 'berserkerFrenzy':
    case 'measuredMadness':
      return 0.52;
    case 'leapTakeoff':
      return 0.27;
    case 'hoardBreak':
    case 'dragonLanding':
      return 0.72;
    case 'barbarianLeap':
    case 'thunderousLeap':
    case 'barbarianWhirlwind':
    case 'berserkerSlam':
    case 'lingeringFault':
    case 'cyclonicFury':
      return 0.58;
    case 'berserkerChain':
    case 'bindingChain':
      return 0.8;
    case 'phaseDepart':
    case 'phaseArrive':
    case 'phaseVeil':
    case 'mirrorShatter':
    case 'doorDepart':
    case 'doorArrive':
      return 0.7;
    case 'deepTentacle':
    case 'dreadReach':
      return 0.9;
    case 'knightTaunt':
    case 'knightWallSet':
    case 'championRush':
    case 'championWind':
    case 'battleRoar':
    case 'battleRally':
    case 'battleSteer':
    case 'battleStep':
    case 'paladinBless':
    case 'paladinWard':
    case 'paladinAnoint':
    case 'knightAegis':
    case 'paladinChain':
    case 'paladinGather':
    case 'paladinCharge':
    case 'paladinHands':
    case 'paladinRescue':
    case 'lightRadiance':
    case 'lightReversal':
    case 'lightFlash':
    case 'lightRescue':
    case 'clericHeal':
    case 'clericMiracle':
    case 'clericBlessing':
      return 0.92;
    case 'blinkDepart':
      return BLINK_DEPART_TTL;
    case 'blinkArrive':
      return BLINK_ARRIVE_TTL;
    case 'lightning':
      return 0.62;
    case 'affixRiftDepart':
    case 'affixRiftArrive':
      return 0.69;
    case 'affixBarbed':
      return 0.76;
    case 'monkPalm':
      return 0.27;
    case 'monkStrike':
    case 'paralyzingBlow':
    case 'monkControlContact':
    case 'monkWindDepart':
    case 'monkWindLand':
      return 0.34;
    case 'monkBurst':
    case 'deathTouch':
    case 'monkPullContact':
      return 0.48;
    case 'lifeReproach':
    case 'lifeReproving':
    case 'axeSwing':
    case 'cleave':
    case 'daggerSlash':
    case 'holyStrike':
      return 0.58;
    case 'moonClaw':
      return 0.68;
    case 'fireball':
      return 0.63;
    case 'frostNova':
    case 'rollBurst':
    case 'druidCyclone':
    case 'druidTempest':
    case 'druidBloom':
    case 'druidEarth':
    case 'druidPounce':
    case 'druidBramble':
    case 'druidTransplant':
    case 'druidUproot':
    case 'moonFormShift':
    case 'druidRoar':
    case 'magePolarVortex':
    case 'chaosTides':
    case 'graviticTides':
    case 'dragonBreath':
    case 'drivingBreath':
    case 'draconicScales':
    case 'beastBond':
    case 'rescuingBond':
    case 'thornHail':
    case 'drivingHail':
    case 'quarryShatter':
    case 'beastPounce':
    case 'entropyFold':
    case 'entropyUnfold':
    case 'thoughtBreak':
    case 'fiendSiphon':
    case 'fiendClaim':
    case 'hellfireMeteor':
    case 'hellishRebuke':
    case 'infernalCataclysm':
    case 'hellishRetort':
    case 'infernalRetort':
    case 'darkBlessing':
    case 'eternalPact':
    case 'moltenReprisal':
    case 'mageSupernova':
    case 'sorcererMeteor':
    case 'sorcererExtinction':
    case 'mageSculpt':
    case 'mageRetort':
    case 'mageWard':
    case 'mageReversal':
    case 'mageShield':
    case 'mageBlinkWard':
    case 'druidMaul':
    case 'druidFrostContact':
    case 'druidGust':
    case 'druidWinterGale':
    case 'mageCold':
      return 0.68;
    default:
      return AREA_FLASH_TTL;
  }
}

/** A boss cast shakes the camera when its telegraph is a heavy impact shape AND
 * it hits hard enough (item 63). Data-driven off the cast event's shape/damage so
 * every boss — including all expansion bosses and any future one — is covered with
 * no per-ability-id list to maintain. */
const HEAVY_CAST_SHAPES = new Set(['pbaoe', 'line', 'circleAtTarget']);
const HEAVY_CAST_MIN_DAMAGE = 40;
function isHeavyBossCast(shape: string | undefined, damage: number | undefined): boolean {
  return shape != null && HEAVY_CAST_SHAPES.has(shape) && (damage ?? 0) >= HEAVY_CAST_MIN_DAMAGE;
}

/** Confetti palette for the post-win fireworks. */
const FIREWORK_COLORS = [0xffe066, 0xff7a6e, 0x8fd3ff, 0x9c5cf0, 0x66ff88, 0xf2c14e];
// Somber palette for the defeat lap — dim ash-grey + a bruised crimson, the desaturated
// counterpoint to the bright fireworks.
const DEFEAT_COLORS = [0x5a5f68, 0x6a2b30, 0x8a7f86, 0x3f434b];

// --- Pooled objects ---------------------------------------------------------

interface Floater {
  active: boolean;
  world: Vec2;
  age: number;
  offsetX: number;
  targetId?: number;
  text: Text;
}

interface Burst {
  active: boolean;
  world: Vec2;
  age: number;
  ttl: number;
  startR: number; // world units
  endR: number; // world units
  color: number;
  alpha0: number;
  filled: boolean;
  lineWidth: number;
  glyph?: SupportCueKind;
  rise: number; // screen px the burst floats upward over its life
}

/** A short-lived cue that flashes a player/boss ability's effect area. */
interface AreaFlash {
  sourceId?: number;
  active: boolean;
  area: SkillArea;
  color: number;
  age: number;
}

interface SupportFlash {
  sourceId: number;
  targetId: number;
  from: Vec2;
  pos: Vec2;
  kinds: SupportCueKind[];
  bardArts?: BardSupportArt[];
  natureRelay?: boolean;
  radiant?: boolean;
  mageTransfer?: boolean;
  vampiric?: boolean;
  spellWeave?: boolean;
  age: number;
}

export const MATERIAL_TEXTURE_NAMES = [
  'dragon-breath',
  'ancient-dragon-breath',
  'fireball-burst',
  'meteor-impact',
  'frost-nova',
  'wind-gust',
  'dragon-wind-front',
  'dragon-impact-front',
  'wind-vortex',
  'volcanic-eruption',
  'cold-cone',
  'ion-trail',
  'grit-wave',
  'arcane-refraction',
  'arcane-shield',
  'life-transfer',
  'arcane-bind',
  'oath-chain',
  'pounce-turf',
  'roar-pressure',
  'root-bed',
  'briar-bed',
  'spring-water',
  'recovery-grove',
  'leaf-burst',
  'scale-embers',
  'chaos-tide',
  'gravitic-tide',
  'wild-ward',
  'hex-field',
  'barbarian-rage',
  'barbarian-leap',
  'thunderous-leap',
  'barbarian-whirlwind',
  'cyclonic-fury',
  'martial-pressure',
  'palm-water',
  'ground-vapor',
  'bard-shelter',
  'bard-rally',
  'whisper-mist',
  'valor-resonance',
  'bard-flourish',
  'bard-sweeping-flourish',
  'bard-courage',
  'terror-veil',
] as const;

type MaterialTexture = (typeof MATERIAL_TEXTURE_NAMES)[number];
export type MaterialTextures = Partial<Record<MaterialTexture, Texture>>;

const MATERIAL_COLS = 4;
const MATERIAL_ROWS = 6;
const MATERIAL_SIZE = 112;
const WEDGE_ANGLES = 36;
const WEDGE_RINGS = 8;

function materialMesh(texture: Texture, wedge: boolean): MeshSimple {
  const across = wedge ? WEDGE_ANGLES : 1;
  const along = wedge ? WEDGE_RINGS : 1;
  const length = (across + 1) * (along + 1) * 2;
  const indices = new Uint32Array(across * along * 6);
  for (let i = 0; i < across; i++)
    for (let j = 0; j < along; j++) {
      const a = i * (along + 1) + j;
      const b = a + along + 1;
      indices.set([a, b, a + 1, a + 1, b, b + 1], (i * along + j) * 6);
    }
  return new MeshSimple({
    texture,
    vertices: new Float32Array(length),
    uvs: new Float32Array(length),
    indices,
  });
}

export class Fx {
  // The alternate is available to the visual comparison fixture.
  blinkVariant: BlinkVariant = 'shutter';
  private supportFlashes: SupportFlash[] = [];
  private readonly floaters: Floater[] = [];
  private readonly bursts: Burst[] = [];
  private readonly areaFlashes: AreaFlash[] = [];
  private readonly flashes = new Map<number, number>();

  private readonly materialMeshes = {
    radial: [] as MeshSimple[],
    wedge: [] as MeshSimple[],
    field: [] as MeshSimple[],
    fieldWedge: [] as MeshSimple[],
  };
  private materialUsed = { radial: 0, wedge: 0, field: 0, fieldWedge: 0 };

  constructor(
    textLayer: Container,
    private readonly materialLayer?: Container,
    private readonly materialTextures: MaterialTextures = {},
    private readonly fieldMaterialLayer?: Container,
    private readonly strikeArt: ArenaStrikeArt = {},
  ) {
    for (let i = 0; i < FLOATER_CAP; i++) {
      const text = new Text({
        text: '',
        style: new TextStyle({
          fontFamily: 'system-ui, sans-serif',
          fontSize: 16,
          fontWeight: '700',
          fill: 0xffffff,
          align: 'center',
          stroke: { color: 0x000000, width: 3 },
        }),
      });
      text.anchor.set(0.5);
      text.visible = false;
      textLayer.addChild(text);
      this.floaters.push({ active: false, world: { x: 0, y: 0 }, age: 0, offsetX: 0, text });
    }
    for (let i = 0; i < BURST_CAP; i++) {
      this.bursts.push({
        active: false,
        world: { x: 0, y: 0 },
        age: 0,
        ttl: 0,
        startR: 0,
        endR: 0,
        color: 0xffffff,
        alpha0: 1,
        filled: false,
        lineWidth: 2,
        rise: 0,
      });
    }
    for (let i = 0; i < AREA_FLASH_CAP; i++) {
      this.areaFlashes.push({
        active: false,
        area: {
          kind: 'circle',
          origin: { x: 0, y: 0 },
          angle: 0,
          range: 0,
          radius: 0,
          halfAngle: 0,
        },
        color: 0xffffff,
        age: 0,
      });
    }
  }

  // --- Events -> FX ---------------------------------------------------------

  processEvents(events: GameEvent[], camera: Camera): void {
    for (const e of events) {
      switch (e.t) {
        case 'hit': {
          if (e.shadowContact)
            this.spawnAreaFlash(
              {
                kind: 'circle',
                style: 'shadowPrecision',
                origin: e.pos,
                radius: 24,
                angle: 0,
                range: 0,
                halfAngle: 0,
              },
              0xeae0ff,
            );
          const dmg = Math.round(e.amount);
          // item 5: crits and backstabs read distinctly in the floating combat text —
          // crits pop bigger + gold with a bang; backstabs flash a sharper orange.
          let color = e.side === 'player' ? 0xff5a5a : 0xffe066;
          let str = String(dmg);
          let scale = 1;
          if (e.echoingCut) color = 0xe4bdff;
          else if (e.poisonTick) color = 0xcbe87b;
          else if (e.crit) {
            color = 0xffd23f;
            str = `${dmg}!`;
            scale = 1.5;
          } else if (e.backstab) {
            color = 0xff8a3d;
            scale = 1.25;
          }
          this.spawnFloater(e.pos, str, color, scale, e.targetId);
          this.flashes.set(e.targetId, HIT_FLASH_TIME);
          if (e.amount >= 40 || e.crit) {
            camera.addShake(clamp(e.amount * (e.crit ? 0.12 : 0.08), 2, 10));
          }
          break;
        }
        case 'support': {
          if (e.rage) break;
          if (e.preparedContact) {
            for (let i = 0; i < 2; i++)
              this.spawnBurst(e.pos, {
                startR: 3 + i * 5,
                endR: 32 + i * 10,
                ttl: 0.36 + i * 0.13,
                color: i === 0 ? 0xfff2c0 : 0xffac49,
                alpha0: 0.82,
                filled: false,
              });
            break;
          }
          const existing = this.supportFlashes.find(
            (f) => f.age === 0 && f.sourceId === e.sourceId && f.targetId === e.targetId,
          );
          if (existing) {
            if (!existing.kinds.includes(e.kind)) existing.kinds.push(e.kind);
            if (e.bardArt && !existing.bardArts?.includes(e.bardArt))
              (existing.bardArts ??= []).push(e.bardArt);
            existing.natureRelay ||= e.natureRelay;
            existing.radiant ||= e.radiant;
            existing.mageTransfer ||= e.mageTransfer;
            existing.spellWeave ||= e.spellWeave;
          } else {
            if (this.supportFlashes.length >= 32) this.supportFlashes.shift();
            this.supportFlashes.push({
              sourceId: e.sourceId,
              targetId: e.targetId,
              from: { ...e.from },
              pos: { ...e.pos },
              kinds: [e.kind],
              bardArts: e.bardArt ? [e.bardArt] : undefined,
              natureRelay: e.natureRelay,
              radiant: e.radiant,
              mageTransfer: e.mageTransfer,
              spellWeave: e.spellWeave,
              age: 0,
            });
          }
          break;
        }
        case 'heal': {
          this.spawnFloater(
            e.pos,
            '+' + Math.round(e.amount),
            e.vampiricFrom ? 0xff9dae : 0x66ff88,
          );
          if (e.vampiricFrom?.length) {
            for (const from of e.vampiricFrom) {
              if (this.supportFlashes.length >= 32) this.supportFlashes.shift();
              this.supportFlashes.push({
                sourceId: 0,
                targetId: e.targetId,
                from,
                pos: e.pos,
                kinds: ['heal'],
                vampiric: true,
                age: 0,
              });
            }
            break;
          }
          if (e.riftOrigin) {
            if (this.supportFlashes.length >= 32) this.supportFlashes.shift();
            this.supportFlashes.push({
              sourceId: 0,
              targetId: e.targetId,
              from: e.riftOrigin,
              pos: e.pos,
              kinds: ['heal'],
              natureRelay: true,
              age: 0,
            });
            break;
          }
          if (e.bardReceipt) break;
          this.spawnBurst(e.pos, {
            startR: 4,
            endR: 26,
            ttl: 0.5,
            color: 0x66ff88,
            glyph: 'heal',
            alpha0: 0.4,
            filled: false,
            lineWidth: 2,
          });
          break;
        }
        case 'cast': {
          if (
            e.visualStyle === 'bardInspiration' ||
            e.visualStyle === 'bardHymn' ||
            e.visualStyle === 'bardBolster' ||
            e.visualStyle === 'bardRefrain' ||
            e.visualStyle === 'bardHealingWord' ||
            e.visualStyle === 'bardWhispers' ||
            e.visualStyle === 'barbarianRage' ||
            e.visualStyle === 'berserkerFrenzy' ||
            e.visualStyle === 'berserkerSlam' ||
            e.visualStyle === 'berserkerChain' ||
            e.visualStyle === 'barbarianLeap' ||
            e.visualStyle === 'barbarianWhirlwind' ||
            e.visualStyle === 'monkStrike' ||
            e.visualStyle === 'monkWind' ||
            e.visualStyle === 'monkBurst' ||
            e.visualStyle === 'wavePalm' ||
            e.visualStyle === 'wholeness' ||
            e.visualStyle === 'shadowDart' ||
            e.visualStyle === 'shadowStep' ||
            e.visualStyle === 'shadowCloud' ||
            e.visualStyle === 'shadowStrike' ||
            e.visualStyle === 'rogueBackstab' ||
            e.visualStyle === 'rogueAssassinate' ||
            e.visualStyle === 'rogueShadowstep' ||
            e.visualStyle === 'rogueVial' ||
            e.visualStyle === 'rogueDeathStrike' ||
            e.visualStyle === 'rogueDeadlyThrow' ||
            e.visualStyle === 'rogueCoating' ||
            e.visualStyle === 'rogueSmoke' ||
            e.visualStyle === 'rogueMageHand' ||
            e.visualStyle === 'rogueSnare' ||
            e.visualStyle === 'rogueMirrorCut' ||
            e.visualStyle === 'rogueSpellShield' ||
            e.visualStyle === 'totemBear' ||
            e.visualStyle === 'totemWolf' ||
            e.visualStyle === 'totemMend' ||
            e.visualStyle === 'totemEarth'
          )
            break;
          const color = e.side === 'player' ? 0x8fd3ff : 0xff8a3d;
          this.spawnBurst(e.pos, {
            startR: 2,
            endR: 21,
            ttl: 0.3,
            color,
            alpha0: 0.23,
            filled: true,
          });
          if (e.side === 'boss' && isHeavyBossCast(e.shape, e.damage)) camera.addShake(8);
          break;
        }
        case 'skillArea': {
          if (!e.area.travellingBarrage) this.spawnAreaFlash(e.area, e.color, e.sourceId);
          break;
        }
        case 'spawn': {
          // A summoned add "arrives" — a quick rising puff at its spawn point.
          this.spawnBurst(e.pos, {
            startR: 4,
            endR: 34,
            ttl: 0.45,
            color: 0x8a6cff,
            alpha0: 0.7,
            filled: false,
            lineWidth: 3,
            rise: 18,
          });
          break;
        }
        case 'death': {
          if (e.kind === 'boss') {
            this.spawnBurst(e.pos, {
              startR: 12,
              endR: 300,
              ttl: 0.9,
              color: 0xff3b30,
              alpha0: 0.9,
              filled: false,
              lineWidth: 6,
            });
            camera.addShake(24);
          } else {
            const color = e.kind === 'player' ? 0xdddddd : 0x9aa0a8;
            this.spawnBurst(e.pos, {
              startR: 6,
              endR: e.kind === 'player' ? 64 : 46,
              ttl: 0.5,
              color,
              alpha0: 0.8,
              filled: false,
              lineWidth: 3,
            });
          }
          break;
        }
        case 'revive': {
          this.spawnBurst(e.pos, {
            startR: 4,
            endR: 20,
            ttl: 0.7,
            color: 0x66ff88,
            glyph: 'heal',
            alpha0: 0.9,
            filled: true,
            rise: 34,
          });
          break;
        }
        case 'downed': {
          this.spawnBurst(e.pos, {
            startR: 8,
            endR: 40,
            ttl: 0.4,
            color: 0x808088,
            alpha0: 0.6,
            filled: false,
            lineWidth: 2,
          });
          break;
        }
        case 'dodge': {
          if (e.leap || e.monkWind) break;
          this.spawnBurst(e.pos, {
            startR: 6,
            endR: 42,
            ttl: 0.35,
            color: 0xcfd8e3,
            alpha0: 0.6,
            filled: false,
            lineWidth: 2,
          });
          break;
        }
        case 'fontRescue': {
          this.spawnFloater(e.pos, 'FONT RESCUE', 0x9dffcf);
          break;
        }
        case 'reflection': {
          if (e.parryAngle !== undefined) {
            this.spawnAreaFlash(
              {
                kind: 'circle',
                style: 'flowDeflect',
                origin: e.pos,
                angle: e.parryAngle,
                range: 49,
                radius: 20,
                halfAngle: 0,
              },
              0xbfffe1,
            );
            break;
          }
          this.spawnFloater(e.pos, 'REFLECT', 0xffe690);
          this.spawnBurst(e.pos, {
            startR: 12,
            endR: 40,
            ttl: 0.3,
            color: 0xffe690,
            alpha0: 0.8,
            filled: false,
            lineWidth: 3,
          });
          break;
        }
        case 'mirrorShatter': {
          if (e.targetId !== undefined) break;
          this.spawnAreaFlash(
            {
              kind: 'circle',
              style: 'mirrorShatter',
              origin: e.pos,
              angle: e.angle,
              radius: 33,
              range: 0,
              halfAngle: 0,
            },
            0xebd5ff,
          );
          break;
        }
        case 'phaseOrigin':
          break;
        case 'spellGuidance': {
          this.spawnFloater(e.pos, 'STEER SPELL', 0xffdc89);
          break;
        }
        case 'silenceBreak': {
          this.spawnFloater(e.pos, 'SILENCE BROKEN', 0x8fd3ff);
          this.spawnBurst(e.pos, {
            startR: 8,
            endR: 50,
            ttl: 0.6,
            color: 0x8fd3ff,
            alpha0: 0.85,
            filled: false,
            lineWidth: 3,
          });
          break;
        }
        case 'fieldDispel': {
          this.spawnBurst(e.pos, {
            startR: e.radius,
            endR: 8,
            ttl: 0.65,
            color: 0x8fd3ff,
            alpha0: 0.85,
            filled: false,
            lineWidth: 4,
          });
          this.spawnFloater(e.pos, 'DISPELLED', 0x8fd3ff);
          break;
        }
        case 'blink': {
          if (e.presentation === 'affixRift') {
            const delta = torusSub(e.to, e.from);
            for (const [origin, style] of [
              [e.from, 'affixRiftDepart'],
              [e.to, 'affixRiftArrive'],
            ] as const) {
              this.spawnAreaFlash(
                {
                  kind: 'circle',
                  style,
                  origin,
                  radius: (e.bodyRadius ?? 45) * 1.18,
                  angle: Math.atan2(delta.y, delta.x),
                  range: 0,
                  halfAngle: 0,
                },
                0xb99cff,
              );
            }
            break;
          }
          if (e.presentation === 'rogueShadow' || e.presentation === 'rogueDeath') {
            const delta = torusSub(e.to, e.from);
            const angle = Math.atan2(delta.y, delta.x);
            const grand = e.presentation === 'rogueDeath';
            for (const [origin, style] of [
              [e.from, 'shadowDepart'],
              [e.to, 'shadowArrive'],
            ] as const)
              this.spawnAreaFlash(
                {
                  kind: 'circle',
                  style,
                  origin,
                  angle,
                  radius: grand ? 50 : 34,
                  range: 0,
                  halfAngle: 0,
                  amplified: grand,
                },
                grand ? 0xeca5a8 : 0xb6a8d0,
              );
            break;
          }
          if (e.presentation === 'shadow') {
            const travel = torusSub(e.to, e.from);
            const angle = Math.atan2(travel.y, travel.x);
            if (Math.hypot(travel.x, travel.y) > 1)
              this.spawnAreaFlash(
                {
                  kind: 'circle',
                  style: 'shadowDepart',
                  origin: e.from,
                  angle,
                  radius: 30,
                  range: 0,
                  halfAngle: 0,
                },
                0xbfa1f8,
              );
            this.spawnAreaFlash(
              {
                kind: 'circle',
                style: 'shadowArrive',
                origin: e.to,
                angle,
                radius: 27,
                range: 0,
                halfAngle: 0,
              },
              0xbfa1f8,
            );
            break;
          }
          if (e.presentation === 'entropy') {
            const travel = torusSub(e.to, e.from);
            const angle = Math.atan2(travel.y, travel.x);
            for (const [pos, style] of [
              [e.from, 'entropyFold'],
              [e.to, 'entropyUnfold'],
            ] as const)
              this.spawnAreaFlash(
                { kind: 'circle', style, origin: pos, angle, radius: 38, range: 0, halfAngle: 0 },
                0xafdddb,
              );
            break;
          }
          if (e.presentation === 'phase') {
            const travel = torusSub(e.to, e.from);
            const angle = Math.atan2(travel.y, travel.x);
            const endpoint = (pos: Vec2, style: 'phaseDepart' | 'phaseArrive' | 'phaseVeil') =>
              this.spawnAreaFlash(
                { kind: 'circle', style, origin: pos, angle, radius: 34, range: 0, halfAngle: 0 },
                0xeab6ff,
              );
            if (Math.hypot(travel.x, travel.y) > 1) {
              endpoint(e.from, 'phaseDepart');
              endpoint(e.to, 'phaseArrive');
            }
            if (e.phased) endpoint(e.to, 'phaseVeil');
            break;
          }
          if (e.presentation === 'door' || e.presentation === 'doorRelocation') {
            const travel = torusSub(e.to, e.from);
            if (Math.hypot(travel.x, travel.y) <= 1) break;
            const angle = Math.atan2(travel.y, travel.x);
            const radius = e.presentation === 'door' ? 29 : 20;
            this.spawnAreaFlash(
              {
                kind: 'circle',
                style: 'doorDepart',
                origin: e.from,
                angle,
                radius,
                range: 0,
                halfAngle: 0,
              },
              0xc6aeff,
            );
            this.spawnAreaFlash(
              {
                kind: 'circle',
                style: 'doorArrive',
                origin: e.to,
                angle,
                radius,
                range: 0,
                halfAngle: 0,
              },
              0x8ddbf7,
            );
            break;
          }
          if (e.presentation === 'mage') {
            const travel = torusSub(e.to, e.from);
            const endpoint = (pos: Vec2, style: 'blinkDepart' | 'blinkArrive') =>
              this.spawnAreaFlash(
                {
                  kind: 'circle',
                  style,
                  origin: { ...pos },
                  angle: 0,
                  range: 0,
                  radius: 0,
                  halfAngle: 0,
                },
                0xb999f1,
              );
            if (Math.hypot(travel.x, travel.y) > 8) endpoint(e.from, 'blinkDepart');
            endpoint(e.to, 'blinkArrive');
            if (e.warded)
              this.spawnAreaFlash(
                {
                  kind: 'circle',
                  style: 'mageBlinkWard',
                  origin: { ...e.to },
                  angle: 0,
                  range: 0,
                  radius: 24,
                  halfAngle: 0,
                },
                0xbbd5ff,
              );
            break;
          }
          const puff = {
            startR: 6,
            endR: 40,
            ttl: 0.4,
            color: 0x9c5cf0,
            alpha0: 0.6,
            filled: false,
            lineWidth: 2,
          } as const;
          this.spawnBurst(e.from, puff);
          this.spawnBurst(e.to, puff);
          break;
        }
        case 'enrage': {
          this.spawnBurst(e.pos, {
            startR: 10,
            endR: 220,
            ttl: 0.6,
            color: 0xff3b30,
            alpha0: 0.8,
            filled: false,
            lineWidth: 5,
          });
          camera.addShake(16);
          break;
        }
        case 'projectile': {
          this.spawnBurst(e.pos, {
            startR: 1,
            endR: 14,
            ttl: 0.2,
            color: 0xffffff,
            alpha0: 0.4,
            filled: true,
          });
          break;
        }
        case 'stunResist': {
          // Diminishing returns kicked in — the target shrugged the stun off.
          this.spawnFloater(e.pos, 'RESIST', 0xc9d2de);
          this.spawnBurst(e.pos, {
            startR: 10,
            endR: 34,
            ttl: 0.3,
            color: 0xc9d2de,
            alpha0: 0.5,
            filled: false,
            lineWidth: 2,
          });
          break;
        }
        case 'dummyReset': {
          // The practice dummy pops back up.
          this.spawnFloater(e.pos, 'AGAIN!', 0xc9a86a);
          this.spawnBurst(e.pos, {
            startR: 4,
            endR: 46,
            ttl: 0.5,
            color: 0xc9a86a,
            alpha0: 0.7,
            filled: false,
            lineWidth: 3,
            rise: 20,
          });
          break;
        }
        case 'fightStart': {
          // A fight just began — a heroic beat: a camera thump and an amber ring
          // blooming up at the boss, so the encounter opens with intent (the boss-name
          // "Get ready" banner is raised by GameView from this same event).
          camera.addShake(10);
          this.spawnFloater(e.pos, 'FIGHT!', 0xffd23f);
          this.spawnBurst(e.pos, {
            startR: 8,
            endR: 260,
            ttl: 0.7,
            color: 0xffcf5a,
            alpha0: 0.75,
            filled: false,
            lineWidth: 5,
            rise: 12,
          });
          break;
        }
        case 'victory': {
          // The fight is won — kick off a procedural fireworks celebration that
          // update() keeps feeding for a couple of seconds (the victory lap).
          this.celebration = { age: -(e.delay ?? 0), dur: 2.6, sinceLast: 0, center: { ...e.pos } };
          break;
        }
        case 'defeat': {
          // The party wiped — a SOMBER collapse, distinct from the victory fireworks: a
          // hard camera thump, a dark shockwave IMPLODING inward at the victorious boss,
          // and a slow rain of grey embers that updateDefeat() feeds for the defeat lap
          // (the "The warband falls" banner is raised by GameView from this event).
          this.defeat = { age: 0, dur: 2.2, sinceLast: 0, center: { ...e.pos } };
          camera.addShake(20);
          this.spawnFloater(e.pos, 'DEFEAT', 0xc0555a);
          this.spawnBurst(e.pos, {
            startR: 380,
            endR: 30,
            ttl: 1.0,
            color: 0x6a2b30,
            alpha0: 0.8,
            filled: false,
            lineWidth: 6,
          });
          break;
        }
        case 'deadline': {
          // Hardcore kill-deadline expired (item 11) — the clock beat the band. A
          // hard red shockwave + "TIME'S UP" on the final frame before defeat.
          camera.addShake(24);
          this.spawnFloater(e.pos, "TIME'S UP", 0xff4136);
          this.spawnBurst(e.pos, {
            startR: 20,
            endR: 420,
            ttl: 0.9,
            color: 0xff4136,
            alpha0: 0.85,
            filled: false,
            lineWidth: 6,
          });
          break;
        }
        case 'telegraph':
          // Persistent boss telegraph is drawn from `boss.telegraph`; nothing here.
          break;
        case 'lairEvent':
          camera.addShake(4);
          break;
        case 'corruption': {
          // A mid-fight corruption beat fired — a big themed shockwave + a name
          // floater at the party's heart. Benevolent beats (a healing rift) read
          // green and shake softly; hostile ones read violet and hit harder.
          const color = e.good ? 0x7dffa0 : 0x9b6cff;
          this.spawnFloater(e.pos, e.name.toUpperCase(), color);
          if (
            e.kind === 'enrageSurge' ||
            e.kind === 'healingRift' ||
            e.kind === 'telegraphRain' ||
            e.kind === 'collapsingArena' ||
            e.kind === 'ventEruption' ||
            e.kind === 'addSwarm'
          ) {
            camera.addShake(e.kind === 'collapsingArena' ? 5 : 2);
            break;
          }
          this.spawnBurst(e.pos, {
            startR: 14,
            endR: 320,
            ttl: 0.85,
            color,
            alpha0: 0.8,
            filled: false,
            lineWidth: 5,
          });
          camera.addShake(e.good ? 8 : 18);
          break;
        }
      }
    }
  }

  /** Live fireworks state during the post-win victory lap (null = none). */
  private celebration: { age: number; dur: number; sinceLast: number; center: Vec2 } | null = null;

  /** Live somber-ember state during the post-wipe defeat lap (null = none). */
  private defeat: { age: number; dur: number; sinceLast: number; center: Vec2 } | null = null;

  /** Feed the defeat embers: slow, dim, desaturated motes sinking around the fallen
   *  party — the visual opposite of the victory fireworks (down, grey, sparse). */
  private updateDefeat(dt: number): void {
    const c = this.defeat;
    if (!c) return;
    c.age += dt;
    c.sinceLast += dt;
    if (c.age >= c.dur) {
      this.defeat = null;
      return;
    }
    while (c.sinceLast >= 0.16) {
      c.sinceLast -= 0.16;
      const ang = Math.random() * Math.PI * 2;
      const d = 40 + Math.random() * 320;
      const pos = { x: c.center.x + Math.cos(ang) * d, y: c.center.y + Math.sin(ang) * d };
      const color = DEFEAT_COLORS[(Math.random() * DEFEAT_COLORS.length) | 0];
      this.spawnBurst(pos, {
        startR: 2,
        endR: 20 + Math.random() * 30,
        ttl: 0.7 + Math.random() * 0.4,
        color,
        alpha0: 0.5,
        filled: Math.random() < 0.25,
        lineWidth: 2,
        rise: -(14 + Math.random() * 20), // sinks DOWNWARD (embers falling), unlike fireworks
      });
    }
  }

  /** Feed the victory fireworks: colorful bursts raining around the arena. */
  private updateCelebration(dt: number): void {
    const c = this.celebration;
    if (!c) return;
    const announced = c.age > 0;
    c.age += dt;
    if (c.age <= 0) return;
    if (!announced) this.spawnFloater(c.center, 'VICTORY!', 0xffe066);
    c.sinceLast += dt;
    if (c.age >= c.dur) {
      this.celebration = null;
      return;
    }
    while (c.sinceLast >= 0.11) {
      c.sinceLast -= 0.11;
      const ang = Math.random() * Math.PI * 2;
      const d = 60 + Math.random() * 360;
      const pos = { x: c.center.x + Math.cos(ang) * d, y: c.center.y + Math.sin(ang) * d };
      const color = FIREWORK_COLORS[(Math.random() * FIREWORK_COLORS.length) | 0];
      this.spawnBurst(pos, {
        startR: 3,
        endR: 40 + Math.random() * 70,
        ttl: 0.55 + Math.random() * 0.3,
        color,
        alpha0: 0.85,
        filled: Math.random() < 0.35,
        lineWidth: 3,
        rise: 24 + Math.random() * 30,
      });
    }
  }

  // --- Telegraph ------------------------------------------------------------

  private waveFan(
    g: Graphics,
    origin: Vec2,
    angle: number,
    halfAngle: number,
    radius: number,
    reach: number[],
    progress: number,
  ): Graphics {
    g.moveTo(origin.x, origin.y);
    for (const [i, limit] of reach.entries()) {
      const direction = angle + ((2 * i) / (reach.length - 1) - 1) * halfAngle;
      const distance = radius * Math.min(limit, progress);
      g.lineTo(
        origin.x + Math.cos(direction) * distance,
        origin.y + Math.sin(direction) * distance,
      );
    }
    return g.closePath();
  }

  /**
   * Draw the boss telegraph in screen space. The inner "danger" region fills as
   * `remainingWindup -> 0`; the color lerps orange -> red as it fills. At impact
   * the shape is drawn fully lit.
   */
  drawTelegraph(g: Graphics, t: Telegraph, camera: Camera): void {
    const total = Math.max(t.totalWindup, 1e-6);
    const frac = clamp(1 - t.remainingWindup / total, 0, 1);
    const active = t.remainingWindup <= 0.02;
    const color = lerpColor(0xff9a3d, 0xff2b2b, frac);
    const fillAlpha = active ? 0.55 : 0.16 + 0.24 * frac;
    const s = camera.scale;

    if (t.arenaMark) {
      drawArenaStrike(
        g,
        t.arenaMark,
        camera.worldToScreen(t.target),
        s,
        frac,
        'warning',
        this.strikeArt,
      );
      return;
    }

    if (t.overcharged) this.drawOverchargedSparks(g, t, camera, frac);

    if (t.kind === 'circle') {
      const c = camera.worldToScreen(t.target);
      const R = t.radius * s;
      if (t.dragonWarning === 'landing' || t.dragonWarning === 'gust') {
        const landing = t.dragonWarning === 'landing';
        const tint = landing ? 0xe6a069 : 0xc4dfdb;
        const core = (t.dragonLandingCore ?? t.radius * 0.34) * s;
        g.circle(c.x, c.y, R).fill({ color: tint, alpha: 0.08 + frac * 0.08 });
        if (landing) g.circle(c.x, c.y, core).fill({ color: 0xd4723b, alpha: 0.15 + frac * 0.28 });
        for (let i = 0; i < 36; i++) {
          const angle = i * 2.399963;
          const reach = core + (R - core) * ((frac + i * 0.618) % 1);
          const length = (5 + (i % 7)) * s;
          const dx = Math.cos(angle),
            dy = Math.sin(angle);
          g.moveTo(c.x + dx * (reach - length), c.y + dy * (reach - length))
            .quadraticCurveTo(
              c.x + dx * reach - dy * 3 * s,
              c.y + dy * reach + dx * 3 * s,
              c.x + dx * reach,
              c.y + dy * reach,
            )
            .stroke({ color: tint, width: Math.max(1, s * 2), alpha: 0.19 + frac * 0.46 });
        }
        return;
      }
      if (t.dragonFireball) {
        g.circle(c.x, c.y, R).fill({ color: 0xc64023, alpha: 0.14 + 0.15 * frac });
        for (let i = 0; i < 32; i++) {
          const progress = (frac * 1.4 + i * 0.618) % 1;
          const angle = i * 2.399963 + 0.65 * progress;
          const emberR = R * (0.47 + 0.5 * progress);
          const x = c.x + emberR * Math.cos(angle);
          const y = c.y + emberR * Math.sin(angle);
          const spark = Math.sin(progress * Math.PI);
          g.moveTo(x - Math.cos(angle) * R * 0.075, y - Math.sin(angle) * R * 0.075)
            .quadraticCurveTo(x - 3 * s, y - 4 * s, x, y)
            .stroke({
              color: i % 3 ? 0xff7a35 : 0xffd284,
              width: 1.4 + spark,
              alpha: 0.38 + spark * 0.54,
            });
        }
        return;
      }
      g.circle(c.x, c.y, R).stroke({ width: 2, color, alpha: 0.9 });
      g.circle(c.x, c.y, Math.max(0.001, R * frac)).fill({ color, alpha: fillAlpha });
    } else if (t.kind === 'cone') {
      const o = camera.worldToScreen(t.origin);
      const R = t.range * s;
      if (t.dragonWarning === 'tail') {
        this.waveFan(g, o, t.angle, t.halfAngle, R, Array<number>(37).fill(1), 1).fill({
          color: 0xd38255,
          alpha: 0.18 + frac * 0.18,
        });
        const heading = t.angle + t.halfAngle - 2 * t.halfAngle * frac;
        for (let i = 0; i < 18; i++) {
          const angle = t.angle + t.halfAngle * (i / 8.5 - 1);
          const distance = R * (0.77 + (i % 4) * 0.068);
          g.circle(
            o.x + Math.cos(angle) * distance,
            o.y + Math.sin(angle) * distance,
            (1.8 + (i % 3)) * s,
          ).fill({ color: 0xffc482, alpha: Math.max(0.21, 0.8 - Math.abs(angle - heading)) });
        }
        return;
      }
      if (t.waveReach) {
        // Give the live sweep a heat stain and let streaks mark its starting side.
        this.waveFan(g, o, t.angle, t.halfAngle, R, t.waveReach, 1)
          .fill({ color: 0xb64022, alpha: 0.23 + frac * 0.13 })
          .stroke({ width: 1.5, color: 0xf19e61, alpha: 0.7 });
        const start = t.angle - DRAGON_BREATH_SWEEP;
        const span = t.halfAngle - DRAGON_BREATH_SWEEP;
        for (const [i, limit] of t.waveReach.entries()) {
          const angle = t.angle + t.halfAngle * ((2 * i) / (t.waveReach.length - 1) - 1);
          const dx = Math.cos(angle),
            dy = Math.sin(angle);
          const warm = Math.abs(angle - start) <= span;
          const push = (frac * 1.7 + i * 0.618) % 1;
          const edge = limit * R;
          if (edge < 18 * s) continue;
          const x = o.x + dx * edge,
            y = o.y + dy * edge;
          const end = edge * (0.35 + push * 0.64);
          const length = (9 + (i % 5) * 4) * s;
          g.moveTo(o.x + dx * Math.max(0, end - length), o.y + dy * Math.max(0, end - length))
            .quadraticCurveTo(
              o.x + dx * (end - length * 0.22) - dy * 3 * s,
              o.y + dy * (end - length * 0.22) + dx * 3 * s,
              o.x + dx * end,
              o.y + dy * end,
            )
            .stroke({
              color: warm ? 0xffb362 : 0xe78251,
              width: 1.4 + push * 2,
              alpha: warm ? 0.68 : 0.42,
            });
          g.circle(x, y, (1.3 + (i % 3) * 0.5) * s).fill({
            color: warm ? 0xffd395 : 0xff955a,
            alpha: 0.42 + 0.33 * push,
          });
        }
        return;
      }
      const a0 = t.angle - t.halfAngle;
      const a1 = t.angle + t.halfAngle;
      g.moveTo(o.x, o.y)
        .arc(o.x, o.y, R, a0, a1)
        .lineTo(o.x, o.y)
        .stroke({ width: 2, color, alpha: 0.9 });
      const Rf = Math.max(0.001, R * frac);
      g.moveTo(o.x, o.y)
        .arc(o.x, o.y, Rf, a0, a1)
        .lineTo(o.x, o.y)
        .fill({ color, alpha: fillAlpha });
    } else {
      // line: a rotated rectangle capsule from origin to target.
      const o = camera.worldToScreen(t.origin);
      const target = camera.worldToScreen(t.target);
      const dx = target.x - o.x;
      const dy = target.y - o.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const hw = (t.width * s) / 2;
      linePoly(g, o.x, o.y, ux, uy, nx, ny, len, hw).stroke({ width: 2, color, alpha: 0.9 });
      linePoly(g, o.x, o.y, ux, uy, nx, ny, len * frac, hw).fill({ color, alpha: fillAlpha });
    }
  }

  private drawOverchargedSparks(
    g: Graphics,
    warning: Telegraph,
    camera: Camera,
    charge: number,
  ): void {
    const from = camera.worldToScreen(warning.origin);
    const end = camera.worldToScreen(warning.target);
    const scale = camera.scale;
    const delta = torusSub(warning.target, warning.origin);
    const lineAngle = Math.atan2(delta.y, delta.x);
    for (let i = 0; i < 28; i++) {
      const cycle = (charge * 3.25 + i * 0.618) % 1;
      const fraction = i / 27;
      let x: number;
      let y: number;
      let angle: number;
      if (warning.kind === 'line') {
        angle = lineAngle;
        const edge = (i % 2 ? 1 : -1) * warning.width * scale * 0.44;
        x = from.x + delta.x * scale * fraction - Math.sin(angle) * edge;
        y = from.y + delta.y * scale * fraction + Math.cos(angle) * edge;
      } else {
        const cone = warning.kind === 'cone';
        angle = cone
          ? warning.angle + warning.halfAngle * (fraction * 2 - 1)
          : fraction * Math.PI * 2;
        const limits = warning.waveReach;
        const limit = limits?.[Math.round(fraction * (limits.length - 1))] ?? 1;
        const radius =
          (cone ? warning.range * limit : warning.radius) * scale * (0.64 + cycle * 0.29);
        x = (cone ? from.x : end.x) + Math.cos(angle) * radius;
        y = (cone ? from.y : end.y) + Math.sin(angle) * radius;
        angle += Math.PI / 2;
      }
      const length = scale * (4 + (i % 4) * 2 + charge * 4);
      const alpha = (0.33 + charge * 0.55) * Math.sin(cycle * Math.PI);
      g.moveTo(x - Math.cos(angle) * length, y - Math.sin(angle) * length)
        .lineTo(x - Math.sin(angle) * 2.8 * scale, y + Math.cos(angle) * 2.8 * scale)
        .lineTo(x + Math.cos(angle) * length * 0.7, y + Math.sin(angle) * length * 0.7)
        .stroke({ color: i % 3 ? 0xff82d1 : 0xffeefb, alpha, width: Math.max(1.25, scale * 2) });
    }
  }

  // --- Per-frame ------------------------------------------------------------

  update(dtMs: number): void {
    const dt = dtMs / 1000;

    // Victory fireworks / defeat embers (each spawns more bursts while live).
    this.updateCelebration(dt);
    this.updateDefeat(dt);

    // Decay hit flashes.
    for (const [id, v] of this.flashes) {
      const nv = v - dt;
      if (nv <= 0) this.flashes.delete(id);
      else this.flashes.set(id, nv);
    }

    // Advance floaters (visual placement happens in draw()).
    for (const f of this.floaters) {
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= FLOATER_TTL) {
        f.active = false;
        f.text.visible = false;
      }
    }

    // Advance bursts.
    for (const b of this.bursts) {
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.ttl) b.active = false;
    }

    this.supportFlashes = this.supportFlashes.filter((f) => (f.age += dt) < 0.7);

    // Advance ability area flashes.
    for (const a of this.areaFlashes) {
      if (!a.active) continue;
      a.age += dt;
      if (a.age >= areaFlashTtl(a.area.style)) a.active = false;
    }
  }

  /** Render bursts to `g` and position/fade the pooled damage-number `Text`. */
  draw(
    g: Graphics,
    camera: Camera,
    players?: readonly PlayerView[],
    zones?: readonly ZoneView[],
    time = 0,
    guidedBursts?: readonly GuidedBurstView[],
    enemyPosition?: (id: number) => Vec2 | undefined,
    freeHand?: (id: number) => Vec2 | undefined,
  ): void {
    // PixiJS Graphics is retained-mode: every circle/fill below APPENDS geometry.
    // Clear first so we fully redraw the live bursts each frame — otherwise every
    // frame's circles pile up forever and each attack leaves a permanent ring on
    // the ground (the fx layer, unlike the others, is only cleared here).
    g.clear();
    this.materialUsed.radial = this.materialUsed.wedge = 0;
    this.materialUsed.field = this.materialUsed.fieldWedge = 0;
    for (const pool of Object.values(this.materialMeshes))
      for (const mesh of pool) mesh.visible = false;

    for (const player of players ?? []) {
      if (player.state !== 'alive') continue;
      const { whirlwindWindup, barbarianLeap, buffs, aim } = player;
      const at = camera.worldToScreen(player.pos);
      const radius = PLAYER_RADIUS * camera.scale;
      for (const buff of buffs) {
        if (buff.remaining <= 0) continue;
        if (buff.visual === 'bardShelter' && buff.kind === 'absorption' && buff.mult > 0) {
          const span = player.form === 'moonBear' ? 25 * camera.scale : radius;
          const lift = buffs.some((b) => b.kind === 'flight' && b.remaining > 0) ? 0.45 : 0;
          this.drawMaterial(
            'bard-shelter',
            { x: at.x, y: at.y - span * (0.57 + lift) },
            span * 2.68,
            0,
            (time * 0.68 + player.id * 0.23) % 1,
            undefined,
            0xffffff,
            span * 2.24,
            Math.min(1, buff.remaining * 4),
          );
        }
        const image = whisperAfterimage(buff);
        if (image) {
          const reach = image.radius * camera.scale;
          this.drawMaterial(
            'whisper-mist',
            camera.worldToScreen(image.anchor),
            reach,
            0,
            (time * 0.37) % 1,
            undefined,
            0xffffff,
            reach,
            Math.min(1, image.remaining * 3),
            true,
          );
        }
      }
      const sweep = player.palmSweep;
      if (sweep?.active && sweep.monkDelivery) {
        const wave = sweep.monkDelivery === 'wavePalm' || sweep.monkDelivery === 'returningTide';
        const burst = sweep.shape === 'pbaoe';
        const range = (burst ? sweep.radius : (sweep.range ?? 70)) * camera.scale;
        const progress = sweep.progress ?? 0;
        const beat = sweep.beatProgress ?? progress;
        this.drawMaterial(
          wave ? 'palm-water' : 'martial-pressure',
          at,
          range,
          sweep.angle ?? 0,
          Math.min(0.98, 0.2 + beat * 0.55),
          burst ? undefined : sweep.halfAngle,
          wave ? 0x94edff : 0xd0f7de,
          range,
          (wave ? 0.68 : 0.55) * Math.min(1, (1 - progress) * 6),
        );
      }
      if (buffs.some((buff) => buff.visual === 'bardShatteringRetort' && buff.remaining > 0))
        this.drawMaterial(
          'valor-resonance',
          { x: at.x, y: at.y - radius * 0.56 },
          radius * 1.5,
          time * 0.58,
          0.46 + 0.13 * Math.sin(time * 7),
          undefined,
          0xffbb8a,
          radius * 0.65,
          0.82,
        );
      if (buffs.some((buff) => buff.kind === 'rallyingBeat' && buff.remaining > 0))
        this.drawMaterial(
          'valor-resonance',
          { x: at.x, y: at.y + radius * 0.63 },
          Math.max(19, radius * 1.85),
          0,
          (time * 1.45) % 1,
          undefined,
          0xffe2ab,
          Math.max(9, radius * 0.62),
          0.89,
        );
      const wind = player.monkWind;
      const charge = player.monkBurstWindup;
      if (wind) {
        const pulse = 0.7 + Math.sin(wind.progress * Math.PI) * 0.3;
        if (wind.crossing) drawCrossingWind(g, at, radius, wind.angle, pulse);
        else drawMonkWind(g, at, radius, wind.angle, pulse, wind.gale);
        const wake = {
          x: at.x - Math.cos(wind.angle) * radius * 1.55,
          y: at.y - Math.sin(wind.angle) * radius * 1.55,
        };
        this.drawMaterial(
          'wind-gust',
          wake,
          radius * 2.8,
          wind.angle,
          (time * 3) % 1,
          undefined,
          wind.gale ? 0xacd6ff : 0xc3faeb,
          radius * 0.54,
          pulse * 0.6,
          true,
        );
      }
      if (charge)
        drawMonkWindup(
          g,
          camera.worldToScreen(charge.origin),
          radius,
          charge.radius * camera.scale,
          charge.progress,
          charge.pulling,
        );
      const flow = buffs.some((b) => b.kind === 'flow' && b.remaining > 0);
      const galeSpeed = buffs.some((b) => b.visual === 'galeSpeed' && b.remaining > 0);
      const galeWard = buffs.some((b) => b.visual === 'galeWard' && b.remaining > 0);
      if (flow || galeSpeed || galeWard)
        drawMonkState(g, at, radius, time, flow, galeSpeed, galeWard);
      const actorAngle = Math.atan2(aim.y, aim.x);
      if (flow) drawFlowMantle(g, at, radius, actorAngle, time, 0.94);
      const momentum = buffs.find((b) => b.kind === 'momentum' && b.remaining > 0);
      if (momentum)
        drawMomentumSparks(
          g,
          { x: at.x, y: at.y - radius * 0.36 },
          radius * (1 + 0.34 * Math.max(0, 1 - (MOMENTUM_HOLD - momentum.remaining) / 0.26)),
          momentum.mult,
          time * 4,
          0,
          Math.min(1, momentum.remaining * 2.6),
        );
      const blood = buffs.some((buff) => buff.visual === 'undyingRage' && buff.remaining > 0);
      const frenzy = buffs.some((buff) => buff.visual === 'berserkerFrenzy' && buff.remaining > 0);
      if (
        frenzy ||
        blood ||
        buffs.some((buff) => buff.visual === 'barbarianRage' && buff.remaining > 0)
      ) {
        if (barbarianLeap) at.y -= radius * 2.55 * Math.sin(Math.PI * barbarianLeap.progress);
        this.drawMaterial(
          'barbarian-rage',
          { x: at.x, y: at.y - radius * 0.79 },
          radius * 1.6,
          0,
          (time * 0.8 + player.id * 0.29) % 1,
          undefined,
          frenzy ? 0xff9e49 : blood ? 0xff717c : 0xffffff,
          radius * 1.75,
          0.72,
          true,
        );
        drawRageEmbers(g, at, radius, time * (frenzy ? 2.7 : 1.8), blood || frenzy, 0.76);
        if (buffs.some((buff) => buff.kind === 'wolfHunt' && buff.remaining > 0)) {
          const heading = Math.atan2(aim.y, aim.x);
          this.drawMaterial(
            'barbarian-rage',
            {
              x: at.x - Math.cos(heading) * radius * 0.5,
              y: at.y - Math.sin(heading) * radius * 0.5 + radius * 0.28,
            },
            radius * 1.25,
            heading,
            (time * 1.9) % 1,
            undefined,
            0xff6552,
            radius * 0.54,
            0.78,
            true,
          );
        }
      }
      if (player.mobileRelease === 'berserkerChain') {
        const grip = freeHand?.(player.id);
        if (grip) {
          const progress = 1 - player.castTimer / Math.max(0.001, player.castTimerMax);
          const turn = Math.atan2(aim.y, aim.x) - 2.42 + progress * 1.63;
          const length = radius * (0.83 + progress * 0.54);
          drawBerserkerChain(
            g,
            grip,
            { x: grip.x + Math.cos(turn) * length, y: grip.y + Math.sin(turn) * length },
            camera.scale,
            0.18,
            false,
          );
        }
      }
      if (whirlwindWindup) {
        const { origin, radius: reach, progress, pulling } = whirlwindWindup;
        const center = camera.worldToScreen(origin);
        const r = reach * camera.scale;
        const angle = Math.atan2(aim.y, aim.x) - progress * 1.4;
        this.drawMaterial(
          'barbarian-whirlwind',
          center,
          r * (0.57 + progress * 0.34),
          angle,
          0.24,
          undefined,
          pulling ? 0xa0ded5 : 0xffdfb2,
          r * (0.57 + progress * 0.34),
          0.22 + progress * 0.33,
        );
        drawWhirlwindWindup(g, center, r, angle, progress, !!pulling);
      }
    }

    for (const burst of guidedBursts ?? []) {
      const radius = burst.radius * camera.scale;
      const life = Math.max(0.24, Math.min(1, burst.remaining * 3));
      this.drawMaterial(
        'chaos-tide',
        camera.worldToScreen(burst.pos),
        radius,
        burst.angle,
        0.2 + (0.5 + Math.sin(time * 7) * 0.5) * 0.32,
        undefined,
        burst.queued ? 0xffd5c1 : 0xfff0ff,
        radius,
        life * 0.82,
        true,
      );
    }

    for (const zone of zones ?? []) {
      if (zone.healingRift) {
        const center = camera.worldToScreen(zone.pos);
        const span = zone.radius * camera.scale;
        const timeLeft = Math.min(1, zone.remaining / 0.8);
        const age = zone.duration - zone.remaining;
        const phase = (time * 0.56 + zone.id * 0.23) % 1;
        this.drawMaterial(
          'spring-water',
          center,
          span,
          time * 0.11,
          phase,
          undefined,
          0xc2ffe1,
          span,
          timeLeft * 0.79,
          true,
        );
        this.drawMaterial(
          'recovery-grove',
          { x: center.x, y: center.y - span * 0.19 },
          span * (0.44 + 0.07 * Math.sin(age * 5.4)),
          0,
          phase,
          undefined,
          0xb5ffe0,
          span * 0.62,
          timeLeft * 0.88,
        );
        for (let i = 0; i < 16; i++) {
          const theta = i * 2.399963 + time * 0.42;
          const age = (phase + i * 0.618) % 1;
          const reach = span * (0.22 + age * 0.74);
          g.ellipse(
            center.x + Math.cos(theta) * reach,
            center.y + Math.sin(theta) * reach,
            2.2 * camera.scale,
            1.4 * camera.scale,
          ).fill({ color: i % 4 ? 0x9eedba : 0xf5ffe0, alpha: timeLeft * (1 - age) * 0.76 });
        }
        continue;
      }
      if (zone.bardField === 'terror' || zone.bardField === 'pursuingDread') {
        const center = camera.worldToScreen(zone.pos);
        const reach = zone.radius * camera.scale;
        const grand = zone.bardField === 'pursuingDread';
        const arm = zone.armRemaining ?? 0;
        if (arm > 0 && zone.armFrom) {
          const progress = 1 - arm / (zone.armTotal || 1);
          const delta = torusSub(zone.armFrom, zone.pos);
          const tip = {
            x: center.x + delta.x * camera.scale * (1 - progress),
            y:
              center.y +
              delta.y * camera.scale * (1 - progress) -
              Math.sin(progress * Math.PI) * 21,
          };
          this.drawMaterial(
            'terror-veil',
            tip,
            28,
            Math.atan2(-delta.y, -delta.x),
            progress,
            undefined,
            0xf0caff,
            10,
            1,
          );
          this.drawMaterial(
            'terror-veil',
            center,
            reach * (0.64 + progress * 0.36),
            progress,
            progress,
            undefined,
            0xd5aaff,
            undefined,
            0.27,
          );
        } else {
          this.drawMaterial(
            'terror-veil',
            center,
            reach,
            time * (grand ? 0.7 : -0.18),
            (time * (grand ? 0.8 : 0.45)) % 1,
            undefined,
            grand ? 0xf6ccff : 0xd9bdff,
            reach,
            Math.min(1, zone.remaining * 2.7),
            true,
          );
        }
        continue;
      }
      if (zone.affixHazard) {
        const molten = zone.affixHazard === 'molten';
        const at = camera.worldToScreen(zone.pos);
        const reach = zone.radius * camera.scale * 0.74;
        const age = zone.duration - zone.remaining;
        const warming = (zone.armRemaining ?? 0) > 0;
        const phase = (time * 0.73 + zone.id * 0.618) % 1;
        const fade = Math.min(1, 0.35 + zone.remaining);
        // Surface fire stays low on the trail. Impact vents inhale during the
        // warning, flash at release, then shed taller clouds of hot vapor.
        if (molten) {
          this.drawMaterial(
            'volcanic-eruption',
            at,
            reach * 0.97,
            zone.id,
            phase,
            undefined,
            0xffae66,
            reach * 0.9,
            fade * (warming ? 0.32 : 0.86),
          );
        } else {
          const release = warming ? 0 : Math.max(0, 1 - age / 0.54);
          this.drawMaterial(
            'ground-vapor',
            { x: at.x, y: at.y - reach * (warming ? 0.06 : 0.28) },
            reach * 0.98,
            time * 0.33,
            warming ? 1 - phase * 0.42 : phase,
            undefined,
            0xffd39c,
            reach * 0.78,
            fade * (warming ? 0.34 : 0.78),
          );
          this.drawMaterial(
            'volcanic-eruption',
            at,
            reach,
            zone.id,
            warming ? 0.85 : 1 - release,
            undefined,
            0xffce7b,
            reach * 0.97,
            fade * (warming ? 0.18 : 0.28 + 0.72 * release),
          );
        }
        continue;
      }
      if (zone.remaining <= 0 || (zone.armRemaining ?? 0) > 0) continue;
      if (zone.rally) {
        const size = zone.radius * camera.scale;
        this.drawMaterial(
          'bard-rally',
          camera.worldToScreen(zone.pos),
          size,
          0,
          ((zone.duration - zone.remaining) * 0.69) % 1,
          undefined,
          0xffffff,
          size,
          Math.min(1, zone.remaining * 4),
          true,
        );
        continue;
      }
      if (zone.rogueField === 'smoke' || zone.rogueField === 'cover') {
        const center = camera.worldToScreen(zone.pos);
        const size = zone.radius * camera.scale;
        const age = zone.duration - zone.remaining;
        const cover = zone.rogueField === 'cover';
        const fade = Math.min(1, age * 4 + 0.28, zone.remaining * 3);
        this.drawMaterial(
          'ground-vapor',
          center,
          size,
          time * (cover ? 0.75 : 0.42),
          (time * 0.63) % 1,
          undefined,
          cover ? 0xb1a2d7 : 0x8093ad,
          size,
          fade * 0.94,
          true,
        );
        this.drawMaterial(
          'ground-vapor',
          center,
          size * 0.85,
          -time * 0.56,
          (time * 0.47 + 0.43) % 1,
          undefined,
          cover ? 0x897fb4 : 0x586b84,
          size * 0.85,
          fade * 0.75,
          true,
        );
        continue;
      }
      if (zone.shadowCloud || zone.rogueVial) {
        const center = camera.worldToScreen(zone.pos);
        const size = zone.radius * camera.scale;
        const phase = (time * (zone.followsTarget ? 0.76 : 0.44)) % 1;
        const tint = zone.shadowCloud
          ? zone.followsTarget
            ? 0xc99fff
            : 0x9875d5
          : zone.rogueVial === 'grand'
            ? 0xc8e450
            : 0x92ca60;
        const opacity = Math.min(1, (zone.duration - zone.remaining) * 4 + 0.3, zone.remaining * 3);
        this.drawMaterial(
          'ground-vapor',
          center,
          size,
          time * 0.16,
          phase,
          undefined,
          tint,
          size,
          opacity,
          true,
        );
        this.drawMaterial(
          'ground-vapor',
          center,
          size * 0.89,
          -time * 0.22,
          (phase + 0.46) % 1,
          undefined,
          tint,
          size * 0.89,
          opacity * 0.63,
          true,
        );
        continue;
      }
      const hex = zone.side === 'player' && zone.curseStyle === 'hex';
      const pit = zone.side === 'player' && zone.curseStyle === 'searing';
      const dread = zone.side === 'player' && zone.curseStyle === 'dread';
      if (zone.natureArt || zone.wildWard || hex || pit || dread) {
        const art = {
          vines: 'root-bed',
          briar: 'briar-bed',
          spring: 'spring-water',
          grove: 'recovery-grove',
          fieldAid: 'spring-water',
          earthTotem: 'grit-wave',
          berserkerFault: 'grit-wave',
          lifeBloom: 'recovery-grove',
          snare: 'briar-bed',
          consecration: 'arcane-refraction',
          consecrationBastion: 'arcane-refraction',
        } as const;
        const holy = zone.natureArt === 'consecration' || zone.natureArt === 'consecrationBastion';
        const size = zone.radius * camera.scale;
        const fade = Math.min(1, (zone.duration - zone.remaining) / 0.24, zone.remaining / 0.35);
        this.drawMaterial(
          zone.natureArt
            ? art[zone.natureArt]
            : hex
              ? 'hex-field'
              : pit
                ? 'volcanic-eruption'
                : dread
                  ? 'chaos-tide'
                  : 'wild-ward',
          camera.worldToScreen(zone.pos),
          size,
          0,
          (time * 0.58 + zone.id * 0.17) % 1,
          undefined,
          holy ? (zone.natureArt === 'consecrationBastion' ? 0xffba6d : 0xffe5a0) : 0xffffff,
          size,
          fade *
            (holy
              ? 0.64
              : pit
                ? 0.48
                : zone.natureArt === 'fieldAid'
                  ? 0.15
                  : zone.natureArt === 'snare' || zone.natureArt === 'earthTotem'
                    ? 0.36
                    : 1),
          true,
        );
      }
      if (!zone.mageBind) continue;
      this.drawMaterial(
        'arcane-bind',
        camera.worldToScreen(zone.pos),
        zone.radius * camera.scale,
        0,
        (time * 0.72) % 1,
        undefined,
        zone.prison ? 0xffabef : 0xcfdbff,
      );
    }

    for (const f of this.supportFlashes) {
      const fade = 1 - f.age / 0.7;
      const recipient = f.vampiric
        ? enemyPosition?.(f.targetId)
        : f.bardArts && players?.find((p) => p.id === f.targetId)?.pos;
      const to = camera.worldToScreen(recipient || f.pos);
      const offset = torusSub(f.from, recipient || f.pos);
      const from = { x: to.x + offset.x * camera.scale, y: to.y + offset.y * camera.scale };
      const color = SUPPORT_COLORS[f.kinds[0]];
      // Immediate receipt, not a fake projectile that delays a completed effect.
      if (f.vampiric) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const distance = Math.hypot(dx, dy);
        const pull = Math.min(1, f.age / 0.52);
        const direction = Math.atan2(dy, dx);
        const path = (t: number) => ({
          x: from.x + dx * t - Math.sin(t * Math.PI) * 16 * camera.scale,
          y: from.y + dy * t - (9 + Math.sin(t * Math.PI) * 19) * camera.scale,
        });
        const plume = path(pull);
        this.drawMaterial(
          'life-transfer',
          plume,
          18 * camera.scale + Math.min(62, distance * 0.36) * (1 - pull),
          direction,
          Math.min(0.999, pull),
          undefined,
          0xf05e83,
          24 * camera.scale,
          fade,
        );
        // A bright leading mote and smaller trailing droplets express travel
        // even over the darker material frames or when an atlas hasn't loaded.
        for (let i = 0; i < 8; i++) {
          const t = Math.max(0, pull - i * 0.048);
          const spark = path(t);
          const previous = path(Math.max(0, t - 0.04));
          g.moveTo(previous.x, previous.y)
            .lineTo(spark.x, spark.y)
            .stroke({
              color: i % 2 ? 0xff618b : 0xffb8d3,
              width: 2.4 * camera.scale,
              alpha: fade * (1 - i / 10),
              cap: 'round',
            });
        }
        this.drawMaterial(
          'scale-embers',
          { x: to.x, y: to.y - 12 * camera.scale },
          34 * camera.scale,
          direction,
          1 - fade,
          undefined,
          0xff7799,
          30 * camera.scale,
          fade,
        );
        continue;
      }
      if (f.bardArts) {
        if (f.bardArts.includes('rallyBeat'))
          this.drawMaterial(
            'valor-resonance',
            { x: to.x, y: to.y - 10 * camera.scale },
            Math.max(28, 42 * camera.scale),
            0,
            f.age / 0.7,
            undefined,
            0xffcc85,
            37 * camera.scale,
            fade,
          );
        if (f.bardArts.includes('whisperEcho')) {
          const dx = to.x - from.x,
            dy = to.y - from.y;
          const reach = Math.hypot(dx, dy);
          this.drawMaterial(
            'terror-veil',
            { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5 - 9 },
            Math.max(20, reach * 0.52),
            Math.atan2(dy, dx),
            f.age / 0.7,
            undefined,
            0xffdbff,
            Math.max(5, 12 * camera.scale),
            fade ** 2,
          );
          this.drawMaterial(
            'terror-veil',
            to,
            30 * camera.scale,
            Math.atan2(dy, dx),
            f.age / 0.7,
            undefined,
            0xffbcf9,
            undefined,
            fade ** 2,
          );
        }
        const bardArts = f.bardArts.filter((art) => art !== 'rallyBeat' && art !== 'whisperEcho');
        if (bardArts.length) drawBardSupport(g, from, to, bardArts, camera.scale, f.age / 0.7);
      } else if (f.radiant && !f.natureRelay && !f.mageTransfer && !f.spellWeave) {
        const progress = Math.min(1, f.age / 0.7);
        const ward = !f.kinds.some(
          (kind) => kind === 'heal' || kind === 'empower' || kind === 'haste',
        );
        const lift = Math.sin(progress * Math.PI) * 29 * camera.scale;
        for (let i = 0; i < 10; i++) {
          const u = Math.max(0, Math.min(1, progress * 2.8 - i * 0.079));
          const turn = i * 2.399963;
          const spread = Math.sin(u * Math.PI) * 13 * camera.scale;
          const x = from.x + (to.x - from.x) * u + Math.cos(turn) * spread;
          const y = from.y + (to.y - from.y) * u + Math.sin(turn) * spread - lift - 10;
          const size = (2.6 + (i % 3) * 1.15) * Math.max(0.8, camera.scale);
          if (ward) {
            const lean = Math.sin(turn + progress * 8) * size;
            g.moveTo(x - size, y + size * 0.42)
              .quadraticCurveTo(x + lean, y - size * 1.4, x + size, y - size * 0.4)
              .quadraticCurveTo(x + size * 0.42, y + size * 0.76, x - size, y + size * 0.42)
              .fill({ color: i % 3 ? 0xffd494 : 0xfff4d4, alpha: 0.92 * fade });
          } else
            g.ellipse(x, y, size, size * 0.6).fill({
              color: i % 3 === 0 ? 0xfffcdf : 0xffcb75,
              alpha: 0.92 * fade,
            });
        }
        this.drawMaterial(
          'arcane-refraction',
          to,
          Math.max(35, 48 * camera.scale),
          0,
          progress,
          undefined,
          0xffe1a9,
          Math.max(48, 61 * camera.scale),
          fade * 0.8,
        );
      } else if (f.spellWeave) {
        const progress = f.age / 0.7;
        this.drawMaterial(
          'gravitic-tide',
          to,
          Math.max(21, camera.scale * 31),
          -0.6,
          progress,
          undefined,
          0xffd7c3,
        );
        for (const side of [-1, 1]) {
          const y = to.y - progress * 24;
          g.moveTo(to.x - side * 17, y + 9)
            .quadraticCurveTo(to.x + side * 13, y, to.x + side * 5, y - 18)
            .stroke({ color: side > 0 ? 0xffd4ad : 0xe3b9ff, width: 2, alpha: fade });
        }
      } else if (f.natureRelay) {
        this.drawMaterial('leaf-burst', to, Math.max(20, camera.scale * 28), 0, f.age / 0.7);
        for (let i = 0; i < 6; i++) {
          const phase = Math.min(1, (i / 5) * 0.82 + f.age);
          const x = from.x + (to.x - from.x) * phase;
          const y = from.y + (to.y - from.y) * phase - Math.sin(phase * Math.PI) * 20;
          const size = 3.4 + (i % 3) * 0.8;
          g.moveTo(x - size, y)
            .quadraticCurveTo(x, y - size * 1.2, x + size, y - 1)
            .quadraticCurveTo(x + 0.5, y + size, x - size, y)
            .fill({ color: 0xf4e6a8, alpha: fade * 0.92 });
        }
      } else if (f.mageTransfer) {
        const dx = to.x - from.x,
          dy = to.y - from.y;
        const length = Math.hypot(dx, dy);
        const age = f.age / 0.7;
        const hit = { x: to.x, y: to.y - 3 };
        const receivedHeal = f.kinds.includes('heal');
        const grantedBarrier = f.kinds.includes('absorb');
        const cleansed = f.kinds.includes('protect');
        if (length > 2) {
          const middle = { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5 - 6 };
          const ribbon = this.drawMaterial(
            'life-transfer',
            middle,
            length * 0.5,
            Math.atan2(dy, dx),
            age,
            undefined,
            grantedBarrier && !receivedHeal ? 0xb9d7ff : 0xffffff,
            Math.max(10, camera.scale * 20),
          );
          if (!ribbon)
            g.moveTo(from.x, from.y - 6)
              .quadraticCurveTo(middle.x, middle.y - 15, hit.x, hit.y)
              .stroke({ color: 0xb3fae7, width: 2.4, alpha: fade * 0.86 });
        }
        if (receivedHeal || grantedBarrier) {
          this.drawMaterial(
            'arcane-refraction',
            hit,
            Math.max(18, 29 * camera.scale),
            0,
            age,
            undefined,
            receivedHeal ? 0x9dfac5 : 0xb3d4ff,
          );
        }
        if (cleansed) {
          for (const side of [-1, 1]) {
            const x = hit.x + side * (6 + 17 * age);
            g.moveTo(x, hit.y - 10)
              .lineTo(x + side * 5, hit.y - 5)
              .lineTo(x + side * 3, hit.y)
              .stroke({ color: 0xe9ffeb, width: 2.2, alpha: fade });
          }
        }
      } else {
        for (let i = 0; i < 5; i++) {
          const phase = Math.max(0, f.age * 3.4 - i * 0.105);
          if (phase >= 1) continue;
          const x = from.x + (to.x - from.x) * phase;
          const y = from.y + (to.y - from.y) * phase - Math.sin(phase * Math.PI) * (15 + i * 2);
          g.ellipse(x, y, 2.4 + i * 0.2, 1.65).fill({ color, alpha: 0.73 * fade });
        }
      }
      if (!f.bardArts && !f.mageTransfer && !f.spellWeave && !f.natureRelay && !f.radiant)
        g.circle(to.x, to.y, 18 + f.age * 12).stroke({ color, width: 2, alpha: fade * 0.7 });
      // A damaging refrain isn't an empowerment for the struck enemy.
      if (f.bardArts?.includes('whisperEcho')) continue;
      f.kinds.forEach((kind, index) =>
        drawSupportSymbol(
          g,
          kind,
          to.x + (index - (f.kinds.length - 1) / 2) * 20,
          to.y - 32 - f.age * 12,
          7,
          fade,
        ),
      );
    }

    // Ability area cues (under the bursts): flash the region an ability hit.
    for (const a of this.areaFlashes) {
      if (!a.active) continue;
      const movingOrigin = players?.find((p) => p.id === a.sourceId)?.pos;
      const chain = a.area.style === 'berserkerChain' || a.area.style === 'bindingChain';
      const grip = chain && a.sourceId !== undefined ? freeHand?.(a.sourceId) : undefined;
      this.drawAreaFlash(g, a, camera, movingOrigin, enemyPosition, grip);
    }

    // Bursts.
    for (const b of this.bursts) {
      if (!b.active) continue;
      const t = clamp(b.age / b.ttl, 0, 1);
      const e = 1 - (1 - t) * (1 - t); // ease-out
      const scr = camera.worldToScreen(b.world);
      const rad = Math.max(0.5, (b.startR + (b.endR - b.startR) * e) * camera.scale);
      const alpha = b.alpha0 * (1 - t);
      const cy = scr.y - b.rise * e;
      if (b.glyph) drawSupportSymbol(g, b.glyph, scr.x, cy, 5, alpha);
      if (b.filled) {
        g.circle(scr.x, cy, rad).fill({ color: b.color, alpha });
      } else {
        g.circle(scr.x, cy, rad).stroke({ width: b.lineWidth, color: b.color, alpha });
      }
    }

    // Damage numbers.
    for (const f of this.floaters) {
      if (!f.active) continue;
      const t = clamp(f.age / FLOATER_TTL, 0, 1);
      const scr = camera.worldToScreen(f.world);
      f.text.position.set(scr.x + f.offsetX, scr.y - 18 - FLOATER_RISE_PX * t);
      f.text.alpha = 1 - t;
    }
  }

  /** Hit-flash intensity 0..1 for an entity id (0 if none). */
  flashAmount(id: number): number {
    const v = this.flashes.get(id);
    return v ? clamp(v / HIT_FLASH_TIME, 0, 1) : 0;
  }

  // --- Pool helpers ---------------------------------------------------------

  private spawnFloater(
    pos: Vec2,
    str: string,
    color: number,
    scale = 1,
    targetId?: number,
  ): Floater {
    const f = this.acquireFloater();
    f.active = true;
    f.age = 0;
    f.targetId = targetId;
    f.offsetX = 0;
    if (targetId !== undefined) {
      const halfWidth = Math.max(16, str.length * scale * 5 + 8);
      const neighbors = this.floaters.filter(
        (other) =>
          other !== f &&
          other.active &&
          other.targetId === targetId &&
          other.age < FLOATER_TTL * 0.75,
      );
      const room = (offset: number) =>
        neighbors.every(
          (other) =>
            Math.abs(other.offsetX - offset) >=
            halfWidth + Math.max(16, other.text.text.length * other.text.scale.x * 5 + 8),
        );
      for (let radius = 0; radius <= 14; radius++) {
        const right = radius * 23;
        if (room(right)) {
          f.offsetX = right;
          break;
        }
        if (room(-right)) {
          f.offsetX = -right;
          break;
        }
      }
    }
    f.world.x = pos.x;
    f.world.y = pos.y;
    f.text.text = str;
    f.text.style.fill = color;
    f.text.scale.set(scale); // item 5: crits/backstabs pop larger (default 1)
    f.text.visible = true;
    return f;
  }

  private acquireFloater(): Floater {
    let oldest = this.floaters[0];
    for (const f of this.floaters) {
      if (!f.active) return f;
      if (f.age > oldest.age) oldest = f;
    }
    return oldest;
  }

  private spawnBurst(
    pos: Vec2,
    opts: {
      startR: number;
      endR: number;
      ttl: number;
      color: number;
      alpha0: number;
      filled: boolean;
      lineWidth?: number;
      rise?: number;
      glyph?: SupportCueKind;
    },
  ): void {
    const b = this.acquireBurst();
    b.active = true;
    b.glyph = opts.glyph;
    b.age = 0;
    b.world.x = pos.x;
    b.world.y = pos.y;
    b.startR = opts.startR;
    b.endR = opts.endR;
    b.ttl = opts.ttl;
    b.color = opts.color;
    b.alpha0 = opts.alpha0;
    b.filled = opts.filled;
    b.lineWidth = opts.lineWidth ?? 2;
    b.rise = opts.rise ?? 0;
  }

  private acquireBurst(): Burst {
    let oldest = this.bursts[0];
    for (const b of this.bursts) {
      if (!b.active) return b;
      if (b.age > oldest.age) oldest = b;
    }
    return oldest;
  }

  private spawnAreaFlash(area: SkillArea, color: number, sourceId?: number): void {
    const a = this.acquireAreaFlash();
    a.active = true;
    a.age = 0;
    a.color = color;
    a.sourceId =
      area.sweepDuration ||
      area.style === 'palmPush' ||
      area.style === 'palmPull' ||
      area.style === 'partingBarrage' ||
      area.style === 'bardPullContact' ||
      area.style === 'bardDiscordContact' ||
      area.style === 'bardLeech' ||
      area.style === 'bardHarmony' ||
      ((area.style === 'daggerSlash' || area.style === 'monkPalm') && area.halfAngle >= Math.PI)
        ? sourceId
        : undefined;
    // Deep-copy the geometry (events are transient / reused).
    a.area = {
      ...area,
      contacts: area.contacts?.map((hit) => ({ ...hit, pos: { ...hit.pos } })),
      origin: { ...area.origin },
    };
  }

  private acquireAreaFlash(): AreaFlash {
    let oldest = this.areaFlashes[0];
    for (const a of this.areaFlashes) {
      if (!a.active) return a;
      if (a.age > oldest.age) oldest = a;
    }
    return oldest;
  }

  drawCorruptionSurge(
    g: Graphics,
    camera: Camera,
    origin: Vec2,
    size: number,
    surge: { warming: boolean; remaining: number },
    facing: number,
    time: number,
    elevation: number,
  ): void {
    const at = camera.worldToScreen(origin);
    const r = size * camera.scale;
    at.y -= r * elevation * 0.45;
    const buildup = 1 - surge.remaining / CORRUPTION_SURGE_WINDUP;
    const fade = surge.warming ? 0.42 + buildup * 0.44 : Math.min(1, surge.remaining / 0.9);
    const phase = (time * 0.86 + origin.y * 0.0006) % 1;
    this.drawMaterial(
      surge.warming ? 'roar-pressure' : 'barbarian-rage',
      at,
      surge.warming ? r * (1.65 - 0.38 * buildup) : r * 1.32,
      facing,
      surge.warming ? 1 - buildup * 0.74 : phase,
      undefined,
      surge.warming ? 0xffb75f : 0xff9051,
      r * 1.1,
      fade,
    );
    for (let i = 0; i < 23; i++) {
      const theta = i * 2.399963 + phase * 0.7 + facing;
      const age = (phase + i * 0.618) % 1;
      const reach = r * (0.7 + (surge.warming ? 1 - age : age) * 0.52);
      const x = at.x + Math.cos(theta) * reach;
      const y = at.y + Math.sin(theta) * reach * 0.72 - (surge.warming ? 0 : age * r * 0.39);
      const size = (1.7 + (i % 3)) * camera.scale;
      g.ellipse(x, y, size, size * 0.62).fill({
        color: i % 4 ? 0xff9857 : 0xffe5a8,
        alpha: fade * (1 - age) * 0.77,
      });
    }
  }

  drawVentCooling(camera: Camera, origin: Vec2, radius: number, age: number, time: number): void {
    if (age >= VENT_CRUST_TRANSITION) return;
    const reach = radius * camera.scale;
    const fade = 1 - age / VENT_CRUST_TRANSITION;
    this.drawMaterial(
      'ground-vapor',
      camera.worldToScreen(origin),
      reach,
      origin.x,
      (time * 0.36 + origin.y) % 1,
      undefined,
      0xdbbca8,
      reach * 0.7,
      fade * 0.61,
      true,
    );
  }

  drawVentOverflow(
    g: Graphics,
    camera: Camera,
    origin: Vec2,
    contour: Vec2[],
    spread: number,
    time: number,
  ): void {
    const at = camera.worldToScreen(origin);
    const scale = camera.scale;
    const phase = (time * 1.35 + origin.x * 0.013) % 1;
    const ash = Math.sin(Math.PI * phase);
    const spray = (38 + ash * 29) * scale;
    this.drawMaterial(
      'volcanic-eruption',
      { x: at.x, y: at.y - 9 * ash * scale },
      spray,
      origin.y,
      phase,
      undefined,
      0xffcb86,
      spray * 1.26,
      0.64 + spread * 0.26,
    );
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i];
      const b = contour[(i + 1) % contour.length];
      const heat = 0.4 + 0.6 * ((phase + i * 0.618) % 1);
      // Grain on the spreading lip stays inside the live damage footprint.
      for (let j = 0; j < 4; j++) {
        const edge = (j + heat) / 4;
        const inset = 0.89 + 0.09 * ((phase + j * 0.27) % 1);
        const x = at.x + (a.x + (b.x - a.x) * edge) * scale * inset;
        const y = at.y + (a.y + (b.y - a.y) * edge) * scale * inset;
        const mote = (1.1 + (j % 3) + heat) * scale;
        g.ellipse(x, y, mote, mote * 0.68).fill({
          color: j % 2 ? 0xffc278 : 0xff953e,
          alpha: heat * 0.72,
        });
      }
      const run = (phase + i * 0.27) % 1;
      const x = at.x + a.x * scale * run;
      const y = at.y + a.y * scale * run;
      g.ellipse(x, y, (1.1 + run * 2.0) * scale, (0.9 + run) * scale).fill({
        color: 0xffd698,
        alpha: 0.48 + heat * 0.34,
      });
    }
  }

  drawDragonWave(g: Graphics, wave: DragonWaveView, camera: Camera, mouth?: Vec2): void {
    const at = camera.worldToScreen(wave.origin);
    const radius = wave.radius * camera.scale;
    const progress = Math.min(1, wave.progress);
    const fade = Math.max(0, 1 - Math.max(0, wave.progress - 1) * 5);
    if (radius < 1 || fade <= 0) return;
    const limits = wave.reach.map((distance) => Math.min(1, distance / wave.radius));
    if (wave.kind === 'breath') {
      const dx = Math.cos(wave.angle),
        dy = Math.sin(wave.angle);
      const offset = mouth && { x: mouth.x - at.x, y: mouth.y - at.y };
      const outlet = offset && {
        x: (offset.x * dx + offset.y * dy) / radius,
        y: (-offset.x * dy + offset.y * dx) / radius,
      };
      const phase = (progress * 2.34) % 0.58;
      if (mouth) {
        const heat = camera.scale * 13;
        this.drawMaterial(
          'fireball-burst',
          mouth,
          heat,
          wave.angle,
          phase,
          undefined,
          0xffc582,
          heat * 0.78,
          fade * 0.8,
        );
      }
      const material = this.drawMaterial(
        'ancient-dragon-breath',
        at,
        radius,
        wave.angle,
        phase,
        wave.halfAngle,
        0xffd1a0,
        radius,
        fade,
        true,
        limits,
        outlet && { ...outlet, blend: (94 * camera.scale) / radius },
      );
      if (!material)
        this.waveFan(g, at, wave.angle, wave.halfAngle, radius, limits, 1).fill({
          color: 0xef682f,
          alpha: fade * 0.62,
        });
      return;
    }

    const gust = wave.kind === 'gust';
    const tail = wave.kind === 'tail';
    const light = gust ? 0xc7e8ec : tail ? 0xffc18a : 0xf6b886;
    const dark = gust ? 0x92b3b5 : 0x82553d;
    const width = (gust ? 36 : tail ? 51 : 25) * camera.scale;
    const textured = this.drawMaterial(
      gust ? 'dragon-wind-front' : 'dragon-impact-front',
      at,
      radius,
      wave.angle,
      progress,
      wave.halfAngle,
      0xffffff,
      radius,
      fade,
      true,
      limits,
    );
    // Sparks and grit follow the crest. Use uneven, curved traces at its active edge.
    for (let i = 0; i < limits.length - 1; i += textured ? 2 : 1) {
      const ahead = radius * limits[i];
      if (ahead < radius - width * 0.62) continue;
      const a = wave.angle + wave.halfAngle * (i / 18 - 1);
      const noise = 0.5 + 0.5 * Math.sin(i * 2.47 + progress * 7.5);
      const dx = Math.cos(a),
        dy = Math.sin(a);
      const reach = ahead - width * noise * 0.41;
      const x = at.x + dx * reach,
        y = at.y + dy * reach;
      const curl = width * (0.19 + noise * 0.57);
      g.moveTo(x - dx * curl, y - dy * curl)
        .quadraticCurveTo(
          x - dx * curl * 0.37 + dy * curl * 0.37,
          y - dy * curl * 0.37 - dx * curl * 0.37,
          x,
          y,
        )
        .stroke({
          color: noise > 0.45 ? light : dark,
          width: Math.max(1, width * (0.045 + 0.055 * noise)),
          alpha: fade * (textured ? 0.17 : 0.53) * (0.5 + noise * 0.5),
          cap: 'round',
        });
    }
    if (tail) {
      const line = Math.min(wave.reach[18], wave.radius) * camera.scale;
      const dx = Math.cos(wave.angle),
        dy = Math.sin(wave.angle);
      for (let i = 0; i < 13; i++) {
        const along = line * (0.29 + i * 0.055);
        const drift = Math.sin(i * 2.39 + progress * 9) * width * 0.31;
        const x = at.x + dx * along - dy * drift;
        const y = at.y + dy * along + dx * drift;
        g.circle(x, y, Math.max(1, width * (0.04 + (i % 4) * 0.014))).fill({
          color: i % 3 === 0 ? light : dark,
          alpha: fade * (0.38 + (i % 4) * 0.11),
        });
      }
    }
    if (gust) {
      // The first two fans are rooted at the shoulders and peel away under the moving crest.
      const opening = Math.max(0, 0.93 - progress);
      for (const side of [-1, 1]) {
        const aim = wave.angle + (side * Math.PI) / 2;
        const shoulder = {
          x: at.x + Math.cos(aim) * 29 * camera.scale,
          y: at.y + Math.sin(aim) * 29 * camera.scale,
        };
        const reach = (radius - 29 * camera.scale) * 0.84;
        if (reach > 0 && opening > 0)
          this.drawMaterial(
            'wind-gust',
            shoulder,
            reach,
            aim,
            progress * 0.53,
            0.72,
            0xc1e1e5,
            reach,
            opening * fade * 0.73,
            true,
          );
      }
    }
  }

  drawDragonFireball(at: Vec2, angle: number, scale: number, time: number): void {
    const phase = (time * 2.7) % 0.55;
    const muzzle = { x: at.x + Math.cos(angle) * 8 * scale, y: at.y + Math.sin(angle) * 8 * scale };
    this.drawMaterial(
      'dragon-breath',
      muzzle,
      scale * 68,
      angle + Math.PI,
      phase,
      0.33,
      0xffb876,
      scale * 68,
      0.82,
    );
    this.drawMaterial('fireball-burst', at, scale * 26, angle + phase, phase, undefined, 0xffda9f);
  }

  drawDreadOrigin(at: Vec2, time: number, remaining: number, scale: number): void {
    this.drawMaterial(
      'terror-veil',
      at,
      40 * scale,
      -time * 0.8,
      (time * 0.72) % 1,
      undefined,
      0xe4a0ff,
      22 * scale,
      Math.min(0.9, remaining * 3),
    );
  }

  drawPsychicTrail(at: Vec2, angle: number, scale: number, time: number, grand: boolean): void {
    const center = {
      x: at.x - Math.cos(angle) * 14 * scale,
      y: at.y - Math.sin(angle) * 14 * scale,
    };
    this.drawMaterial(
      'terror-veil',
      center,
      (grand ? 34 : 28) * scale,
      angle,
      (time * 2.2) % 1,
      undefined,
      grand ? 0xffbbe6 : 0xadbcff,
      (grand ? 10 : 7) * scale,
      0.9,
    );
  }

  drawQuarry(at: Vec2, time: number, remaining: number, scale: number): void {
    this.drawMaterial(
      'terror-veil',
      { x: at.x, y: at.y - 11 * scale },
      35 * scale,
      Math.sin(time * 2) * 0.28,
      (time * 0.68) % 1,
      undefined,
      0x9ceaff,
      39 * scale,
      Math.min(0.88, remaining * 4),
    );
  }

  drawPrivateNightmare(
    at: Vec2,
    radius: number,
    time: number,
    remaining: number,
    pending: boolean,
  ): void {
    const cycle = (time * 0.64) % 1;
    this.drawMaterial(
      'hex-field',
      at,
      radius * 1.4,
      time * -0.7,
      cycle,
      undefined,
      0xd8a3fd,
      radius * 1.48,
      Math.min(1, remaining * 3) * (pending ? 0.4 : 0.92),
    );
  }

  /** Draw one ability area cue (cone / circle / line) fading over its life. */
  private drawMaterial(
    material: MaterialTexture,
    origin: Vec2,
    size: number,
    angle: number,
    progress: number,
    halfAngle?: number,
    tint = 0xffffff,
    height = size,
    opacity = 1,
    field = false,
    waveReach?: number[],
    outlet?: Vec2 & { blend: number },
  ): boolean {
    const texture = this.materialTextures[material];
    const wedge = halfAngle !== undefined;
    const type = field ? (wedge ? 'fieldWedge' : 'field') : wedge ? 'wedge' : 'radial';
    const layer = field ? this.fieldMaterialLayer : this.materialLayer;
    const pool = this.materialMeshes[type];
    const index = this.materialUsed[type];
    if (!layer || !texture || index >= 20) return false;
    let mesh = pool[index];
    if (!mesh) {
      mesh = materialMesh(texture, wedge);
      layer.addChild(mesh);
      pool.push(mesh);
    }
    mesh.texture = texture;
    const frame = Math.min(
      MATERIAL_COLS * MATERIAL_ROWS - 1,
      Math.floor(progress * MATERIAL_COLS * MATERIAL_ROWS),
    );
    const uv = mesh.geometry.getBuffer('aUV');
    const across = halfAngle === undefined ? 1 : WEDGE_ANGLES;
    const along = halfAngle === undefined ? 1 : WEDGE_RINGS;
    for (let i = 0; i <= across; i++) {
      const v = i / across;
      const direction = (2 * v - 1) * (halfAngle ?? 0);
      const dx = Math.cos(direction),
        dy = Math.sin(direction);
      for (let j = 0; j <= along; j++) {
        // Crop the source texture instead of squeezing the flame behind cover.
        const cap = waveReach?.[i] ?? 1;
        const u = (j / along) * cap;
        // Start the near flame at the animated jaw, then blend into the clipped
        // ground wave. At the ray endpoint the projection is always authoritative.
        const buried = outlet && cap * dx < outlet.x;
        const anchor =
          outlet && !buried
            ? Math.max(0, 1 - u / Math.max(0.001, Math.min(cap, outlet.blend))) ** 2
            : 0;
        const distance = buried ? cap : u;
        const n = (i * (along + 1) + j) * 2;
        const radius = waveReach ? distance : 0.025 + 0.975 * u;
        // Radial subdivisions keep the cone's UV interpolation local.
        mesh.vertices[n] =
          halfAngle === undefined ? 2 * u - 1 : radius * dx + (outlet?.x ?? 0) * anchor;
        mesh.vertices[n + 1] =
          halfAngle === undefined ? 2 * v - 1 : radius * dy + (outlet?.y ?? 0) * anchor;
        uv.data[n] =
          ((frame % MATERIAL_COLS) + (0.5 + u * (MATERIAL_SIZE - 1)) / MATERIAL_SIZE) /
          MATERIAL_COLS;
        uv.data[n + 1] =
          (Math.floor(frame / MATERIAL_COLS) + (0.5 + v * (MATERIAL_SIZE - 1)) / MATERIAL_SIZE) /
          MATERIAL_ROWS;
      }
    }
    uv.update();
    mesh.visible = true;
    mesh.tint = tint;
    mesh.alpha = opacity;
    mesh.position.set(origin.x, origin.y);
    mesh.scale.set(size, height);
    mesh.rotation = angle;
    this.materialUsed[type]++;
    return true;
  }

  private drawAreaFlash(
    g: Graphics,
    a: AreaFlash,
    camera: Camera,
    movingOrigin?: Vec2,
    enemyPosition?: (id: number) => Vec2 | undefined,
    freeHand?: Vec2,
  ): void {
    const t = clamp(a.age / areaFlashTtl(a.area.style), 0, 1);
    const fade = 1 - t; // linear fade-out
    const fillAlpha = 0.28 * fade;
    const strokeAlpha = 0.8 * fade;
    const s = camera.scale;
    const { area, color } = a;
    const from = camera.worldToScreen(area.origin);
    if (area.style === 'affixRiftDepart' || area.style === 'affixRiftArrive') {
      const arrival = area.style === 'affixRiftArrive';
      const radius = area.radius * s;
      const span = radius * (arrival ? 0.63 + t * 0.73 : 1.15 - t * 0.64);
      const at = { x: from.x, y: from.y - radius * 0.2 };
      this.drawMaterial(
        'terror-veil',
        at,
        span,
        area.angle,
        t,
        undefined,
        0xc8a5ff,
        radius * 0.74,
        fade,
      );
      this.drawMaterial(
        'arcane-refraction',
        at,
        span,
        -t * 0.42,
        t,
        undefined,
        0xe2bdff,
        radius,
        fade * 0.85,
      );
      for (let i = 0; i < 14; i++) {
        const theta = i * 2.399963 + area.angle;
        const travel = arrival ? 0.3 + t * 0.73 : 1.0 - t * 0.85;
        const x = at.x + Math.cos(theta) * span * travel;
        const y = at.y + Math.sin(theta) * radius * travel * 0.71;
        g.moveTo(x, y)
          .lineTo(x + Math.cos(theta) * 6 * s, y + Math.sin(theta) * 7 * s)
          .stroke({
            color: i % 2 ? 0xa872fa : 0xf3dcff,
            width: Math.max(1.4, 2.7 * s),
            alpha: fade,
          });
      }
      return;
    }
    if (area.style === 'affixBarbed') {
      const radius = area.radius * s;
      this.drawMaterial(
        'briar-bed',
        from,
        radius,
        area.angle,
        t,
        undefined,
        0xe8c167,
        radius,
        fade * 0.9,
      );
      this.drawMaterial('grit-wave', from, radius, 0, t, undefined, 0xf4c78d, radius, fade * 0.83);
      for (let i = 0; i < 33; i++) {
        const angle = area.angle + i * 2.399963;
        const dx = Math.cos(angle),
          dy = Math.sin(angle);
        const r = radius * (0.35 + 0.61 * ((i * 0.618) % 1));
        const x = from.x + dx * r;
        const y = from.y + dy * r;
        const lift = (0.52 + 0.48 * Math.sin(Math.PI * t)) * (17 + (i % 5) * 5) * s;
        const width = (2 + (i % 3)) * s;
        g.moveTo(x - dy * width, y + dx * width)
          .quadraticCurveTo(x + dx * 8 * s, y - lift * 0.7, x + dx * 12 * s, y + dy * 4 * s - lift)
          .quadraticCurveTo(x + dx * 4 * s, y - lift * 0.23, x + dy * width, y - dx * width)
          .fill({ color: i % 3 ? 0xc59155 : 0xffe9b6, alpha: fade * 0.88 });
      }
      return;
    }
    if (area.arenaMark?.terrainSurge) {
      const material = area.arenaMark.terrainSurge.material;
      const sheet = {
        tide: 'palm-water',
        bloodmire: 'ground-vapor',
        brimstone: 'volcanic-eruption',
        abyss: 'terror-veil',
      } as const;
      const reach = area.radius * s * (0.85 - t * 0.45);
      drawArenaStrike(g, area.arenaMark, from, s, t, 'impact', this.strikeArt);
      this.drawMaterial(
        sheet[material],
        from,
        reach,
        t * 0.8,
        t,
        undefined,
        color,
        reach * 0.7,
        fade,
      );
      return;
    }
    if (area.arenaMark) {
      const kind = area.arenaMark.kind;
      const vent = kind === 'vent';
      const stone = kind === 'collapse' || kind === 'aftershock' || kind === 'burrow';
      const reach = area.radius * s * 0.72;
      this.drawMaterial(
        vent ? 'volcanic-eruption' : stone ? 'grit-wave' : 'arcane-refraction',
        from,
        reach,
        0,
        t,
        undefined,
        vent ? 0xffbb75 : stone ? 0xe8c5a7 : 0xd4b4ff,
        reach * 0.58,
        fade,
      );
      drawArenaStrike(g, area.arenaMark, from, s, t, 'impact', this.strikeArt);
      return;
    }
    if (area.style === 'hoardBreak') {
      this.drawMaterial('grit-wave', from, area.radius * s, area.angle, t, undefined, 0xffbd83);
      for (let i = 0; i < 8; i++) {
        const a = area.angle + i * 2.399963;
        const radius = (7 + 27 * t) * s;
        const x = from.x + Math.cos(a) * radius;
        const y = from.y + Math.sin(a) * radius - Math.sin(Math.PI * t) * (10 + (i % 4) * 5) * s;
        const size = (2 + (i % 3)) * s;
        g.poly([x - size, y, x + size * 0.4, y - size, x + size, y + size * 0.58]).fill({
          color: i % 2 ? 0xcc8051 : 0x935040,
          alpha: fade,
        });
      }
      return;
    }
    if (area.style === 'dragonLanding') {
      const reach = area.radius * s;
      this.drawMaterial(
        'grit-wave',
        from,
        reach * (0.72 + t * 0.28),
        0,
        t,
        undefined,
        color,
        reach,
        fade,
      );
      return;
    }
    if (area.style === 'soulInsultContact') {
      const reach = area.radius * s * (0.55 + t * 0.65);
      if (
        !this.drawMaterial(
          'arcane-refraction',
          from,
          reach,
          area.angle,
          t,
          undefined,
          0xffc5ed,
          reach,
          fade,
        )
      )
        g.arc(from.x, from.y, reach, area.angle - 1.2, area.angle + 1.2).stroke({
          color: 0xffd3ef,
          width: 2,
          alpha: fade,
        });
      return;
    }
    if (area.style === 'bardWhispers' || area.style === 'bardCrescendo') {
      const grand = area.style === 'bardCrescendo';
      const radius = area.radius * s;
      this.drawMaterial(
        grand ? 'gravitic-tide' : 'chaos-tide',
        from,
        radius,
        area.angle + t * (grand ? -1.2 : 0.72),
        t * 0.83,
        undefined,
        grand ? 0xfbd9ff : 0xe6c9ff,
        radius,
        1 - t * 0.55,
      );
    }
    if (
      area.style === 'bardShatter' ||
      area.style === 'bardShatteringRetort' ||
      area.style === 'bardSecretBreak'
    ) {
      const retort = area.style === 'bardShatteringRetort';
      const psychic = area.style === 'bardSecretBreak';
      const reach = area.radius * s;
      this.drawMaterial(
        psychic ? 'terror-veil' : 'valor-resonance',
        from,
        reach,
        t * 0.44,
        t * 0.92,
        undefined,
        psychic ? 0xffbfff : retort ? 0xff9f89 : 0xffe9be,
        reach,
        (1 - t) ** 0.63,
      );
      if (retort)
        this.drawMaterial(
          'valor-resonance',
          from,
          reach,
          -0.5,
          Math.max(0, t - 0.17),
          undefined,
          0xffe6a5,
          reach,
          (1 - t) * 0.7,
        );
      return;
    }
    if (area.style === 'bardFlourish' || area.style === 'bardSweepingFlourish') {
      const reach = area.range * s;
      this.drawMaterial(
        area.style === 'bardFlourish' ? 'bard-flourish' : 'bard-sweeping-flourish',
        from,
        reach,
        area.angle,
        t,
        area.halfAngle,
      );
      return;
    }
    if (area.style === 'bardCourage') {
      this.drawMaterial('bard-courage', from, area.radius * s, area.angle, t);
      return;
    }
    const bardOrigin =
      area.style === 'bardLeech' || area.style === 'bardHarmony'
        ? movingOrigin
        : area.style === 'bardPullContact' || area.style === 'bardDiscordContact'
          ? enemyPosition?.(a.sourceId ?? -1)
          : undefined;
    if (drawBardArea(g, bardOrigin ? camera.worldToScreen(bardOrigin) : from, area, s, t)) return;
    if (area.style === 'flowDeflect') {
      const ux = Math.cos(area.angle),
        uy = Math.sin(area.angle);
      const reach = area.range * s;
      const crest = { x: from.x + ux * reach * t, y: from.y + uy * reach * t };
      this.drawMaterial(
        'martial-pressure',
        crest,
        reach * 0.55,
        area.angle,
        t,
        undefined,
        0xbfffe1,
        area.radius * s,
        fade,
      );
      for (let i = 0; i < 9; i++) {
        const offset = (i - 4) * 3 * s * t;
        const x = crest.x - uy * offset,
          y = crest.y + ux * offset;
        g.moveTo(x, y)
          .lineTo(x - ux * 9 * s, y - uy * 9 * s)
          .stroke({ color: 0xd1fff0, alpha: fade * 0.75, width: 1.2, cap: 'round' });
      }
      return;
    }
    if (area.style === 'palmPush' || area.style === 'palmPull' || area.style === 'partingBarrage') {
      const delta = torusSub(enemyPosition?.(a.sourceId ?? -1) ?? area.origin, area.origin);
      const contact = { x: from.x + delta.x * s, y: from.y + delta.y * s };
      drawMonkSubclassArea(g, contact, area, s, t);
      return;
    }
    const reach = area.range * s;
    if (area.style === 'rogueDeathStrike' || area.style === 'rogueMirrorCut') {
      const mirror = area.style === 'rogueMirrorCut';
      this.drawMaterial(
        'martial-pressure',
        from,
        reach,
        area.angle,
        mirror ? 1 - t : t,
        area.halfAngle,
        mirror ? 0xbdeeff : 0xffcd9c,
        reach,
        fade * (mirror ? 0.72 : 0.9),
      );
    }
    if (drawRogueArea(g, from, area, s, t)) return;
    if (area.style === 'wavePalm' || area.style === 'returningTide' || area.barrage) {
      const pulling = area.style === 'returningTide';
      this.drawMaterial(
        area.barrage ? 'martial-pressure' : 'palm-water',
        from,
        reach,
        area.angle,
        pulling ? 1 - t : t,
        area.halfAngle,
        pulling ? 0x9de8ff : 0xb7ffdb,
        reach,
        fade,
      );
    }
    if (
      area.style === 'shadowStrike' ||
      area.style === 'unerringAmbush' ||
      area.style === 'rogueBackstab' ||
      area.style === 'rogueAssassinate'
    ) {
      const rogue = area.style === 'rogueBackstab' || area.style === 'rogueAssassinate';
      const grand = area.style === 'rogueAssassinate' || area.style === 'unerringAmbush';
      this.drawMaterial(
        'martial-pressure',
        from,
        reach,
        area.angle,
        t,
        area.halfAngle,
        rogue ? (grand ? 0xffc2b1 : 0xffecd6) : grand ? 0xdcb5ff : 0xa892e8,
        reach,
        fade,
      );
      if (rogue) return;
    }
    if (area.style === 'rogueContact') {
      const size = area.radius * s;
      for (let i = 0; i < (area.amplified ? 15 : 8); i++) {
        const angle = area.angle + Math.sin(i * 12.4) * 1.7;
        const distance = size * (0.2 + t * (0.7 + (i % 4) * 0.18));
        const ux = Math.cos(angle),
          uy = Math.sin(angle);
        const x = from.x + ux * distance,
          y = from.y + uy * distance;
        g.moveTo(x, y)
          .lineTo(x - ux * size * 0.28, y - uy * size * 0.28)
          .stroke({ color, width: Math.max(0.8, (1 - t) * 1.8), alpha: fade });
      }
      return;
    }
    if (
      area.style === 'rogueLeech' ||
      area.style === 'shadowArrive' ||
      area.style === 'shadowDepart'
    ) {
      const rogue = area.style === 'rogueLeech' || color !== 0xbfa1f8;
      const size = area.radius * s * (0.9 + t * 0.65);
      this.drawMaterial(
        'ground-vapor',
        from,
        size,
        area.angle + t * 0.7,
        area.style === 'shadowDepart' ? t : 1 - t,
        undefined,
        rogue ? color : 0xbfa1f8,
        size * 0.79,
        fade,
      );
      if (area.style === 'rogueLeech') return;
    }
    if (drawMonkSubclassArea(g, from, area, s, t)) return;

    switch (area.style) {
      case 'monkStrike':
      case 'paralyzingBlow':
        drawMonkStrike(
          g,
          camera.worldToScreen(area.origin),
          area.range * s,
          area.angle,
          area.halfAngle,
          t,
          area.style === 'paralyzingBlow',
          area.flowUsed,
        );
        return;
      case 'monkBurst':
      case 'deathTouch':
        drawMonkBurst(
          g,
          camera.worldToScreen(area.origin),
          area.radius * s,
          area.angle,
          t,
          area.style === 'deathTouch',
          area.flowUsed,
        );
        return;
      case 'monkWindDepart':
      case 'monkWindLand':
        if (area.crossing)
          drawCrossingWind(
            g,
            camera.worldToScreen(area.origin),
            area.radius * s,
            area.angle,
            fade,
            area.style === 'monkWindLand',
          );
        else
          drawMonkWind(
            g,
            camera.worldToScreen(area.origin),
            area.radius * s,
            area.angle,
            fade,
            !!area.gale,
            area.style === 'monkWindLand',
          );
        return;
      case 'monkControlContact': {
        const pos = enemyPosition?.(a.sourceId ?? -1) ?? area.origin;
        drawMonkControl(
          g,
          camera.worldToScreen(pos),
          area.radius * s,
          area.angle,
          t,
          !!area.amplified,
        );
        return;
      }
      case 'monkPullContact': {
        const from = camera.worldToScreen(area.origin);
        const delta = torusSub(enemyPosition?.(a.sourceId ?? -1) ?? area.origin, area.origin);
        const target = { x: from.x + delta.x * s, y: from.y + delta.y * s };
        drawMonkPull(g, from, target, area.radius * s, area.angle, t);
        return;
      }
    }

    if (area.style === 'berserkerChain' || area.style === 'bindingChain') {
      const origin = movingOrigin ?? area.origin;
      const base = camera.worldToScreen(origin);
      const from = freeHand ?? {
        x: base.x + Math.sin(area.angle) * 10 * s,
        y: base.y - (10 + Math.cos(area.angle) * 8) * s,
      };
      const bound = area.style === 'bindingChain';
      const contacts = area.contacts ?? [];
      if (!contacts.length) {
        const length = area.range * s * (1 - t * t);
        drawBerserkerChain(
          g,
          from,
          {
            x: from.x + Math.cos(area.angle) * length,
            y: from.y + Math.sin(area.angle) * length,
          },
          s,
          t,
          false,
        );
      }
      for (const contact of contacts) {
        const delta = torusSub(enemyPosition?.(contact.id) ?? contact.pos, origin);
        // The hook stays on the actual enemy while taut, then recoils.
        const retract = 1 - Math.max(0, (t - 0.57) / 0.43) ** 2 * 0.91;
        drawBerserkerChain(
          g,
          from,
          {
            x: from.x + (base.x + delta.x * s - from.x) * retract,
            y: from.y + (base.y + delta.y * s - from.y) * retract,
          },
          s,
          t,
          bound,
        );
      }
      return;
    }

    if (area.kind === 'circle') {
      const c = camera.worldToScreen(area.origin);
      if (area.style === 'blinkDepart' || area.style === 'blinkArrive') {
        drawBlinkEndpoint(g, c, s, a.age, area.style === 'blinkArrive', this.blinkVariant);
        return;
      }
      const R = area.radius * s;
      if (drawTotemRelease(g, c, R, area.angle, t, area.style)) return;
      if (area.style === 'berserkerSlam' || area.style === 'lingeringFault') {
        const greater = area.style === 'lingeringFault';
        this.drawMaterial(
          'grit-wave',
          c,
          R,
          area.angle,
          t,
          undefined,
          greater ? 0xec9162 : 0xb88a6f,
          R,
          fade * 0.97,
        );
        drawBerserkerFault(g, c, R, area.angle, fade, greater);
        return;
      }
      if (
        area.style === 'barbarianRage' ||
        area.style === 'undyingRage' ||
        area.style === 'berserkerFrenzy' ||
        area.style === 'measuredMadness'
      ) {
        const frenzy = area.style === 'berserkerFrenzy' || area.style === 'measuredMadness';
        const blood = frenzy || area.style === 'undyingRage';
        this.drawMaterial(
          'barbarian-rage',
          { x: c.x, y: c.y - R * (0.37 + t * 0.25) },
          R * (0.56 + t * 0.22),
          0,
          t,
          undefined,
          frenzy ? 0xffa35b : blood ? 0xff6076 : 0xffffff,
          R * (0.7 + t * 0.25),
          fade ** 0.65 * 0.97,
          true,
        );
        drawRageEmbers(g, c, R * (0.58 + t * 0.13), t * 0.8, blood, fade);
        if (area.style === 'measuredMadness')
          this.drawMaterial(
            'oath-chain',
            c,
            R * 0.72,
            area.angle,
            t,
            undefined,
            0xffda92,
            R * 0.49,
            fade * 0.8,
          );
        return;
      }
      if (area.style === 'leapTakeoff') {
        const at = {
          x: c.x - Math.cos(area.angle) * R * 0.31,
          y: c.y - Math.sin(area.angle) * R * 0.31,
        };
        this.drawMaterial(
          'barbarian-leap',
          at,
          R,
          area.angle,
          t,
          undefined,
          0xffffff,
          R * 0.58,
          fade,
        );
        return;
      }
      if (area.style === 'momentumRelease') {
        drawMomentumSparks(g, c, R, area.momentumSpent ?? 0, area.angle + t * 3, t, fade);
        return;
      }
      if (area.style === 'barbarianLeap' || area.style === 'thunderousLeap') {
        const thunder = area.style === 'thunderousLeap';
        this.drawMaterial('barbarian-leap', c, R, area.angle, t);
        if (thunder) this.drawMaterial('thunderous-leap', c, R, area.angle, t);
        drawLeapContact(g, c, R, area.angle, t, thunder);
        if (area.momentumSpent)
          drawMomentumSparks(g, c, R * 0.23, area.momentumSpent, area.angle + t * 3, t, fade);
        for (const hit of area.contacts ?? [])
          drawForceWake(
            g,
            camera.worldToScreen(hit.pos),
            Math.max(14 * s, hit.radius * s),
            hit.angle ?? 0,
            t,
            false,
          );
        return;
      }
      if (area.style === 'barbarianWhirlwind' || area.style === 'cyclonicFury') {
        const pulling = area.style === 'cyclonicFury';
        this.drawMaterial(
          pulling ? 'cyclonic-fury' : 'barbarian-whirlwind',
          c,
          R,
          area.angle + whirlwindRotation(a.age),
          t,
        );
        drawWhirlwindCut(g, c, R, area.angle, a.age, t, pulling);
        for (const hit of area.contacts ?? [])
          drawForceWake(
            g,
            camera.worldToScreen(hit.pos),
            Math.max(14 * s, hit.radius * s),
            hit.angle ?? 0,
            t,
            true,
          );
        return;
      }
      if (area.style === 'mirrorShatter') {
        this.drawMaterial('arcane-refraction', c, R, area.angle, t, undefined, 0xe9c9ff);
        for (let i = 0; i < 9; i++) {
          const heading = area.angle + (i - 4) * 0.42;
          const dx = Math.cos(heading),
            dy = Math.sin(heading);
          const reach = R * (0.2 + t * (1.1 + (i % 3) * 0.24));
          const x = c.x + dx * reach,
            y = c.y + dy * reach - Math.sin(t * Math.PI) * 9;
          const length = 3 + (i % 3) * 3 * fade;
          g.moveTo(x - dx * length, y - dy * length)
            .lineTo(x + dy * length * 0.46, y - dx * length * 0.46)
            .lineTo(x + dx * length * 0.58, y + dy * length * 0.58)
            .stroke({ color: i % 2 ? 0xffffff : 0xcbadfa, width: 1.7, alpha: fade * 0.93 });
        }
        return;
      }
      if (
        area.style === 'phaseDepart' ||
        area.style === 'phaseArrive' ||
        area.style === 'phaseVeil'
      ) {
        const arriving = area.style !== 'phaseDepart';
        const veil = area.style === 'phaseVeil';
        const dx = Math.cos(area.angle),
          dy = Math.sin(area.angle);
        const at = (along: number, across: number): [number, number] => [
          c.x + R * (along * dx - across * dy),
          c.y + R * (along * dy + across * dx),
        ];
        for (let i = -1; i <= 1; i++) {
          const spread = arriving ? 0.28 + t * 0.42 : 0.62 - t * 0.31;
          const across = i * spread;
          const tip = (arriving ? 1 : -1) * (0.67 + t * 0.7);
          g.poly([
            ...at(tip, across),
            ...at(0.1, across - 0.19),
            ...at(-tip * 0.56, across),
            ...at(0.1, across + 0.19),
          ])
            .fill({ color: veil ? 0x8ae2fd : 0xb285e8, alpha: fade * 0.43 })
            .stroke({
              color: veil ? 0xd8faff : 0xf0c1ff,
              width: Math.max(1.3, s * 2.1),
              alpha: fade * 0.82,
            });
        }
        return;
      }
      if (area.style === 'doorDepart' || area.style === 'doorArrive') {
        const arrival = area.style === 'doorArrive';
        this.drawMaterial(
          'arcane-refraction',
          { x: c.x, y: c.y - R * 0.36 },
          R * 0.94,
          0,
          t,
          undefined,
          arrival ? 0xc9bbff : 0x82dbff,
          R * 1.3,
        );
        const width = R * (arrival ? 0.36 + t * 0.38 : 0.9 - t * 0.68);
        const tilt = Math.sin(area.angle) * width * 0.58;
        g.poly([
          c.x - width,
          c.y + R * 0.36 + tilt,
          c.x - width,
          c.y - R * 1.22 + tilt,
          c.x + width,
          c.y - R * 1.22 - tilt,
          c.x + width,
          c.y + R * 0.36 - tilt,
        ])
          .fill({ color, alpha: fade * 0.25 })
          .stroke({ color: 0xe6e7ff, width: Math.max(2, s * 3), alpha: fade * 0.91 });
        g.moveTo(c.x - width, c.y + R * 0.36 + tilt)
          .lineTo(c.x + width, c.y + R * 0.36 - tilt)
          .stroke({ color, width: 4, alpha: fade });
        return;
      }
      if (
        area.style === 'mageSculpt' ||
        area.style === 'mageRetort' ||
        area.style === 'mageWard' ||
        area.style === 'mageReversal'
      ) {
        const force = area.style === 'mageWard' || area.style === 'mageReversal';
        const reversal = area.style === 'mageReversal';
        const retort = area.style === 'mageRetort';
        const bands = retort ? 6 : 10;
        const reach = R * (0.67 + 0.33 * t);
        const material = this.drawMaterial(
          'arcane-refraction',
          c,
          R,
          area.angle,
          t,
          undefined,
          force ? (reversal ? 0xabfcff : 0x96dfff) : retort ? 0xffc2fb : 0xffffff,
        );
        if (material) {
          const radius = R * (retort ? 0.25 + 0.68 * t : 0.44 + 0.55 * Math.min(1, t * 2.5));
          for (let i = 0; i < (force ? 6 : 4); i++) {
            const a = i * 2.399963 + area.angle;
            const span = 0.18 + (i % 3) * 0.07;
            g.moveTo(c.x + Math.cos(a) * radius, c.y + Math.sin(a) * radius)
              .arc(c.x, c.y, radius, a, a + span)
              .stroke({
                color: force ? 0xccecff : 0xe8d2ff,
                width: Math.max(1.2, R * 0.016),
                alpha: fade * 0.84,
                cap: 'round',
              });
          }
          return;
        }
        for (let i = 0; i < bands; i++) {
          const a = (i / bands) * Math.PI * 2 + (force ? 0 : t * 0.35);
          const dx = Math.cos(a),
            dy = Math.sin(a);
          const wing = R * (force ? 0.16 : 0.091) * (1 - t * 0.42);
          const inner = R * (reversal ? 0.71 : force ? 0.61 : 0.39);
          const x = c.x + dx * reach,
            y = c.y + dy * reach;
          g.poly([
            c.x + dx * inner,
            c.y + dy * inner,
            x - dy * wing,
            y + dx * wing,
            x + dx * R * 0.09,
            y + dy * R * 0.09 - (force ? R * 0.08 : 0),
            x + dy * wing,
            y - dx * wing,
          ])
            .fill({ color: force ? 0x83c1ea : 0xb98fee, alpha: fade * 0.65 })
            .stroke({ color: force ? 0xd7f6ff : 0xf7d6fd, width: 1.5, alpha: fade * 0.85 });
        }
        return;
      }
      if (area.style === 'druidRoar' || area.style === 'druidBramble') {
        const roar = area.style === 'druidRoar';
        if (
          !this.drawMaterial(
            'roar-pressure',
            c,
            roar ? R * 1.64 : R,
            area.angle,
            t,
            undefined,
            roar ? 0xffffff : 0xcfeac3,
          )
        )
          drawPressureFronts(g, c, R, t, fade, roar, area.angle);
        else if (!roar) drawPressureFronts(g, c, R, t, fade * 0.28, false, area.angle);
        return;
      }
      if (area.style === 'druidEarth') {
        const material = this.drawMaterial('volcanic-eruption', c, R, 0, t);
        drawMoltenRupture(g, c, R, t, fade, material);
        return;
      }
      if (area.style === 'druidFrostContact') {
        this.drawMaterial('frost-nova', c, R, area.angle, t);
        for (let i = 0; i < 7; i++) {
          const angle = i * 2.399963;
          const reach = R * (0.57 + t * 0.61);
          const x = c.x + Math.cos(angle) * reach;
          const y = c.y + Math.sin(angle) * reach;
          g.moveTo(x, y)
            .lineTo(x + Math.cos(angle) * R * 0.23, y + Math.sin(angle) * R * 0.23)
            .stroke({ color: 0xd4f4ff, width: 2, alpha: fade });
        }
        return;
      }
      if (area.style === 'mageBlinkWard') {
        this.drawMaterial('arcane-refraction', c, R, area.angle, t, undefined, 0x9de4ff);
        for (const side of [-1, 1]) {
          const x = c.x + side * R * (1.12 - t * 0.24);
          g.moveTo(x - side * R * 0.32, c.y - R * 0.8)
            .lineTo(x, c.y - R * 0.4)
            .lineTo(x, c.y + R * 0.41)
            .lineTo(x - side * R * 0.31, c.y + R * 0.66)
            .stroke({ color: 0xbdd8ff, width: Math.max(2, s * 3), alpha: fade });
        }
        return;
      }
      if (area.style === 'sorcererMeteor' || area.style === 'sorcererExtinction') {
        const extinction = area.style === 'sorcererExtinction';
        const material = this.drawMaterial(
          'meteor-impact',
          c,
          R,
          area.angle,
          t,
          extinction ? 0xffd3a0 : 0xffffff,
        );
        if (extinction) this.drawMaterial('grit-wave', c, R, area.angle, t, undefined, 0xf7af78);
        for (let i = 0; i < (material ? 10 : 15); i++) {
          const heading = area.angle + i * 2.399963;
          const dx = Math.cos(heading),
            dy = Math.sin(heading);
          const edge =
            R *
            (material
              ? (0.34 + (i % 5) * 0.13) * (0.69 + t * 0.31)
              : (0.74 + (i % 5) * 0.065) * (0.85 + t * 0.15));
          const lift = R * (0.16 + (i % 3) * 0.15) * Math.sin(Math.PI * t);
          const px = c.x + edge * dx,
            py = c.y + edge * dy - lift;
          const shard = R * (0.075 + (i % 3) * 0.019) * (1 - t * 0.65);
          const cinder = extinction && i % 3 !== 0;
          const tint = cinder ? 0xffc484 : i % 2 ? 0xf8a77f : 0xc197e0;
          const depth = cinder ? 2.1 : 1.08 + (i % 3) * 0.22;
          const roll = heading + (material ? (i % 2 ? -1 : 1) * t * (2 + (i % 3)) : 0);
          const rx = Math.cos(roll),
            ry = Math.sin(roll);
          const at = (forward: number, lateral: number): [number, number] => [
            px + (rx * forward - ry * lateral) * shard,
            py + (ry * forward + rx * lateral) * shard,
          ];
          const tip = at(depth, 0);
          const base = at(-0.79, 0.74);
          const side = at(-0.2, -0.76);
          g.moveTo(...at(-3.4, 0.27))
            .quadraticCurveTo(...at(-1.8, 0.5), ...base)
            .stroke({
              color: cinder ? 0xffc484 : 0xb68186,
              width: Math.max(1, shard * 0.35),
              alpha: fade * 0.47,
            });
          g.poly([...tip, ...at(0.48, 0.66), ...base, ...at(-1.12, 0.18), ...side])
            .fill({ color: cinder ? 0x874820 : 0x493749, alpha: fade * 0.94 })
            .stroke({ color: tint, width: 1.1, alpha: fade * 0.8 });
          g.poly([...tip, ...at(-0.25, 0.19), ...side]).fill({ color: tint, alpha: fade * 0.88 });
        }
        const plume = R * (0.29 + t * 0.13);
        if (!material)
          g.ellipse(c.x, c.y - plume * t, plume, plume * 0.7).fill({
            color: 0x34263c,
            alpha: fade * fade * 0.48,
          });
        return;
      }
      if (area.style === 'mageSupernova') {
        const material = this.drawMaterial(
          'fireball-burst',
          c,
          R,
          area.angle,
          t,
          undefined,
          0xffedbb,
        );
        if (!material) drawElementalBurst(g, c, R, t, false, area.angle);
        for (let i = 0; i < 8; i++) {
          const a = area.angle + i * 2.399963;
          const tip = R * (0.73 + t * 0.23 + (i % 3) * 0.02);
          const tail = tip - R * (0.09 + fade * (0.15 + (i % 2) * 0.09));
          const dx = Math.cos(a),
            dy = Math.sin(a);
          g.moveTo(c.x + dx * tail, c.y + dy * tail)
            .quadraticCurveTo(
              c.x + dx * tip * 0.91 - dy * R * 0.018,
              c.y + dy * tip * 0.91 + dx * R * 0.018,
              c.x + dx * tip,
              c.y + dy * tip,
            )
            .stroke({
              color: i % 2 ? 0xffe3ab : 0xffa566,
              width: Math.max(1.2, R * 0.022 * fade),
              alpha: fade * fade * (material ? 0.83 : 1),
              cap: 'round',
            });
        }
        return;
      }
      if (area.style === 'apexContact') {
        const dx = Math.cos(area.angle),
          dy = Math.sin(area.angle);
        for (const side of [-1, 1]) {
          const x = c.x - dy * side * R * (0.22 + t * 0.4);
          const y = c.y + dx * side * R * (0.22 + t * 0.4);
          g.moveTo(x - dx * R * 0.65, y - dy * R * 0.65)
            .quadraticCurveTo(x, y, x + dx * R * 0.82, y + dy * R * 0.82)
            .stroke({
              color: 0xffe4ac,
              alpha: fade ** 2,
              width: Math.max(1.4, R * 0.11),
              cap: 'round',
            });
        }
        return;
      }
      if (area.style === 'beastBond' || area.style === 'rescuingBond') {
        const rescue = area.style === 'rescuingBond';
        this.drawMaterial(
          'leaf-burst',
          c,
          R,
          0,
          t,
          undefined,
          rescue ? 0xffdd9a : 0xc4efae,
          R,
          fade * 0.63,
        );
        for (let i = 0; i < 7; i++) {
          const a = i * 2.399963 + t * 0.85;
          const x = c.x + Math.cos(a) * R * (0.45 + t * 0.4);
          const y = c.y + Math.sin(a) * R * 0.45 - t * R * 0.74;
          const w = Math.max(2.8, R * (0.12 + (i % 3) * 0.026));
          g.moveTo(x - w, y)
            .quadraticCurveTo(x, y - w * 1.5, x + w, y - w * 0.52)
            .quadraticCurveTo(x + w * 0.25, y + w * 0.61, x - w, y)
            .fill({ color: rescue ? 0xffdda5 : 0xc3e9a6, alpha: fade * 0.88 });
        }
        return;
      }
      if (area.style === 'deepTentacle' || area.style === 'dreadReach') {
        const grand = area.style === 'dreadReach';
        this.drawMaterial('chaos-tide', c, R, 0, t, undefined, 0xb0e5de, R, fade * 0.43);
        drawTentacleArms(g, c, R, t, grand, true);
        for (let i = 0; i < 12; i++) {
          const angle = i * 2.399963;
          const d = R * (0.63 + (i % 4) * 0.085 + Math.min(0.1, t * 0.35));
          const x = c.x + Math.cos(angle) * d;
          const y = c.y + Math.sin(angle) * d - Math.sin(t * Math.PI) * R * 0.16;
          const w = Math.max(2.1, R * 0.027 * fade);
          g.ellipse(x, y, w, w * 0.63).fill({
            color: grand ? 0xffd1ee : 0xc8f1e1,
            alpha: fade ** 2,
          });
        }
        return;
      }
      if (area.style === 'lightRadiance' || area.style === 'lightReversal') {
        const reversal = area.style === 'lightReversal';
        const crest = 1 - Math.exp(-t * (reversal ? 8 : 13));
        this.drawMaterial(
          'arcane-refraction',
          c,
          R,
          area.angle,
          t,
          undefined,
          reversal ? 0xffb166 : 0xffe4a2,
          R,
          fade * 0.65,
        );
        for (let i = 0; i < 21; i++) {
          const a = i * 2.399963 + area.angle;
          const dx = Math.cos(a),
            dy = Math.sin(a);
          const travel = R * (0.4 + 0.44 * crest + (i % 4) * 0.038);
          const length = R * (0.12 + (i % 3) * 0.055) * fade;
          const x = c.x + dx * travel,
            y = c.y + dy * travel;
          g.moveTo(x - dx * length, y - dy * length)
            .quadraticCurveTo(x - dy * length * 0.31, y + dx * length * 0.31, x, y)
            .stroke({
              color: i % 4 === 0 ? 0xfff7d8 : reversal ? 0xffbc7c : 0xffdc9b,
              width: Math.max(1.6, R * 0.023 * fade),
              alpha: fade * 0.84,
              cap: 'round',
            });
        }
        return;
      }
      if (
        area.style === 'paladinChain' ||
        area.style === 'paladinGather' ||
        area.style === 'paladinCharge'
      ) {
        const gather = area.style === 'paladinGather';
        const charge = area.style === 'paladinCharge';
        if (charge) {
          this.drawMaterial('grit-wave', c, R, area.angle, t, undefined, 0xf5b98d, R * 0.66);
          this.drawMaterial('pounce-turf', c, R * 0.85, area.angle, t, undefined, 0xefc895);
        } else {
          this.drawMaterial('gravitic-tide', c, R, 0, gather ? 1 - t : t, undefined, 0xffc985);
          for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3;
            // The complete rotated texture rectangle stays inside the hit circle.
            const length = 0.23;
            const width = 0.12;
            const edge = 1 - Math.hypot(length, width);
            const travel = gather ? edge - t * 0.57 : 0.16 + (edge - 0.16) * Math.min(1, t * 3);
            const pos = {
              x: c.x + Math.cos(angle) * R * travel,
              y: c.y + Math.sin(angle) * R * travel,
            };
            this.drawMaterial(
              'oath-chain',
              pos,
              R * length,
              angle,
              t,
              undefined,
              0xffd69a,
              R * width,
              fade,
            );
          }
        }
        return;
      }
      if (
        area.style === 'paladinWard' ||
        area.style === 'paladinAnoint' ||
        area.style === 'knightAegis'
      ) {
        const anoint = area.style === 'paladinAnoint';
        const ice = area.style === 'knightAegis';
        const body = { x: c.x, y: c.y - R * 0.32 };
        this.drawMaterial(
          anoint ? 'scale-embers' : 'arcane-shield',
          body,
          R,
          t * Math.PI,
          t,
          undefined,
          ice ? 0xabe2ff : 0xffcf80,
          R * 1.16,
        );
        this.drawMaterial(
          anoint ? 'life-transfer' : 'arcane-refraction',
          { x: c.x, y: c.y - R * t * 0.46 },
          R * 0.8,
          0,
          t,
          undefined,
          0xffedbc,
        );
        return;
      }
      if (
        area.style === 'championRush' ||
        area.style === 'battleSteer' ||
        area.style === 'battleStep'
      ) {
        this.drawMaterial(
          'grit-wave',
          c,
          R,
          area.angle,
          t,
          undefined,
          area.style === 'championRush' ? 0xe5b170 : 0xb8dbff,
          R * 0.62,
        );
        if (area.style === 'championRush')
          this.drawMaterial('pounce-turf', c, R * 0.88, area.angle, t);
        return;
      }
      if (
        area.style === 'championWind' ||
        area.style === 'battleRally' ||
        area.style === 'battleRoar'
      ) {
        const roar = area.style === 'battleRoar';
        const rally = area.style === 'battleRally';
        this.drawMaterial(
          roar ? 'roar-pressure' : rally ? 'life-transfer' : 'wind-vortex',
          c,
          R,
          area.angle,
          t,
          undefined,
          roar ? 0xe1a876 : rally ? 0xabe3e7 : 0xa2e8af,
        );
        return;
      }
      if (area.style === 'knightWallSet') {
        const forward = {
          x: c.x + Math.cos(area.angle) * R * 0.38,
          y: c.y + Math.sin(area.angle) * R * 0.38,
        };
        this.drawMaterial('grit-wave', forward, R, area.angle, t, undefined, 0x90bce4, R * 0.61);
        this.drawMaterial('arcane-shield', forward, R * 0.68, area.angle, t, undefined, 0xc5ebff);
        return;
      }
      if (area.style === 'paladinBless' || area.style === 'knightTaunt') {
        const blessing = area.style === 'paladinBless';
        this.drawMaterial(
          blessing ? 'life-transfer' : 'roar-pressure',
          c,
          R,
          0,
          t,
          undefined,
          blessing ? 0xffdfa7 : 0xb5e5ff,
        );
        this.drawMaterial(
          blessing ? 'arcane-refraction' : 'grit-wave',
          c,
          R * 0.78,
          0,
          t,
          undefined,
          blessing ? 0xfff2b9 : 0x95b4d0,
        );
        return;
      }
      if (area.style === 'paladinHands' || area.style === 'paladinRescue') {
        const rescue = area.style === 'paladinRescue';
        for (let i = 0; i < (rescue ? 9 : 6); i++) {
          const angle = i * 2.399963 + t * 2;
          const x = c.x + Math.cos(angle) * R * (0.68 - t * 0.42);
          const y = c.y + Math.sin(angle) * R * 0.23 - R * (t * (1.1 + (i % 3) * 0.16));
          const width = Math.max(2, R * fade * 0.13);
          g.moveTo(x, y - width * 1.4)
            .quadraticCurveTo(x + width, y, x, y + width * 1.8)
            .quadraticCurveTo(x - width, y, x, y - width * 1.4)
            .fill({ color: rescue ? 0xffbd66 : 0xffedd3, alpha: fade * 0.94 });
        }
        return;
      }
      if (
        area.style === 'clericHeal' ||
        area.style === 'lightFlash' ||
        area.style === 'lightRescue' ||
        area.style === 'clericMiracle' ||
        area.style === 'clericBlessing'
      ) {
        const miracle = area.style === 'clericMiracle' || area.style === 'lightRescue';
        const blessing = area.style === 'clericBlessing' || area.style === 'lightFlash';
        this.drawMaterial('arcane-refraction', c, R, 0, t, undefined, 0xffdda1, R, fade * 0.58);
        for (let i = 0; i < (miracle ? 10 : 6); i++) {
          const a = i * 2.399963 + t;
          const d = R * (0.21 + t * 0.55);
          const x = c.x + Math.cos(a) * d;
          const y = c.y + Math.sin(a) * d * 0.55 - t * R * 0.84;
          const length = R * (blessing ? 0.44 : 0.22) * fade;
          g.moveTo(x, y)
            .quadraticCurveTo(x + length * 0.35, y - length * 0.68, x + length, y - length)
            .stroke({
              color: miracle ? 0xf9ffdc : 0xffdca2,
              width: 2.3,
              alpha: fade,
              cap: 'round',
            });
        }
        return;
      }
      if (
        area.style === 'thornHail' ||
        area.style === 'drivingHail' ||
        area.style === 'quarryShatter' ||
        area.style === 'beastPounce'
      ) {
        const hail = area.style === 'thornHail' || area.style === 'drivingHail';
        const driving = area.style === 'drivingHail';
        const pounce = area.style === 'beastPounce';
        this.drawMaterial(
          hail ? 'leaf-burst' : 'briar-bed',
          c,
          R,
          area.angle,
          t,
          undefined,
          hail ? 0xcee8a7 : 0xe4c39a,
          R * (pounce ? 0.85 : 1),
          fade * 0.55,
        );
        for (let i = 0; i < (driving ? 19 : 14); i++) {
          const a = area.angle + i * 2.399963;
          const dx = Math.cos(a),
            dy = Math.sin(a);
          const d = R * (0.56 + 0.39 * Math.min(1, t * 3) + (i % 4) * 0.015);
          const length = R * ((driving ? 0.31 : 0.2) + (i % 3) * 0.026) * fade;
          const x = c.x + dx * d,
            y = c.y + dy * d - R * Math.sin(t * Math.PI) * (pounce ? 0.26 : 0.14);
          if (hail) {
            g.moveTo(x - dx * length, y - dy * length)
              .quadraticCurveTo(
                x - dx * length * 0.45 - dy * length * 0.5,
                y - dy * length * 0.45 + dx * length * 0.5,
                x,
                y,
              )
              .stroke({
                color: driving ? 0xffdd9d : 0xc9e4a2,
                width: Math.max(1.6, length * 0.12),
                alpha: fade,
                cap: 'round',
              });
            g.moveTo(x - dx * length * 0.5, y - dy * length * 0.5)
              .quadraticCurveTo(
                x - dy * length * 0.36,
                y + dx * length * 0.36,
                x - dx * length * 0.28,
                y - dy * length * 0.28,
              )
              .stroke({ color: 0x9bbe75, width: Math.max(1.2, length * 0.07), alpha: fade });
          } else {
            g.ellipse(x, y, Math.max(1, length * 0.26), Math.max(1, length * 0.15)).fill({
              color: pounce ? 0xc2a785 : 0xebdbc1,
              alpha: fade * 0.82,
            });
          }
        }
        return;
      }
      if (
        area.style === 'entropyFold' ||
        area.style === 'entropyUnfold' ||
        area.style === 'thoughtBreak'
      ) {
        const folding = area.style === 'entropyFold';
        const broken = area.style === 'thoughtBreak';
        const spread = folding ? 1 - t * 0.94 : 0.2 + t * 0.93;
        this.drawMaterial(
          'arcane-refraction',
          c,
          R * (0.72 + spread * 0.28),
          area.angle,
          t,
          undefined,
          broken ? 0xf5b1de : 0xa2ece4,
          R,
          fade * 0.53,
        );
        for (let i = 0; i < (broken ? 8 : 6); i++) {
          const a = i * 2.399963 + area.angle;
          const x = c.x + Math.cos(a) * R * spread,
            y = c.y + Math.sin(a) * R * spread;
          const w = R * (0.065 + (i % 3) * 0.032);
          g.moveTo(x - w * 1.3, y + w * 0.3)
            .lineTo(x + w, y - w * 0.84)
            .lineTo(x + w * 0.19, y + w * 1.6)
            .fill({ color: broken ? 0xffcbf1 : 0xb3eae0, alpha: fade * 0.9 });
        }
        return;
      }
      if (area.style === 'fiendClaim' || area.style === 'hellfireMeteor') {
        const meteor = area.style === 'hellfireMeteor';
        const reach = R * (meteor ? 0.95 : 1.02);
        this.drawMaterial(
          meteor ? 'volcanic-eruption' : 'fireball-burst',
          c,
          reach,
          0,
          t,
          undefined,
          meteor ? 0xff9e63 : 0xd56a80,
          reach,
          fade * 0.65,
        );
        for (let i = 0; i < (meteor ? 13 : 9); i++) {
          const angle = i * 2.399963;
          const r = R * (meteor ? 0.3 + t * 0.68 : 0.8 - t * 0.42);
          const x = c.x + Math.cos(angle) * r;
          const y = c.y + Math.sin(angle) * r - R * Math.sin(t * Math.PI) * (meteor ? 0.32 : 0.16);
          const w = R * (0.028 + (i % 3) * 0.01);
          g.poly([
            x - w,
            y,
            x - w * 0.45,
            y - w * 1.9,
            x + w * 0.6,
            y - w * 1.6,
            x + w * 0.9,
            y + w * 0.55,
          ]).fill({ color: i % 3 === 0 ? 0xffbd77 : 0x8e484f, alpha: fade });
        }
        return;
      }
      if (
        area.style === 'hellishRebuke' ||
        area.style === 'infernalCataclysm' ||
        area.style === 'hellishRetort' ||
        area.style === 'infernalRetort' ||
        area.style === 'darkBlessing' ||
        area.style === 'eternalPact'
      ) {
        const retaliating = area.style === 'hellishRetort' || area.style === 'infernalRetort';
        const grand =
          area.style === 'infernalRetort' ||
          area.style === 'infernalCataclysm' ||
          area.style === 'eternalPact';
        const blessing = area.style === 'darkBlessing' || area.style === 'eternalPact';
        const ember = grand ? 0xffba78 : 0xe36a9a;
        const material = this.drawMaterial(
          blessing ? 'scale-embers' : 'fireball-burst',
          c,
          R,
          retaliating ? 0.55 : 0,
          t,
          undefined,
          grand ? 0xff9563 : 0xcf668f,
          R,
          (blessing ? 0.7 : 0.56) * (1 - t * 0.42),
        );
        // A retort snaps out in hooked lashes. The blessing curls in and rises.
        for (let i = 0; i < (retaliating ? 9 : 13); i++) {
          const heading = i * 2.399963 + t * (blessing ? 1.55 : 0.25);
          const travel = R * (blessing ? 0.68 - t * 0.35 : Math.min(0.98, 0.52 + t * 1.5));
          const dx = Math.cos(heading),
            dy = Math.sin(heading);
          const length = R * (0.12 + (i % 3) * 0.07) * fade;
          const curl = length * (retaliating ? 0.8 : 0.33);
          const x = c.x + dx * travel,
            y = c.y + dy * travel - (blessing ? R * t * 0.95 : 0);
          g.moveTo(x - dx * length, y - dy * length)
            .quadraticCurveTo(x + dy * curl, y - dx * curl - length * 0.34, x, y)
            .stroke({
              color: i % 4 === 0 ? 0xffe1bc : ember,
              width: Math.max(1.4, length * 0.15),
              alpha: fade * (material ? 0.81 : 1),
              cap: 'round',
            });
        }
        return;
      }
      if (area.style === 'draconicScales' || area.style === 'moltenReprisal') {
        const retort = area.style === 'moltenReprisal';
        const material = this.drawMaterial(
          'scale-embers',
          c,
          R,
          area.angle,
          t,
          undefined,
          retort ? 0xffb875 : 0xffffff,
        );
        for (let i = 0; i < (material ? 8 : 12); i++) {
          const angle = i * 2.399963 + area.angle;
          const reach = R * (0.34 + (i % 4) * 0.085 + t * 0.34);
          const dx = Math.cos(angle),
            dy = Math.sin(angle);
          const x = c.x + dx * reach,
            y = c.y + dy * reach - Math.sin(t * Math.PI) * R * 0.11;
          const wing = R * (0.035 + (i % 3) * 0.015) * (1 - t * 0.64);
          g.moveTo(x - dx * wing, y - dy * wing)
            .quadraticCurveTo(x - dy * wing, y + dx * wing, x + dx * wing, y + dy * wing)
            .quadraticCurveTo(x + dy * wing, y - dx * wing, x - dx * wing, y - dy * wing)
            .fill({ color: i % 3 ? 0xe78a52 : 0xffdc95, alpha: fade * 0.85 });
        }
        return;
      }
      if (area.style === 'chaosTides' || area.style === 'graviticTides') {
        const pull = area.style === 'graviticTides';
        const material = this.drawMaterial(
          pull ? 'gravitic-tide' : 'chaos-tide',
          c,
          R,
          area.angle,
          t,
          undefined,
          pull ? 0xc1d4ff : 0xffffff,
        );
        for (let i = 0; i < (material ? 7 : 12); i++) {
          const a = i * 2.399963 + t * (pull ? -2.1 : 1.8);
          const edge = R * (pull ? 0.91 - t * 0.69 : 0.42 + t * 0.52);
          const back = edge * (pull ? 1.23 : 0.74);
          const tip = a + (pull ? -0.22 : 0.19);
          g.moveTo(c.x + Math.cos(a) * back, c.y + Math.sin(a) * back)
            .quadraticCurveTo(
              c.x + Math.cos(a + 0.27) * edge,
              c.y + Math.sin(a + 0.27) * edge,
              c.x + Math.cos(tip) * edge,
              c.y + Math.sin(tip) * edge,
            )
            .stroke({
              color: i % 2 ? 0xffc4b8 : 0xe7c1ff,
              width: Math.max(1.1, R * (material ? 0.017 : 0.036) * fade),
              alpha: fade * (material ? 0.71 : 0.96),
              cap: 'round',
            });
        }
        return;
      }
      if (area.style === 'magePolarVortex') {
        const material = this.drawMaterial(
          'wind-vortex',
          c,
          R * (1 - t * 0.48),
          area.angle + t * 5.2,
          t,
          undefined,
          0xb8eaff,
        );
        drawWindMotes(g, c, R, t, true, true, material);
        return;
      }
      if (area.style === 'druidPounce' && this.drawMaterial('pounce-turf', c, R, area.angle, t)) {
        const heading = area.angle;
        for (let i = 0; i < 6; i++) {
          const spread = (((i * 0.618) % 1) - 0.5) * 2.4;
          const angle = heading + spread;
          const distance = R * (0.18 + (i % 3) * 0.14 + t * 0.37);
          const x = c.x + Math.cos(angle) * distance;
          const y = c.y + Math.sin(angle) * distance - Math.sin(t * Math.PI) * R * 0.19;
          const size = Math.max(2, R * (0.026 + (i % 2) * 0.015));
          g.moveTo(x - size, y)
            .quadraticCurveTo(x - size * 0.2, y - size * 1.7, x + size, y)
            .lineTo(x + size * 0.3, y + size * 0.4)
            .closePath()
            .fill({ color: i % 2 ? 0x867556 : 0x63784b, alpha: fade * 0.91 });
        }
        return;
      }
      if (
        area.style === 'druidTransplant' ||
        area.style === 'druidUproot' ||
        area.style === 'moonFormShift'
      ) {
        const uproot = area.style === 'druidUproot';
        const moon = area.style === 'moonFormShift';
        if (
          this.drawMaterial(
            'leaf-burst',
            c,
            R * (uproot ? 1 - t * 0.72 : 1),
            area.angle + (uproot ? -t : t) * 0.6,
            t,
            undefined,
            moon ? color : 0xffffff,
          )
        ) {
          if (uproot || moon) return;
          drawWindMotes(g, c, R, t, false, false, true);
          return;
        }
      }
      if (area.style === 'druidPounce' || area.style === 'druidTransplant') {
        for (let i = 0; i < 12; i++) {
          const a = i * 2.399963 + area.angle;
          const front = R * (0.62 + (i % 5) * 0.09) * (0.92 + t * 0.08);
          const x = c.x + Math.cos(a) * front,
            y = c.y + Math.sin(a) * front;
          const h = Math.max(3, R * (0.085 + (i % 3) * 0.036));
          g.poly([
            x - h * 0.54,
            y,
            x + h * 0.04,
            y - h,
            x + h * 0.66,
            y - h * 0.12,
            x + h * 0.34,
            y + h * 0.36,
          ]).fill({ color: area.style === 'druidTransplant' ? 0xb6cf86 : 0xd8ab7a, alpha: fade });
        }
        return;
      }
      if (area.style === 'druidBloom') {
        const material = this.drawMaterial('leaf-burst', c, R, area.angle, t);
        for (let i = 0; i < (material ? 5 : 7); i++) {
          const a = i * 2.399963 + t * 0.9;
          const distance = R * (0.45 + t * 0.42 + (i % 3) * 0.04);
          const x = c.x + Math.cos(a) * distance,
            y = c.y + Math.sin(a) * distance;
          const dx = Math.cos(a + 0.5) * R * 0.16,
            dy = Math.sin(a + 0.5) * R * 0.16;
          g.moveTo(x - dx, y - dy)
            .quadraticCurveTo(x - dy * 0.74, y + dx * 0.74, x + dx, y + dy)
            .quadraticCurveTo(x + dy * 0.5, y - dx * 0.5, x - dx, y - dy)
            .fill({ color: i % 2 ? 0xcadd94 : 0xf2d9ac, alpha: fade * 0.91 });
        }
        return;
      }
      if (area.style === 'druidCyclone' || area.style === 'druidTempest') {
        const pull = area.style === 'druidTempest';
        const material = this.drawMaterial(
          'wind-vortex',
          c,
          R * (pull ? 1 - t * 0.52 : 0.84 + t * 0.16),
          area.angle + t * (pull ? 5.3 : -1.7),
          t,
        );
        drawWindMotes(g, c, R, t, pull, false, material);
        return;
      }
      if (area.style === 'rollBurst') {
        const material = this.drawMaterial('grit-wave', c, R, area.angle, t);
        const fronts = Math.min(1, 0.57 + t * 1.55);
        for (let i = 0; i < (material ? 11 : 18); i++) {
          const angle = i * 2.399963 + area.origin.x * 0.07;
          const outer = R * (0.62 + (i % 5) * 0.083) * fronts;
          const x = c.x + Math.cos(angle) * outer;
          const y = c.y + Math.sin(angle) * outer;
          const size =
            Math.max(2.5, R * (0.035 + (i % 3) * 0.012)) * (1 - t * 0.5) * (material ? 0.73 : 1);
          g.poly([x - size, y, x + size * 0.24, y - size * 1.35, x + size, y + size * 0.55]).fill({
            color: i % 3 === 0 ? 0xffd58b : 0xb68156,
            alpha: fade * (material ? 0.72 : 1),
          });
        }
        if (!material && t < 0.65) {
          const core = (1 - t / 0.65) * R * 0.18;
          g.poly([
            c.x - core,
            c.y + core * 0.35,
            c.x,
            c.y - core * 1.6,
            c.x + core,
            c.y + core * 0.35,
          ]).fill({ color: 0xffe4a0, alpha: fade });
        }
        return;
      }
      if (area.style === 'fireball' || area.style === 'frostNova') {
        const ice = area.style === 'frostNova';
        const material = this.drawMaterial(
          ice ? 'frost-nova' : 'fireball-burst',
          c,
          R,
          area.angle,
          t,
        );
        if (!material || ice) drawElementalBurst(g, c, R, t, ice, area.angle, material ? 0.57 : 1);
        if (material && !ice) {
          for (let i = 0; i < 13; i++) {
            const heading = area.angle + i * 2.399963;
            const travel = R * (0.21 + (i % 5) * 0.08 + t * 0.38);
            const rise = Math.sin(t * Math.PI) * R * (0.08 + (i % 3) * 0.06);
            const x = c.x + Math.cos(heading) * travel;
            const y = c.y + Math.sin(heading) * travel - rise;
            const length = R * (0.012 + (i % 3) * 0.009) * fade;
            g.moveTo(x, y)
              .lineTo(x - Math.cos(heading) * length, y - Math.sin(heading) * length)
              .stroke({
                color: i % 3 === 0 ? 0xffed9f : 0xffa251,
                width: Math.max(1, length * 0.57),
                alpha: fade,
              });
          }
        }
        return;
      }
      if (!area.reach) g.circle(c.x, c.y, R).fill({ color, alpha: fillAlpha });
      g.circle(c.x, c.y, R).stroke({
        width: area.reach ? 1 : 2,
        color,
        alpha: area.reach ? 0.2 * fade : strokeAlpha,
      });
    } else if (area.kind === 'cone') {
      const o = camera.worldToScreen(movingOrigin ?? area.origin);
      const R = area.range * s;
      const a0 = area.angle - area.halfAngle;
      const a1 = area.angle + area.halfAngle;
      if (area.waveReach) {
        const fire = this.drawMaterial(
          'dragon-breath',
          o,
          R,
          area.angle,
          t,
          area.halfAngle,
          0xffd59a,
          R,
          fade,
          true,
          area.waveReach,
        );
        if (!fire) {
          const front = Math.min(1, 0.35 + t * 2);
          this.waveFan(g, o, area.angle, area.halfAngle, R, area.waveReach, front).fill({
            color,
            alpha: fade * 0.42,
          });
        }
        return;
      }
      if (area.style === 'dragonBreath' || area.style === 'drivingBreath') {
        const driving = area.style === 'drivingBreath';
        if (this.drawMaterial('dragon-breath', o, R, area.angle, t, area.halfAngle)) {
          if (driving && t < 0.66) {
            const reach = R * (0.53 + t * 0.66);
            const from = area.angle - area.halfAngle * 0.73;
            const to = area.angle + area.halfAngle * 0.66;
            g.moveTo(o.x + Math.cos(from) * reach, o.y + Math.sin(from) * reach)
              .arc(o.x, o.y, reach, from, to)
              .stroke({
                color: 0xffd49b,
                width: Math.max(1.5, R * 0.022),
                alpha: 0.42 * (1 - t / 0.66),
              });
          }
          return;
        }
        for (let i = 0; i < 11; i++) {
          const a = a0 + ((a1 - a0) * i) / 10;
          const dx = Math.cos(a),
            dy = Math.sin(a);
          const edge = R * (0.84 + (i % 3) * 0.055 + t * 0.05);
          const root = R * (0.2 + t * 0.49);
          const wing = R * 0.066 * fade;
          const x = o.x + edge * dx,
            y = o.y + edge * dy;
          g.moveTo(o.x + root * dx, o.y + root * dy)
            .quadraticCurveTo(
              x * 0.67 + o.x * 0.33 - wing * dy,
              y * 0.67 + o.y * 0.33 + wing * dx,
              x,
              y,
            )
            .quadraticCurveTo(
              x * 0.78 + o.x * 0.22 + wing * dy,
              y * 0.78 + o.y * 0.22 - wing * dx,
              o.x + root * dx,
              o.y + root * dy,
            )
            .fill({ color: i % 2 ? 0xe88b46 : 0xbd5355, alpha: fade * 0.84 });
          if (driving && i % 2 === 0)
            g.moveTo(x - dx * R * 0.2, y - dy * R * 0.2)
              .lineTo(x, y)
              .stroke({ color: 0xffd098, alpha: fade * 0.9, width: 2.2 });
        }
        return;
      }
      if (area.style === 'mageShield' || area.style === 'mageCold') {
        const shield = area.style === 'mageShield';
        if (shield && this.drawMaterial('arcane-shield', o, R, area.angle, t, area.halfAngle)) {
          const radius = R * (0.48 + 0.47 * Math.min(1, t * 2.7));
          const from = area.angle - area.halfAngle * 0.81;
          const to = area.angle + area.halfAngle * 0.81;
          g.moveTo(o.x + Math.cos(from) * radius, o.y + Math.sin(from) * radius)
            .arc(o.x, o.y, radius, from, to)
            .stroke({ color: 0xa8efff, width: Math.max(1.4, R * 0.023), alpha: fade * 0.78 });
          return;
        }
        if (!shield && this.drawMaterial('cold-cone', o, R, area.angle, t, area.halfAngle)) {
          for (let i = 0; i < (area.crystalline ? 13 : 9); i++) {
            const jitter = (((i * 0.618) % 1) - 0.5) * 1.82;
            const heading = area.angle + area.halfAngle * jitter;
            const d = R * (0.3 + (i % 6) * 0.065 + t * 0.29);
            const x = o.x + Math.cos(heading) * d,
              y = o.y + Math.sin(heading) * d;
            const length = Math.max(2, R * (0.014 + (i % 3) * 0.008));
            g.moveTo(x, y)
              .lineTo(x + Math.cos(heading - 0.14) * length, y + Math.sin(heading - 0.14) * length)
              .stroke({
                color: i % 3 ? 0xb7e7fc : 0xebfcff,
                width: i % 3 ? 1 : 1.7,
                alpha: fade * (0.44 + (i % 3) * 0.14),
                cap: 'round',
              });
          }
          return;
        }
        const shards = shield ? 5 : 13;
        for (let i = 0; i < shards; i++) {
          const across = (2 * i) / (shards - 1) - 1;
          const a = area.angle + across * area.halfAngle;
          const dx = Math.cos(a),
            dy = Math.sin(a);
          const reach = R * (shield ? 0.48 + t * 0.5 : 0.71 + (i % 3) * 0.1 + t * 0.09);
          const x = o.x + dx * reach,
            y = o.y + dy * reach;
          const wing = R * (shield ? 0.105 : area.crystalline ? 0.05 : 0.033);
          const tail = R * (shield ? 0.25 : 0.42);
          g.poly([
            x - dx * tail,
            y - dy * tail,
            x - dy * wing,
            y + dx * wing,
            x + dx * wing * 0.2,
            y + dy * wing * 0.2,
            x + dy * wing,
            y - dx * wing,
          ])
            .fill({ color: shield ? 0x938cf4 : 0x9adcf7, alpha: fade * 0.69 })
            .stroke({ color: shield ? 0xe1d8ff : 0xe0f7ff, width: 1.5, alpha: fade * 0.83 });
        }
        return;
      }
      if (area.style === 'druidGust' || area.style === 'druidWinterGale') {
        const frost = area.style === 'druidWinterGale';
        const material = this.drawMaterial(
          'wind-gust',
          o,
          R,
          area.angle,
          t,
          area.halfAngle,
          frost ? 0xb9e2ff : 0xffffff,
        );
        for (let i = 0; i < (material ? 0 : 7); i++) {
          const angle = area.angle + area.halfAngle * ((i - 3) / 3);
          const out = R * (0.92 + t * 0.08) * (0.79 + (i % 3) * 0.1);
          const x = o.x + Math.cos(angle) * out;
          const y = o.y + Math.sin(angle) * out;
          const tail = 0.58 + t * 0.12;
          const wx = Math.sin(angle) * R * 0.075;
          const wy = -Math.cos(angle) * R * 0.075;
          const tx = o.x + (x - o.x) * tail;
          const ty = o.y + (y - o.y) * tail;
          g.moveTo(tx, ty)
            .quadraticCurveTo(x * 0.88 + tx * 0.12 + wx, y * 0.88 + ty * 0.12 + wy, x, y)
            .quadraticCurveTo(x * 0.84 + tx * 0.16 - wx, y * 0.84 + ty * 0.16 - wy, tx, ty)
            .fill({ color: frost ? 0xb6e4fa : 0xcfe0a6, alpha: fade * 0.86 });
        }
        if (material && !frost)
          for (let i = 0; i < 7; i++) {
            const turn = (i * 0.618) % 1;
            const a =
              area.angle + area.halfAngle * ((turn - 0.5) * 1.4 + Math.sin(t * 8 + i) * 0.12);
            const d = R * (0.24 + (i % 3) * 0.13 + t * 0.46);
            const x = o.x + Math.cos(a) * d,
              y = o.y + Math.sin(a) * d;
            const b = a + Math.sin(t * 12 + i) * 1.4;
            const dx = Math.cos(b) * R * 0.037,
              dy = Math.sin(b) * R * 0.037;
            g.moveTo(x - dx, y - dy)
              .quadraticCurveTo(x + dy * 0.65, y - dx * 0.65, x + dx, y + dy)
              .quadraticCurveTo(x - dy * 0.57, y + dx * 0.57, x - dx, y - dy)
              .fill({ color: i % 2 ? 0xd5c486 : 0xa9bc79, alpha: fade * 0.9 });
          }
        if (frost)
          for (let i = 0; i < 10; i++) {
            const angle = area.angle + area.halfAngle * (((i % 5) - 2) / 2);
            const d = R * (0.25 + (i % 4) * 0.14 + t * 0.19);
            const x = o.x + Math.cos(angle) * d;
            const y = o.y + Math.sin(angle) * d;
            const long = Math.max(4, R * 0.06);
            const dx = Math.cos(angle) * long,
              dy = Math.sin(angle) * long;
            g.poly([
              x + dx,
              y + dy,
              x - dx * 0.4 - dy * 0.38,
              y - dy * 0.4 + dx * 0.38,
              x - dx * 0.76,
              y - dy * 0.76,
              x - dx * 0.4 + dy * 0.38,
              y - dy * 0.4 - dx * 0.38,
            ])
              .fill({ color: 0xdaf7ff, alpha: fade * 0.91 })
              .stroke({ color: 0x709fcc, width: 1, alpha: fade });
          }
        return;
      }
      if (area.style === 'lifeReproach' || area.style === 'lifeReproving') {
        const push = area.style === 'lifeReproving';
        for (let band = 0; band < 3; band++) {
          const reach = R * (0.62 + band * 0.19 + t * 0.1);
          g.moveTo(o.x + Math.cos(a0) * reach, o.y + Math.sin(a0) * reach)
            .arc(o.x, o.y, reach, a0, a1)
            .stroke({
              color: band === 0 ? 0xfff3c4 : 0xd59557,
              alpha: fade * (0.72 - band * 0.17),
              width: Math.max(1, R * (0.086 - band * 0.02) * fade),
              cap: 'round',
            });
        }
        // Hot chipped fragments fan out of the head's path rather than tracing the cone.
        for (let i = 0; i < 14; i++) {
          const angle = a0 + (a1 - a0) * ((i + 0.5) / 14);
          const dx = Math.cos(angle),
            dy = Math.sin(angle);
          const distance = R * (0.48 + (i % 4) * 0.09 + t * (push ? 0.87 : 0.44));
          const x = o.x + dx * distance,
            y = o.y + dy * distance - Math.sin(t * Math.PI) * R * 0.19;
          const size = Math.max(1, R * (0.033 + (i % 3) * 0.012)) * fade;
          g.poly([
            x + dx * size * 2,
            y + dy * size * 2,
            x - dy * size,
            y + dx * size,
            x - dx * size,
            y - dy * size,
            x + dy * size * 0.55,
            y - dx * size * 0.55,
          ]).fill({ color: i % 3 === 0 ? 0xffffff : 0xffc176, alpha: fade });
        }
        return;
      }
      if (area.style === 'druidMaul') {
        const span = area.halfAngle * 2;
        const progress = area.sweepDuration
          ? Math.min(1, a.age / area.sweepDuration)
          : Math.min(1, 0.83 + a.age / 0.24);
        const lead = a0 + span * progress;
        if (area.sweepDuration) {
          const swipeFade = Math.max(0, 1 - (a.age - area.sweepDuration) / 0.1);
          for (let i = 0; i < 3; i++) {
            const radius = R * (0.73 + i * 0.13);
            const from = lead - Math.min(span * progress, 0.77 - i * 0.12);
            const tip = lead - i * 0.035;
            if (tip <= from) continue;
            for (let step = 0; step < 5; step++) {
              const start = from + ((tip - from) * step) / 5;
              const end = from + ((tip - from) * (step + 1)) / 5;
              g.moveTo(o.x + Math.cos(start) * radius, o.y + Math.sin(start) * radius)
                .arc(o.x, o.y, radius, start, end)
                .stroke({
                  color: i === 2 ? 0xffeaff : 0xcba8e9,
                  width: Math.max(1.3, R * (0.039 + step * 0.004)),
                  alpha: swipeFade * (0.22 + step * 0.17),
                  cap: 'round',
                });
            }
          }
          return;
        }
        const rim = R * 0.96;
        for (let i = 0; i < 5; i++) {
          const from = a0 + span * (i / 5);
          const to = from + span * (0.08 + (i % 2) * 0.035);
          g.moveTo(o.x + Math.cos(from) * rim, o.y + Math.sin(from) * rim)
            .arc(o.x, o.y, rim, from, to)
            .stroke({ color: 0xcdbceb, width: Math.max(1.4, R * 0.027), alpha: fade ** 3 * 0.66 });
        }
        for (let i = 0; i < 3; i++) {
          const radius = R * (0.74 + i * 0.1);
          const from = Math.max(a0, lead - (0.9 + i * 0.08));
          const to = Math.min(a1, lead + 0.16);
          g.moveTo(o.x + Math.cos(from) * radius, o.y + Math.sin(from) * radius)
            .arc(o.x, o.y, radius, from, to)
            .stroke({
              color: i === 2 ? 0xffeeff : 0xcba8e9,
              width: Math.max(2, R * (0.061 - i * 0.009)),
              alpha: fade * 0.93,
            });
        }
        return;
      }
      if (area.style === 'championEarth' || area.style === 'turningEarth') {
        this.drawMaterial(
          'grit-wave',
          o,
          R,
          area.angle,
          area.style === 'turningEarth' ? 1 - t : t,
          area.halfAngle,
          0xffc98f,
        );
        this.drawMaterial('pounce-turf', o, R * 0.91, area.angle, t, area.halfAngle, 0xb9a59a);
        return;
      }
      if (
        area.style === 'battleTrip' ||
        area.style === 'exploitFooting' ||
        area.style === 'championRiposte'
      ) {
        const riposte = area.style === 'championRiposte';
        this.drawMaterial(
          riposte ? 'ion-trail' : 'grit-wave',
          o,
          R,
          area.angle,
          t,
          area.halfAngle,
          riposte ? 0xb2e3ff : 0xd9b792,
        );
      }
      if (isHeavyStrike(area.style)) {
        const wrath = area.style === 'wrathfulSmite' || area.style === 'exilingJudgment';
        const shield = area.style === 'knightBash' || area.style === 'thunderclap';
        const pulling = area.style === 'magneticOath' || area.style === 'thunderclap';
        this.drawMaterial(
          wrath ? 'dragon-breath' : pulling ? 'gravitic-tide' : 'roar-pressure',
          o,
          R,
          area.angle,
          pulling ? 1 - t : t,
          area.halfAngle,
          shield ? 0x9cd5ff : wrath ? 0xff8051 : 0xffe0a4,
        );
        this.drawMaterial(
          wrath ? 'fireball-burst' : shield ? 'grit-wave' : 'arcane-refraction',
          { x: o.x + Math.cos(area.angle) * R * 0.58, y: o.y + Math.sin(area.angle) * R * 0.58 },
          R * (area.style === 'exilingJudgment' ? 0.38 + t * 0.62 : 0.45),
          area.angle,
          t,
          undefined,
          shield ? 0xd0edff : 0xffd093,
        );
        return;
      }
      if (area.heavyAxe) {
        const full = area.halfAngle >= Math.PI;
        if (full)
          this.drawMaterial('grit-wave', o, R, area.angle, t, undefined, 0xe6ad7f, R, fade * 0.66);
        else {
          const plume = {
            x: o.x + Math.cos(area.angle) * R * 0.48,
            y: o.y + Math.sin(area.angle) * R * 0.48,
          };
          this.drawMaterial(
            'grit-wave',
            plume,
            R * 0.53,
            area.angle,
            t,
            undefined,
            0xe6ad7f,
            R * 0.47,
            fade * 0.73,
          );
        }
        drawBerserkerCleave(
          g,
          o,
          R,
          area.angle,
          area.halfAngle,
          Math.min(1, a.age / bladeSweepSeconds('axeSwing', area.halfAngle)),
          fade,
        );
        return;
      }
      if (area.flurryPunch) {
        drawFlurryContact(g, o, R, area.angle, area.daggerHand === 1 ? 1 : -1, t, fade);
        return;
      }
      if (isBladeArea(area.style) || area.style === 'moonClaw') {
        drawMeleeReach(g, o, R, { ...area, style: area.style }, a.age, areaFlashTtl(area.style));
        return;
      }
      g.moveTo(o.x, o.y)
        .arc(o.x, o.y, R, a0, a1)
        .lineTo(o.x, o.y)
        .fill({ color, alpha: fillAlpha });
      g.moveTo(o.x, o.y)
        .arc(o.x, o.y, R, a0, a1)
        .lineTo(o.x, o.y)
        .stroke({ width: 2, color, alpha: strokeAlpha });
    } else {
      // line: capsule from origin along angle for `range`, half-width `radius`.
      const o = camera.worldToScreen(area.origin);
      const ux = Math.cos(area.angle);
      const uy = Math.sin(area.angle);
      const nx = -uy;
      const ny = ux;
      const L = area.range * s;
      const hw = Math.max(2, area.radius * s);
      if (area.style === 'fiendSiphon') {
        for (let i = 0; i < 5; i++) {
          const travel = clamp(t * 1.5 - i * 0.13, 0, 1);
          const len = L * travel;
          const wobble = Math.sin(travel * Math.PI * 2 + i) * 10 * s;
          const x = o.x + ux * len + nx * wobble,
            y = o.y + uy * len + ny * wobble;
          g.moveTo(x - ux * 13 * s, y - uy * 13 * s)
            .quadraticCurveTo(x + nx * 5 * s, y + ny * 5 * s, x, y)
            .stroke({
              color: i % 2 ? 0xffc691 : 0xe67c9a,
              width: Math.max(1.8, s * 3),
              alpha: fade * 0.9,
              cap: 'round',
            });
        }
        return;
      }
      if (area.style === 'monkPalm') {
        const front = Math.min(1, 0.45 + a.age / 0.15) * L;
        const trail = { x: o.x + ux * front * 0.53, y: o.y + uy * front * 0.53 };
        this.drawMaterial(
          'martial-pressure',
          trail,
          front * 0.53,
          area.angle,
          t,
          undefined,
          0xbdf6de,
          hw,
          fade,
        );
        for (let i = 0; i < 11; i++) {
          const side = Math.sin(i * 12.543) * hw * 0.94;
          const travel = front * (0.38 + ((i * 0.618 + t) % 1) * 0.62);
          const x = o.x + ux * travel + nx * side;
          const y = o.y + uy * travel + ny * side;
          g.moveTo(x - ux * L * 0.075, y - uy * L * 0.075)
            .lineTo(x, y)
            .stroke({ color: 0xc8ffe6, width: 1.35, alpha: fade * 0.6, cap: 'round' });
        }
        return;
      }
      if (area.style === 'lightning') {
        this.drawLightning(g, a, camera, o, ux, uy, L, hw);
        return;
      }
      linePoly(g, o.x, o.y, ux, uy, nx, ny, L, hw).fill({ color, alpha: fillAlpha });
      linePoly(g, o.x, o.y, ux, uy, nx, ny, L, hw).stroke({ width: 2, color, alpha: strokeAlpha });
    }
  }
  private drawLightning(
    g: Graphics,
    effect: AreaFlash,
    camera: Camera,
    origin: Vec2,
    x: number,
    y: number,
    length: number,
    halfWidth: number,
  ): void {
    const { age, area, color } = effect;
    const flash = Math.max(0, 1 - age / 0.22);
    const residue = Math.max(0, 1 - age / areaFlashTtl(area.style));
    const trace = Math.max(0, 1 - age / 0.51);
    const at = (along: number, across: number): Vec2 => ({
      x: origin.x + x * along - y * across,
      y: origin.y + y * along + x * across,
    });
    const segments = Math.max(2, Math.min(24, Math.ceil(length / 32)));
    const end = at(length, 0);
    const plasma = this.drawMaterial(
      'ion-trail',
      at(length * 0.5, 0),
      length * 0.5,
      area.angle,
      1 - residue,
      undefined,
      0xffffff,
      halfWidth,
    );
    if (trace > 0) {
      const arc = (offset: number): Graphics => {
        g.moveTo(origin.x, origin.y);
        for (let i = 1; i < segments; i++) {
          const p = at(
            (length * i) / segments,
            Math.sin(i * 2.37 + (Math.floor(Math.min(age, 0.2) * 48) + offset) * 1.13) *
              halfWidth *
              0.8,
          );
          g.lineTo(p.x, p.y);
        }
        return g.lineTo(end.x, end.y);
      };
      if (flash > 0) {
        arc(0).stroke({ width: 12, color, alpha: flash * (plasma ? 0.13 : 0.22) });
        arc(0).stroke({ width: 4, color: 0x87bfff, alpha: flash * 0.85 });
        arc(0).stroke({ width: 1.6, color: 0xf1fbff, alpha: flash });
        arc(2).stroke({ width: 1, color: 0xc2a9ff, alpha: flash * 0.75 });
        const reach = Math.max(0, halfWidth - 14 * camera.scale);
        if (reach > 0)
          for (const side of [-1, 1]) {
            for (let fork = 1; fork <= 3; fork++) {
              const start = at(length * (fork * 0.21 - 0.13), 0);
              const elbow = at(
                length * (fork * 0.21 - 0.02),
                side * Math.min(halfWidth, reach * 1.28),
              );
              const tip = at(
                length * (fork * 0.21 + 0.13),
                side * Math.min(halfWidth, reach * 2.08),
              );
              g.moveTo(start.x, start.y)
                .lineTo(elbow.x, elbow.y)
                .lineTo(tip.x, tip.y)
                .stroke({ color: 0xb3d9ff, width: 1.5, alpha: flash * Math.min(0.8, reach / 6) });
            }
          }
        g.circle(origin.x, origin.y, 4 + 8 * flash).fill({ color, alpha: flash * 0.6 });
        g.circle(origin.x, origin.y, 2 + 3 * flash).fill({ color: 0xeaffff, alpha: flash });
      } else {
        arc(0).stroke({ width: 1.5, color: 0xa2c1f3, alpha: trace * 0.52 });
      }
    }

    const spark = (p: Vec2, radius: number, count: number): void => {
      for (let i = 0; i < count; i++) {
        const angle = area.angle + (i - (count - 1) / 2) * 0.55;
        const distance = radius * 0.7 + (1 - residue) * (12 + i * 3);
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        g.moveTo(p.x + dx * distance, p.y + dy * distance)
          .lineTo(p.x + dx * (distance + 4 + 9 * residue), p.y + dy * (distance + 4 + 9 * residue))
          .stroke({ width: 1.5, color: i % 2 === 0 ? 0xdffaff : color, alpha: residue ** 2 });
      }
    };
    for (const hit of area.contacts ?? []) {
      spark(camera.worldToScreen(hit.pos), hit.radius * camera.scale, 5);
    }
    if (area.stoppedByCover) spark(end, 2, 3);
  }
}

// --- Free functions ---------------------------------------------------------

/** Emit the poly for a rectangle of length `L` and half-width `hw` from an
 * origin along unit axis (ux,uy) with unit normal (nx,ny). Returns `g` so the
 * caller can chain `.fill()` / `.stroke()`. */
function linePoly(
  g: Graphics,
  ox: number,
  oy: number,
  ux: number,
  uy: number,
  nx: number,
  ny: number,
  L: number,
  hw: number,
): Graphics {
  return g.poly([
    ox + nx * hw,
    oy + ny * hw,
    ox + ux * L + nx * hw,
    oy + uy * L + ny * hw,
    ox + ux * L - nx * hw,
    oy + uy * L - ny * hw,
    ox - nx * hw,
    oy - ny * hw,
  ]);
}

/** Linear interpolation between two packed 0xRRGGBB colors. */
function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const gg = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (gg << 8) | bl;
}

function drawPressureFronts(
  g: Graphics,
  c: Vec2,
  r: number,
  t: number,
  fade: number,
  mouth: boolean,
  facing: number,
): void {
  // Short directional waves leave the muzzle. The later hit propagates outward.
  const origin = mouth
    ? { x: c.x + Math.cos(facing) * r * 0.42, y: c.y + Math.sin(facing) * r * 0.42 - r * 0.4 }
    : c;
  const sections = mouth ? 1 : 5;
  for (let row = 0; row < 3; row++) {
    const reach = r * Math.max(0.17, (mouth ? 0.44 : 0.68) + t * 0.44 - row * 0.17);
    for (let i = 0; i < sections; i++) {
      const a = facing + (i * Math.PI * 2) / sections;
      const from = a - 0.46;
      const to = a + 0.46;
      const x = origin.x + Math.cos(from) * reach;
      const y = origin.y + Math.sin(from) * reach;
      g.moveTo(x, y)
        .arc(origin.x, origin.y, reach, from, to)
        .stroke({
          color: row === 0 ? 0xffe6ba : 0xc6b18c,
          width: Math.max(1.6, r * (0.028 - row * 0.004)),
          alpha: fade * (0.94 - row * 0.19),
          cap: 'round',
        });
    }
  }
}

function drawWindMotes(
  g: Graphics,
  c: Vec2,
  r: number,
  t: number,
  pull: boolean,
  ice: boolean,
  material: boolean,
): void {
  const fade = 1 - t;
  for (let i = 0; i < (material ? 10 : 13); i++) {
    const angular = (pull ? -1 : 1) * (ice ? 3.6 : 2.9);
    const heading = i * 2.399963 + t * angular;
    const radius = r * (0.54 + (i % 6) * 0.083) * (pull ? 1 - t * 0.68 : 0.6 + t * 0.4);
    const sweep = Math.sign(angular) * (material ? 0.23 + (i % 3) * 0.095 : 0.63);
    const at = (angle: number, reach: number): [number, number] => [
      c.x + Math.cos(angle) * reach,
      c.y + Math.sin(angle) * reach,
    ];
    g.moveTo(...at(heading - sweep, radius * (pull ? 1.13 : 0.86)))
      .quadraticCurveTo(...at(heading - sweep * 0.46, radius), ...at(heading, radius))
      .stroke({
        color: ice ? 0xdcfaff : i % 3 ? 0xd6dba5 : 0xf3e0af,
        width: Math.max(1, r * (material ? 0.01 : 0.026) * (0.86 + (i % 3) * 0.12)),
        alpha: fade * (material ? 0.61 : 0.93),
        cap: 'round',
      });
  }
}

/** Heat spreads through the bank, then molten spray rises from the same split. */
function drawMoltenRupture(
  g: Graphics,
  c: Vec2,
  r: number,
  t: number,
  fade: number,
  material: boolean,
): void {
  for (let i = 0; i < (material ? 6 : 9); i++) {
    const a = i * 2.399963;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const length = r * (0.72 + (i % 3) * 0.13) * (material ? 0.79 + t * 0.21 : 1);
    const weight = material ? 0.47 : 1;
    const out = ((i % 2) - 0.5) * r * 0.14;
    const at = (forward: number, side = 0): [number, number] => [
      c.x + dx * forward - dy * side,
      c.y + dy * forward + dx * side,
    ];
    const points = [at(r * 0.09), at(length * 0.36, out), at(length * 0.58, -out), at(length)];
    // The dark broken crust stays under a glowing, branching molten seam.
    for (const [color, width, alpha] of [
      [0x362430, r * 0.115, 0.96],
      [0xf06a35, r * 0.064, 0.91],
      [0xffcc79, r * 0.025, 0.94],
    ]) {
      g.moveTo(...points[0])
        .lineTo(...points[1])
        .lineTo(...points[2])
        .lineTo(...points[3])
        .stroke({
          color,
          width: Math.max(1.2, width * weight),
          alpha: fade * alpha * weight,
          cap: 'round',
        });
    }
    g.moveTo(...points[1])
      .lineTo(...at(length * 0.52, out * 2.4))
      .lineTo(...at(length * 0.7, out * 2.1))
      .stroke({
        color: 0xff9253,
        alpha: fade * 0.8 * weight,
        width: Math.max(1.1, r * 0.024 * weight),
      });
    const [x, base] = at(length * (0.36 + (i % 4) * 0.15));
    const plume = Math.sin(t * Math.PI) * r;
    const y = base - plume * (0.14 + (i % 4) * 0.089);
    const size = Math.max(2.5, r * (0.031 + (i % 3) * 0.018)) * (material ? 0.74 : 1);
    g.poly([
      x - size,
      y,
      x - size * 0.25,
      y - size * 1.6,
      x + size * 0.85,
      y - size * 0.85,
      x + size,
      y + size * 0.38,
    ]).fill({ color: 0x49313a, alpha: fade });
    g.poly([x - size, y, x - size * 0.25, y - size * 1.6, x + size * 0.54, y - size * 0.28]).fill({
      color: 0xfe8249,
      alpha: fade * 0.94,
    });
    for (const spark of [1, 2]) {
      g.circle(
        x + out * spark * t,
        y - size * (spark + 1.2) - plume * 0.15,
        Math.max(1.4, size * (0.28 - spark * 0.07)),
      ).fill({ color: spark === 1 ? 0xfff0a4 : 0xff953e, alpha: fade * 0.9 });
    }
  }
}
