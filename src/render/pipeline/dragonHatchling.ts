import type { Graphics } from 'pixi.js';
import type { AddView, Vec2 } from '../../engine/core/types';
import { SWARM_EMERGENCE_TIME } from '../../engine/core/constants';

export function drawDragonHatchling(
  g: Graphics,
  add: AddView,
  at: Vec2,
  radius: number,
  time: number,
) {
  const motion = add.skeletonMotion;
  const facing = motion?.facing ?? 0;
  const phase = (motion?.distance ?? 0) * 0.27;
  const bite = Math.sin(Math.PI * Math.min(1, (motion?.swing ?? 0) / 0.27));
  const brute = add.swarmRole === 'brute';
  const emergence = 1 - (add.swarmEmergence ?? 0) / SWARM_EMERGENCE_TIME;
  const scale = radius * (brute ? 1.22 : 1) * (0.36 + emergence * 0.64);
  const dx = Math.cos(facing);
  const dy = Math.sin(facing);
  const frontColor = brute ? 0xcf8b54 : 0xe06544;
  const membrane = brute ? 0x8f593e : 0x8f403f;
  const plates = brute ? 0xe4a569 : 0xf28348;
  const p = (along: number, across: number, lift = 0) => ({
    x: at.x + (along * dx - across * dy) * scale,
    y: at.y + (along * dy + across * dx - lift) * scale,
  });
  const paint = (points: Vec2[], color: number) =>
    g
      .poly(points)
      .fill(color)
      .stroke({ color: 0x40212a, width: Math.max(0.65, scale * 0.07) });

  g.ellipse(at.x, at.y + radius * 0.26, radius * 1.35, radius * 0.53).fill({
    color: 0x160e17,
    alpha: 0.48,
  });

  const sway = Math.sin(time * 5 + add.id) * 0.22;
  paint(
    [
      p(-0.44, -0.31, 0.3),
      p(-1.26, -0.18, 0.26),
      p(-1.85, sway, 0.04),
      p(-1.23, 0.16, 0.18),
      p(-0.5, 0.34, 0.25),
    ],
    frontColor,
  );
  const wing = (side: number) => {
    const lift = 0.1 * Math.sin(time * 8 + add.id + side);
    paint(
      [
        p(0.44, 0.31 * side, 0.64),
        p(-0.25, 0.94 * side, 0.97 + lift),
        p(-0.91, 0.84 * side, 0.52),
        p(-0.54, 0.57 * side, 0.47),
        p(-0.9, 0.42 * side, 0.43),
      ],
      membrane,
    );
    const shoulder = p(0.38, 0.29 * side, 0.65);
    const joint = p(-0.25, 0.94 * side, 0.97 + lift);
    g.moveTo(shoulder.x, shoulder.y)
      .lineTo(joint.x, joint.y)
      .stroke({ color: plates, width: Math.max(1, scale * 0.11) });
  };
  const legs = (side: number) => {
    for (const front of [-1, 1]) {
      const stride = motion?.moving ? Math.sin(phase + (front * side > 0 ? 0 : Math.PI)) * 0.23 : 0;
      const hip = front * 0.48;
      paint(
        [
          p(hip - 0.21, side * 0.31, 0.47),
          p(hip + 0.19, side * 0.35, 0.5),
          p(hip + stride + 0.22, side * 0.67, 0.04),
          p(hip + stride - 0.18, side * 0.73, 0.04),
        ],
        0x8e473b,
      );
      const claw = p(hip + stride + 0.19, side * 0.66);
      g.ellipse(claw.x, claw.y, scale * 0.1, scale * 0.055).fill(0xe5c59c);
    }
  };
  const near = dx >= 0 ? 1 : -1;
  legs(-near);
  wing(-near);
  paint(
    [
      p(-0.82, -0.32, 0.34),
      p(-0.49, -0.48, 0.59),
      p(0.49, -0.37, 0.67),
      p(0.77, 0, 0.52),
      p(0.42, 0.44, 0.43),
      p(-0.42, 0.52, 0.44),
      p(-0.8, 0.29, 0.37),
    ],
    frontColor,
  );
  for (let i = 0; i < 4; i++) {
    const x = 0.48 - i * 0.3;
    paint(
      [
        p(x, -0.23, 0.66 - i * 0.05),
        p(x - 0.19, 0, 0.83 - i * 0.05),
        p(x, 0.24, 0.68 - i * 0.06),
        p(x + 0.13, 0, 0.63 - i * 0.045),
      ],
      plates,
    );
  }
  legs(near);
  wing(near);
  const head = 0.78 + bite * 0.28;
  for (const side of [-1, 1])
    paint(
      [
        p(head, -0.26 * side, 0.75),
        p(head - 0.33, -0.35 * side, 1.18),
        p(head + 0.12, -0.35 * side, 0.83),
      ],
      0xecd1a5,
    );
  paint(
    [
      p(head - 0.12, -0.37, 0.55),
      p(head + 0.19, -0.34, 0.76),
      p(head + 0.7, -0.21, 0.46),
      p(head + 0.65, 0.22, 0.41),
      p(head + 0.15, 0.34, 0.54),
      p(head - 0.18, 0.27, 0.62),
    ],
    frontColor,
  );
  const jaw = p(head + 0.56, 0, 0.37 - bite * 0.16);
  g.ellipse(jaw.x, jaw.y, scale * 0.19, scale * 0.1).fill(bite > 0.36 ? 0xffb964 : 0x7e383d);
  const eye = p(head + 0.24, near * 0.26, 0.61);
  g.ellipse(eye.x, eye.y, scale * 0.11, scale * 0.065).fill(0xffe2a0);
}
