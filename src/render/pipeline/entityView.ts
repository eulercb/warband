import { drawDragonHatchling } from './dragonHatchling';
import { SWARM_EMERGENCE_TIME, VENT_CRUST_TRANSITION } from '../../engine/core/constants';
import { MASONRY_BASE } from '../../engine/world/coverGeometry';
import { drawCampMenu, drawClassCamp, drawStrawDummy } from './campVisuals';
import { drawBerserkerFault } from '../overlays/berserkerVisual';
import { drawShadowCloud, drawShadowDart } from '../overlays/monkSubclassVisuals';
import { drawEarthTotem, drawTotemAbsorption } from '../overlays/totemVisual';
import { drawRogueBuff, drawRogueField, drawRogueProjectile } from '../overlays/rogueVisuals';
import { drawBardField } from '../overlays/bardVisuals';
import { sub as torusSub } from '../../engine/core/torus';
import { ZONE_TICK_INTERVAL } from '../../engine/core/constants';
import { playerVisualHeadroom } from '../rig/mageGarment';
import { drawSkeleton } from './skeletonVisual';
import { drawDefenseState } from './defenseVisuals';
import { CURSE_COLORS, drawCurseSigil } from './curseVisuals';
import { drawAuraField, drawBubble, drawSupportSymbol, supportStateKind } from './supportVisuals';
/**
 * Warband — immediate-mode entity drawing helpers.
 *
 * Every helper draws a single entity onto a SHARED, already-cleared `Graphics`
 * at a SCREEN-space position, using `scale` (the camera's world->screen factor)
 * to size world-units. The renderer clears the layer, then calls these once per
 * entity per frame. Text labels (names) are owned by the renderer, not here.
 *
 * Style: clean geometric minimalist top-down, all procedural (no assets).
 */
import { Matrix, type Graphics, type Texture } from 'pixi.js';
import type {
  PlayerView,
  BossView,
  AddView,
  ProjectileView,
  ZoneView,
  TerrainView,
  TerrainKind,
  ObstacleView,
  ObstacleKind,
  TotemView,
  LootView,
  VortexView,
  StationView,
  MonsterId,
  BuffView,
  BuffKind,
  Vec2,
  ProjectileKind,
  ZoneKind,
} from '../../engine/core/types';
import {
  PLAYER_RADIUS,
  CLASS_COLORS,
  ADD_RADIUS,
  REVIVE_TIME,
  ZONE_FADE_IN,
  ZONE_FADE_OUT,
} from '../../engine/core/constants';
import { getMonster } from '../../engine/content/monsters';
import { affixColors } from '../../engine/content/affixes';
import { clamp } from '../../engine/core/math';

const OUTLINE = 0x0a0a12;

// ---------------------------------------------------------------------------
// Buff / debuff glows — a distinct colored aura per active effect so players
// can read, at a glance, what is boosting or hindering any creature. Slows,
// mitigation, stuns and empowers each get their own hue.
// ---------------------------------------------------------------------------

export interface BuffGlow {
  color: number;
  /** True for helpful effects (drawn a touch brighter), false for debuffs. */
  good: boolean;
}

/** Map one buff/debuff to a glow color, or null if it shouldn't glow. */
export function buffGlow(kind: BuffKind, mult: number): BuffGlow | null {
  switch (kind) {
    case 'bloodRage':
    case 'wolfHunt':
    case 'guard':
    case 'counter':
    case 'momentum':
    case 'flow':
    case 'harmony':
    case 'discord':
    case 'spellSurge':
      return { color: 0xc06cff, good: true };
    case 'grandCadence':
      return { color: 0xf68042, good: true };
    case 'grandOpening':
      return { color: 0xffb168, good: false };
    case 'spellblade':
      return { color: 0xb488e0, good: true };
    case 'precision':
      return { color: 0xffd36b, good: true };
    case 'curse':
      return { color: 0xb488e0, good: false };
    case 'rebuke':
      return { color: 0xff9a3d, good: true };
    case 'stun':
      return { color: 0xffe14d, good: false }; // yellow — crowd-controlled
    case 'silence':
      return { color: 0xc06cff, good: false }; // violet — abilities muted
    case 'invuln':
      return { color: 0xbfe9ff, good: true }; // pale cyan — untouchable
    case 'flight':
      return { color: 0xbfe0ff, good: true }; // pale sky-blue — airborne (item 1)
    case 'moveSpeed':
      return mult < 1
        ? { color: 0x59a0ff, good: false } // icy blue — slowed
        : { color: 0x7dffa0, good: true }; // green — hastened
    case 'damageDealt':
      return mult >= 1
        ? { color: 0xff9a3d, good: true } // orange — empowered
        : { color: 0x9a7dff, good: false }; // violet — weakened
    case 'damageTaken':
      return mult <= 1
        ? { color: 0x59d9ff, good: true } // cyan — shielded / mitigated
        : { color: 0xff5a5a, good: false }; // red — vulnerable
    default:
      return null;
  }
}

/**
 * Draw a stacked ring of colored auras around an entity, one per active effect.
 * Rings sit just outside the body radius and pulse gently so an ongoing effect
 * reads as "live". Drawn under the body so the silhouette stays crisp.
 */
export function drawBuffGlows(
  g: Graphics,
  x: number,
  y: number,
  bodyR: number,
  buffs: BuffView[] | undefined,
  timeSec: number,
  // item 1 — a constant flyer (MonsterDef.flying) carries no timed 'flight' buff, so
  // its permanent airborne aura is drawn from this flag. Timed flyers glow via the
  // 'flight' buff in the loop below; the two never coincide on the same body.
  flying = false,
): void {
  let i = 0;
  const drawRing = (glow: BuffGlow): void => {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4 + i * 1.7);
    const ringR = bodyR + 3 + i * 3.5;
    const baseA = glow.good ? 0.5 : 0.42;
    g.circle(x, y, ringR + 2).fill({ color: glow.color, alpha: 0.05 + 0.05 * pulse });
    g.circle(x, y, ringR).stroke({ width: 2, color: glow.color, alpha: baseA + 0.35 * pulse });
    i++;
  };
  if (flying) drawRing({ color: 0xbfe0ff, good: true });
  if (buffs) {
    const absorption = buffs.find((b) => b.kind === 'absorption' && b.mult > 0 && b.remaining > 0);
    if (absorption) {
      const style = absorption.visual;
      if (style === 'bearReserve' || style === 'spiritReserve' || style === 'spiritShelter')
        drawTotemAbsorption(g, { x, y }, bodyR, timeSec, style);
      else if (
        style !== 'bardShelter' &&
        style !== 'shelteredCrossing' &&
        style !== 'wholeInSpirit'
      )
        drawBubble(g, x, y, bodyR, timeSec);
    }
    const states = [...new Set(buffs.map(supportStateKind).filter((k) => k !== null))].slice(0, 3);
    states.forEach((kind, index) =>
      drawSupportSymbol(
        g,
        kind,
        x + (index - (states.length - 1) / 2) * 13,
        y + bodyR + 12,
        4.5,
        0.85,
      ),
    );
    const authored = new Set<BuffView>();
    for (const b of buffs) {
      if (b.remaining > 0 && drawRogueBuff(g, { x, y }, bodyR, b, timeSec)) authored.add(b);
    }
    const poisons = buffs.filter((buff) => buff.kind === 'venom' && buff.remaining > 0);
    for (const [index, poison] of poisons.entries()) {
      const phase = (index * 0.47 + timeSec * 0.83) % 1;
      const row = Math.floor(index / 5);
      const col = index % 5;
      const count = Math.min(5, poisons.length - row * 5);
      const px = x + (col - (count - 1) / 2) * 10;
      const py = y + bodyR + (states.length ? 25 : 11) + row * 11;
      const alpha = Math.min(1, poison.remaining * 3);
      g.circle(px, py, 4.3).fill({ color: 0x162817, alpha: alpha * 0.94 });
      g.ellipse(px, py, 2.4, 3.1).fill({ color: 0xc4ed65, alpha });
      g.circle(px, py - phase * bodyR * 0.7, 1.7).fill({
        color: 0xd9fa91,
        alpha: Math.sin(Math.PI * phase) * alpha,
      });
    }
    for (const b of buffs) {
      if (authored.has(b) || b.kind === 'spellblade') continue;
      if (b.visual === 'barbarianRage' || b.visual === 'undyingRage') continue;
      if (
        b.visual === 'rallyFlight' ||
        b.visual === 'bossWarding' ||
        b.visual === 'bossAccelerating'
      )
        continue;
      const glow = buffGlow(b.kind, b.mult);
      if (!glow) continue;
      drawRing(glow);
      if (i >= 4) break; // cap the stack so a buff pile doesn't smother the body
    }
  }
}

const PROJECTILE_COLORS: Record<ProjectileKind, number> = {
  arrow: 0x76e34a, // green
  arcaneBolt: 0x9c5cf0, // violet
  fireball: 0xff8a3d, // orange
  shadowBolt: 0x8a3ff0, // purple
  smite: 0xf2c14e, // gold
  eldritch: 0x8ad46a, // sickly green-violet (Warlock)
  chaos: 0xd85ac0, // twin-hued magenta (Sorcerer)
  sonic: 0xc98ce0, // orchid (Bard)
  thorn: 0x6f9e3a, // moss (Druid)
};

const ZONE_COLORS: Record<ZoneKind, number> = {
  smoke: 0xb4b9d3, // concealment/escape, distinct from damaging poison
  voidZone: 0x9c4bd6, // purple
  rainOfArrows: 0x4caf50, // green
  sanctuary: 0xf2c14e, // gold
  poison: 0x8fd14a, // toxic green
  entangle: 0x5bbf7a, // vine green
  consecration: 0xe8d36a, // radiant gold
  antimagic: 0x4bd6c6, // null-magic teal — a standable silence pool reads apart from a void
};

/** Ground palettes use stronger, broken rims for damaging terrain. */
const TERRAIN_COLORS: Record<TerrainKind, { fill: number; edge: number; damaging: boolean }> = {
  rubble: { fill: 0x5d4a46, edge: 0xa08675, damaging: false },
  magma: { fill: 0xff521f, edge: 0xffc24a, damaging: true },
  ember: { fill: 0xc9591f, edge: 0xffa040, damaging: false },
  swamp: { fill: 0x4e6a24, edge: 0x8fc24a, damaging: true },
  bog: { fill: 0x3d5230, edge: 0x6f9050, damaging: false },
  ice: { fill: 0x74b3dc, edge: 0xdcf3ff, damaging: false },
  deathfog: { fill: 0x574a6e, edge: 0xa084d6, damaging: true },
  // Signature terrains (item 28): deep ocean and a black chasm.
  tide: { fill: 0x1f5f9e, edge: 0x6cc6ff, damaging: true },
  abyss: { fill: 0x14101f, edge: 0x7b5cff, damaging: true },
  // Signature terrains (item 28 follow-up): a mire of blood and molten brimstone.
  bloodmire: { fill: 0x6a1524, edge: 0xd0466a, damaging: true },
  brimstone: { fill: 0x7a2a10, edge: 0xff7a3d, damaging: true },
};

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export function drawPlayer(
  g: Graphics,
  p: PlayerView,
  screen: Vec2,
  scale: number,
  isLocal: boolean,
  flash: number,
  timeSec = 0,
): void {
  const r = PLAYER_RADIUS * scale;
  const { x, y } = screen;
  const classColor = CLASS_COLORS[p.classId] ?? 0xffffff;

  // Dead => faint ghost, no HP bar.
  if (p.state === 'dead') {
    g.circle(x, y, r).fill({ color: classColor, alpha: 0.16 });
    g.circle(x, y, r).stroke({ width: 1.5, color: 0xffffff, alpha: 0.14 });
    return;
  }

  const downed = p.state === 'downed';
  const bodyColor = downed ? 0x808088 : classColor;

  // Active buff/debuff auras (under the body so the silhouette stays crisp).
  if (!downed && p.paladinAura) drawAuraField(g, p.paladinAura, x, y, scale, isLocal, timeSec);
  if (!downed) {
    drawBuffGlows(g, x, y, r, p.buffs, timeSec);
    drawDefenseState(g, p, x, y, r, timeSec);
  }

  // Grounding shadow.
  g.ellipse(x, y + r * 0.55, r * 0.95, r * 0.42).fill({ color: 0x000000, alpha: 0.22 });

  // Body.
  g.circle(x, y, r).fill({ color: bodyColor, alpha: downed ? 0.7 : 1 });
  g.circle(x, y, r).stroke({ width: 2, color: OUTLINE, alpha: 0.6 });

  if (!downed) {
    // Aim notch: a small triangle poking out along the aim vector.
    const ang = Math.atan2(p.aim.y, p.aim.x);
    const tip = r * 1.7;
    const base = r * 0.55;
    g.poly([
      x + Math.cos(ang) * tip,
      y + Math.sin(ang) * tip,
      x + Math.cos(ang + Math.PI / 2) * base,
      y + Math.sin(ang + Math.PI / 2) * base,
      x + Math.cos(ang - Math.PI / 2) * base,
      y + Math.sin(ang - Math.PI / 2) * base,
    ]).fill({ color: 0xffffff, alpha: 0.9 });
  } else {
    // Prone marker (X) + revive-progress ring.
    const m = r * 0.5;
    g.moveTo(x - m, y - m)
      .lineTo(x + m, y + m)
      .stroke({ width: 2, color: 0x2a2a2a, alpha: 0.85 });
    g.moveTo(x - m, y + m)
      .lineTo(x + m, y - m)
      .stroke({ width: 2, color: 0x2a2a2a, alpha: 0.85 });
    const frac = clamp(p.reviveProgress / REVIVE_TIME, 0, 1);
    if (frac > 0) {
      const start = -Math.PI / 2;
      const end = start + frac * Math.PI * 2;
      const ringR = r + 4;
      g.moveTo(x + Math.cos(start) * ringR, y + Math.sin(start) * ringR)
        .arc(x, y, ringR, start, end)
        .stroke({ width: 3, color: 0x66ff88, alpha: 0.95 });
    }
  }

  // Local player highlight ring.
  if (isLocal) {
    g.circle(x, y, r + 3).stroke({ width: 2, color: 0xffffff, alpha: 0.85 });
  }

  // Damage flash overlay.
  if (flash > 0) {
    g.circle(x, y, r).fill({ color: 0xffffff, alpha: clamp(flash, 0, 1) * 0.75 });
  }

  // Cast-progress ring (a charged nuke mid-cast).
  drawCastRing(g, x, y, r, p);

  // Floating HP bar.
  const hpFrac = clamp(p.hp / p.maxHp, 0, 1);
  drawBar(g, x, y - r - 9, Math.max(22, r * 2), 4, hpFrac, downed ? 0x9a9a9a : hpColor(hpFrac));
}

/**
 * A cast-progress ring hugging a player who is mid-cast (Fireball, a charged
 * subclass nuke…): a faint full track plus a bright arcane arc that sweeps from the
 * top and fills as the cast completes. Uses `castTimerMax` (the cast's full duration,
 * carried on the wire) so it's accurate even under Focus. Only a live hero casts
 * (castTimer>0 ⇒ alive), so it never clashes with the downed revive ring. Anchored to
 * the body, so it reads on the sprite and rig paths and on mobile alike.
 */
function drawCastRing(g: Graphics, x: number, y: number, r: number, p: PlayerView): void {
  if (
    p.mobileRelease ||
    p.whirlwindWindup ||
    p.monkBurstWindup ||
    p.castTimer <= 0 ||
    p.castTimerMax <= 0
  )
    return;
  const frac = clamp(1 - p.castTimer / p.castTimerMax, 0, 1); // 0 at cast-start → 1 at finish
  const ringR = r + 5;
  g.circle(x, y, ringR).stroke({ width: 3, color: 0x0b1a33, alpha: 0.55 }); // faint track
  if (frac > 0.001) {
    const start = -Math.PI / 2;
    const end = start + frac * Math.PI * 2;
    g.moveTo(x + Math.cos(start) * ringR, y + Math.sin(start) * ringR)
      .arc(x, y, ringR, start, end)
      .stroke({ width: 3, color: 0x66d0ff, alpha: 0.95 }); // arcane-cyan progress
  }
}

/**
 * Vector overlay for a player whose *body* is drawn by `SpriteLayer`: the local
 * highlight ring, the downed revive-progress ring and the floating HP bar. Kept
 * as crisp Graphics (brief §1) even when the body is a sprite. The prone-X, aim
 * notch and hit-flash live on the sprite, so they are intentionally absent here.
 */
export function drawPlayerOverlay(
  g: Graphics,
  p: PlayerView,
  screen: Vec2,
  scale: number,
  isLocal: boolean,
  timeSec = 0,
): void {
  if (p.state === 'dead') return; // ghost body only, no bar/rings
  const r = (p.form === 'moonBear' ? 25 : PLAYER_RADIUS) * scale;
  const { x, y } = screen;
  const downed = p.state === 'downed';

  if (!downed && p.paladinAura) drawAuraField(g, p.paladinAura, x, y, scale, isLocal, timeSec);
  if (!downed) {
    drawBuffGlows(g, x, y, r, p.buffs, timeSec);
    drawDefenseState(g, p, x, y, r, timeSec);
  }

  if (downed) {
    const frac = clamp(p.reviveProgress / REVIVE_TIME, 0, 1);
    if (frac > 0) {
      const start = -Math.PI / 2;
      const end = start + frac * Math.PI * 2;
      const ringR = r + 4;
      g.moveTo(x + Math.cos(start) * ringR, y + Math.sin(start) * ringR)
        .arc(x, y, ringR, start, end)
        .stroke({ width: 3, color: 0x66ff88, alpha: 0.95 });
    }
  }

  if (isLocal) {
    g.circle(x, y, r + 3).stroke({ width: 2, color: 0xffffff, alpha: 0.85 });
  }

  // Cast-progress ring (a charged nuke mid-cast) — same as the vector-body path.
  drawCastRing(g, x, y, r, p);

  const hpFrac = clamp(p.hp / p.maxHp, 0, 1);
  drawBar(
    g,
    x,
    y - playerVisualHeadroom(p, r) - 9,
    Math.max(22, r * 2),
    4,
    hpFrac,
    downed ? 0x9a9a9a : hpColor(hpFrac),
  );
}

/**
 * Draw an AFFIX corona around a boss: a slow-rotating ring of motes coloured by
 * its affixes (a Vampiric Frenzied boss orbits crimson + orange), so an "elite"
 * boss reads as procedurally distinct at a glance — pairing the procedural
 * BEHAVIOUR (world.ts) with a procedural APPEARANCE. Graphics-only + cheap; must
 * be drawn for BOTH the geometry path (drawBoss) and the rig path (drawBossOverlay).
 */
export function drawAffixAura(
  g: Graphics,
  x: number,
  y: number,
  bodyR: number,
  affixes: import('../../engine/core/types').AffixId[] | undefined,
  timeSec: number,
): void {
  const colors = affixColors(
    affixes?.filter((id) => id !== 'warding' && id !== 'frenzied' && id !== 'accelerating'),
  );
  if (colors.length === 0) return;
  const ringR = bodyR + 12;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.5);
  // A thin ring in the primary colour anchors the corona.
  g.circle(x, y, ringR).stroke({ width: 2, color: colors[0], alpha: 0.3 + 0.25 * pulse });
  // Orbiting motes, cycling through every affix's colour.
  const motes = 3 + colors.length * 3;
  const spin = timeSec * 0.8;
  const moteR = Math.max(1.6, bodyR * 0.07);
  for (let i = 0; i < motes; i++) {
    const a = spin + (i / motes) * Math.PI * 2;
    const mr = ringR + 4 + 3 * Math.sin(timeSec * 3 + i);
    const color = colors[i % colors.length];
    g.circle(x + Math.cos(a) * mr, y + Math.sin(a) * mr, moteR).fill({
      color,
      alpha: 0.45 + 0.4 * pulse,
    });
  }
}

// ---------------------------------------------------------------------------
// Boss
// ---------------------------------------------------------------------------

export function drawBoss(
  g: Graphics,
  b: BossView,
  screen: Vec2,
  scale: number,
  flash: number,
  timeSec = 0,
): void {
  const def = getMonster(b.monsterId);
  const r = def.radius * scale;
  const color = def.color;
  const { x, y } = screen;
  const enraged = b.phase === 'enraged';

  // Active buff/debuff auras (e.g. stunned by Shield Bash, slowed by Frost Nova),
  // plus a permanent airborne aura for a constant flyer (item 1).
  drawBuffGlows(g, x, y, r, b.buffs, timeSec, def.flying === true);

  // Endless "type" modifier glow (Frost/Dark/Infernal…), pulsing under the body.
  if (b.modColor != null) {
    const p = 0.5 + 0.5 * Math.sin(timeSec * 3);
    g.circle(x, y, r * 1.3).fill({ color: b.modColor, alpha: 0.1 + 0.06 * p });
    g.circle(x, y, r + 8).stroke({ width: 2, color: b.modColor, alpha: 0.4 + 0.25 * p });
  }

  // Affix corona (Vampiric / Frenzied / … — elite look). Geometry path.
  drawAffixAura(g, x, y, r, b.affixes, timeSec);

  if (b.monsterId === 'dummy') {
    drawStrawDummy(g, screen, r, flash);
    return;
  }

  // Grounding shadow.
  g.ellipse(x, y + r * 0.5, r * 1.0, r * 0.45).fill({ color: 0x000000, alpha: 0.28 });

  drawBossBody(g, def.bodyShape, x, y, r, color, b.facing);

  // Facing indicator.
  const fx = x + Math.cos(b.facing) * r;
  const fy = y + Math.sin(b.facing) * r;
  g.moveTo(x, y).lineTo(fx, fy).stroke({ width: 3, color: 0xffffff, alpha: 0.45 });
  g.circle(fx, fy, Math.max(3, r * 0.12)).fill({ color: 0xffffff, alpha: 0.7 });

  // Enrage glow.
  if (enraged) {
    g.circle(x, y, r + 6).stroke({ width: 3, color: 0xff3b30, alpha: 0.85 });
    g.circle(x, y, r + 12).stroke({ width: 2, color: 0xff3b30, alpha: 0.3 });
  }

  // Damage flash overlay.
  if (flash > 0) {
    g.circle(x, y, r).fill({ color: 0xffffff, alpha: clamp(flash, 0, 1) * 0.6 });
  }
}

/**
 * Vector overlay for a boss whose body is drawn by the sprite or rig layer: the
 * facing indicator and the enrage rings. The body fill/flash live on that layer.
 * (Bosses still on the immediate-geometry fallback — today only the practice
 * `dummy` — draw their body AND these overlays together in `drawBoss` instead.)
 */
export function drawBossOverlay(
  g: Graphics,
  b: BossView,
  screen: Vec2,
  scale: number,
  timeSec = 0,
): void {
  const def = getMonster(b.monsterId);
  const r = def.radius * scale;
  const { x, y } = screen;
  if (b.monsterId === 'dragon') return;

  drawBuffGlows(g, x, y, r, b.buffs, timeSec, def.flying === true);

  // Endless "type" modifier glow (Frost/Dark/Infernal…), pulsing under the body —
  // drawn by the body pass for geometry bosses, so it lives here for sprite/rig ones.
  if (b.modColor != null) {
    const p = 0.5 + 0.5 * Math.sin(timeSec * 3);
    g.circle(x, y, r * 1.3).fill({ color: b.modColor, alpha: 0.1 + 0.06 * p });
    g.circle(x, y, r + 8).stroke({ width: 2, color: b.modColor, alpha: 0.4 + 0.25 * p });
  }

  // Affix corona — drawn here for sprite/rig bosses (body isn't in this pass).
  drawAffixAura(g, x, y, r, b.affixes, timeSec);

  const fx = x + Math.cos(b.facing) * r;
  const fy = y + Math.sin(b.facing) * r;
  g.moveTo(x, y).lineTo(fx, fy).stroke({ width: 3, color: 0xffffff, alpha: 0.45 });
  g.circle(fx, fy, Math.max(3, r * 0.12)).fill({ color: 0xffffff, alpha: 0.7 });

  if (b.phase === 'enraged') {
    g.circle(x, y, r + 6).stroke({ width: 3, color: 0xff3b30, alpha: 0.85 });
    g.circle(x, y, r + 12).stroke({ width: 2, color: 0xff3b30, alpha: 0.3 });
  }
}

// ---------------------------------------------------------------------------
// Adds (skeletons)
// ---------------------------------------------------------------------------

export function drawAdd(
  g: Graphics,
  a: AddView,
  screen: Vec2,
  scale: number,
  flash: number,
  timeSec = 0,
): void {
  const r = ADD_RADIUS * scale;
  const { x, y } = screen;

  drawBuffGlows(g, x, y, r, a.buffs, timeSec);

  g.ellipse(x, y + r * 0.5, r * 0.9, r * 0.35).fill({ color: 0x000000, alpha: 0.2 });
  if (a.appearance === 'hatchling') {
    drawDragonHatchling(g, a, screen, r, timeSec);
  } else if (a.echoOf) {
    const def = getMonster(a.echoOf);
    const emerge = 1 - (a.swarmEmergence ?? 0) / SWARM_EMERGENCE_TIME;
    const gait = a.skeletonMotion?.moving
      ? Math.sin(a.skeletonMotion.distance * 0.25) * r * 0.13
      : 0;
    drawBossBody(
      g,
      def.bodyShape,
      x,
      y - gait,
      r * (0.45 + emerge * 0.76),
      def.color,
      a.skeletonMotion?.facing ?? Math.PI / 2,
    );
  } else if (a.appearance === 'skeleton') {
    const brute = a.swarmRole === 'brute';
    const emerge = 1 - (a.swarmEmergence ?? 0) / SWARM_EMERGENCE_TIME;
    drawSkeleton(
      g,
      { x, y: y + r * (1 - emerge) * 0.38 },
      r * (brute ? 1.16 : 1) * (0.46 + emerge * 0.54),
      flash,
      Math.sin(timeSec * 6 + a.id),
      a.skeletonMotion,
    );
    if (a.swarmRole) {
      // Colored remnants of the fissure cling to the bones as they move.
      for (let i = 0; i < 4; i++) {
        const phase = (timeSec * (brute ? 0.6 : 1.1) + i * 0.37) % 1;
        g.ellipse(
          x + Math.sin(a.id + i * 2.4) * r * 0.7,
          y - r * phase,
          (1.1 + phase) * scale,
          (0.7 + phase) * scale,
        ).fill({
          color: brute ? 0xe9b07a : 0xb2e2a7,
          alpha: (1 - phase) * 0.8,
        });
      }
    }
  } else {
    g.circle(x, y, r).fill({ color: 0xbfc4cc });
    g.circle(x, y, r).stroke({ width: 1.5, color: 0x3a3f47, alpha: 0.85 });

    if (flash > 0) {
      g.circle(x, y, r).fill({ color: 0xffffff, alpha: clamp(flash, 0, 1) * 0.7 });
    }
  }

  const hpFrac = clamp(a.hp / a.maxHp, 0, 1);
  drawBar(g, x, y - r - 6, Math.max(14, r * 2), 3, hpFrac, 0xcc5555);
}

/** Vector overlay (floating HP bar + buff glows) for an add whose body is a sprite. */
export function drawAddOverlay(
  g: Graphics,
  a: AddView,
  screen: Vec2,
  scale: number,
  timeSec = 0,
): void {
  const r = ADD_RADIUS * scale;
  const { x, y } = screen;
  drawBuffGlows(g, x, y, r, a.buffs, timeSec);
  const hpFrac = clamp(a.hp / a.maxHp, 0, 1);
  drawBar(g, x, y - r - 6, Math.max(14, r * 2), 3, hpFrac, 0xcc5555);
}

// ---------------------------------------------------------------------------
// Projectiles
// ---------------------------------------------------------------------------

export function drawProjectile(
  g: Graphics,
  pr: ProjectileView,
  screen: Vec2,
  scale: number,
  time = 0,
): void {
  if (drawRogueProjectile(g, pr, screen, scale, time)) return;
  if (pr.presentation === 'bardPsychicBlade' || pr.presentation === 'bardShatteringSecret') {
    const grand = pr.presentation === 'bardShatteringSecret';
    const angle = Math.atan2(pr.vel.y, pr.vel.x);
    const ux = Math.cos(angle),
      uy = Math.sin(angle);
    const at = (x: number, y: number): [number, number] => [
      screen.x + (ux * x - uy * y) * scale,
      screen.y + (uy * x + ux * y) * scale,
    ];
    for (const side of [-1, 1]) {
      for (let i = 0; i < (grand ? 4 : 3); i++) {
        const wave = Math.sin(time * 22 - i * 1.5);
        const rear = -10 - i * 5;
        g.moveTo(...at(rear - 8, side * (5 + wave * 3)))
          .quadraticCurveTo(...at(rear + 12, side * (12 + wave * 4)), ...at(12 - i * 4, side))
          .stroke({
            color: i % 2 ? 0x9abaff : 0xdda4ff,
            width: Math.max(1, (3 - i * 0.45) * scale),
            alpha: 0.85 - i * 0.13,
            cap: 'round',
          });
      }
    }
    g.moveTo(...at(-10, 1))
      .quadraticCurveTo(...at(3, -4), ...at(13, 0))
      .stroke({ color: 0xffeffd, width: Math.max(1.6, 3 * scale), cap: 'round' });
    return;
  }
  if (pr.presentation === 'shadowDart' || pr.presentation === 'splinteringDart') {
    drawShadowDart(g, pr, screen, scale);
    return;
  }
  const color = pr.color ?? PROJECTILE_COLORS[pr.kind] ?? 0xffffff;
  const { x, y } = screen;

  const speed = Math.hypot(pr.vel.x, pr.vel.y) || 1;
  const dx = pr.vel.x / speed;
  const dy = pr.vel.y / speed;
  const at = (along: number, across = 0): [number, number] => [
    x + (dx * along - dy * across) * scale,
    y + (dy * along + dx * across) * scale,
  ];
  if (pr.unboundThread) {
    const side = pr.vel.y < 0 ? -1 : 1;
    g.moveTo(...at(-30, side * 4))
      .quadraticCurveTo(...at(-15, -side * 7), ...at(0, side * 2))
      .stroke({ color: 0xffd0a0, alpha: 0.83, width: 1.8 });
  }
  if (pr.presentation === 'chaosLance') {
    g.poly([...at(16), ...at(-1, -4), ...at(-30), ...at(-1, 4)]).fill({
      color: 0xbb83f0,
      alpha: 0.84,
    });
    g.poly([...at(15), ...at(3, -1.65), ...at(-14), ...at(3, 1.65)]).fill(0xffedd2);
    for (const wing of [-4, 4])
      g.moveTo(...at(-5, wing))
        .lineTo(...at(-25, wing * 1.5))
        .stroke({ color: 0xfac497, alpha: 0.79, width: Math.max(1, scale * 1.7) });
    return;
  }
  if (pr.presentation === 'chaosSurge' || pr.presentation === 'focusedChaos') {
    const focus = pr.presentation === 'focusedChaos';
    const wing = focus ? 2.6 : 5.7;
    g.moveTo(...at(-29, -wing))
      .quadraticCurveTo(...at(-19, wing * 2), ...at(-4, -wing))
      .stroke({ color: focus ? 0xffbb8b : 0xa379e6, alpha: 0.68, width: 1.55 });
    g.poly([...at(focus ? 12 : 7), ...at(-2, -wing), ...at(-9, 0), ...at(-2, wing)])
      .fill({ color: focus ? 0xad78de : 0xe59e92 })
      .stroke({ color: 0xffe6dd, width: 1.15 });
    return;
  }
  if (
    pr.presentation === 'lightGuiding' ||
    pr.presentation === 'lightLance' ||
    pr.presentation === 'lightDawnSmite'
  ) {
    const lance = pr.presentation === 'lightLance';
    const dawn = pr.presentation === 'lightDawnSmite';
    const tip = lance ? 18 : 11;
    const back = lance ? -34 : -19;
    const tint = dawn ? 0xffb979 : 0xf8de9f;
    g.moveTo(...at(back - 10))
      .quadraticCurveTo(...at(-11, -7), ...at(tip))
      .quadraticCurveTo(...at(-11, 7), ...at(back - 10))
      .fill({ color: tint, alpha: 0.68 });
    g.moveTo(...at(back + 4))
      .lineTo(...at(tip))
      .stroke({ color: 0xffffdc, width: Math.max(2.7, scale * 4.4), cap: 'round' });
    for (const side of [-1, 1]) {
      g.moveTo(...at(back + 1, side * 3))
        .quadraticCurveTo(...at(-3, side * (lance ? 12 : 8)), ...at(tip - 5, side * 1))
        .stroke({ color: tint, width: Math.max(1.5, scale * 2.1), cap: 'round', alpha: 0.87 });
    }
    return;
  }
  if (pr.presentation === 'clericJudgment') {
    g.moveTo(...at(-32))
      .quadraticCurveTo(...at(-13, -7), ...at(4))
      .quadraticCurveTo(...at(-13, 7), ...at(-32))
      .fill({ color: 0xf0aa60, alpha: 0.76 });
    g.moveTo(...at(-16))
      .lineTo(...at(14))
      .stroke({ color: 0xfff7c7, width: Math.max(3, scale * 4.2), cap: 'round' });
    for (const side of [-1, 1]) {
      g.moveTo(...at(-2, side * 11))
        .quadraticCurveTo(...at(1, side * 4), ...at(9))
        .stroke({ color: 0xffdda0, width: Math.max(2, scale * 2.5), cap: 'round' });
    }
    return;
  }
  if (
    pr.presentation === 'quarryArrow' ||
    pr.presentation === 'shatteringQuarry' ||
    pr.presentation === 'hunterVolley' ||
    pr.presentation === 'concentratedVolley'
  ) {
    const quarry = pr.presentation === 'quarryArrow' || pr.presentation === 'shatteringQuarry';
    const shatter = pr.presentation === 'shatteringQuarry';
    const focus = pr.presentation === 'concentratedVolley';
    const reach = quarry ? 28 : 20;
    const color = shatter ? 0xeecdb1 : focus ? 0xffd28f : 0xd5e7b3;
    g.moveTo(...at(-reach - 13))
      .lineTo(...at(-reach * 0.66))
      .stroke({ color, alpha: 0.33, width: 2, cap: 'round' });
    g.moveTo(...at(-reach, 0))
      .lineTo(...at(9, 0))
      .stroke({ color: 0xffeac0, width: 1.9 });
    for (const side of [-1, 1]) {
      g.moveTo(...at(-reach, side * 4))
        .lineTo(...at(-reach * 0.63, side * 1))
        .stroke({ color, width: focus ? 2.7 : 1.7, alpha: 0.85 });
      g.moveTo(...at(shatter ? -2 : 2, side * (quarry ? 5 : 3)))
        .lineTo(...at(11))
        .stroke({ color, width: quarry ? 2.45 : 1.9 });
    }
    if (shatter)
      g.circle(...at(1), Math.max(2, scale * 4)).stroke({
        color: 0xffedb8,
        width: 1.45,
        alpha: 0.86,
      });
    return;
  }
  if (pr.presentation === 'mindBlast' || pr.presentation === 'rendingThought') {
    const rending = pr.presentation === 'rendingThought';
    g.moveTo(...at(-15))
      .quadraticCurveTo(...at(-1, -11), ...at(11))
      .quadraticCurveTo(...at(-1, 11), ...at(-15))
      .fill({ color: 0x443153 })
      .stroke({ color: rending ? 0xf5bbeb : 0xa0e6db, width: 1.55 });
    g.ellipse(...at(1), Math.max(2, scale * 3.0), Math.max(2, scale * 2.7)).fill(0xe5fff1);
    for (const side of [-1, 1])
      g.moveTo(...at(-31, side * 6))
        .quadraticCurveTo(...at(-21, -side * 5), ...at(-8, side * 4))
        .stroke({
          color: rending ? 0xe9a3eb : 0xa3dadc,
          width: rending ? 2.3 : 1.5,
          alpha: 0.81,
          cap: 'round',
        });
    return;
  }
  if (pr.presentation === 'hurlFlame' || pr.presentation === 'hellfireMeteor') {
    const meteor = pr.presentation === 'hellfireMeteor';
    const plume = meteor ? 1.3 : 0.87;
    g.moveTo(...at(-38 * plume, -3))
      .quadraticCurveTo(...at(-15, -13 * plume), ...at(4, -7 * plume))
      .quadraticCurveTo(...at(16, 0), ...at(5, 7 * plume))
      .quadraticCurveTo(...at(-9, 10 * plume), ...at(-35 * plume, 4))
      .quadraticCurveTo(...at(-18, 0), ...at(-38 * plume, -3))
      .fill({ color: meteor ? 0xc84436 : 0xd95573, alpha: 0.88 });
    g.moveTo(...at(-17, 1))
      .lineTo(...at(2, -6 * plume))
      .lineTo(...at(9, -1))
      .lineTo(...at(4, 5 * plume))
      .fill({ color: meteor ? 0x422235 : 0xffba79 });
    g.moveTo(...at(6, -3))
      .lineTo(...at(1, 2))
      .lineTo(...at(-10, 1))
      .stroke({ color: 0xffd4a1, width: 1.7, cap: 'round' });
    return;
  }
  if (pr.presentation === 'eldritchBlast' || pr.presentation === 'fiendPactBolt') {
    const pact = pr.presentation === 'fiendPactBolt';
    for (const side of [-1, 1]) {
      g.moveTo(...at(-32, side * 5))
        .quadraticCurveTo(...at(-14, side * 12), ...at(-3, side * 3))
        .quadraticCurveTo(...at(2, side * 7), ...at(11))
        .stroke({
          color: pact ? 0xff9e85 : 0xad88f0,
          width: Math.max(1.4, scale * 2.4),
          alpha: 0.88,
          cap: 'round',
        });
    }
    g.moveTo(...at(-10))
      .quadraticCurveTo(...at(-1, -9), ...at(12))
      .quadraticCurveTo(...at(-1, 9), ...at(-10))
      .fill({ color: pact ? 0x6f2448 : 0x40205e })
      .stroke({ color: pact ? 0xffd2a7 : 0xc9aef7, width: 1.3 });
    g.moveTo(...at(7))
      .lineTo(...at(-4, -2))
      .lineTo(...at(-1, 2))
      .stroke({ color: 0xffe3e8, width: 1.7 });
    return;
  }
  if (pr.presentation === 'chromaticBolt' || pr.presentation === 'chromaticHindrance') {
    const hindrance = pr.presentation === 'chromaticHindrance';
    const colors = [0xff825c, 0x9ae3c2, 0x9f9bfd];
    for (let i = 0; i < colors.length; i++) {
      const wing = (i - 1) * 5;
      const width = Math.max(1.4, 2.3 * scale);
      g.moveTo(...at(8))
        .quadraticCurveTo(...at(-6, wing * 1.8), ...at(-30 - i * 4, -wing * 0.57))
        .stroke({ color: colors[i], width: width * 2.6, alpha: 0.27, cap: 'round' });
      g.moveTo(...at(10))
        .quadraticCurveTo(...at(-7, wing * 1.8), ...at(-31 - i * 4, -wing * 0.57))
        .stroke({ color: colors[i], width, alpha: 0.94, cap: 'round' });
    }
    g.poly([...at(13), ...at(0, -3), ...at(-10), ...at(0, 3)]).fill(0xfff2e0);
    if (hindrance) {
      for (const side of [-1, 1])
        g.moveTo(...at(7, side * 2))
          .quadraticCurveTo(...at(-4, side * 11), ...at(-15, side * 3))
          .stroke({ color: 0xffd7ad, alpha: 0.89, width: 1.4, cap: 'round' });
    }
    return;
  }
  if (pr.presentation === 'arcaneBarrage') {
    for (const side of [-1, 1])
      g.moveTo(...at(4))
        .quadraticCurveTo(...at(-9, side * 7), ...at(-35, side * 4))
        .stroke({
          color: side < 0 ? 0x80cfff : 0xc691ff,
          alpha: 0.78,
          width: Math.max(1.2, scale * 2),
        });
    g.poly([...at(12), ...at(0, -5), ...at(-9), ...at(0, 5)]).fill({ color: 0xb395ff });
    g.poly([...at(11), ...at(0, -3), ...at(-4), ...at(0, 0.8)]).fill({ color: 0xf4e7ff });
    return;
  }
  if (pr.presentation === 'arcaneBolt') {
    for (const side of [-1, 1])
      g.moveTo(...at(-4, side * 3))
        .quadraticCurveTo(...at(-14, side * 6), ...at(-26, side * 2))
        .stroke({
          color: side > 0 ? 0xb08cfb : 0x83c8fc,
          alpha: 0.72,
          width: Math.max(1.0, scale * 1.7),
        });
    g.poly([...at(10), ...at(0, -5), ...at(-11), ...at(0, 5)])
      .fill({ color: 0xab7cff })
      .stroke({ color: 0x623aa7, width: Math.max(0.8, 1.2 * scale) });
    g.poly([...at(9), ...at(0, -3.8), ...at(-5), ...at(0, 1.1)]).fill({ color: 0xf2ddff });
    return;
  }
  if (pr.presentation === 'druidEarth') {
    g.poly([...at(13), ...at(3, -7), ...at(-13, -4), ...at(-10, 6), ...at(6, 7)])
      .fill({ color: 0x3a2b36 })
      .stroke({ color: 0xf08745, width: Math.max(1.5, scale * 2.1) });
    g.moveTo(...at(8, -2))
      .lineTo(...at(2, 1))
      .lineTo(...at(-4, -2))
      .lineTo(...at(-10, 3))
      .stroke({ color: 0xffc070, width: Math.max(1.5, scale * 2.2) });
    for (const side of [-1, 1])
      g.poly([...at(-16, side * 3), ...at(-25, side * 7), ...at(-21, side)]).fill({
        color: side < 0 ? 0xf58b43 : 0xffd484,
        alpha: 0.8,
      });
    return;
  }
  if (pr.presentation === 'brambleSpear') {
    g.moveTo(...at(-39))
      .quadraticCurveTo(...at(-24, 6), ...at(-8, -1))
      .stroke({ color: 0x81a963, alpha: 0.66, width: Math.max(1.8, scale * 3) });
    g.poly([
      ...at(14),
      ...at(1, -5),
      ...at(-8, -1),
      ...at(-24, -3),
      ...at(-18, 0),
      ...at(-25, 5),
      ...at(-6, 2),
      ...at(1, 5),
    ])
      .fill({ color: 0xb5c475 })
      .stroke({ color: 0x365136, width: Math.max(1, scale * 1.5) });
    for (const side of [-1, 1])
      g.poly([...at(-6), ...at(-18, side * 7), ...at(-14, side * 2)]).fill({ color: 0xe2e5a1 });
    return;
  }
  if (pr.presentation === 'railshot') {
    g.poly([...at(-52, -2), ...at(-11, -3), ...at(2), ...at(-12, 3)]).fill({
      color: 0xe3ae63,
      alpha: 0.52,
    });
    g.poly([...at(15), ...at(-3, -4), ...at(-7), ...at(-3, 4)]).fill({ color: 0xfff1ba });
    g.moveTo(...at(-29))
      .lineTo(...at(5))
      .stroke({ width: Math.max(2, scale * 2.8), color: 0xa9926c });
    for (const side of [-1, 1]) {
      g.poly([...at(-18), ...at(-31, side * 5.7), ...at(-36, side * 4), ...at(-29)]).fill({
        color: 0xd9e9e6,
      });
    }
    return;
  }
  if (pr.presentation === 'battleBlade' || pr.presentation === 'pinningBlade') {
    const pin = pr.presentation === 'pinningBlade';
    g.poly([...at(12), ...at(2, -4.5), ...at(-9, -2.5), ...at(-7, 2.5), ...at(2, 4.5)])
      .fill({ color: pin ? 0xbdeaff : 0xdee9ef })
      .stroke({ color: 0x486986, width: Math.max(1, scale * 1.4) });
    g.moveTo(...at(-10))
      .lineTo(...at(-20))
      .stroke({ color: 0xaa794b, width: Math.max(2, scale * 3) });
    g.moveTo(...at(-8, -4))
      .lineTo(...at(-8, 4))
      .stroke({ color: 0xe5bb7c, width: Math.max(1, scale * 1.7) });
    if (pin)
      g.moveTo(...at(-36))
        .lineTo(...at(-18))
        .stroke({ color: 0x8bcaf0, width: Math.max(1, scale * 1.6), alpha: 0.65 });
    return;
  }
  if (pr.kind === 'arrow') {
    const [tailX, tailY] = at(-19);
    g.moveTo(tailX, tailY)
      .lineTo(x, y)
      .stroke({ color: 0xe9d2a7, width: Math.max(1.4, 1.8 * scale) });
    g.poly([...at(5), ...at(-4, -3.2), ...at(-2), ...at(-4, 3.2)]).fill({ color: 0xdeebeb });
    g.poly([...at(-12), ...at(-21, 3.5), ...at(-19), ...at(-21, -3.5)]).fill({ color });
    if (pr.presentation === 'frostArrow') {
      g.poly([...at(7), ...at(-3, -5), ...at(-1), ...at(-3, 5)]).fill({ color: 0xb6f1ff });
      g.poly([...at(-8), ...at(-20, -6), ...at(-17), ...at(-20, 6)]).fill({ color: 0x86d2f2 });
    }
    return;
  }
  if (pr.side === 'player') {
    // Authored silhouettes and directional wakes for the caster bolt families.
    const stroke = Math.max(1.1, 1.7 * scale);
    const path = (points: number[][], tint: number, alpha = 1) => {
      const [start, ...rest] = points;
      g.moveTo(start[0], start[1]);
      for (const point of rest) g.lineTo(point[0], point[1]);
      g.stroke({ color: tint, width: stroke, alpha, cap: 'round' });
    };
    if (pr.kind === 'smite') {
      g.poly([...at(10), ...at(0, 4), ...at(-10), ...at(0, -4)]).fill({ color: 0xffe8a5 });
      path([at(-22), at(8)], 0xffedbb, 0.66);
      path([at(1, -7), at(1, 7)], 0xffffff);
      return;
    }
    if (pr.kind === 'thorn') {
      path([at(-21, 3), at(-13, -2), at(-6, 1), at(8)], 0x7ea758);
      g.poly([...at(9), ...at(-5, -5), ...at(-1), ...at(-8, 5)]).fill({ color: 0xd6e296 });
      g.poly([...at(-5, 1), ...at(-13, 6), ...at(-10)]).fill({ color: 0x8eb26d });
      return;
    }
    if (pr.presentation === 'soulRendingInsult') {
      const phase = time * 12;
      const ribbonWidth = Math.max(1.7, scale * 2.8);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const shift = (phase + i * 0.78) % 3.2;
          const rear = 8 - shift * 11;
          g.moveTo(...at(rear - 9, side * (7 + shift * 2.5)))
            .quadraticCurveTo(...at(rear + 14, side * (12 + shift)), ...at(rear + 5, side * 1.4))
            .stroke({
              color: i % 2 ? 0xffb9fc : 0xffe9b6,
              width: ribbonWidth * (1 - shift * 0.15),
              alpha: 0.95 - shift * 0.2,
              cap: 'round',
            });
        }
      }
      path([at(-14), at(-6, -2), at(0, 2), at(12)], 0xfff0e5, 0.94);
      return;
    }
    if (pr.kind === 'sonic') {
      for (const [front, width] of [
        [9, 7],
        [0, 5],
        [-9, 3],
      ]) {
        g.moveTo(...at(front - 5, -width))
          .quadraticCurveTo(...at(front + 10), ...at(front - 5, width))
          .stroke({ color: front > 0 ? 0xffe0b0 : color, width: stroke, alpha: 0.52 + width / 18 });
      }
      return;
    }
    if (pr.kind === 'chaos') {
      path([at(-20, -5), at(-13, 5), at(-5, -5), at(5, 4), at(9)], 0xfc92ff, 0.77);
      path([at(-20, 4), at(-10, -4), at(-2, 4), at(9)], 0x81eafe, 0.8);
      g.poly([...at(10), ...at(1, -4), ...at(-2, 3)]).fill({ color: 0xffeaff });
      return;
    }
    if (pr.kind === 'eldritch') {
      g.poly([
        ...at(-22, -5),
        ...at(-7, -4),
        ...at(7, -6),
        ...at(11),
        ...at(7, 6),
        ...at(-7, 4),
        ...at(-22, 5),
      ])
        .fill({ color: 0x28213d })
        .stroke({ color: 0x9275af, width: stroke });
      g.poly([...at(8), ...at(1, -3), ...at(-9), ...at(1, 3)]).fill({ color: 0x8cdbbb });
      return;
    }
  }
  if (pr.kind === 'shadowBolt') {
    g.poly([...at(9), ...at(-2, -7), ...at(-19, -3), ...at(-10, 0), ...at(-18, 5), ...at(-1, 6)])
      .fill({ color: 0x322348 })
      .stroke({ color, width: Math.max(1.15, 1.5 * scale), alpha: 0.88 });
    g.poly([...at(8), ...at(-5, -3), ...at(0), ...at(-5, 3)]).fill({ color: 0xe7cdf4 });
    return;
  }
  if (pr.presentation === 'sorcererMeteor') {
    g.poly([...at(11, -2), ...at(4, 8), ...at(-5, 5), ...at(-10, -3), ...at(2, -8)])
      .fill({ color: 0x392b51 })
      .stroke({ color: 0xed9d73, width: Math.max(1.3, scale * 2) });
    g.moveTo(...at(7, -4))
      .lineTo(...at(2, 0))
      .lineTo(...at(-4, -1))
      .lineTo(...at(-5, 4))
      .stroke({ color: 0xffe0a0, width: 1.6 });
    for (let i = 0; i < 4; i++) {
      const [px, py] = at(-12 - i * 5, (i % 2 ? -1 : 1) * (i + 2));
      g.circle(px, py, Math.max(1, scale * (2.6 - i * 0.4))).fill({
        color: i % 2 ? 0xbb79ea : 0xffbf7a,
        alpha: 0.84 - i * 0.14,
      });
    }
    return;
  }
  if (pr.kind === 'fireball') {
    g.poly([...at(7), ...at(1, 6), ...at(-7, 4), ...at(-22, -1), ...at(-8, -5), ...at(2, -6)]).fill(
      { color: 0xef5a28, alpha: 0.78 },
    );
    g.poly([...at(5), ...at(-1, 4), ...at(-14), ...at(-1, -4)]).fill({ color: 0xffba48 });
    g.circle(x, y, Math.max(2, 3.1 * scale)).fill({ color: 0xffe3a8 });
    return;
  }

  const trail = Math.max(10, 16 * scale);

  // Short motion trail behind the head.
  g.moveTo(x - dx * trail, y - dy * trail)
    .lineTo(x, y)
    .stroke({ width: Math.max(2, 3 * scale), color, alpha: 0.35 });

  // Glow + bright core.
  g.circle(x, y, Math.max(4, 6 * scale)).fill({ color, alpha: 0.25 });
  g.circle(x, y, Math.max(2.5, 3.5 * scale)).fill({ color, alpha: 1 });
}

// ---------------------------------------------------------------------------
// Ground zones
// ---------------------------------------------------------------------------

/** Draw the point, shaft and split fletching at a readable screen size. */
function rainArrow(
  g: Graphics,
  x: number,
  y: number,
  angle: number,
  length: number,
  alpha: number,
  amber = false,
): void {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const at = (forward: number, side = 0): [number, number] => [
    x + (c * forward - s * side) * length,
    y + (s * forward + c * side) * length,
  ];
  g.moveTo(...at(-1))
    .lineTo(x, y)
    .stroke({ width: 3.2, color: 0x392a25, alpha, cap: 'round' });
  g.moveTo(...at(-0.94))
    .lineTo(...at(-0.16))
    .stroke({ width: 1.55, color: 0xd6a877, alpha });
  g.poly([...at(0.08), ...at(-0.25, -0.142), ...at(-0.21), ...at(-0.25, 0.142)]).fill({
    color: amber ? 0xffcf7c : 0xffecd0,
    alpha,
  });
  for (const side of [-1, 1])
    g.poly([...at(-0.68), ...at(-1.11, side * 0.18), ...at(-0.99), ...at(-0.79)]).fill({
      color: amber ? 0xffcc6e : 0xb8e3d6,
      alpha,
    });
}

function drawRainApproach(
  g: Graphics,
  z: ZoneView,
  x: number,
  y: number,
  r: number,
  scale: number,
): void {
  const travel = clamp(1 - (z.armRemaining ?? 0) / (z.armTotal ?? 1), 0, 1);
  const delta = torusSub(z.armFrom!, z.pos);
  const fromX = x + delta.x * scale;
  const fromY = y + delta.y * scale - 10 * scale;
  const arcHeight = Math.max(36, Math.min(105, Math.hypot(delta.x, delta.y) * scale * 0.44));
  const aim = Math.atan2(y - fromY, x - fromX);
  for (const wing of [-1, 0, 1]) {
    const t = clamp(travel + wing * 0.055, 0, 1);
    const rise = Math.sin(t * Math.PI) * arcHeight;
    const px = fromX + (x - fromX) * t - Math.sin(aim) * wing * 6;
    const py = fromY + (y - fromY) * t - rise + Math.cos(aim) * wing * 6;
    const angle = Math.atan2(y - fromY - Math.cos(t * Math.PI) * arcHeight * Math.PI, x - fromX);
    rainArrow(g, px, py, angle, Math.max(14, 22 * scale), 0.93, true);
  }
  for (let i = 0; i < 5; i++) {
    const angle = aim + i * Math.PI * 0.4;
    const px = x + Math.cos(angle) * r * 0.81;
    const py = y + Math.sin(angle) * r * 0.81;
    g.ellipse(px, py, 3 + travel * 3, 2.5).fill({ color: 0xffdbae, alpha: 0.48 + travel * 0.34 });
  }
}

function drawArrowRain(
  g: Graphics,
  z: ZoneView,
  x: number,
  y: number,
  r: number,
  fade: number,
  time: number,
): void {
  if (z.supportKinds?.includes('haste')) {
    const sheltered = z.supportKinds.includes('protect');
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      const px = x + Math.cos(a) * r * 0.91,
        py = y + Math.sin(a) * r * 0.91;
      const stem = Math.max(5, r * 0.13);
      const flutter = Math.sin(time * 7 + i) * stem * 0.24;
      g.moveTo(px - stem * 0.21, py + stem * 0.12)
        .lineTo(px + stem * 0.31, py - stem)
        .stroke({ color: 0xd5bb84, width: 1.55, alpha: 0.85 * fade });
      g.moveTo(px + stem * 0.31, py - stem)
        .quadraticCurveTo(
          px + stem * 0.73,
          py - stem * 0.99 + flutter,
          px + stem * 0.97,
          py - stem * 0.57 + flutter,
        )
        .lineTo(px + stem * 0.19, py - stem * 0.58)
        .fill({ color: sheltered ? 0xffcf85 : 0xbeeba4, alpha: 0.92 * fade });
    }
  }
  const elapsed = z.duration - z.remaining;
  const impact =
    elapsed < ZONE_TICK_INTERVAL - 1e-5
      ? 0
      : 1 - Math.min(1, ((elapsed + 1e-5) % ZONE_TICK_INTERVAL) / 0.18);
  for (let i = 0; i < 12; i++) {
    const theta = (i + (z.id % 11)) * 2.399963;
    const radius = Math.sqrt((i + 0.5) / 12) * r;
    const px = x + Math.cos(theta) * radius;
    const py = y + Math.sin(theta) * radius;
    const phase = (time * 2.5 + i * 0.618034) % 1;
    const length = Math.max(13, Math.min(20, r * 0.28));
    if (phase < 0.65) {
      const height = (1 - phase / 0.65) * r * 0.86;
      rainArrow(g, px - height * 0.33, py - height, 1.25, length, fade * 0.93);
    } else if (impact > 0) {
      rainArrow(g, px, py, 1.29, length * 0.68, fade * impact * 0.83);
      for (const side of [-1, 1]) {
        const cx = px + side * (3 + (1 - impact) * 7);
        g.poly([cx - 2, py - 1, cx, py - 4, cx + 3, py + 1]).fill({
          color: 0xc5a678,
          alpha: fade * impact * 0.82,
        });
      }
    }
  }
}

function drawNatureField(
  g: Graphics,
  z: ZoneView,
  x: number,
  y: number,
  r: number,
  scale: number,
  time: number,
): void {
  const guarded = z.natureCanopy ?? false;
  const flowers = z.natureArt === 'grove';
  const briar = z.natureArt === 'briar';
  const spring = z.natureArt === 'spring';
  const fade = zoneFadeAlpha(z.remaining, z.duration);
  if (z.armFrom && z.armTotal && (z.armRemaining ?? 0) > 0) {
    const t = clamp(1 - (z.armRemaining ?? 0) / z.armTotal, 0, 1);
    const delta = torusSub(z.armFrom, z.pos);
    const leaf = spring ? 0x9ce3ce : briar ? 0xd8ae80 : 0xb7d689;
    const flight = (phase: number) => ({
      x: x + delta.x * scale * (1 - phase),
      y: y + delta.y * scale * (1 - phase) - Math.sin(phase * Math.PI) * 36,
    });
    for (let i = 3; i >= 0; i--) {
      const at = flight(Math.max(0, t - i * 0.07));
      const size = Math.max(3, 7 * scale) * (1 - i * 0.16);
      g.moveTo(at.x - size, at.y)
        .quadraticCurveTo(at.x - size * 0.28, at.y - size * 1.28, at.x + size, at.y - size * 0.29)
        .quadraticCurveTo(at.x + size * 0.4, at.y + size, at.x - size, at.y)
        .fill({ color: leaf, alpha: 0.96 - i * 0.2 });
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7;
      const x0 = x + Math.cos(a) * r * 0.97;
      const y0 = y + Math.sin(a) * r * 0.97;
      const growth = Math.max(0, t * 1.25 - (i % 3) * 0.11);
      const lift = Math.max(2, r * 0.18 * growth);
      const bow = Math.cos(a) * lift * 0.68;
      g.moveTo(x0, y0 - lift)
        .quadraticCurveTo(x0 - bow, y0 - lift * 0.33, x0, y0)
        .quadraticCurveTo(x0 + bow * 0.8, y0 - lift * 0.38, x0, y0 - lift)
        .fill({ color: leaf, alpha: 0.38 + growth * 0.47 });
    }
    return;
  }
  if (fade <= 0) return;
  if (z.naturePaths) {
    const phase = ((z.duration - z.remaining) / ZONE_TICK_INTERVAL) % 1;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + time * 0.12;
      const d = r * (0.69 + phase * 0.27);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      const size = Math.max(3, r * 0.055);
      g.moveTo(px - size, py)
        .quadraticCurveTo(px, py - size * 1.5, px + size, py)
        .quadraticCurveTo(px, py + size * 0.46, px - size, py)
        .fill({ color: 0xd6eeb2, alpha: fade * (0.73 - phase * 0.25) });
    }
  }
  if (spring) {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.399963 + time * 0.37;
      const reach = r * Math.sqrt((i + 0.5) / 10);
      const px = x + Math.cos(a) * reach;
      const py = y + Math.sin(a) * reach;
      const ripple = ((z.duration - z.remaining) / ZONE_TICK_INTERVAL + i * 0.12) % 1;
      const spread = Math.max(5, r * (0.056 + ripple * 0.07));
      g.moveTo(px - spread, py)
        .quadraticCurveTo(px, py + spread * 0.72, px + spread, py - spread * 0.14)
        .stroke({
          color: guarded ? 0xe1e1a0 : 0x93dccc,
          alpha: fade * (0.82 - ripple * 0.56),
          width: 1.8,
        });
      g.ellipse(px, py - ripple * 9, 2.4, 3.6).fill({
        color: 0xc5f4de,
        alpha: fade * (1 - ripple),
      });
    }
    return;
  }
  const growth = Math.min(1, (z.duration - z.remaining) / 0.24);
  const width = Math.max(1.5, r * 0.033);
  const petals = flowers ? 9 : 12;
  for (let i = 0; i < petals; i++) {
    const a = i * 2.399963 + (z.id % 7) * 0.21;
    const rad = r * Math.sqrt((i + 0.6) / petals);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    const lift = Math.max(7, r * (guarded ? 0.33 : briar ? 0.27 : 0.23)) * (0.46 + growth * 0.54);
    const sway = Math.sin(time * 3.8 + i) * lift * 0.19;
    const bend = Math.cos(a) * lift * 0.51 + sway;
    g.ellipse(px, py, lift * 0.52, Math.max(2, lift * 0.14)).fill({
      color: 0x6a7547,
      alpha: fade * 0.4,
    });
    g.moveTo(px - bend * 0.3, py)
      .quadraticCurveTo(px - bend * 0.82, py - lift * 0.48, px + bend, py - lift)
      .stroke({ color: flowers ? 0x95bd7a : 0xa5b575, alpha: fade * 0.9, width, cap: 'round' });
    if (briar) {
      const lead = z.natureFollowing ? Math.sin(time * 11 + i) * lift * 0.26 : 0;
      g.moveTo(px - lift * 0.56, py - lift * 0.15)
        .quadraticCurveTo(
          px + bend + lead,
          py - lift * 0.42,
          px + lift * 0.6 + lead,
          py - lift * 0.12,
        )
        .stroke({ color: 0xb98764, alpha: fade * 0.95, width });
      for (const side of [-1, 1])
        g.poly([
          px + side * lift * 0.24,
          py - lift * 0.24,
          px + side * lift * 0.57,
          py - lift * 0.78,
          px + side * lift * 0.45,
          py - lift * 0.19,
        ]).fill({ color: 0xd6b47e, alpha: fade * 0.95 });
    } else if (flowers) {
      for (const side of [-1, 1])
        g.ellipse(px + bend + side * lift * 0.18, py - lift, lift * 0.2, lift * 0.14).fill({
          color: side < 0 ? 0xe1caaa : 0xa9d29a,
          alpha: fade * 0.91,
        });
    } else {
      g.poly([
        px + bend,
        py - lift,
        px + bend + lift * 0.25,
        py - lift * 0.57,
        px - bend * 0.23,
        py - lift * 0.53,
      ]).fill({ color: guarded ? 0xe3ce85 : 0xc2d19a, alpha: fade * 0.91 });
    }
  }
}

export function drawZone(
  g: Graphics,
  z: ZoneView,
  screen: Vec2,
  scale: number,
  time = z.duration - z.remaining,
): void {
  // A themed tint override (affix/corruption hazards) wins over the per-kind palette.
  const style = z.side === 'boss' ? undefined : z.curseStyle;
  const color = z.color ?? (style ? CURSE_COLORS[style] : ZONE_COLORS[z.kind]) ?? 0xffffff;
  const r = z.radius * scale;
  const { x, y } = screen;

  if (z.healingRift) {
    g.circle(x, y, r).fill({
      color: 0x486c58,
      alpha: 0.13 * zoneFadeAlpha(z.remaining, z.duration),
    });
    return;
  }
  if (z.rally) return; // Animated pickup material in Fx.
  if (z.bardField) {
    if (z.bardField === 'rebirth') drawBardField(g, z, screen, scale, time);
    return;
  }
  if (z.natureArt === 'earthTotem') {
    drawEarthTotem(g, z, screen, scale, time);
    return;
  }
  if (z.shadowCloud) {
    drawShadowCloud(g, z, screen, scale, time);
    if (!(z.armRemaining && z.armRemaining > 0))
      drawZoneMarks(g, z, x, y, r, zoneFadeAlpha(z.remaining, z.duration));
    return;
  }
  if (z.rogueField) {
    drawRogueField(g, z, screen, scale, time);
    return;
  }

  if (z.rogueVial) {
    const tint = z.rogueVial === 'grand' ? 0xdfff83 : 0xaedb68;
    if (z.armFrom && z.armRemaining && z.armRemaining > 0) {
      const progress = 1 - z.armRemaining / (z.armTotal || 1);
      const from = torusSub(z.armFrom, z.pos);
      const px = x + from.x * (1 - progress) * scale;
      const py = y + from.y * (1 - progress) * scale - Math.sin(Math.PI * progress) * 38 * scale;
      const angle = progress * Math.PI * 4;
      const dx = Math.cos(angle) * 6 * scale,
        dy = Math.sin(angle) * 6 * scale;
      g.moveTo(px - dx, py - dy)
        .lineTo(px + dx, py + dy)
        .stroke({ color: 0x244537, width: 8 * scale, cap: 'round' });
      g.moveTo(px - dx, py - dy)
        .lineTo(px + dx, py + dy)
        .stroke({ color: tint, width: 4 * scale, cap: 'round' });
      g.circle(px + dx, py + dy, 2 * scale).fill({ color: 0xdba876 });
      return;
    }
    const age = z.duration - z.remaining;
    const fade = Math.min(1, z.remaining * 2);
    for (let i = 0; i < 23; i++) {
      const angle = i * 2.39996 + time * 0.13;
      const rush = (i * 0.618 + time * 0.3) % 1;
      const distance = r * (0.1 + rush * 0.88);
      const px = x + Math.cos(angle) * distance,
        py = y + Math.sin(angle) * distance;
      g.circle(px, py, Math.max(0.65, scale * (1 + (i % 3)))).fill({
        color: tint,
        alpha: Math.sin(rush * Math.PI) * fade * 0.7,
      });
      if (age < 0.32) {
        const shard = age * r * (0.3 + (i % 4) * 0.28);
        const sx = x + Math.cos(angle) * shard,
          sy = y + Math.sin(angle) * shard - Math.sin(age * 9) * 11;
        g.moveTo(sx, sy)
          .lineTo(sx + Math.cos(angle) * 5 * scale, sy + Math.sin(angle) * 5 * scale)
          .stroke({ color: tint, width: 1.6 * scale, alpha: 1 - age / 0.32 });
      }
    }
    return;
  }

  if (z.wildWard) {
    if ((z.armRemaining ?? 0) > 0) {
      drawZoneArming(g, z, screen, scale, 0xe5a4ec, r);
      return;
    }
    const fade = zoneFadeAlpha(z.remaining, z.duration);
    const shelter = z.supportKinds?.includes('protect');
    const age = z.duration - z.remaining;
    for (let i = 0; i < 8; i++) {
      const a = i * 2.399963 + time * 0.29;
      const reach = r * (0.71 + (i % 4) * 0.075);
      const px = x + Math.cos(a) * reach;
      const py = y + Math.sin(a) * reach;
      const ripple = (age / ZONE_TICK_INTERVAL + i * 0.12) % 1;
      const lift = r * (0.07 + ripple * 0.21);
      const curl = r * (0.043 + (i % 3) * 0.02);
      g.moveTo(px - curl, py)
        .quadraticCurveTo(px + curl * 1.75, py - lift * 0.38, px, py - lift)
        .stroke({
          color: shelter ? 0xffdead : 0xbcd4f4,
          alpha: fade * (0.85 - ripple * 0.51),
          width: Math.max(1, scale * 1.8),
          cap: 'round',
        });
      g.circle(px, py - lift, Math.max(1.3, scale * 2.25)).fill({
        color: i % 2 ? 0xe9b9fb : 0xb8f4ca,
        alpha: fade * (1 - ripple * 0.71),
      });
    }
    drawZoneMarks(g, z, x, y, r, fade);
    return;
  }

  if (z.mageBind) {
    const arming = (z.armRemaining ?? 0) > 0;
    if (arming) {
      drawFacetFormation(g, z, screen, scale, z.prison ? 0xf1b4f2 : 0xb5c7ff);
      return;
    }
    const fade = Math.min(1, z.remaining / 0.32);
    const height = r * (z.prison ? 0.53 : 0.41);
    const color = z.prison ? 0xf1b4f2 : 0xb5c7ff;
    const segments = z.prison ? 12 : 8;
    for (let i = 0; i < segments; i++) {
      const a = (2 * Math.PI * i) / segments + Math.PI / 8;
      const next = a + (2 * Math.PI) / segments;
      const dx = Math.cos(a),
        dy = Math.sin(a);
      const px = x + dx * r,
        py = y + dy * r;
      const qx = x + Math.cos(next) * r,
        qy = y + Math.sin(next) * r;
      const split = i % 2 ? 0.89 : 0.94;
      const tx = x + dx * r * split,
        ty = y + dy * r * split - height;
      const ux = x + Math.cos(next) * r * (i % 2 ? 0.94 : 0.89);
      const uy = y + Math.sin(next) * r * (i % 2 ? 0.94 : 0.89) - height;
      const glow = 0.62 + Math.sin(i * 1.7 - time * 4.6) * 0.22;
      g.poly([px, py, qx, qy, ux, uy, tx, ty]).fill({
        color,
        alpha: fade * (dy > 0 ? 0.095 : 0.13) * glow,
      });
      g.moveTo(px, py)
        .lineTo(tx, ty)
        .lineTo(ux, uy)
        .stroke({ color, alpha: fade * glow * 0.89, width: Math.max(1.4, scale * 2.4) });
      g.moveTo(px, py)
        .lineTo(qx, qy)
        .stroke({ color, width: Math.max(1, scale * 1.8), alpha: fade * 0.46 });
      if (z.prison) {
        const mx = (tx + ux) * 0.5;
        const my = (ty + uy) * 0.5;
        g.moveTo(mx - scale * 3, my - scale * 2)
          .lineTo(mx, my + scale * 3)
          .lineTo(mx + scale * 3, my - scale * 2)
          .stroke({ color: 0xffb6ea, alpha: fade * glow, width: Math.max(1.3, scale * 1.8) });
      }
    }
    drawZoneMarks(g, z, x, y, r, fade);
    return;
  }

  if (z.natureArt === 'berserkerFault') {
    drawBerserkerFault(g, { x, y }, r, 0, zoneFadeAlpha(z.remaining, z.duration), false);
    return;
  }

  if (z.natureArt === 'fieldAid') {
    const fade = zoneFadeAlpha(z.remaining, z.duration);
    const cloth = Math.min(24 * scale, r * 0.29);
    for (let layer = 1; layer <= 12; layer++) {
      const extent = (layer / 12) * r;
      g.circle(x, y, extent).fill({ color: 0xbda77b, alpha: fade * 0.021 });
    }
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const px = x + dx * r * 0.73;
      const py = y + dy * r * 0.73;
      g.ellipse(px, py + cloth * 0.18, cloth * 1.05, cloth * 0.43).fill({
        color: 0x1d1812,
        alpha: fade * 0.55,
      });
      if (i === 0 || i === 2) {
        // Folded dressing and leather straps on a low supply chest.
        g.roundRect(px - cloth * 0.67, py - cloth * 0.37, cloth * 1.32, cloth * 0.82, 3).fill({
          color: 0x69462b,
          alpha: fade * 0.94,
        });
        g.roundRect(px - cloth * 0.7, py - cloth * 0.61, cloth * 1.4, cloth * 0.61, 3)
          .fill({ color: 0xc6a774, alpha: fade * 0.98 })
          .stroke({ color: 0x71573a, width: 1.5, alpha: fade });
        for (const side of [-1, 1]) {
          const strapX = px + side * cloth * 0.5;
          g.moveTo(strapX, py - cloth * 0.53)
            .lineTo(strapX, py + cloth * 0.34)
            .stroke({ color: 0x604432, width: Math.max(2, cloth * 0.15), alpha: fade });
        }
        g.ellipse(px, py - cloth * 0.42, cloth * 0.24, cloth * 0.16).fill({
          color: 0xffe8b8,
          alpha: fade,
        });
      } else {
        // Secured pennants keep the medical stations readable above players.
        const wind = Math.sin(time * 3.4 + i) * cloth * 0.12;
        g.moveTo(px, py + cloth * 0.28)
          .lineTo(px, py - cloth * 1.7)
          .stroke({ color: 0xc59c66, width: Math.max(2, cloth * 0.09), alpha: fade });
        g.moveTo(px, py - cloth * 1.61)
          .quadraticCurveTo(
            px + cloth * 0.43,
            py - cloth * 1.77 - wind,
            px + cloth,
            py - cloth * 1.54,
          )
          .lineTo(px + cloth * 0.72, py - cloth * 1.17)
          .lineTo(px + cloth * 0.96, py - cloth * 0.86)
          .quadraticCurveTo(px + cloth * 0.5, py - cloth * 1.03 - wind, px, py - cloth * 0.84)
          .closePath()
          .fill({ color: 0xedd9ae, alpha: fade * 0.96 })
          .stroke({ color: 0x927350, width: 1.2, alpha: fade });
        const crestY = py - cloth * 1.24 - wind * 0.4;
        g.moveTo(px + cloth * 0.18, crestY)
          .lineTo(px + cloth * 0.55, crestY)
          .moveTo(px + cloth * 0.36, crestY - cloth * 0.19)
          .lineTo(px + cloth * 0.36, crestY + cloth * 0.19)
          .stroke({ color: 0xa44036, width: Math.max(2, cloth * 0.13), alpha: fade });
      }
      const pulse = (time * 0.85 + i * 0.25) % 1;
      g.circle(px - dx * cloth * pulse, py - dy * cloth * pulse - cloth * pulse * 0.45, 2).fill({
        color: 0xffe4a9,
        alpha: Math.sin(pulse * Math.PI) * fade,
      });
    }
    return;
  }

  if (z.natureArt === 'lifeBloom') {
    const fade = zoneFadeAlpha(z.remaining, z.duration);
    const following = !!z.followsTarget;
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399963;
      const d = r * Math.sqrt((i + 0.6) / 11);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      const size = Math.max(3.3, r * (0.062 + (i % 3) * 0.017));
      const sway = Math.sin(time * (following ? 5.4 : 2.8) + i) * size * 0.24;
      g.moveTo(px, py + size)
        .quadraticCurveTo(px - sway, py + size * 0.24, px + sway, py - size * 0.24)
        .stroke({ color: 0x9ac897, width: Math.max(1.6, scale * 2), alpha: fade * 0.85 });
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * 1.256637 + sway * 0.06;
        const x1 = px + sway + Math.cos(angle) * size * 0.58;
        const y1 = py - size * 0.3 + Math.sin(angle) * size * 0.52;
        g.ellipse(x1, y1, size * 0.49, size * 0.38).fill({
          color: following ? 0xffccd6 : 0xd9f6ca,
          alpha: fade * 0.86,
        });
      }
      g.circle(px + sway, py - size * 0.3, size * 0.31).fill({ color: 0xffd38d, alpha: fade });
    }
    return;
  }
  if (z.natureArt === 'consecration' || z.natureArt === 'consecrationBastion') {
    const bastion = z.natureArt === 'consecrationBastion';
    const dawn = z.supportKinds?.includes('haste');
    const following = bastion && z.followsTarget;
    const fade = zoneFadeAlpha(z.remaining, z.duration);
    for (let i = 0; i < 23; i++) {
      const a = i * 2.399963;
      const d = r * Math.sqrt((i + 0.24) / 23);
      const phase = (time * (0.29 + (i % 4) * 0.07) + i * 0.19) % 1;
      const reach = dawn || following ? Math.min(r, d * (0.75 + phase * 0.53)) : d;
      const px = x + Math.cos(a) * reach;
      const py = y + Math.sin(a) * reach - phase * r * 0.2;
      if ((dawn || following) && i % 3 === 0)
        g.moveTo(px - Math.cos(a) * r * 0.16, py - Math.sin(a) * r * 0.16)
          .quadraticCurveTo(px - Math.cos(a) * r * 0.05, py - r * 0.05, px, py)
          .stroke({
            color: 0xffd58d,
            width: Math.max(1.5, scale * 2.4),
            alpha: fade * 0.76,
            cap: 'round',
          });
      const w = Math.max(2.25, r * (0.026 - phase * 0.015));
      const opacity = fade * (0.58 + Math.sin(phase * Math.PI) * 0.36);
      g.ellipse(px, py, w * 2.7, w * 1.65).fill({
        color: bastion ? 0xf4a167 : 0xffdf9c,
        alpha: opacity * 0.23,
      });
      g.ellipse(px, py, w, w * 0.69).fill({ color: bastion ? 0xffdc92 : 0xfff1bc, alpha: opacity });
    }
    return;
  }
  if (z.natureArt === 'snare') {
    if (z.armFrom && (z.armRemaining ?? 0) > 0) {
      const t = 1 - (z.armRemaining ?? 0) / (z.armTotal || 1);
      const delta = torusSub(z.armFrom, z.pos);
      const px = x + delta.x * scale * (1 - t);
      const py = y + delta.y * scale * (1 - t) - Math.sin(t * Math.PI) * 38 * scale;
      const size = Math.max(5, 10 * scale);
      const spin = t * Math.PI * 3;
      const sx = Math.cos(spin) * size;
      const sy = Math.sin(spin) * size;
      g.ellipse(px, py, size * 0.71, size * 0.47)
        .fill({ color: 0x715443, alpha: 0.94 })
        .stroke({ color: 0xffd7a4, width: 2 });
      g.moveTo(px - sx, py - sy)
        .quadraticCurveTo(px - sy, py + sx, px + sx, py + sy)
        .stroke({ color: 0xffe8b8, width: 2.5, cap: 'round' });
      return;
    }
    const fade = zoneFadeAlpha(z.remaining, z.duration);
    const arming = (z.armRemaining ?? 0) > 0;
    const armed = arming ? 1 - (z.armRemaining ?? 0) / (z.armTotal || 1) : 1;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399963;
      const d = r * (0.46 + (i % 4) * 0.14);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      const size = r * (0.085 + 0.029 * armed);
      const front = size * (0.55 + Math.sin(time * 3.2 + i) * 0.14);
      const alpha = arming ? 0.42 + armed * 0.31 : fade * 0.87;
      g.moveTo(px - size * 1.35, py + size * 0.23)
        .lineTo(px + size * 1.24, py + size * 0.23)
        .stroke({ color: 0x926d4d, width: Math.max(1.6, scale * 2.6), alpha });
      for (const side of [-1, 1]) {
        g.moveTo(px + side * size, py)
          .quadraticCurveTo(
            px + side * size * 0.63,
            py - front * 1.2,
            px + side * size * 0.12,
            py - front,
          )
          .stroke({ color: 0xdaca9e, width: Math.max(1.5, scale * 2.4), alpha, cap: 'round' });
        for (let tooth = 0; tooth < 3; tooth++) {
          const tx = px + side * size * (0.9 - tooth * 0.24);
          const ty = py - front * (0.27 + tooth * 0.26);
          g.moveTo(tx, ty)
            .lineTo(tx - side * size * 0.12, ty + size * 0.27)
            .stroke({ color: 0xe7d8ad, width: 1.4, alpha, cap: 'round' });
        }
      }
    }
    return;
  }
  if (z.natureArt) {
    drawNatureField(g, z, x, y, r, scale, time);
    if (!(z.armRemaining && z.armRemaining > 0))
      drawZoneMarks(g, z, x, y, r, zoneFadeAlpha(z.remaining, z.duration));
    return;
  }

  // item 12 — a ranged AoE ARMS first: draw the incoming telegraph (an indicator
  // travelling from the caster + a filling target ring) instead of the live zone,
  // so players read where it will land before it bites.
  if ((z.armRemaining ?? 0) > 0 && z.armTotal && z.armFrom) {
    if (style === 'dread') {
      const progress = 1 - (z.armRemaining ?? 0) / z.armTotal;
      const pulse = (0.27 + progress * 0.67) * r;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = x + Math.cos(a) * pulse,
          py = y + Math.sin(a) * pulse;
        g.moveTo(px - r * 0.065, py)
          .quadraticCurveTo(px, py - r * 0.07, px + r * 0.065, py)
          .quadraticCurveTo(px, py + r * 0.05, px - r * 0.065, py)
          .stroke({
            color: 0xd5a7ed,
            width: Math.max(1.4, scale * 2.4),
            alpha: 0.63 + progress * 0.28,
          });
      }
      return;
    }
    if (style === 'searing') {
      const progress = 1 - (z.armRemaining ?? 0) / z.armTotal;
      for (let i = 0; i < 8; i++) {
        const a = i * 2.399963;
        const reach = r * (0.25 + (i % 5) * 0.14);
        const px = x + Math.cos(a) * reach,
          py = y + Math.sin(a) * reach;
        const h = r * (0.025 + progress * (0.08 + (i % 3) * 0.03));
        g.moveTo(px - h * 0.43, py)
          .lineTo(px + h * 0.29, py - h)
          .lineTo(px + h * 0.42, py - h * 0.19)
          .fill({ color: i % 3 === 0 ? 0xffbd85 : 0xc36570, alpha: 0.48 + progress * 0.42 });
      }
    } else if (z.kind === 'rainOfArrows' && z.side === 'player')
      drawRainApproach(g, z, x, y, r, scale);
    else drawZoneArming(g, z, screen, scale, color, r);
    return;
  }

  // Ease the whole zone in on spawn and out near expiry so it visibly appears
  // and then disappears after a while rather than popping.
  const fade = zoneFadeAlpha(z.remaining, z.duration);
  if (fade <= 0) return;

  if (z.kind === 'rainOfArrows' && z.side === 'player') {
    drawArrowRain(g, z, x, y, r, fade, time);
    return;
  }

  if (style === 'dread') {
    const follow = !!z.followsTarget;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399963 + time * (follow ? 1.4 : 0.25);
      const wave = Math.sin(time * 3.8 + i * 1.3);
      const d = r * (0.57 + (i % 4) * 0.105 + wave * 0.035);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      const w = Math.max(4, r * 0.09);
      g.moveTo(px - w, py + w * 0.19)
        .quadraticCurveTo(px, py + wave * w * 0.83, px + w, py - w * 0.33)
        .stroke({
          color: follow ? 0xf7bbeb : 0xc2a8ed,
          width: Math.max(1.8, w * 0.23),
          alpha: fade * 0.8,
          cap: 'round',
        });
    }
    return;
  }
  if (style === 'searing') {
    const guarding = z.supportKinds?.includes('protect') ?? false;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.399963;
      const pulse = (time * (0.75 + (i % 3) * 0.18) + i * 0.17) % 1;
      const reach = r * (0.36 + (i % 6) * 0.103);
      const px = x + Math.cos(a) * reach,
        py = y + Math.sin(a) * reach;
      const h = r * (0.09 + (i % 3) * 0.037) * pulse;
      g.moveTo(px - h * 0.32, py)
        .quadraticCurveTo(px - h * 0.44, py - h * 0.63, px + h * 0.28, py - h)
        .quadraticCurveTo(px + h * 0.02, py - h * 0.45, px + h * 0.4, py)
        .fill({ color: i % 3 === 0 ? 0xffc780 : 0xe1684d, alpha: fade * (1 - pulse * 0.85) });
      if (guarding && i % 2 === 0) {
        const bx = x + Math.cos(a) * r * 0.89,
          by = y + Math.sin(a) * r * 0.89;
        g.poly([
          bx - r * 0.05,
          by,
          bx - r * 0.02,
          by - r * 0.12,
          bx + r * 0.05,
          by - r * 0.09,
          bx + r * 0.06,
          by + r * 0.02,
        ])
          .fill({ color: 0x5a3547, alpha: fade })
          .stroke({ color: 0xe69d74, alpha: fade * 0.9, width: 1.6 });
      }
    }
    return;
  }
  if (style === 'hex') {
    const clasp = z.followsTarget ? 0xf5a0ca : 0xbb83ce;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399963 + time * (z.followsTarget ? 0.65 : 0.12);
      const d = r * (0.73 + (i % 3) * 0.095);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      const size = Math.max(3, r * 0.06);
      g.moveTo(px - size, py)
        .quadraticCurveTo(px, py - size * 1.35, px + size, py - size * 0.3)
        .quadraticCurveTo(px + size * 0.61, py + size * 0.62, px - size, py)
        .fill({ color: clasp, alpha: fade * (0.62 + Math.sin(time * 5 + i) * 0.2) });
    }
    drawZoneMarks(g, z, x, y, r, fade);
    return;
  }

  // Gentle alpha pulse driven by the zone's own countdown.
  const pulse = 0.13 + 0.06 * (0.5 + 0.5 * Math.sin(z.remaining * 6));
  g.circle(x, y, r).fill({ color, alpha: pulse * fade });
  if (z.side === 'player') {
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      g.moveTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r)
        .arc(x, y, r, angle, angle + Math.PI / 9)
        .stroke({ width: 2, color, alpha: 0.65 * fade });
    }
  } else
    g.circle(x, y, r).stroke({
      width: 2,
      color: z.side === 'boss' ? 0xff7b89 : color,
      alpha: 0.65 * fade,
    });
  drawZoneMarks(g, z, x, y, r, fade);
}

function drawZoneMarks(
  g: Graphics,
  z: ZoneView,
  x: number,
  y: number,
  r: number,
  fade: number,
): void {
  const style = z.side === 'boss' ? undefined : z.curseStyle;
  if (style) {
    // One large unbacked watermark inside the player's field; never little badges
    // that look attached to an overlapping boss pool or environmental prop.
    const symbolScale = Math.min(3, r / 12);
    g.context.save().scale(symbolScale, symbolScale).translate(x, y);
    drawCurseSigil(g, style, 0, 0, fade * 0.5);
    g.context.restore();
  }
  const marks = z.supportKinds ?? [];
  if (marks.includes('protect')) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = x + Math.cos(a) * r * 0.85;
      const py = y + Math.sin(a) * r * 0.85;
      drawSupportSymbol(
        g,
        'protect',
        px,
        py - r * 0.09,
        Math.max(5, Math.min(11, r * 0.11)),
        fade * 0.88,
      );
    }
  }
  marks.forEach((kind, index) =>
    drawSupportSymbol(g, kind, x + (index - (marks.length - 1) / 2) * 17, y, 6, 0.8 * fade),
  );
}

/**
 * item 12 — the arming telegraph for a ranged AoE: a faint guide line from the
 * caster, a dashed target ring that fills as it arms, and a marker travelling toward
 * the impact point. The marker style varies by zone kind (a dart cluster for the
 * Ranger's arrow rain, a lobbed blob for a curse/venom pool) so each class reads
 * differently. Camera is a linear pan/zoom, so the caster's screen point is the
 * zone's screen plus the scaled world offset.
 */
function drawFacetFormation(
  g: Graphics,
  z: ZoneView,
  screen: Vec2,
  scale: number,
  color: number,
): void {
  const t = clamp(1 - (z.armRemaining ?? 0) / (z.armTotal ?? 1), 0, 1);
  const r = z.radius * scale;
  const { x, y } = screen;
  const count = z.prison ? 12 : 8;
  // Anchors reveal the true footprint immediately. Panels rise between them as the spell arms.
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count + Math.PI / 8;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    const px = x + r * dx,
      py = y + r * dy;
    const lift = r * (z.prison ? 0.53 : 0.41) * Math.max(0, t * 1.3 - (i % 3) * 0.13);
    const inset = lift * 0.17;
    const s = Math.max(3, Math.min(6, r * 0.06));
    g.moveTo(px - dy * s, py + dx * s)
      .lineTo(px - dx * s, py - dy * s)
      .lineTo(px + dy * s, py - dx * s)
      .stroke({ color, width: 1.5, alpha: 0.61 + 0.33 * t });
    g.moveTo(px, py)
      .lineTo(px - dx * inset - dy * inset, py - lift - dy * inset + dx * inset)
      .lineTo(px - dx * inset + dy * inset, py - lift - dy * inset - dx * inset)
      .lineTo(px, py)
      .fill({ color, alpha: 0.23 * t })
      .stroke({ color, width: Math.max(1.15, scale * 1.6), alpha: 0.79 * t });
  }
  if (!z.armFrom) return;
  const delta = torusSub(z.armFrom, z.pos);
  for (let i = 3; i >= 0; i--) {
    const phase = Math.max(0, t - i * 0.065);
    const px = x + delta.x * scale * (1 - phase);
    const py = y + delta.y * scale * (1 - phase) - Math.sin(phase * Math.PI) * r * 0.28;
    const size = Math.max(3, 7 * scale) * (1 - i * 0.18);
    g.poly([px, py - size, px + size * 0.66, py, px, py + size, px - size * 0.66, py]).fill({
      color,
      alpha: 0.95 - i * 0.22,
    });
  }
}

function drawZoneArming(
  g: Graphics,
  z: ZoneView,
  screen: Vec2,
  scale: number,
  color: number,
  r: number,
): void {
  const { x, y } = screen;
  const progress = Math.min(1, Math.max(0, 1 - (z.armRemaining ?? 0) / (z.armTotal ?? 1)));
  const delta = torusSub(z.armFrom ?? z.pos, z.pos);
  const ix = x + delta.x * scale * (1 - progress);
  const iy = y + delta.y * scale * (1 - progress);

  if (z.side === 'boss') {
    g.circle(x, y, r).stroke({ width: 2, color, alpha: 0.45 });
    const start = -Math.PI / 2;
    const end = start + progress * Math.PI * 2;
    g.moveTo(x + Math.cos(start) * r, y + Math.sin(start) * r)
      .arc(x, y, r, start, end)
      .stroke({ width: Math.max(2, 3 * scale), color, alpha: 0.9 });
  } else {
    // Reserve distinct visual landmarks for abilities without an authored formation.
    for (let i = 0; i < 8; i++) {
      const start = (i * Math.PI) / 4;
      g.moveTo(x + Math.cos(start) * r, y + Math.sin(start) * r)
        .arc(x, y, r, start, start + 0.09 + progress * 0.28)
        .stroke({ color, width: Math.max(1.2, scale * 2), alpha: 0.54 + progress * 0.28 });
    }
  }

  // The travelling indicator — per-kind so classes read distinctly.
  const m = Math.max(4, 7 * scale);
  if (z.kind === 'rainOfArrows') {
    for (const o of [-0.55, 0, 0.55]) {
      g.moveTo(ix + o * m, iy - m)
        .lineTo(ix + o * m * 0.35, iy + m)
        .stroke({ width: Math.max(1.5, 2 * scale), color, alpha: 0.95 });
    }
  } else {
    g.circle(ix, iy, m * 0.55).fill({ color, alpha: 0.9 });
    g.circle(ix, iy, m).stroke({ width: Math.max(1, 1.5 * scale), color, alpha: 0.55 });
  }
}

// ---------------------------------------------------------------------------
// Terrain (per-run hazards)
// ---------------------------------------------------------------------------

/** Project the live terrain footprint; texture is optional on asset failure. */
export function drawTerrain(
  g: Graphics,
  t: TerrainView,
  screen: Vec2,
  scale: number,
  timeSec: number,
  texture?: Texture,
): void {
  const pal = TERRAIN_COLORS[t.kind];
  const r = t.radius * scale;
  const { x, y } = screen;
  const phase = (t.id % 7) * 0.9;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 1.8 + phase);

  if (t.contour) {
    if (t.kind === 'magma' || t.kind === 'ember') {
      drawVolcanicContour(
        g,
        t.contour,
        screen,
        scale,
        timeSec + phase,
        t.kind === 'magma'
          ? 1
          : Math.max(0, 1 - (t.ventCooling ?? VENT_CRUST_TRANSITION) / VENT_CRUST_TRANSITION),
        texture,
      );
      return;
    }
    drawTerrainContour(
      g,
      t.contour,
      screen,
      scale,
      texture,
      t.kind === 'deathfog',
      timeSec + phase,
    );
    return;
  }
  if (t.aspect !== undefined && (t.kind === 'ice' || t.kind === 'deathfog')) {
    const h = r * t.aspect;
    const fog = t.kind === 'deathfog';
    if (!texture) g.ellipse(x, y, r, h).fill({ color: fog ? 0xaa60d5 : pal.fill, alpha: 0.54 });
    // Shear an inner fold of vapour through the body without rotating the footprint.
    if (texture && fog) {
      const drift = timeSec * 1.3 + phase;
      g.rect(
        x - r * (0.78 + 0.19 * Math.cos(drift)),
        y - h * (0.78 + 0.13 * Math.sin(drift)),
        r * 1.56,
        h * 1.56,
      ).fill({ texture, textureSpace: 'local', alpha: 0.6 });
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + phase;
      const d = 0.55 + 0.4 * jitter(t.id, i);
      const shine = 0.5 + 0.5 * Math.sin(timeSec * 2 + i * 2.7);
      const px = x + Math.cos(a) * r * d;
      const py = y + Math.sin(a) * h * d;
      const l = h * (0.045 + shine * 0.1);
      if (fog) {
        const rise = (timeSec * 0.46 + jitter(t.id + 7, i)) % 1;
        g.moveTo(px - l * 0.36, py - rise * l * 2)
          .lineTo(px, py - rise * l * 2 - l)
          .lineTo(px + l * 0.36, py - rise * l * 2)
          .stroke({ color: 0xffc4ff, width: 1.5, alpha: 0.8 * Math.sin(rise * Math.PI) });
      } else {
        g.moveTo(px - l, py)
          .lineTo(px + l, py)
          .moveTo(px, py - l * 0.58)
          .lineTo(px, py + l * 0.58)
          .stroke({ color: 0xe2faff, width: 1.3, alpha: shine * 0.82 });
      }
    }
    return;
  }
  g.circle(x, y, r).fill({ color: pal.fill, alpha: texture ? 0.1 : 0.27 + pulse * 0.06 });
  g.circle(x, y, r).stroke({ width: 1.6, color: pal.edge, alpha: pal.damaging ? 0.48 : 0.32 });
  if (pal.damaging) {
    const size = Math.max(3, r * 0.065);
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6 + phase;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const inner = r - size;
      g.moveTo(x + dx * inner - dy * size * 0.45, y + dy * inner + dx * size * 0.45)
        .lineTo(x + dx * r, y + dy * r)
        .lineTo(x + dx * inner + dy * size * 0.45, y + dy * inner - dx * size * 0.45)
        .stroke({ width: 1.6, color: pal.edge, alpha: 0.6 + 0.24 * pulse });
    }
  }
  if (t.lethalRadius) {
    const lr = t.lethalRadius * scale;
    g.circle(x, y, lr).fill({ color: 0x05030a, alpha: 0.96 });
    g.circle(x, y, lr).stroke({ width: 2.5, color: 0xf7c5ff, alpha: 0.71 + 0.25 * pulse });
    g.circle(x, y, lr * 0.87).stroke({ width: 1, color: pal.edge, alpha: 0.62 });
  }
}

function drawVolcanicContour(
  g: Graphics,
  contour: Vec2[],
  at: Vec2,
  scale: number,
  time: number,
  heat: number,
  texture?: Texture,
): void {
  const point = (p: Vec2, depth: number) => ({
    x: at.x + p.x * scale * depth,
    y: at.y + p.y * scale * depth,
  });
  const edge = contour.map((p) => point(p, 1));
  g.poly(edge).fill(colorBlend(0x3b2b2a, 0x3c1d1c, heat));
  if (texture) {
    const drift = Math.sin(time * 0.55) * 0.15;
    g.poly(edge).fill({
      texture,
      matrix: new Matrix(1.32, 0, 0, 1.32, -0.16, -0.16),
      color: colorBlend(0x8c7388, 0xffffff, heat),
      alpha: 0.54 + heat * 0.43,
    });
    g.poly(edge).fill({
      texture,
      matrix: new Matrix(1.7, 0, 0, 1.45, -0.35 + drift, -0.23),
      color: colorBlend(0x9d7475, 0xffad75, heat),
      alpha: 0.13 + heat * 0.15,
    });
  }
  for (const [i, a] of contour.entries()) {
    const b = contour[(i + 1) % contour.length];
    const flicker = 0.5 + Math.sin(time * 2.7 - i * 1.7) * 0.5;
    // Uneven crust shelves leave hot seams between them without an outline.
    const depth = 0.84 + 0.12 * jitter(64, i);
    g.poly([edge[i], edge[(i + 1) % edge.length], point(b, depth), point(a, depth)]).fill({
      color: colorBlend(0x514146, 0x261c22, heat),
      alpha: 0.76,
    });
    const joint = point(a, depth);
    const root = point(a, depth - 0.09 * flicker);
    g.moveTo(joint.x, joint.y)
      .lineTo(root.x, root.y)
      .stroke({
        color: colorBlend(0xb76a51, 0xff9b41, heat),
        width: Math.max(1, scale * 2),
        alpha: 0.22 + flicker * (0.3 + heat * 0.32),
      });
  }
}

function colorBlend(from: number, to: number, amount: number): number {
  const channel = (shift: number) => {
    const a = (from >> shift) & 255;
    return Math.round(a + (((to >> shift) & 255) - a) * amount) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

function drawTerrainContour(
  g: Graphics,
  contour: Vec2[],
  { x, y }: Vec2,
  scale: number,
  texture: Texture | undefined,
  fog: boolean,
  time: number,
): void {
  const points = contour.map((p) => ({ x: x + p.x * scale, y: y + p.y * scale }));
  g.poly(points).fill({ color: fog ? 0x794197 : 0x386f92, alpha: fog ? 0.55 : 0.9 });
  if (texture) {
    // Use the opaque interior of the material tile and clip it to the occupied edge.
    const driftX = fog ? Math.sin(time * 0.78) * 0.17 : 0;
    const driftY = fog ? Math.cos(time * 0.49) * 0.11 : 0;
    const matrix = new Matrix(1.8, 0, 0, 1.8, -0.4 + driftX, -0.4 + driftY);
    g.poly(points).fill({ texture, matrix, alpha: fog ? 0.61 : 0.92 });
    if (fog) {
      // A second, slower layer breaks up the motion as the cloud changes shape.
      const counterflow = new Matrix(2.3, 0, 0, 1.9, -0.62 - driftX, -0.47 - driftY);
      g.poly(points).fill({ texture, matrix: counterflow, alpha: 0.31 });
    }
  }

  // Narrow tapered folds follow the contour without growing the contact area.
  for (let i = 0; i < points.length; i += fog ? 2 : 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const c = points[(i + 2) % points.length];
    const flicker = fog ? 0.5 + 0.5 * Math.sin(time * 1.7 + i * 1.24) : jitter(19, i);
    const bend = fog ? b : { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    const depth = fog ? 0.12 + flicker * 0.14 : 0.05 + flicker * 0.12;
    const inset = { x: bend.x + (x - bend.x) * depth, y: bend.y + (y - bend.y) * depth };
    g.poly(fog ? [a, b, c, inset] : [a, b, inset]).fill({
      color: fog ? 0xd09bea : a.y > b.y ? 0xcde8f2 : 0x315875,
      alpha: fog ? 0.06 + 0.14 * flicker : 0.29 + 0.13 * flicker,
    });
  }
}

// ---------------------------------------------------------------------------
// Obstacles (static per-run cover that blocks ranged attacks)
// ---------------------------------------------------------------------------

/** Cheap deterministic hash → [0,1). Stable per (seed, i) across frames. */
function jitter(seed: number, i: number): number {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Push an irregular closed polygon around (x,y): `n` vertices, radius jittered
 * by `rough` (fraction of r), rotated by `rot`. Returns nothing; caller fills. */
function blobPath(
  g: Graphics,
  x: number,
  y: number,
  r: number,
  n: number,
  rough: number,
  seed: number,
  rot = 0,
): void {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const rr = r * (1 - rough / 2 + rough * jitter(seed, i));
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

/** Per-kind palettes for the cover silhouettes. */
const OBSTACLE_PALETTES: Record<ObstacleKind, { body: number; lit: number; dark: number }> = {
  rock: { body: 0x40444d, lit: 0x565b66, dark: 0x33363e },
  pillar: { body: 0x4a4a55, lit: 0x64646f, dark: 0x35353f },
  crystal: { body: 0x3b4a6b, lit: 0x7fa8e0, dark: 0x2a3550 },
  stump: { body: 0x4a3a28, lit: 0x6b573c, dark: 0x36291b },
  monolith: { body: 0x3d4046, lit: 0x5a5e66, dark: 0x2b2d33 },
  totem: { body: 0x4a4030, lit: 0x6e5f45, dark: 0x342d20 },
};

/** Bronze-bound lid above the tomb footprint. */
function drawSarcophagus(g: Graphics, { x, y }: Vec2, r: number): void {
  const lid = (dy: number, size: number, color: number) => {
    const points = [
      -1.22, -0.35, -0.72, -0.62, 0.99, -0.42, 1.23, -0.23, 1.23, 0.23, 0.99, 0.42, -0.72, 0.62,
      -1.22, 0.35,
    ];
    g.poly(points.map((n, i) => (i % 2 ? y + dy * r : x) + n * r * size)).fill(color);
  };
  lid(0.12, 1, 0x261e28);
  lid(-0.07, 1, 0xb59868);
  lid(-0.1, 0.91, 0x374253);
  lid(-0.14, 0.78, 0x697787);
  g.circle(x - 0.55 * r, y - 0.16 * r, 0.21 * r).fill(0xd0c4aa);
  for (const dx of [-0.63, -0.47]) g.circle(x + dx * r, y - 0.17 * r, 0.06 * r).fill(0x28232f);
  g.moveTo(x - 0.28 * r, y - 0.13 * r)
    .lineTo(x + 0.74 * r, y - 0.13 * r)
    .moveTo(x + 0.1 * r, y - 0.38 * r)
    .lineTo(x + 0.1 * r, y + 0.12 * r)
    .stroke({ width: r * 0.1, color: 0xe2c999 });
}

/**
 * Draw one solid cover obstacle. Outside authored masonry, the silhouette is
 * procedural flavour keyed by `kind` + `variant` — jagged rocks, faceted
 * crystals, ringed stumps, carved monoliths — so no two arenas' cover looks
 * alike. All silhouettes stay opaque so they read as physical blockers (unlike
 * the translucent terrain hazard pools).
 */
export function drawObstacle(g: Graphics, o: ObstacleView, screen: Vec2, scale: number): void {
  const r = o.radius * scale;
  const { x, y } = screen;
  if (o.coverArt) {
    const base = MASONRY_BASE[o.coverArt];
    g.poly(base.map((p) => ({ x: x + p.x * r, y: y + p.y * r }))).fill(0x151821);
    g.poly(base.map((p) => ({ x: x + p.x * r * 0.9, y: y + p.y * r * 0.9 }))).fill(0x586274);
    if (o.coverArt === 'basalt') {
      const face = (coords: number[], color: number) =>
        g.poly(coords.map((v, index) => v * r + (index % 2 ? y : x))).fill(color);
      face(
        [
          -0.84, -0.3, -0.62, -0.92, -0.09, -1.19, 0.62, -0.8, 0.86, -0.19, 0.68, 0.63, -0.35, 0.74,
          -0.81, 0.38,
        ],
        0x2c2327,
      );
      face([-0.62, -0.92, -0.09, -1.19, 0.62, -0.8, 0.14, -0.56, -0.36, -0.62], 0x6a4f4b);
      face([-0.62, -0.92, -0.36, -0.62, -0.35, 0.74, -0.81, 0.38], 0x493436);
      face([0.14, -0.56, 0.62, -0.8, 0.86, -0.19, 0.68, 0.63, 0.23, 0.37], 0x3c292d);
      face([-0.36, -0.62, 0.14, -0.56, 0.23, 0.37, -0.35, 0.74], 0x57403e);
      g.moveTo(x - r * 0.23, y - r * 0.59)
        .lineTo(x - r * 0.1, y - r * 0.24)
        .lineTo(x - r * 0.18, y + r * 0.07)
        .lineTo(x - r * 0.09, y + r * 0.34)
        .stroke({ width: Math.max(1, r * 0.022), color: 0xc78553, alpha: 0.64 });
      return;
    }
    if (o.coverArt === 'basaltSlab') {
      const lip = base.map((p) => ({ x: x + p.x * r * 0.85, y: y + (p.y * 0.87 - 0.23) * r }));
      g.poly(lip).fill(0x625152);
      for (let i = 2; i < 7; i++) {
        const next = (i + 1) % base.length;
        const foot = (point: Vec2) => ({ x: x + point.x * r, y: y + point.y * r });
        g.poly([lip[i], lip[next], foot(base[next]), foot(base[i])]).fill(
          i % 2 ? 0x372b30 : 0x49373a,
        );
      }
      g.moveTo(x - 0.66 * r, y - 0.25 * r)
        .lineTo(x - 0.25 * r, y - 0.34 * r)
        .lineTo(x - 0.16 * r, y - 0.18 * r)
        .lineTo(x + 0.21 * r, y - 0.29 * r)
        .lineTo(x + 0.59 * r, y - 0.23 * r)
        .stroke({ color: 0x2d2329, width: Math.max(1, r * 0.05) });
      return;
    }
    if (o.coverArt === 'sarcophagus') {
      drawSarcophagus(g, screen, r * 0.72);
      return;
    }
    // Recessed flutes under a stepped capital and a weathered brass boss.
    for (let i = -2; i <= 2; i++) {
      const dx = i * 0.25;
      const foot = Math.sqrt(0.52 - dx * dx);
      g.rect(x + r * (dx - 0.092), y - r * 0.49, r * 0.184, r * (foot + 0.4)).fill(
        i < 0 ? 0x798499 : 0x54596b,
      );
    }
    for (const [dy, w, color] of [
      [-0.28, 0.8, 0x1a202a],
      [-0.39, 0.79, 0xab8c60],
      [-0.47, 0.76, 0x9299a4],
      [-0.48, 0.62, 0x3d4758],
      [-0.48, 0.46, 0x616e82],
    ]) {
      g.ellipse(x, y + r * dy, r * w, r * w * 0.56).fill(color);
    }
    g.poly([
      x,
      y - r * 0.71,
      x + r * 0.32,
      y - r * 0.48,
      x,
      y - r * 0.25,
      x - r * 0.32,
      y - r * 0.48,
    ]).fill(0xd3b582);
    return;
  }
  const kind: ObstacleKind = o.kind ?? 'rock';
  const seed = (o.variant ?? o.id) + 1;
  const pal = OBSTACLE_PALETTES[kind];
  const rot = jitter(seed, 99) * Math.PI * 2;

  // The footing reaches the exact collision circle for every cover silhouette.
  g.ellipse(x, y + r * 0.35, r * 1.05, r * 0.72).fill({ color: 0x000000, alpha: 0.42 });
  g.circle(x, y, r).fill(pal.dark).stroke({ width: 1.5, color: pal.lit, alpha: 0.65 });
  const bevel = r * 0.94;
  g.moveTo(x + Math.cos(0.5) * bevel, y + Math.sin(0.5) * bevel)
    .arc(x, y, bevel, 0.5, 2.7)
    .stroke({ color: 0x15171c, width: 3, alpha: 0.9 });

  switch (kind) {
    case 'crystal': {
      // A cluster of sharp shards with a faint inner glow.
      blobPath(g, x, y, r, 6, 0.55, seed, rot);
      g.fill({ color: pal.body });
      g.stroke({ width: 2, color: 0x1a1c22, alpha: 0.9 });
      blobPath(g, x - r * 0.15, y - r * 0.18, r * 0.55, 5, 0.5, seed + 7, rot + 0.6);
      g.fill({ color: pal.lit, alpha: 0.85 });
      g.circle(x, y, r * 0.28).fill({ color: 0xbfe0ff, alpha: 0.5 });
      break;
    }
    case 'stump': {
      // A felled ancient tree: bark ring + growth rings.
      blobPath(g, x, y, r, 9, 0.18, seed, rot);
      g.fill({ color: pal.body });
      g.stroke({ width: 3, color: pal.dark, alpha: 0.95 });
      g.circle(x, y, r * 0.72).stroke({ width: 1.5, color: pal.dark, alpha: 0.6 });
      g.circle(x, y, r * 0.45).stroke({ width: 1.5, color: pal.dark, alpha: 0.5 });
      g.circle(x, y, r * 0.2).fill({ color: pal.lit, alpha: 0.8 });
      break;
    }
    case 'pillar': {
      // The carved cap sits above a shaded shaft; its footing stays on the ground.
      g.roundRect(x - r * 0.66, y - r * 0.68, r * 1.32, r * 1.42, r * 0.3).fill(pal.body);
      g.ellipse(x, y - r * 0.61, r * 0.76, r * 0.43).fill(pal.lit);
      g.ellipse(x - r * 0.11, y - r * 0.68, r * 0.49, r * 0.25).fill(0x8a8f9a);
      for (const offset of [-0.39, -0.14, 0.13, 0.39]) {
        g.moveTo(x + r * offset, y - r * 0.17)
          .lineTo(x + r * offset, y + r * 0.54)
          .stroke({ color: pal.dark, width: Math.max(1, r * 0.09), alpha: 0.8 });
      }
      break;
    }
    case 'monolith':
    case 'totem': {
      // A carved standing stone: rotated slab + rune notches.
      const w = r * 0.95;
      const h = r * 1.5;
      g.rect(x - w / 2, y - h / 2, w, h).fill({ color: pal.body });
      g.rect(x - w / 2, y - h / 2, w, h).stroke({ width: 2, color: 0x1a1c22, alpha: 0.9 });
      g.rect(x - w / 2 + 3, y - h / 2 + 3, w * 0.55, h - 6).fill({ color: pal.lit, alpha: 0.55 });
      for (let i = 0; i < 3; i++) {
        const ny = y - h * 0.3 + i * h * 0.28;
        g.rect(x - w * 0.22, ny, w * 0.44, 2).fill({ color: pal.dark, alpha: 0.9 });
      }
      break;
    }
    default: {
      // rock — a jagged boulder with a lit cap and facets.
      blobPath(g, x, y, r, 8, 0.3, seed, rot);
      g.fill({ color: pal.body });
      g.stroke({ width: 2, color: 0x1a1c22, alpha: 0.9 });
      blobPath(g, x - r * 0.2, y - r * 0.22, r * 0.6, 7, 0.3, seed + 3, rot + 0.4);
      g.fill({ color: pal.lit, alpha: 0.9 });
      for (let i = 0; i < 3; i++) {
        const a = rot + (i * Math.PI * 2) / 3;
        const bx = x + Math.cos(a) * r * 0.25;
        const by = y + Math.sin(a) * r * 0.25;
        g.circle(bx, by, r * 0.16).fill({ color: pal.dark, alpha: 0.55 });
      }
      g.circle(x - r * 0.3, y - r * 0.35, r * 0.15).fill({ color: 0x6f7480, alpha: 0.85 });
    }
  }
}

// ---------------------------------------------------------------------------
// Totems (menu playground interaction pillars)
// ---------------------------------------------------------------------------

export const TOTEM_COLORS: Record<TotemView['kind'], number> = {
  host: 0xf2c14e, // gold — raise your banner
  join: 0x4a90d9, // blue — answer a call
  class: 0x9c5cf0, // violet — change your destiny
  controls: 0x5bbf7a, // green — practical matters
};

export function drawTotem(
  g: Graphics,
  t: TotemView,
  screen: Vec2,
  scale: number,
  timeSec: number,
): void {
  drawCampMenu(g, t, screen, scale, timeSec, TOTEM_COLORS[t.kind]);
}

/** Reward-room relic colors: gold for generic boons, violet for class boons,
 *  teal for the walk-up coin shop (item 2). */
export const LOOT_COLORS: Record<LootView['kind'], number> = {
  generic: 0xf2c14e, // gold
  char: 0x9c5cf0, // violet
  shop: 0x2fb8a6, // teal — the coin stall
};

/**
 * Draw one reward-room relic: a faceted gem hovering (bobbing) over a small
 * pedestal, ringed by its pickup halo. Unclaimed relics glow and the halo
 * brightens when the hero is near; a claimed relic collapses to a bright spark;
 * a locked relic (another of its kind was taken) dims to a grey husk.
 */
export function drawLoot(
  g: Graphics,
  loot: LootView,
  screen: Vec2,
  scale: number,
  timeSec: number,
): void {
  const { x, y } = screen;
  const color = LOOT_COLORS[loot.kind];
  const claimed = loot.claimed === true;
  const locked = loot.locked === true && !claimed;
  const active = loot.active === true && !claimed && !locked;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.4 + loot.id * 1.7);

  // Pickup halo on the ground (brightens when readable).
  const haloR = loot.pickupRadius * scale;
  if (!claimed && !locked) {
    g.circle(x, y, haloR).stroke({
      width: active ? 2.5 : 1.4,
      color,
      alpha: active ? 0.5 : 0.16 + pulse * 0.06,
    });
    if (active) g.circle(x, y, haloR).fill({ color, alpha: 0.05 });
  }

  // Grounding shadow + pedestal.
  const r = loot.radius * scale;
  g.ellipse(x, y + r * 0.5, r * 0.95, r * 0.4).fill({ color: 0x000000, alpha: 0.32 });
  const baseC = locked ? 0x2a2a33 : 0x2e2a36;
  g.ellipse(x, y + r * 0.35, r * 0.8, r * 0.32).fill({ color: baseC });

  if (claimed) {
    // Claimed: a bright afterglow spark that fades as it ages upward.
    const a = 0.35 + 0.35 * pulse;
    g.circle(x, y - r * 0.2, r * 0.5).fill({ color, alpha: a });
    g.circle(x, y - r * 0.2, r * 1.1).stroke({ width: 1.5, color, alpha: a * 0.5 });
    return;
  }

  // Hovering gem (bobs on the idle pulse; brighter when active).
  const bob = (locked ? 0.5 : 1) * (Math.sin(timeSec * 2 + loot.id) * 0.14 + 0.1) * r;
  const gy = y - r * 0.55 - bob;
  const gemR = r * (active ? 1.08 : 0.95);
  const gemColor = locked ? 0x4a4753 : color;
  const gemAlpha = locked ? 0.6 : 1;
  // A four-point faceted gem (diamond with a bright top facet).
  g.poly([x, gy - gemR, x + gemR * 0.7, gy, x, gy + gemR, x - gemR * 0.7, gy]).fill({
    color: gemColor,
    alpha: gemAlpha,
  });
  g.poly([x, gy - gemR, x + gemR * 0.7, gy, x, gy, x - gemR * 0.7, gy]).fill({
    color: 0xffffff,
    alpha: locked ? 0.12 : 0.28,
  });
  g.poly([x, gy - gemR, x + gemR * 0.7, gy, x, gy + gemR, x - gemR * 0.7, gy]).stroke({
    width: 1.6,
    color: OUTLINE,
    alpha: 0.7,
  });
  if (active) {
    g.circle(x, gy, gemR * 1.6).stroke({ width: 1.2, color, alpha: 0.3 + pulse * 0.25 });
  }
}

/**
 * Draw the reward-room descent vortex: a swirling ring of arms that quickens and
 * brightens as `charge` climbs from 0 (sealed) to 1 (open). While a hero stands
 * inside an open vortex it drinks inward with a bright pull. Purely procedural.
 */
export function drawVortex(
  g: Graphics,
  vortex: VortexView,
  screen: Vec2,
  scale: number,
  timeSec: number,
): void {
  const { x, y } = screen;
  const r = vortex.radius * scale;
  const charge = clamp(vortex.charge, 0, 1);
  const open = vortex.open === true;
  const standing = vortex.standing === true;
  const color = open ? 0x7fd4ff : 0x4a6a86; // icy blue when open, dim slate when sealed
  const spin = timeSec * (0.6 + charge * 2.2) * (standing ? 1.8 : 1);

  // Active ring on the ground: where standing inside triggers the descent.
  const activeR = vortex.activeRadius * scale;
  g.circle(x, y, activeR).stroke({
    width: open ? 2 : 1,
    color,
    alpha: open ? 0.3 + 0.15 * Math.sin(timeSec * 3) : 0.12,
  });

  // Grounding shadow.
  g.ellipse(x, y + r * 0.35, r * 1.2, r * 0.5).fill({ color: 0x000000, alpha: 0.3 });

  // Swirling arms — more arms + brighter as the vortex charges up.
  const arms = 5;
  const turns = 1.6;
  for (let a = 0; a < arms; a++) {
    const base = spin + (a / arms) * Math.PI * 2;
    const steps = 14;
    let started = false;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const rad = r * (0.12 + f * 0.95);
      const ang = base + f * turns * Math.PI * 2;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad * 0.9;
      if (!started) {
        g.moveTo(px, py);
        started = true;
      } else {
        g.lineTo(px, py);
      }
    }
    g.stroke({ width: 2, color, alpha: (open ? 0.55 : 0.28) + charge * 0.25 });
  }

  // Bright eye at the centre; blooms wide and hot while a hero descends.
  const eyeR = r * (0.2 + charge * 0.16) * (standing ? 1.6 : 1);
  g.circle(x, y, eyeR + 3).fill({ color, alpha: open ? 0.5 : 0.2 });
  g.circle(x, y, eyeR).fill({ color: open ? 0xffffff : color, alpha: open ? 0.85 : 0.5 });
  if (standing) {
    g.circle(x, y, r * 1.3).stroke({ width: 2.5, color: 0xffffff, alpha: 0.4 });
  }
}

/** Draw menu furniture and dwell progress beneath the player and station rigs. */
export function drawStation(
  g: Graphics,
  st: StationView,
  screen: Vec2,
  scale: number,
  timeSec: number,
): void {
  const { x, y } = screen;
  const color = st.color ?? 0xffffff;
  const selected = st.selected === true;
  const active = st.active === true;
  const disabled = st.disabled === true;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2 + st.id);

  if (st.kind === 'campExit') {
    drawCampMenu(
      g,
      {
        id: st.id,
        pos: st.pos,
        kind: 'host',
        radius: st.radius,
        triggerRadius: st.triggerRadius,
        active,
      },
      screen,
      scale,
      timeSec,
      color,
    );
    const progress = st.channel ?? 0;
    if (progress > 0) {
      const span = 42 * scale;
      g.moveTo(x - span / 2, y + 29 * scale)
        .lineTo(x - span / 2 + span * progress, y + 29 * scale)
        .stroke({ color: 0xffe5a8, width: Math.max(2, scale * 3), cap: 'round' });
    }
    return;
  }
  const ringR = st.triggerRadius * scale;
  const hasRig = st.kind === 'class' || Boolean(st.actor);
  const hall = Boolean(st.actor) || st.kind === 'muster' || st.kind === 'start';
  if (st.kind === 'class') {
    drawClassCamp(g, st, screen, scale);
  } else if (!hall) {
    const ringColor = disabled ? 0x555560 : selected ? 0xf2c14e : color;
    g.circle(x, y, ringR).stroke({
      width: selected ? 3 : active ? 2.4 : 1.3,
      color: ringColor,
      alpha: disabled ? 0.2 : selected ? 0.75 : active ? 0.5 : 0.14 + pulse * 0.06,
    });
    if ((selected || active) && !disabled) g.circle(x, y, ringR).fill({ color, alpha: 0.05 });
  }

  // Shared channel arc (dwell-to-commit).
  if ((hasRig || hall) && st.channel) {
    const width = st.radius * scale;
    const yPad = y + (st.kind === 'start' || st.kind === 'muster' ? 43 : 18) * scale;
    g.moveTo(x - width, yPad)
      .lineTo(x - width + 2 * width * st.channel, yPad)
      .stroke({ color: 0xffe5a8, width: Math.max(2, scale * 3), cap: 'round' });
  } else if (st.channel && st.channel > 0) {
    const a0 = -Math.PI / 2;
    const radius = Math.max(1, ringR - 2);
    g.moveTo(x, y - radius)
      .arc(x, y, radius, a0, a0 + st.channel * Math.PI * 2)
      .stroke({
        width: 3.5,
        color: 0xffe066,
        alpha: 0.95,
      });
  }

  if (st.actor?.activity === 'prepare') {
    // A bedroll and travel pack mark the assembled recruit's place.
    g.roundRect(x + 20 * scale, y + 5 * scale, 19 * scale, 12 * scale, 3 * scale)
      .fill(0x685c46)
      .stroke({ color: 0xb08b62, width: scale });
    g.rect(x + 26 * scale, y + 5 * scale, 3 * scale, 12 * scale).fill(0x403124);
    g.ellipse(x + 40 * scale, y + 12 * scale, 8 * scale, 6 * scale).fill(0x8e784f);
  }
  if (hasRig) return;
  if (st.kind === 'muster') {
    drawMusterBanner(g, screen, scale, selected);
    return;
  }
  if (st.kind === 'start') {
    drawCampMenu(
      g,
      {
        id: st.id,
        pos: st.pos,
        kind: 'host',
        radius: st.radius,
        triggerRadius: st.triggerRadius,
        active,
      },
      screen,
      scale,
      timeSec,
      disabled ? 0x767581 : 0xf6c675,
    );
    if (disabled) {
      for (const offset of [-11, 4]) {
        g.rect(x - 24 * scale, y + offset * scale, 48 * scale, 5 * scale).fill(0x51443c);
      }
    }
    return;
  }
  if (st.portal) {
    drawPortalStation(g, st, x, y, scale, timeSec);
    return;
  }
  if (st.kind === 'boss' && st.refId) {
    drawBossStation(g, st, x, y, scale, timeSec);
    return;
  }
  if (st.kind === 'tier') {
    drawTierStation(g, st, x, y, scale, timeSec);
    return;
  }
  drawEffigyStation(g, color, st, x, y, scale, timeSec);
}

function drawMusterBanner(g: Graphics, { x, y }: Vec2, scale: number, ready: boolean): void {
  const point = (dx: number, dy: number) => ({ x: x + dx * scale, y: y + dy * scale });
  const cloth = ready ? 0x3d8665 : 0x3c5361;
  g.poly([point(-64, -30), point(56, -30), point(70, 34), point(-68, 34)])
    .fill(0x27272e)
    .stroke({ width: 2 * scale, color: 0x8c7354 });
  for (const yOffset of [-22, 23]) {
    g.rect(x - 58 * scale, y + yOffset * scale, 118 * scale, 4 * scale).fill(0x6d5948);
  }
  g.ellipse(x, y + 5 * scale, 18 * scale, 9 * scale).fill(0x50483f);
  g.rect(x - 2 * scale, y - 73 * scale, 4 * scale, 77 * scale).fill(0x98754f);
  g.poly([point(2, -70), point(38, -69), point(28, -58), point(37, -47), point(2, -48)])
    .fill(cloth)
    .stroke({ width: 1.5 * scale, color: 0xa7885a });
  g.poly([point(17, -65), point(23, -60), point(17, -54), point(11, -60)]).fill(0xe3bc77);
}

/** Modifier toggle on a stone pedestal. */
function drawEffigyStation(
  g: Graphics,
  color: number,
  st: StationView,
  x: number,
  y: number,
  scale: number,
  timeSec: number,
): void {
  const r = st.radius * scale;
  const disabled = st.disabled === true;
  const selected = st.selected === true && !disabled;
  const active = st.active === true && !disabled;
  const shardColor = disabled ? 0x555560 : color;
  g.ellipse(x, y + r * 0.5, r * 1.1, r * 0.45).fill({ color: 0x000000, alpha: 0.32 });
  g.ellipse(x, y + r * 0.34, r * 0.9, r * 0.34).fill({ color: 0x2e2a36 });
  g.ellipse(x, y + r * 0.34, r * 0.9, r * 0.34).stroke({ width: 1.5, color: 0x14121a, alpha: 0.9 });
  const bob = disabled ? 0 : Math.sin(timeSec * 1.8 + st.id) * 0.1 * r;
  const topY = y - r * 1.15 - bob;
  const midY = y - r * 0.1;
  const alpha = disabled ? 0.4 : selected ? 1 : active ? 0.95 : 0.72;
  g.moveTo(x, topY)
    .lineTo(x + r * 0.5, midY)
    .lineTo(x, y + r * 0.15)
    .lineTo(x - r * 0.5, midY)
    .closePath()
    .fill({ color: shardColor, alpha });
  g.moveTo(x, topY)
    .lineTo(x + r * 0.5, midY)
    .lineTo(x, midY)
    .closePath()
    .fill({ color: 0xffffff, alpha: alpha * 0.25 });
  g.moveTo(x, topY)
    .lineTo(x + r * 0.5, midY)
    .lineTo(x, y + r * 0.15)
    .lineTo(x - r * 0.5, midY)
    .closePath()
    .stroke({ width: 1.6, color: OUTLINE, alpha: 0.65 });
  if (selected) {
    g.circle(x, midY - r * 0.2, r * 1.5).stroke({ width: 1.4, color: 0xf2c14e, alpha: 0.3 });
  }
}

/** Boss effigy: the boss's own silhouette risen over a pedestal. */
function drawBossStation(
  g: Graphics,
  st: StationView,
  x: number,
  y: number,
  scale: number,
  timeSec: number,
): void {
  const def = getMonster(st.refId as MonsterId);
  const r = st.radius * scale;
  const selected = st.selected === true;
  // Pedestal.
  g.ellipse(x, y + r * 0.55, r * 1.15, r * 0.4).fill({ color: 0x000000, alpha: 0.32 });
  g.ellipse(x, y + r * 0.4, r * 0.95, r * 0.32).fill({ color: 0x2e2a36 });
  // The silhouette, bobbing, facing the viewer (down).
  const bob = Math.sin(timeSec * 1.6 + st.id) * 0.08 * r;
  drawBossBody(g, def.bodyShape, x, y - r * 0.35 - bob, r * 0.85, def.color, Math.PI / 2);
  if (selected) {
    g.circle(x, y - r * 0.35, r * 1.35).stroke({ width: 1.5, color: 0xf2c14e, alpha: 0.4 });
  }
}

/** Tier gate: a labelled banner, lit when it is the active gallery tier. */
function drawTierStation(
  g: Graphics,
  st: StationView,
  x: number,
  y: number,
  scale: number,
  timeSec: number,
): void {
  const color = st.color ?? 0xffffff;
  const r = st.radius * scale;
  const selected = st.selected === true; // = active tier
  const active = st.active === true;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2 + st.id);
  g.ellipse(x, y + r * 0.4, r * 1.0, r * 0.35).fill({ color: 0x000000, alpha: 0.3 });
  // Two posts + a lintel (a gate).
  const w = r * 1.1;
  const h = r * 1.7;
  const postW = r * 0.28;
  const alpha = selected ? 1 : active ? 0.9 : 0.6;
  for (const sx of [x - w / 2, x + w / 2 - postW]) {
    g.rect(sx, y - h / 2, postW, h).fill({ color, alpha });
    g.rect(sx, y - h / 2, postW, h).stroke({ width: 1.4, color: OUTLINE, alpha: 0.6 });
  }
  g.rect(x - w / 2, y - h / 2, w, r * 0.34).fill({ color, alpha });
  // Glow through the gate when active/selected.
  g.rect(x - w / 2 + postW, y - h / 2 + r * 0.34, w - postW * 2, h - r * 0.34).fill({
    color,
    alpha: selected ? 0.28 : active ? 0.18 : 0.08 + pulse * 0.05,
  });
}

/** Portal station (host / join / run-mode / muster / start): a walk-in gateway. */
function drawPortalStation(
  g: Graphics,
  st: StationView,
  x: number,
  y: number,
  scale: number,
  timeSec: number,
): void {
  const disabled = st.disabled === true;
  const selected = st.selected === true;
  const color = disabled ? 0x555560 : (st.color ?? 0x7fd4ff);
  const r = st.radius * scale;
  const spin = timeSec * (disabled ? 0.4 : 1.6) * (selected ? 1.5 : 1);
  g.ellipse(x, y + r * 0.35, r * 1.1, r * 0.45).fill({ color: 0x000000, alpha: 0.3 });
  const arms = 4;
  for (let a = 0; a < arms; a++) {
    const base = spin + (a / arms) * Math.PI * 2;
    const steps = 12;
    let started = false;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const rad = r * (0.15 + f * 0.95);
      const ang = base + f * 1.5 * Math.PI * 2;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad * 0.9;
      if (!started) {
        g.moveTo(px, py);
        started = true;
      } else {
        g.lineTo(px, py);
      }
    }
    g.stroke({ width: 2, color, alpha: disabled ? 0.3 : selected ? 0.8 : 0.55 });
  }
  const eyeR = r * (selected ? 0.34 : 0.24);
  g.circle(x, y, eyeR + 3).fill({ color, alpha: disabled ? 0.2 : 0.45 });
  g.circle(x, y, eyeR).fill({ color: disabled ? color : 0xffffff, alpha: disabled ? 0.4 : 0.85 });
}

/**
 * Opacity multiplier (0..1) for a ground zone's fade envelope: ramps up over
 * the first `ZONE_FADE_IN` seconds of its life and back down over the last
 * `ZONE_FADE_OUT` seconds before it expires. Pure so it can be unit-tested
 * without a renderer. `remaining` is seconds left; `duration` its full lifetime.
 */
export function zoneFadeAlpha(remaining: number, duration: number): number {
  if (remaining <= 0) return 0;
  const age = duration - remaining;
  const fadeIn = ZONE_FADE_IN > 0 ? clamp(age / ZONE_FADE_IN, 0, 1) : 1;
  const fadeOut = ZONE_FADE_OUT > 0 ? clamp(remaining / ZONE_FADE_OUT, 0, 1) : 1;
  return Math.min(fadeIn, fadeOut);
}

// ---------------------------------------------------------------------------
// Local helpers
// ---------------------------------------------------------------------------

/** A background-track + fill HP/pip bar centered horizontally on `cx`. */
function drawBar(
  g: Graphics,
  cx: number,
  topY: number,
  w: number,
  h: number,
  frac: number,
  color: number,
): void {
  const x0 = cx - w / 2;
  g.rect(x0, topY, w, h).fill({ color: 0x000000, alpha: 0.55 });
  if (frac > 0) {
    g.rect(x0, topY, w * frac, h).fill({ color, alpha: 0.95 });
  }
}

/** HP-fraction -> bar color (green / gold / red). */
function hpColor(frac: number): number {
  if (frac > 0.6) return 0x5fd35f;
  if (frac > 0.3) return 0xf2c14e;
  return 0xd9463e;
}

/**
 * Draw a boss silhouette by archetype so 30+ bosses read distinctly without any
 * art assets. Every shape is centered on (x,y), sized to radius `r`, tinted by
 * `color`, and outlined for a crisp top-down read.
 */
function drawBossBody(
  g: Graphics,
  shape: string,
  x: number,
  y: number,
  r: number,
  color: number,
  facing: number,
): void {
  const stroke = (): void => {
    g.stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
  };
  switch (shape) {
    case 'star': {
      const pts = starPoints(x, y, 9, r, r * 0.62, facing);
      g.poly(pts).fill({ color });
      g.poly(pts).stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
      break;
    }
    case 'blob': {
      g.circle(x - r * 0.45, y - r * 0.35, r * 0.55).fill({ color });
      g.circle(x + r * 0.45, y - r * 0.28, r * 0.5).fill({ color });
      g.circle(x, y, r).fill({ color });
      g.circle(x, y, r).stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
      break;
    }
    case 'diamond': {
      g.circle(x, y, r * 1.3).fill({ color, alpha: 0.14 });
      g.poly([x, y - r, x + r * 0.78, y, x, y + r, x - r * 0.78, y]).fill({ color });
      g.poly([x, y - r, x + r * 0.78, y, x, y + r, x - r * 0.78, y]).stroke({
        width: 2,
        color: 0xffffff,
        alpha: 0.35,
      });
      break;
    }
    case 'humanoid': {
      // Torso + head + shoulders.
      g.ellipse(x, y + r * 0.1, r * 0.72, r).fill({ color });
      g.ellipse(x, y + r * 0.1, r * 0.72, r);
      stroke();
      g.circle(x - r * 0.6, y - r * 0.35, r * 0.3).fill({ color });
      g.circle(x + r * 0.6, y - r * 0.35, r * 0.3).fill({ color });
      g.circle(x, y - r * 0.7, r * 0.42).fill({ color });
      g.circle(x, y - r * 0.7, r * 0.42);
      stroke();
      break;
    }
    case 'beast': {
      // Elongated body + head + ears/horns.
      g.ellipse(x, y, r * 1.1, r * 0.72).fill({ color });
      g.ellipse(x, y, r * 1.1, r * 0.72);
      stroke();
      const hx = x + Math.cos(facing) * r * 0.85;
      const hy = y + Math.sin(facing) * r * 0.85;
      g.circle(hx, hy, r * 0.48).fill({ color });
      g.circle(hx, hy, r * 0.48);
      stroke();
      // ears
      g.poly([hx - r * 0.4, hy - r * 0.3, hx - r * 0.15, hy - r * 0.75, hx, hy - r * 0.35]).fill({
        color,
      });
      g.poly([hx + r * 0.4, hy - r * 0.3, hx + r * 0.15, hy - r * 0.75, hx, hy - r * 0.35]).fill({
        color,
      });
      break;
    }
    case 'construct': {
      // Blocky hexagon.
      const pts: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = facing + (i / 6) * Math.PI * 2;
        pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.poly(pts).fill({ color });
      g.poly(pts).stroke({ width: 3, color: OUTLINE, alpha: 0.8 });
      g.rect(x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8).fill({ color: 0xffffff, alpha: 0.08 });
      break;
    }
    case 'orb': {
      // Floating eye: outer glow, iris, pupil looking toward facing.
      g.circle(x, y, r * 1.15).fill({ color, alpha: 0.16 });
      g.circle(x, y, r).fill({ color });
      g.circle(x, y, r);
      stroke();
      g.circle(x, y, r * 0.55).fill({ color: 0xffffff, alpha: 0.85 });
      const px = x + Math.cos(facing) * r * 0.4;
      const py = y + Math.sin(facing) * r * 0.4;
      g.circle(px, py, r * 0.3).fill({ color: 0x101018 });
      break;
    }
    case 'insect': {
      // Abdomen + head + radiating legs.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.moveTo(x, y)
          .lineTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.1)
          .stroke({ width: 2, color, alpha: 0.85 });
      }
      g.circle(x, y + r * 0.2, r * 0.85).fill({ color });
      g.circle(x, y + r * 0.2, r * 0.85);
      stroke();
      g.circle(x, y - r * 0.6, r * 0.45).fill({ color });
      break;
    }
    case 'serpent': {
      // Coiled segments.
      for (let i = 3; i >= 0; i--) {
        const a = facing + i * 0.9;
        const sx = x + Math.cos(a) * r * 0.55 * i * 0.4;
        const sy = y + Math.sin(a) * r * 0.55 * i * 0.4;
        g.circle(sx, sy, r * (0.9 - i * 0.12)).fill({ color });
      }
      g.circle(x, y, r * 0.9).stroke({ width: 2, color: OUTLINE, alpha: 0.6 });
      break;
    }
    case 'tree': {
      // Trunk + canopy.
      g.rect(x - r * 0.28, y - r * 0.1, r * 0.56, r * 1.2).fill({ color: 0x5a4a2a });
      g.circle(x, y - r * 0.4, r).fill({ color });
      g.circle(x - r * 0.55, y - r * 0.1, r * 0.6).fill({ color });
      g.circle(x + r * 0.55, y - r * 0.1, r * 0.6).fill({ color });
      g.circle(x, y - r * 0.4, r);
      stroke();
      break;
    }
    default: {
      g.circle(x, y, r).fill({ color });
      g.circle(x, y, r);
      stroke();
    }
  }
}

/** Vertices for a `spikes`-point star centered at (cx,cy), rotated by `rot`. */
function starPoints(
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
  rot: number,
): number[] {
  const pts: number[] = [];
  const step = Math.PI / spikes;
  let a = rot;
  for (let i = 0; i < spikes; i++) {
    pts.push(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    a += step;
    pts.push(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    a += step;
  }
  return pts;
}
