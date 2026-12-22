import { Matrix, type Graphics, type Texture } from 'pixi.js';
import type { HoardFrontView, TerrainView, Vec2 } from '../../engine/core/types';

type Flow = NonNullable<TerrainView['dragonFlow']>;

export function drawHoardLava(
  g: Graphics,
  flow: Flow,
  contour: Vec2[],
  at: Vec2,
  scale: number,
  time: number,
  crust?: Texture,
  heat?: Texture,
  warning = 0,
) {
  const cool = flow.cooling ?? 0;
  const fade = (1 - cool) * (1 - cool);
  const hot = 1 - cool;
  const points = contour.map(({ x, y }) => ({ x: at.x + x * scale, y: at.y + y * scale }));
  const intensity = warning ? 0.26 + warning * 0.28 : 0.88;
  g.poly(points).fill({ color: 0x3e2528, alpha: intensity * fade });
  const dx = Math.cos(flow.angle);
  const dy = Math.sin(flow.angle);
  if (crust) {
    const bed = new Matrix();
    bed.scale(1.65, 1.4).rotate(flow.angle).translate(-0.3, -0.16);
    g.poly(points).fill({
      texture: crust,
      matrix: bed,
      color: hot > 0.55 ? 0xd88e6a : 0x846064,
      alpha: intensity * fade,
    });
  }
  if (heat) {
    // Composite advancing patches of hot material over dark crust. Each patch
    // fades completely before recycling, including during a long-lived river.
    const spans = Math.min(22, Math.ceil(flow.length / 32) + 4);
    for (let i = 0; i < spans; i++) {
      const phase = (time * (0.37 + (i % 4) * 0.022) + i * 0.618) % 1;
      const along = (0.08 + phase * 0.86) * flow.length;
      const side = Math.sin(i * 3.973) * 27;
      const x = at.x + (dx * along - dy * side) * scale;
      const y = at.y + (dy * along + dx * side) * scale;
      const width = Math.min(flow.length * 0.25, 45 + (i % 4) * 13) * scale;
      const height = width * 0.54;
      g.rect(x - width / 2, y - height / 2, width, height).fill({
        texture: heat,
        color: 0xff7a34,
        alpha: Math.sin(phase * Math.PI) ** 2 * intensity * fade * hot,
      });
    }
  }
  // Rising cinders read as activity rather than a moving outline.
  for (let i = 0; i < 18; i++) {
    const phase = (time * 0.72 + i * 0.618) % 1;
    const along = ((i * 0.381) % 1) * flow.length;
    const side = Math.sin(i * 2.4) * Math.min(30, flow.length * 0.3);
    const x = at.x + (dx * (along + phase * 10) - dy * side) * scale;
    const y = at.y + (dy * along + dx * side - phase * (warning ? 15 : 28)) * scale;
    g.ellipse(x, y, (1 + (i % 3) * 0.48) * scale, (1 + phase) * scale).fill({
      color: warning ? 0xffce91 : 0xffae58,
      alpha: Math.sin(phase * Math.PI) ** 2 * fade * intensity,
    });
  }
}

export function drawHoardFront(
  g: Graphics,
  front: HoardFrontView,
  at: Vec2,
  scale: number,
  time: number,
  crust?: Texture,
  heat?: Texture,
) {
  if (front.phase !== 'warning') return;
  drawHoardLava(g, front, front.contour, at, scale, time, crust, heat, 0.05 + front.age / 3);
}
