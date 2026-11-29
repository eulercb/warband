import type { Graphics } from 'pixi.js';
import type { DruidGesture, PlayerView, Vec2 } from '../../engine/core/types';
import {
  animalFoot,
  blendAnimalFacing,
  moonBasicPose,
  type AnimalMotion,
  type AnimalStrike,
} from './animalMotion';

export function drawMoonBear(
  g: Graphics,
  p: PlayerView,
  screen: Vec2,
  scale: number,
  time = 0,
  motion?: AnimalMotion,
  strike?: AnimalStrike,
  swipeStrike?: AnimalStrike,
  cheer?: number,
  special?: {
    gesture: DruidGesture;
    strength: number;
    angle?: number;
    halfAngle?: number;
    sweepProgress?: number;
  },
): void {
  const r = Math.max(11, 24 * scale);
  const elapsed = (beat?: AnimalStrike) => (beat ? time * 1000 - beat.started : Infinity);
  const { cast, swing, sweep: swipe } = moonBasicPose(elapsed(strike), elapsed(swipeStrike));
  const beat = cast > 0 ? strike : swipeStrike;
  const aim = motion?.facing ?? Math.atan2(p.aim.y, p.aim.x);
  const power = special?.strength ?? 0;
  const maul =
    special?.gesture === 'maul'
      ? special.sweepProgress === undefined
        ? power
        : 0.38 + power * 0.62
      : 0;
  const halfAngle = special?.halfAngle ?? Math.PI / 4;
  // Damage is already committed at release. Advance immediately into follow-through.
  const sweep = special?.sweepProgress ?? Math.min(1, 0.48 + (1 - maul) * 1.65);
  const landing = special?.gesture === 'land' ? power * power : 0;
  const maulAngle = (special?.angle ?? aim) - halfAngle + 2 * halfAngle * sweep;
  const facing =
    p.druidPounce?.angle ??
    (landing ? special?.angle : undefined) ??
    (maul > 0
      ? maulAngle
      : beat
        ? blendAnimalFacing(aim, beat.angle, Math.min(1, Math.max(cast, swipe) * 2.5))
        : aim);
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const phase = motion?.phase ?? 0;
  const stride = (motion?.stride ?? 0) * (1 - Math.max(swipe, maul, landing) * 0.72);
  const roar = special?.gesture === 'roar' ? special.strength : 0;
  const rear = Math.max(roar, cheer == null ? 0 : Math.pow((1 - Math.cos(cheer * 4)) / 2, 2));
  const flight = p.druidPounce ? Math.sin(p.druidPounce.progress * Math.PI) : 0;
  const plant = special?.gesture === 'plant' || special?.gesture === 'earth' ? power : 0;
  const swingPhase = maul > swipe ? 1 - maul : swing;
  const mend = special?.gesture === 'mend' ? power : 0;
  const wind = special?.gesture === 'wind' ? power : 0;
  const bob =
    Math.cos(phase * 2) * stride * 0.095 +
    Math.sin(time * 3) * 0.025 +
    wind * 0.22 -
    mend * 0.22 -
    landing * 0.26;
  const rock = Math.sin(phase) * stride * 0.11 - cast * 0.18 + Math.sin(time * 16) * wind * 0.21;
  const maulDrive = Math.sin(sweep * Math.PI) * maul;
  const tuck = (1 - sweep) * maul * 0.27;
  const at = (x: number, y: number, h = 0): [number, number] => [
    screen.x + (x * c - y * s) * r,
    screen.y +
      ((x * s + y * c) * 0.63 - h - flight * 1.25 - Math.max(0, x + 0.65) * rear * 0.65) * r,
  ];
  const outline = 0x27243e;
  const body = (x: number, y: number, h: number, rx: number, ry: number, color: number) =>
    g
      .ellipse(...at(x, y, h), rx * r, ry * r)
      .fill({ color })
      .stroke({ color: outline, width: Math.max(1, r * 0.065) });
  g.ellipse(screen.x, screen.y + r * 0.16, r * 1.16, r * 0.57).fill({
    color: 0x080917,
    alpha: 0.55,
  });
  const leg = (fore: number, side: number) => {
    const lead = fore > 0;
    const pawPhase = phase + (side > 0 ? Math.PI : 0) + (lead ? Math.PI * 0.66 : 0);
    const step = animalFoot(pawPhase, motion?.travel ?? facing, facing, stride * 0.34);
    const swings = lead && side === (maul > 0 ? 1 : c >= 0 ? 1 : -1);
    const reach = swings ? Math.max(swipe, maul) : 0;
    const launch = lead && !swings ? cast + plant * 0.71 + maul * 0.33 : 0;
    const foot = at(
      fore * (1 + flight * (lead ? 0.46 : 0.83) + landing * 0.37) +
        step.x +
        reach * (0.65 + Math.sin(swingPhase * Math.PI) * 0.62) +
        launch * 0.93 +
        (swings ? maul * 1.02 : 0),
      side *
        (0.51 + reach * (0.89 - swingPhase * 2.15) + launch * 0.36 + wind * 0.49 + mend * 0.25) +
        step.y,
      step.lift * stride * 0.24 +
        (lead ? flight * 0.44 : flight * 0.16) +
        reach * 0.46 +
        launch * 0.72 +
        (lead ? rear * 0.65 : 0) +
        (swings ? maul * 0.74 : 0),
    );
    const shoulder = at(fore, side * 0.36 + rock, 0.54 + bob + reach * 0.22 + launch * 0.24);
    g.moveTo(...shoulder)
      .lineTo(...foot)
      .stroke({
        color: side * c < 0 ? 0x48405f : 0x78678e,
        width: r * (swings ? 0.36 + maul * 0.17 : 0.36),
        cap: 'round',
      });
    g.ellipse(...foot, r * (0.22 + reach * 0.08 + (swings ? maul * 0.09 : 0)), r * 0.15)
      .fill({ color: 0xa799bb })
      .stroke({ color: outline, width: Math.max(1, r * 0.05) });
    if (launch > 0.06)
      g.circle(...foot, r * (0.14 + launch * 0.13)).fill({ color: 0xb7ea8d, alpha: launch * 0.6 });
  };
  const far = c >= 0 ? -1 : 1;
  leg(-0.65, far);
  leg(0.55, far);
  leg(-0.65, -far);
  leg(0.55, -far);
  const head = () => {
    const rise = bob + rock * 0.45 + swipe * 0.11 - plant * 0.17 - mend * 0.57 - landing * 0.31;
    for (const side of [far, -far]) {
      body(0.79, side * 0.32, 1.13 + rise, 0.19, 0.19, 0x746484);
      body(0.8, side * 0.33, 1.14 + rise, 0.09, 0.09, 0xaca0be);
    }
    body(0.91 + swipe * 0.09, 0, 0.84 + rise, 0.42, 0.36, 0x9a8bad);
    // Only show the features on the side of the head that the camera can see.
    const front = Math.max(0, s);
    const profile = Math.abs(c);
    if (front + profile > 0.32) {
      if (rear > 0.12) body(1.19, 0, 0.48 + rise, 0.23, 0.1 + rear * 0.08, 0x35283c);
      body(1.19, 0, 0.67 + rise, 0.18 + front * 0.13, 0.15, 0xd3c5df);
      g.circle(...at(1.35, 0, 0.7 + rise), r * 0.085).fill({ color: 0x231b31 });
      g.circle(...at(1.02, -far * 0.23, 0.91 + rise), r * 0.059).fill({ color: 0xffe6a3 });
      if (front > 0.74)
        g.circle(...at(1.02, far * 0.23, 0.91 + rise), r * 0.059).fill({ color: 0xffe6a3 });
    }
  };
  if (s < -0.45) head();
  body(-0.53, -rock, 0.6 + bob - rock, 0.63, 0.49, 0x514965);
  body(0.09, rock * 0.4, 0.76 + bob, 0.77, 0.58, 0x79698c);
  body(0.42 + maulDrive * 0.48, rock, 0.82 + bob + rock + tuck, 0.62 + maul * 0.14, 0.48, 0x9282a8);
  if (s >= -0.45) head();
  if (cast > 0.06) leg(0.55, far);
  if (Math.max(swipe, maul) > 0.03) {
    leg(0.55, maul > 0 ? 1 : -far);
    // A short set of near-body claw ribbons follows the paw across the chest.
    for (let i = 0; special?.sweepProgress === undefined && i < 3; i++) {
      const reach = 1.3 + i * 0.13 + maul * 0.93;
      const y = maul > 0 ? 0.52 - sweep * 0.64 : -far * (0.86 - swingPhase * 1.68);
      g.moveTo(...at(reach - 0.12, y + far * 0.69, 0.83 - i * 0.08))
        .quadraticCurveTo(
          ...at(reach + 0.28, y + far * 0.31, 0.67 - i * 0.08),
          ...at(reach, y, 0.49 - i * 0.08),
        )
        .stroke({
          color: 0xe7d4ff,
          alpha: Math.max(swipe, maul) * (0.92 - i * 0.16),
          width: r * 0.075,
          cap: 'round',
        });
    }
  }

  if (Math.max(plant, mend, wind) > 0.12) {
    const [px, py] = at(plant ? 1.24 : 0.8, 0, wind ? 1.48 : 0.26);
    for (let i = 0; i < 3; i++) {
      const theta = (i - 1) * 0.74 + time * (wind ? 8 : 0);
      const x = px + Math.cos(theta) * r * (1 - power * 0.55);
      const y = py - r * (0.19 + i * 0.18) + Math.sin(theta) * r * 0.3;
      g.ellipse(x, y, Math.max(2, r * 0.2), Math.max(1.3, r * 0.105)).fill({
        color: mend ? 0xffdbb0 : wind ? 0xd4e4c5 : 0xbadc87,
        alpha: power * 0.95,
      });
    }
  }

  const [mx, my] = at(-0.27, 0, 1.0 + bob);
  g.moveTo(mx + Math.cos(0.45) * r * 0.28, my + Math.sin(0.45) * r * 0.28)
    .arc(mx, my, r * 0.28, 0.45, Math.PI * 1.65)
    .stroke({ color: 0xffdda0, width: Math.max(1.6, r * 0.1), cap: 'round' });
}
