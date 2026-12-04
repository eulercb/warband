import type { Graphics } from 'pixi.js';
import type { PlayerView, Telegraph, Vec2 } from '../../engine/core/types';
import { sub } from '../../engine/core/torus';
import { projectedRayContact } from '../../engine/combat/projectedGuard';
import type { Camera } from './camera';

const FULL_TURN = 2 * Math.PI;
const relativeAngle = (angle: number, center: number) =>
  Math.atan2(Math.sin(angle - center), Math.cos(angle - center));

/** Shade only the part of this attack that lies past the finite shield face. */
export function drawProjectedCover(
  g: Graphics,
  telegraph: Telegraph,
  players: readonly PlayerView[],
  bossId: number,
  camera: Camera,
): void {
  const { coverShape, origin } = telegraph;
  if (!coverShape) return;
  const screen = camera.worldToScreen(origin);
  const toScreen = ({ x, y }: Vec2) => [screen.x + x * camera.scale, screen.y + y * camera.scale];
  const draw = (points: Vec2[]) => {
    g.poly(points.flatMap(toScreen))
      .fill({ color: 0x12374b, alpha: 0.85 })
      .stroke({ color: 0x7eeeff, width: 1.5, alpha: 0.88 });
  };

  for (const defender of players) {
    if (defender.state !== 'alive' || defender.hp <= 0) continue;
    const shape = defender.buffs
      .filter((b) => b.projectedGuard && b.mult > 0 && b.remaining > 0)
      .sort((a, b) => a.remaining - b.remaining)[0]?.projectedGuard;
    if (!shape) continue;
    if (coverShape === 'beam') {
      const victim = players.find((p) => p.id === telegraph.targetId);
      if (!victim?.waveCover?.includes(bossId)) continue;
      const step = sub(telegraph.target, origin);
      const length = Math.hypot(step.x, step.y);
      const t = projectedRayContact(defender, shape, origin, step);
      if (t === undefined || length === 0) continue;
      const halfWidth = telegraph.width / 2;
      const x = (-step.y * halfWidth) / length;
      const y = (step.x * halfWidth) / length;
      draw([
        { x: step.x * t + x, y: step.y * t + y },
        { x: step.x + x, y: step.y + y },
        { x: step.x - x, y: step.y - y },
        { x: step.x * t - x, y: step.y * t - y },
      ]);
      break;
    }

    const range = coverShape === 'cone' ? telegraph.range : telegraph.radius;
    const aimLength = Math.hypot(defender.aim.x, defender.aim.y);
    if (range <= 0 || aimLength === 0) continue;
    const nx = defender.aim.x / aimLength;
    const ny = defender.aim.y / aimLength;
    const pos = sub(defender.pos, origin);
    const face = { x: pos.x + nx * shape.reach, y: pos.y + ny * shape.reach };
    const depth = face.x * nx + face.y * ny;
    if (depth >= 0 || -depth >= range) continue;

    // Intersect the available face with the radius first, including grazing coverage.
    const centerSide = -face.x * ny + face.y * nx;
    const limit = Math.sqrt(range * range - depth * depth);
    const lo = Math.max(centerSide - shape.halfWidth, -limit);
    const hi = Math.min(centerSide + shape.halfWidth, limit);
    if (hi <= lo) continue;
    const axis = Math.atan2(-ny, -nx);
    const angleAt = (side: number) => Math.atan2(depth * ny + side * nx, depth * nx - side * ny);
    const left = relativeAngle(angleAt(hi), axis);
    const right = relativeAngle(angleAt(lo), axis);
    const half = coverShape === 'cone' ? telegraph.halfAngle : Math.PI;
    const cast = coverShape === 'cone' ? relativeAngle(telegraph.angle, axis) : 0;
    for (const offset of coverShape === 'cone' ? [-FULL_TURN, 0, FULL_TURN] : [0]) {
      const start = Math.max(left, cast + offset - half);
      const end = Math.min(right, cast + offset + half);
      if (end <= start) continue;
      const rim: Vec2[] = [];
      for (let i = 0; i <= 16; i++) {
        const angle = axis + start + ((end - start) * i) / 16;
        rim.push({ x: Math.cos(angle) * range, y: Math.sin(angle) * range });
      }
      const onFace = (ray: Vec2) => {
        const t = depth / (ray.x * nx + ray.y * ny);
        return { x: t * ray.x, y: t * ray.y };
      };
      draw([onFace(rim[0]), ...rim, onFace(rim[rim.length - 1])]);
    }
  }
}
