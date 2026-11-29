import type { Graphics } from 'pixi.js';
import type { Vec2 } from '../../engine/core/types';

/** Both phases use the same roots, with the tips meeting the gameplay rim at contact. */
export function drawTentacleArms(
  g: Graphics,
  center: Vec2,
  radius: number,
  progress: number,
  grand: boolean,
  impact: boolean,
): void {
  const motion = impact ? 1 - progress : progress;
  const lift = impact ? Math.sin(progress * Math.PI) * 0.13 : Math.sin(progress * 1.57) * 0.45;
  const fade = impact ? Math.pow(motion, 0.52) : Math.min(1, progress * 3.3);
  for (let i = 0; i < (grand ? 9 : 7); i++) {
    const a = i * 2.399963;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const side = i % 2 ? -1 : 1;
    const base = radius * (0.38 + (i % 3) * 0.06);
    const curl = radius * motion * side * (impact ? 0.14 : 0.26);
    const tip = radius * (impact ? 0.62 + motion * 0.38 : 0.5 + motion * 0.2);
    const at = (u: number) => {
      const distance = base + (tip - base) * u;
      const phase = progress * (impact ? 5.8 : 3.4) - u * 5.4 + i * 0.73;
      const bend = Math.sin(phase) * curl * Math.sin(u * Math.PI);
      const ripple = Math.sin(phase - 0.8) * Math.sin(u * Math.PI) * radius * motion * 0.095;
      return {
        x: center.x + dx * distance - dy * bend,
        y: center.y + dy * distance + dx * bend - lift * radius * Math.sin(u * 1.7) + ripple,
      };
    };
    const left: number[] = [];
    const right: number[] = [];
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      const p = at(u);
      const next = at(u + 0.012);
      const length = Math.hypot(next.x - p.x, next.y - p.y) || 1;
      const width = radius * (0.031 + motion * 0.051) * (1 - u * 0.93);
      const nx = ((next.y - p.y) / length) * width;
      const ny = ((next.x - p.x) / length) * width;
      left.push(p.x - nx, p.y + ny);
      right.unshift(p.x + nx, p.y - ny);
    }
    g.poly([...left, ...right]).fill({ color: grand ? 0xcf9be0 : 0x94d7c7, alpha: fade * 0.91 });
    for (let j = 1; j <= 4; j++) {
      const p = at(j * 0.16);
      const width = Math.max(1, radius * (0.026 - j * 0.003) * (0.5 + motion * 0.5));
      g.ellipse(p.x, p.y, width, width * 0.65).fill({
        color: grand ? 0xffd8f1 : 0xc9f8e1,
        alpha: fade * 0.92,
      });
    }
  }
}
