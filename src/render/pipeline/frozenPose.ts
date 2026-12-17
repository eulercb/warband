import type { BuffView, Vec2 } from '../../engine/core/types';

export function hasBodyFrost(buff: BuffView): boolean {
  return buff.visual === 'ice' && buff.remaining > 0;
}

export interface BodyProjection {
  ground: Vec2;
  position: Vec2;
  scale: Vec2;
  zoom: number;
}

/** Move a held pose with the camera without advancing any of its joints. */
export function projectHeldPose(pose: BodyProjection, ground: Vec2, zoom: number) {
  const ratio = zoom / pose.zoom;
  return {
    position: {
      x: ground.x + (pose.position.x - pose.ground.x) * ratio,
      y: ground.y + (pose.position.y - pose.ground.y) * ratio,
    },
    scale: { x: pose.scale.x * ratio, y: pose.scale.y * ratio },
  };
}
