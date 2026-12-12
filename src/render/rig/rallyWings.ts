import type { Graphics } from 'pixi.js';
import type { WingProjection } from './draconicArmor';

/** The elbow leads the stroke. The long primaries trail the wrist on the return. */
export function drawRallyWings(
  g: Graphics,
  project: WingProjection,
  r: number,
  time: number,
): void {
  const beat = time * 9;
  const lift = Math.sin(beat);
  const sweep = Math.sin(beat - 0.72);
  const spread = 0.97 + 0.12 * Math.cos(beat);
  for (const side of [-1, 1]) {
    const back = project(-0.45, side * 0.31, 0.94);
    const elbow = project(-0.62, side * 1.42 * spread, 1.53 + lift * 0.36);
    const wrist = project(-1.05, side * 2.48 * spread, 1.76 + sweep * 0.73);
    for (let i = 0; i < 7; i++) {
      const reach = i / 6;
      const root = {
        x: back.x + (elbow.x - back.x) * (0.28 + reach * 0.72),
        y: back.y + (elbow.y - back.y) * (0.28 + reach * 0.72),
      };
      const tip = project(
        -2.41 - 0.73 * Math.sin(reach * Math.PI * 1.42),
        side * (0.86 + reach * 3.33) * spread,
        0.18 + reach ** 2 * 1.67 + (0.34 + reach * 0.82) * Math.sin(beat - 0.85 - reach * 0.42),
      );
      const bend = reach * 0.87;
      const mid = {
        x: elbow.x + (wrist.x - elbow.x) * bend,
        y: elbow.y + (wrist.y - elbow.y) * bend,
      };
      const width = (r * (0.56 + 0.13 * reach)) / (Math.hypot(tip.y - root.y, tip.x - root.x) || 1);
      const nx = (root.y - tip.y) * width;
      const ny = (tip.x - root.x) * width;
      const gold = i === 6 || i === 2;
      g.moveTo(root.x, root.y)
        .quadraticCurveTo(mid.x + nx, mid.y + ny, tip.x, tip.y)
        .quadraticCurveTo(mid.x - nx, mid.y - ny, root.x, root.y)
        .fill({ color: gold ? 0xffdd98 : i % 2 ? 0xe8ceff : 0xb58be6, alpha: 0.94 })
        .stroke({ color: 0x593c83, width: r * 0.098, alpha: 0.94 });
      g.moveTo(root.x, root.y)
        .quadraticCurveTo(mid.x, mid.y, tip.x, tip.y)
        .stroke({ color: gold ? 0xfff5ce : 0xf7e8ff, width: r * 0.067, alpha: 0.83 });
    }
    g.moveTo(back.x, back.y)
      .quadraticCurveTo(elbow.x, elbow.y - r * 0.58, wrist.x, wrist.y)
      .quadraticCurveTo(elbow.x, elbow.y + r * 0.53, back.x, back.y)
      .fill(0x875ab3)
      .stroke({ color: 0xffdb9e, width: 0.09 * r });
  }
}
