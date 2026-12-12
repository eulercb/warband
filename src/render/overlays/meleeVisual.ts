import { WHIRLING_BLADES_SECONDS } from '../../engine/content/daggerRules';
import type { Graphics } from 'pixi.js';
import type { BladeAreaStyle, SkillArea, Vec2 } from '../../engine/core/types';

type MeleeStyle = BladeAreaStyle | 'moonClaw';

export function isBladeArea(style: SkillArea['style']): style is BladeAreaStyle {
  return (
    style === 'cleave' ||
    style === 'holyStrike' ||
    style === 'daggerSlash' ||
    style === 'monkPalm' ||
    style === 'axeSwing' ||
    style === 'bardFlourish' ||
    style === 'bardSweepingFlourish' ||
    style === 'lifeReproach' ||
    style === 'lifeReproving' ||
    style === 'championEarth' ||
    style === 'turningEarth' ||
    style === 'championRiposte' ||
    style === 'battleTrip' ||
    style === 'exploitFooting' ||
    isHeavyStrike(style) ||
    style === 'savageBite'
  );
}

export function isHeavyStrike(
  style: SkillArea['style'],
): style is
  | 'divineSmite'
  | 'magneticOath'
  | 'wrathfulSmite'
  | 'exilingJudgment'
  | 'knightBash'
  | 'thunderclap' {
  return (
    style === 'divineSmite' ||
    style === 'magneticOath' ||
    style === 'wrathfulSmite' ||
    style === 'exilingJudgment' ||
    style === 'knightBash' ||
    style === 'thunderclap'
  );
}

export function bladeSweepSeconds(style: BladeAreaStyle, halfAngle: number): number {
  if (halfAngle >= Math.PI) return style === 'daggerSlash' ? WHIRLING_BLADES_SECONDS : 0.32;
  if (style === 'daggerSlash') return 0.21;
  if (style === 'monkPalm' || style === 'savageBite') return 0.11;
  if (style === 'lifeReproach' || style === 'lifeReproving') return 0.19;
  if (style === 'axeSwing') return 0.18;
  return style === 'holyStrike' ? 0.16 : 0.18;
}

const MATERIAL = {
  cleave: { body: 0x7aabdb, light: 0xebf7ff, ribbons: [0.71] },
  holyStrike: { body: 0xdf963f, light: 0xffefad, ribbons: [0.42, 0.76] },
  daggerSlash: { body: 0x764e9a, light: 0xe9bdff, ribbons: [0.72, 0.87] },
  monkPalm: { body: 0x79b9a8, light: 0xbdf6de, ribbons: [0.76, 0.9] },
  axeSwing: { body: 0xbb6d46, light: 0xffd8ac, ribbons: [0.55, 0.77] },
  bardSweepingFlourish: { body: 0xc17036, light: 0xffe8a9, ribbons: [0.54, 0.73, 0.94] },
  bardFlourish: { body: 0x906640, light: 0xffe2ae, ribbons: [0.67, 0.87] },
  savageBite: { body: 0x6e9367, light: 0xffecc6, ribbons: [] },
  lifeReproach: { body: 0xd17f42, light: 0xfff0c4, ribbons: [0.68, 0.85] },
  lifeReproving: { body: 0xef984b, light: 0xfff7d6, ribbons: [0.55, 0.81, 0.95] },
  divineSmite: { body: 0xefbf62, light: 0xfff1cf, ribbons: [0.76] },
  magneticOath: { body: 0xefbf62, light: 0xfff1cf, ribbons: [0.76] },
  wrathfulSmite: { body: 0xee722d, light: 0xffcc71, ribbons: [0.82] },
  exilingJudgment: { body: 0xee722d, light: 0xffcc71, ribbons: [0.82] },
  knightBash: { body: 0x86b3d1, light: 0xe4f6ff, ribbons: [] },
  thunderclap: { body: 0x78aecf, light: 0xceeeff, ribbons: [] },
  championEarth: { body: 0xa27448, light: 0xffebc7, ribbons: [] },
  turningEarth: { body: 0xa27448, light: 0xffebc7, ribbons: [] },
  championRiposte: { body: 0x84aec9, light: 0xe5faff, ribbons: [0.72] },
  battleTrip: { body: 0x999c84, light: 0xf0d6af, ribbons: [0.76] },
  exploitFooting: { body: 0xc79a68, light: 0xf9e0ac, ribbons: [0.88] },
  moonClaw: { body: 0xa985d7, light: 0xf0d7ff, ribbons: [0.57, 0.72, 0.85] },
};

export function drawMeleeReach(
  g: Graphics,
  origin: Vec2,
  r: number,
  area: SkillArea & { style: MeleeStyle },
  age: number,
  life: number,
): void {
  const { style, halfAngle } = area;
  const material = MATERIAL[style];
  const fullCircle = halfAngle >= Math.PI;
  const start = fullCircle ? area.angle : area.angle - halfAngle;
  const span = 2 * halfAngle;
  const end = start + span;
  const fade = Math.pow(Math.max(0, 1 - age / life), 1.2);
  const sweepTime =
    area.daggerDuration ?? (style === 'moonClaw' ? 0.19 : bladeSweepSeconds(style, halfAngle));
  const sweep = Math.min(1, age / sweepTime);

  const at = (angle: number, radius: number): [number, number] => [
    origin.x + Math.cos(angle) * radius,
    origin.y + Math.sin(angle) * radius,
  ];
  // The whole reach lights on contact. No radial edges or permanent stroke.
  const pairedTurn = (style === 'daggerSlash' || style === 'monkPalm') && fullCircle;
  for (const [size, alpha] of pairedTurn
    ? []
    : [
        [1, 0.065],
        [0.94, 0.04],
        [0.84, 0.035],
      ]) {
    g.moveTo(origin.x, origin.y)
      .arc(origin.x, origin.y, r * size, start, end)
      .closePath()
      .fill({ color: material.body, alpha: fade * alpha });
  }

  if (style === 'savageBite') {
    // Two jaws close inward from the edges of the actual cone.
    for (const side of [-1, 1]) {
      const jaw = area.angle + side * halfAngle * (1 - sweep * 0.8);
      for (const [radius, size] of [
        [0.91, 0.2],
        [0.69, 0.15],
        [0.46, 0.1],
      ]) {
        g.moveTo(...at(jaw + side * 0.1, r * (radius - size / 2)))
          .quadraticCurveTo(
            ...at(jaw - side * 0.24, r * radius),
            ...at(jaw - side * 0.28, r * (radius + size / 2)),
          )
          .quadraticCurveTo(
            ...at(jaw - side * 0.02, r * (radius + size / 2)),
            ...at(jaw + side * 0.1, r * radius),
          )
          .closePath()
          .fill({ color: material.light, alpha: fade * 0.9 });
      }
    }
  }
  material.ribbons.forEach((lower, index) => {
    if (
      (style === 'daggerSlash' || style === 'monkPalm') &&
      !fullCircle &&
      area.daggerHand !== undefined &&
      index !== area.daggerHand
    )
      return;
    const tip = start + span * sweep;
    const offset = index * Math.PI;
    const trailTo = pairedTurn
      ? tip + offset + 0.15
      : Math.min(end, tip + span * (0.16 - index * 0.035));
    const trailFrom = pairedTurn
      ? tip + offset - 0.78
      : Math.max(start, trailTo - span * (fullCircle ? 0.23 : 0.48));
    const upper = index === material.ribbons.length - 1 ? 1 : lower + 0.13;
    const inner = r * lower;
    const outer = r * upper;
    const middle = (trailFrom + trailTo) * 0.5;
    const crest = (trailTo - trailFrom) * 0.17;
    // Pinch both ends into the band so the edge reads as a moving blade or claw.
    g.moveTo(...at(trailFrom, (inner + outer) * 0.5))
      .quadraticCurveTo(...at(trailFrom, outer), ...at(middle - crest, outer))
      .arc(origin.x, origin.y, outer, middle - crest, middle + crest)
      .quadraticCurveTo(...at(trailTo, outer), ...at(trailTo, (inner + outer) * 0.5))
      .quadraticCurveTo(...at(middle, inner * 0.94), ...at(trailFrom, (inner + outer) * 0.5))
      .closePath()
      .fill({ color: material.light, alpha: fade * (style === 'moonClaw' ? 0.53 : 0.84) });
  });
}
