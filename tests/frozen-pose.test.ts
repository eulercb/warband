import { expect, it } from 'vitest';
import { hasBodyFrost, projectHeldPose } from '../src/render/pipeline/frozenPose';

it('holds the original animation geometry, preserving the offset as the camera moves and zooms', () => {
  const pose = {
    ground: { x: 400, y: 300 },
    position: { x: 403, y: 279 },
    scale: { x: 1.2, y: 0.8 },
    zoom: 0.5,
  };
  expect(projectHeldPose(pose, { x: 120, y: 200 }, 0.75)).toEqual({
    position: { x: 124.5, y: 168.5 },
    scale: { x: 1.7999999999999998, y: 1.2000000000000002 },
  });
});

it('uses the ice material and held pose only for live freeze status', () => {
  expect(hasBodyFrost({ kind: 'stun', mult: 0, remaining: 1, visual: 'ice' })).toBe(true);
  expect(hasBodyFrost({ kind: 'stun', mult: 0, remaining: 0, visual: 'ice' })).toBe(false);
  expect(hasBodyFrost({ kind: 'stun', mult: 0, remaining: 1 })).toBe(false);
});
