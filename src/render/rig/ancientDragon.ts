import {
  DRAGON_TAIL_HALF,
  DRAGON_TAIL_EDGE,
  DRAGON_TAIL_TRAVEL,
} from '../../engine/content/dragonAttacks';
import type { Graphics } from 'pixi.js';
import type { Vec2 } from './math/vec';
import type { RigDriveCtx, RigSpec } from './types';
import { mixColor } from './shading';

type Project = (forward: number, across: number, lift?: number) => Vec2;
const ink = 0x36182a;
const ivory = 0xffdf9c;
const lerp = (a: Vec2, b: Vec2, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

function plate(g: Graphics, color: number, width: number, ...points: Vec2[]) {
  g.poly(points).fill(color);
  if (width) g.stroke({ color: ink, width, join: 'round' });
}

function ease(progress: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function collapseProgress(ctx: RigDriveCtx) {
  return ctx.dragonCollapse ?? (ctx.state === 'downed' ? 1 : 0);
}

/** Flight is authoritative. Only the follow-through after touchdown is timed locally. */
export class DragonMotion {
  private wasLanding = false;
  private sinceContact = Infinity;
  private spread = 0;
  private turn = 0;
  private heading?: number;
  private salute = 0;
  private recoil = 0;
  private headLift = 0;
  private headTurn = 0;
  private chestLift = 0;
  private tailSnap = 0;
  private wingStroke = 0;
  buckle = 0;

  update(ctx: RigDriveCtx, facing: number, dt: number) {
    const { landing, elevation, spreading } = ctx.dragonPose ?? {};
    if (this.wasLanding && !landing && !elevation) this.sinceContact = 0;
    this.wasLanding = !!landing;
    this.sinceContact += dt;
    const target = landing || elevation ? 1 : spreading ? (ctx.telegraphT ?? 0) : 0;
    this.spread += (target - this.spread) * (1 - Math.exp(-dt * (target ? 12 : 6)));
    const fall = collapseProgress(ctx);
    const greet = fall ? 0 : (ctx.dragonGreeting ?? 0);
    // Raise the chest, hold the fan open through a deliberate nod, then fold.
    this.salute = ease(greet, 0, 0.36) - ease(greet, 0.65, 1);
    const nod = ease(greet, 0.39, 0.58) - ease(greet, 0.58, 0.85);
    // Forelegs give first. The jaw follows the chest and rebounds on contact.
    this.recoil = ease(fall, 0, 0.16) - ease(fall, 0.16, 0.39);
    this.buckle = ease(fall, 0.19, 0.46);
    const drop = ease(fall, 0.33, 0.56);
    const bounce = ease(fall, 0.56, 0.63) - ease(fall, 0.63, 0.73);
    this.chestLift = 0.15 * this.salute + 0.14 * this.recoil - 0.28 * this.buckle;
    this.headLift =
      0.35 * this.salute - 0.69 * nod + 0.33 * this.recoil - 0.23 * drop + 0.12 * bounce;
    this.headTurn = 0.36 * drop;
    const move = ctx.dragonCast;
    this.tailSnap = 0;
    this.wingStroke = 0;
    if (move && !fall) {
      const { id, progress, releasing } = move;
      if (id === 'wingGust') {
        this.wingStroke = releasing
          ? -2.13 * (1 - ease(progress, 0.04, 0.53)) + 0.48 * Math.sin(progress * Math.PI * 2)
          : 1.63 * ease(progress, 0.04, 0.56) - 3.76 * ease(progress, 0.79, 1);
        this.chestLift = (releasing ? -0.26 : -0.32) * Math.sin(progress * Math.PI);
      }
      if (id === 'takeFlight') {
        if (releasing) {
          this.wingStroke = -Math.sin(Math.PI * (0.31 + progress * 1.69)) * (1 - progress) * 1.15;
        } else {
          this.wingStroke = 1.12 * ease(progress, 0.08, 0.65) - 1.47 * ease(progress, 0.7, 1);
          this.chestLift -= 0.24 * Math.sin(progress * Math.PI);
          this.headLift -= 0.2 * Math.sin(progress * Math.PI);
        }
      }
      if (id === 'tailSweep') {
        const span = DRAGON_TAIL_HALF - DRAGON_TAIL_EDGE;
        const sweep = (progress * 0.59) / DRAGON_TAIL_TRAVEL;
        this.tailSnap = releasing
          ? span * (1 - 2 * Math.min(1, sweep)) * (1 - ease(sweep, 1, 1.69))
          : span * ease(progress, 0.1, 0.9);
        this.headTurn -= this.tailSnap * 0.16;
      }
      if (id === 'fireBreath' && ctx.dragonBreathYaw !== undefined)
        this.headTurn += ctx.dragonBreathYaw - facing;
      if (releasing && (id === 'fireBreath' || id === 'fireball')) {
        const kick = Math.sin(Math.PI * (0.28 + 0.72 * progress)) * (1 - progress);
        this.recoil += kick * 0.88;
        this.headLift += kick * 0.43;
        this.chestLift += kick * 0.11;
      }
    }
    const delta = (this.heading ?? facing) - facing;
    this.turn =
      Math.max(-1, Math.min(1, this.turn + Math.atan2(Math.sin(delta), Math.cos(delta)))) *
      Math.exp(-dt * 4);
    this.heading = facing;
  }

  get compression() {
    const t = Math.min(1, this.sinceContact / 0.36);
    return Math.sin(t * Math.PI) * (1 - t) * 1.6;
  }

  get bodyLift() {
    return this.chestLift - this.compression * 0.14;
  }

  // Rotate about the neck, keeping both the lit skull and its painted plates attached.
  headPoint(x: number, y: number) {
    const c = Math.cos(this.headTurn);
    const s = Math.sin(this.headTurn);
    return {
      x: 0.9 + (x - 0.9) * c - y * s - 0.19 * this.recoil,
      y: (x - 0.9) * s + y * c,
      lift: this.headLift,
    };
  }

  drawBack(
    tail: Graphics,
    p: Project,
    r: number,
    time: number,
    ctx: RigDriveCtx,
    spec: RigSpec,
    back: Graphics = tail,
  ) {
    const fall = collapseProgress(ctx);
    const { elevation = 0, landing } = ctx.dragonPose ?? {};
    const beat =
      Math.sin(time * 6.7) * elevation + 0.75 * this.salute + 0.58 * this.recoil + this.wingStroke;
    const flare = landing ? Math.sin(Math.PI * (1 - elevation)) : 0;
    const hot = ctx.enraged ? 0xff9539 : 0xe95433;
    const bone = mixColor(ctx.color, ivory, ctx.flash * 0.55);
    const w = 0.032 * r;
    // Connected, overlapping tail plates. Propagate yaw toward the tip, so a
    // sudden about-face cannot leave the previous chain hanging over the face.
    const spine = spec.spine!;
    let x = -0.14,
      y = 0;
    for (let i = 0; i < spine.segments; i++) {
      const t = (i + 1) / spine.segments;
      const settle = ease(fall, 0.32 + t * 0.38, 0.61 + t * 0.39);
      const sway =
        this.turn * t +
        this.tailSnap * (0.76 + t * 0.24) +
        Math.sin(time * spine.sinFreq - i * 0.65) * spine.sinAmp * (1 + 2 * t);
      const a = sway * (1 - settle) + t * 0.74 * settle;
      const width = spine.ry * (1 - t * (1 - spine.taper));
      const nextX = x - spine.spacing * Math.cos(a),
        nextY = y - spine.spacing * Math.sin(a);
      const at = (u: number, v: number) =>
        p(x + (nextX - x) * u - v * Math.sin(a), y + (nextY - y) * u + v * Math.cos(a));
      plate(
        tail,
        0x94263a,
        w,
        at(-0.3, -width * 1.17),
        at(1, -width),
        at(1.2, 0),
        at(1, width),
        at(-0.3, width * 1.17),
        at(-0.05, 0),
      );
      plate(tail, bone, 0, at(0, -width), at(0.89, -width * 0.8), at(1.14, 0), at(0, 0.52 * width));
      plate(tail, hot, w * 0.65, at(0, -width * 0.41), at(1.19, 0), at(0, width * 0.41));
      if (i === spine.segments - 1)
        plate(tail, ivory, w, at(0.7, 0), at(0.45, -0.16), at(1.68, 0), at(0.45, 0.16));
      x = nextX;
      y = nextY;
    }
    const scale = mixColor(ctx.color, ivory, ctx.flash * 0.62);
    const ridge = mixColor(scale, 0xffb564, 0.51);
    const shadow = mixColor(scale, ink, 0.58);
    // Shoulder mantle and overlapping vertebral scutes.
    for (let i = 0; i < 5; i++) {
      const x = -0.57 + i * 0.36;
      const width = 0.44 + 0.24 * Math.sin(i * 0.9);
      plate(
        back,
        shadow,
        w,
        p(x + 0.21, 0),
        p(x, width),
        p(x - 0.54, width * 1.02),
        p(x - 0.29, 0),
        p(x - 0.54, -width * 1.02),
        p(x, -width),
      );
      plate(
        back,
        scale,
        0,
        p(x + 0.17, 0),
        p(x, width * 0.83),
        p(x - 0.39, width * 0.89),
        p(x - 0.19, 0),
        p(x - 0.39, -width * 0.89),
        p(x, -width * 0.83),
      );
      plate(back, ridge, w, p(x + 0.18, 0), p(x, 0.17), p(x - 0.42, 0), p(x, -0.17));
    }
    for (const wing of spec.tentacles!) {
      const side = Math.sign(wing.baseAngleDeg);
      // Foreshorten the span as the wing rises, even when the dragon is facing the camera.
      const delay = side < 0 ? 0.13 : 0;
      const fold = ease(fall, 0.24 + delay, 0.67 + delay);
      const spread = Math.max(
        this.spread,
        this.salute,
        this.recoil * 0.56,
        Math.min(1.12, Math.abs(this.wingStroke) * 0.73),
      );
      const open = spread * (1 - fold) - 0.38 * fold;
      const arch = 0.25 * (1 - open) * (1 - fold);
      const at = (x: number, y: number, h = 0) =>
        p(x - Math.max(0, h) * 0.5, side * (y - h * h * 0.87), h * 0.7 + arch * (y - 0.41));
      // Wrist leads the downstroke. Long fingers trail it and fan out under tension.
      const flex =
        Math.sin(time * 6.7 - 0.82) * elevation +
        0.83 * this.salute +
        0.63 * this.recoil +
        this.wingStroke;
      const breath = Math.sin(time * wing.sinFreq) * 0.06 * (1 - fold);
      const root = p(0.34, side * 0.31);
      const elbow = at(-0.39 + open * 0.21, 0.89 + 0.43 * open, 0.19 * beat);
      const wristX = 0.09 + 0.53 * open + 0.13 * beat;
      const wristY = 1.3 + open * 0.93 + breath;
      const wristLift = 0.47 * beat + 0.22 * flare;
      const wrist = at(wristX, wristY, wristLift);
      const tips = [
        at(-1.28 + 1.2 * open, 1.77 + open * 1.46 + breath + 0.21 * flare, 0.67 * flex),
        at(-1.87 + 0.49 * open, 1.54 + open * 1.29 + breath, 0.56 * flex),
        at(-2.08 + 0.15 * open, 1.24 + open * 0.84, 0.4 * flex),
        at(-1.89, 0.84 + open * 0.49, 0.21 * flex),
        at(-0.62, 0.41),
      ];
      plate(back, 0x782335, w, root, elbow, wrist, tips[4]);
      for (let i = 0; i < tips.length - 1; i++) {
        const a = tips[i],
          b = tips[i + 1];
        const scallop = lerp(lerp(a, b, 0.5), wrist, 0.25 + 0.06 * open);
        back
          .moveTo(wrist.x, wrist.y)
          .lineTo(a.x, a.y)
          .quadraticCurveTo(scallop.x, scallop.y, b.x, b.y)
          .closePath()
          .fill({ color: i % 2 ? 0x902438 : 0xa52c39, alpha: 0.93 })
          .stroke({ color: ink, width: w * 1.5, join: 'round' });
        const edge = lerp(lerp(a, b, 0.5), scallop, 0.64);
        plate(
          back,
          mixColor(hot, ink, 0.14 + 0.05 * i),
          0,
          lerp(wrist, a, 0.28),
          lerp(a, wrist, 0.09),
          edge,
          lerp(b, wrist, 0.13),
        );
        const rib = lerp(wrist, a, 0.96);
        if (i > 0) {
          // Secondary creases radiate from the knuckle through each panel.
          const fold = lerp(lerp(a, b, 0.5), wrist, 0.38);
          plate(back, hot, 0, lerp(wrist, a, 0.32), lerp(a, edge, 0.45), fold);
        }
        back
          .moveTo(wrist.x, wrist.y)
          .lineTo(rib.x, rib.y)
          .stroke({ color: bone, width: w * 0.75 });
      }
      for (const [color, width] of [
        [ink, 0.21],
        [bone, 0.14],
        [0xff9954, 0.042],
      ]) {
        back
          .moveTo(root.x, root.y)
          .lineTo(elbow.x, elbow.y)
          .lineTo(wrist.x, wrist.y)
          .lineTo(tips[0].x, tips[0].y)
          .stroke({ color, width: r * width, join: 'round', cap: 'round' });
      }
      // The shoulder scale straddles the dorsal scutes and follows the upper arm.
      const shoulder = lerp(root, elbow, 0.65);
      plate(
        back,
        shadow,
        w,
        p(0.49, side * 0.27),
        p(0.28, side * 0.57),
        shoulder,
        p(-0.15, side * 0.29),
        p(0.16, side * 0.16),
      );
      plate(
        back,
        ridge,
        0,
        p(0.4, side * 0.29),
        p(0.22, side * 0.46),
        shoulder,
        p(0.15, side * 0.26),
      );
      back
        .circle(elbow.x, elbow.y, 0.12 * r)
        .fill(bone)
        .stroke({ color: ink, width: w });
      const tip = tips[0];
      plate(
        back,
        ivory,
        w,
        lerp(tip, wrist, 0.14),
        lerp(tip, wrist, -0.16),
        lerp(tip, tips[1], 0.19),
      );
      plate(
        back,
        ivory,
        w,
        lerp(wrist, elbow, 0.16),
        at(wristX + 0.28 + 0.09 * open, wristY + 0.15 + 0.03 * open, wristLift),
        lerp(wrist, tips[0], 0.13),
      );
    }
  }
}

export function drawTalons(
  g: Graphics,
  p: Project,
  r: number,
  side: number,
  color: number,
  knee: Vec2,
) {
  const palm = p(0, 0);
  const nx = (knee.y - palm.y) * 0.22,
    ny = (palm.x - knee.x) * 0.22;
  const left = { x: knee.x + nx, y: knee.y + ny },
    right = { x: knee.x - nx, y: knee.y - ny };
  g.circle(knee.x, knee.y, r * 0.18)
    .fill(mixColor(color, ink, 0.45))
    .stroke({ color: ink, width: r * 0.035 });
  plate(g, color, r * 0.025, left, lerp(knee, palm, -0.22), right, lerp(knee, palm, 0.78));
  plate(g, mixColor(color, ivory, 0.34), 0, left, knee, lerp(knee, palm, 0.62));
  g.circle(palm.x, palm.y, r * 0.19)
    .fill(color)
    .stroke({ color: ink, width: r * 0.03 });
  for (const i of [-1, 0, 1]) {
    const y = side * i * 0.105;
    plate(
      g,
      ivory,
      r * 0.022,
      p(0.04, y - 0.064),
      p(i === 0 ? 0.39 : 0.31, y * 1.7 + side * 0.06),
      p(0.04, y + 0.064),
    );
  }
}

export function dragonMouthTip(charge: number): number {
  return 2.36 + ease(charge, 0.12, 0.95) * 0.17;
}

export function drawDragonCrown(
  g: Graphics,
  p: Project,
  r: number,
  ctx: RigDriveCtx,
  windup: number,
) {
  const w = r * 0.032;
  const scale = mixColor(ctx.color, ivory, ctx.flash * 0.62);
  const ridge = mixColor(scale, 0xffb564, 0.51);
  const shadow = mixColor(scale, ink, 0.58);
  const heat = ease(ctx.dragonBreathCharge ?? 0, 0.12, 0.95);
  // Open the lower jaw under the skull as the throat heats during wind-up.
  if (heat > 0) {
    plate(
      g,
      ink,
      w,
      p(1.38, -0.26),
      p(2.19, -0.27 - heat * 0.16),
      p(dragonMouthTip(ctx.dragonBreathCharge ?? 0), 0),
      p(2.19, 0.27 + heat * 0.16),
      p(1.38, 0.26),
    );
    plate(
      g,
      mixColor(0x771a14, 0xff9639, heat),
      0,
      p(1.8, -0.25),
      p(2.19, -0.21 - heat * 0.08),
      p(2.31 + heat * 0.13, 0),
      p(2.19, 0.21 + heat * 0.08),
      p(1.8, 0.25),
    );
  }
  // Wedge-shaped skull, swept horns, cheek spines and inset ember eyes.
  plate(
    g,
    shadow,
    w,
    p(0.92, 0),
    p(1.3, -0.48),
    p(2.19, -0.25),
    p(2.28, 0),
    p(2.19, 0.25),
    p(1.3, 0.48),
  );
  for (const sign of [-1, 1]) {
    const at = (x: number, y: number) => p(x, y * sign);
    plate(
      g,
      ivory,
      w,
      at(1.44, 0.31),
      at(0.99, 0.68),
      at(0.36, 0.89),
      at(0.9, 0.45),
      at(1.12, 0.14),
    );
    plate(g, 0xbe7344, 0, at(1.34, 0.32), at(0.95, 0.64), at(0.54, 0.8), at(1.12, 0.36));
    plate(
      g,
      scale,
      w,
      at(1.69, 0.26),
      at(1.14, 0.63),
      at(1.19, 0.42),
      at(0.83, 0.44),
      at(1.18, 0.07),
    );
    plate(g, ink, 0, at(1.22, 0.35), at(1.61, 0.39), at(1.79, 0.13), at(1.46, 0.12));
    const light = 1 - ease(collapseProgress(ctx), 0.46, 0.72);
    plate(g, mixColor(ink, 0xff941b, light), 0, at(1.33, 0.33), at(1.59, 0.34), at(1.72, 0.17));
    const eye = at(1.56, 0.278);
    if (light > 0) g.circle(eye.x, eye.y, r * light * (0.049 + 0.025 * windup)).fill(0xfff7ad);
    plate(g, ridge, 0, at(1.01, 0.36), at(1.37, 0.13), at(1.8, 0.12), at(1.45, 0.25));
    plate(g, ivory, w * 0.6, at(1.89, 0.22), at(2.04, 0.32), at(2.04, 0.18));
  }
  plate(
    g,
    scale,
    w,
    p(1.05, 0),
    p(1.36, -0.22),
    p(1.89, -0.13),
    p(2.12, -0.26),
    p(2.25, 0),
    p(2.12, 0.26),
    p(1.89, 0.13),
    p(1.36, 0.22),
  );
  plate(g, ridge, 0, p(1.11, 0), p(1.43, -0.14), p(1.98, 0), p(1.43, 0.14));
  for (const side of [-1, 1]) {
    const nostril = p(2.11, side * 0.115);
    g.circle(nostril.x, nostril.y, r * (0.052 + heat * 0.03)).fill(mixColor(ink, 0xffbf55, heat));
  }
}
