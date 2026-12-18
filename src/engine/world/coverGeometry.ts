import { ARENA_H, ARENA_W } from '../core/constants';
import { nearestCopy, pointInSegment, sub } from '../core/torus';
import type { ObstacleView, Vec2 } from '../core/types';

type Cover = Pick<ObstacleView, 'pos' | 'radius' | 'coverArt'>;
type Masonry = NonNullable<Cover['coverArt']>;

/** Clockwise footprints shared by the masonry art and all solid-cover queries. */
export const MASONRY_BASE: Record<Masonry, readonly Vec2[]> = {
  sarcophagus: [
    { x: -0.92, y: -0.26 },
    { x: -0.58, y: -0.47 },
    { x: 0.72, y: -0.37 },
    { x: 0.93, y: -0.22 },
    { x: 0.93, y: 0.22 },
    { x: 0.72, y: 0.37 },
    { x: -0.58, y: 0.47 },
    { x: -0.92, y: 0.26 },
  ],
  basalt: [
    { x: -0.84, y: -0.3 },
    { x: -0.46, y: -0.76 },
    { x: 0.29, y: -0.65 },
    { x: 0.86, y: -0.19 },
    { x: 0.68, y: 0.63 },
    { x: -0.35, y: 0.74 },
    { x: -0.81, y: 0.38 },
  ],
  basaltSlab: [
    { x: -0.94, y: -0.09 },
    { x: -0.62, y: -0.41 },
    { x: 0.3, y: -0.46 },
    { x: 0.83, y: -0.25 },
    { x: 0.94, y: 0.17 },
    { x: 0.31, y: 0.43 },
    { x: -0.64, y: 0.34 },
  ],
  pier: [
    { x: -0.52, y: -0.79 },
    { x: 0.52, y: -0.79 },
    { x: 0.83, y: -0.51 },
    { x: 0.83, y: 0.46 },
    { x: 0.5, y: 0.81 },
    { x: -0.5, y: 0.81 },
    { x: -0.83, y: 0.46 },
    { x: -0.83, y: -0.51 },
  ],
};

const planes = (points: readonly Vec2[]) =>
  points.map((p, i) => {
    const next = points[(i + 1) % points.length];
    const dx = next.x - p.x;
    const dy = next.y - p.y;
    const length = Math.hypot(dx, dy);
    const x = dy / length;
    const y = -dx / length;
    return { x, y, edge: x * p.x + y * p.y };
  });
const MASONRY_PLANES = {
  sarcophagus: planes(MASONRY_BASE.sarcophagus),
  pier: planes(MASONRY_BASE.pier),
  basalt: planes(MASONRY_BASE.basalt),
  basaltSlab: planes(MASONRY_BASE.basaltSlab),
};

/** Signed distance to the nearest exit plane. Negative while inside. */
export function coverClearance(cover: Cover, pos: Vec2): number {
  const local = sub(pos, cover.pos);
  if (!cover.coverArt) return Math.hypot(local.x, local.y) - cover.radius;
  return Math.max(
    ...MASONRY_PLANES[cover.coverArt].map(
      ({ x, y, edge }) => local.x * x + local.y * y - edge * cover.radius,
    ),
  );
}

/** Move a circular actor out of the padded masonry footprint. */
export function ejectMasonry(cover: Cover, body: { pos: Vec2; radius: number }): void {
  const local = sub(body.pos, cover.pos);
  let clearance = -Infinity;
  let normal = { x: 0, y: 0 };
  for (const plane of MASONRY_PLANES[cover.coverArt!]) {
    const distance = local.x * plane.x + local.y * plane.y - plane.edge * cover.radius;
    if (distance <= clearance) continue;
    clearance = distance;
    normal = plane;
  }
  if (clearance >= body.radius) return;
  body.pos.x += normal.x * (body.radius - clearance);
  body.pos.y += normal.y * (body.radius - clearance);
}

/** Clip a segment to a solid footprint padded by the moving body's radius. */
export function masonryEntry(
  cover: Cover,
  from: Vec2,
  to: Vec2,
  margin = 0,
  allowExit = false,
): number | null {
  const center = nearestCopy(cover.pos, from);
  const step = { x: to.x - from.x, y: to.y - from.y };
  // Ordinary motion only needs the nearest image. A long beam can also cross the next tile.
  const imagesX =
    Math.abs(step.x) > ARENA_W / 2 - cover.radius - margin ? [-ARENA_W, 0, ARENA_W] : [0];
  const imagesY =
    Math.abs(step.y) > ARENA_H / 2 - cover.radius - margin ? [-ARENA_H, 0, ARENA_H] : [0];
  let first = Infinity;
  for (const dx of imagesX) {
    for (const dy of imagesY) {
      const local = { x: from.x - center.x - dx, y: from.y - center.y - dy };
      let entry = -Infinity;
      let exit = 1;
      for (const plane of MASONRY_PLANES[cover.coverArt!]) {
        const start = local.x * plane.x + local.y * plane.y - plane.edge * cover.radius - margin;
        const rate = step.x * plane.x + step.y * plane.y;
        if (rate < 0) entry = Math.max(entry, -start / rate);
        else if (rate > 0) exit = Math.min(exit, -start / rate);
        else if (start > 0) exit = -1;
      }
      if (exit < 0 || entry > exit || (allowExit && entry < 0)) continue;
      first = Math.min(first, Math.max(0, entry));
    }
  }
  return first === Infinity ? null : first;
}

/** Preserve the rounded line probe for ordinary rocks and temporary bulwarks. */
export function segmentHitsCover(cover: Cover, from: Vec2, to: Vec2, margin = 0): boolean {
  return cover.coverArt
    ? masonryEntry(cover, from, nearestCopy(to, from), margin) !== null
    : pointInSegment(cover.pos, from, to, cover.radius, margin);
}

/** Add shaped cover to a caller's existing circle sweep without changing that sweep. */
export function coverEntry(
  cover: Cover,
  from: Vec2,
  to: Vec2,
  margin: number,
  circle: () => number | null,
  allowExit = false,
): number | null {
  return cover.coverArt ? masonryEntry(cover, from, to, margin, allowExit) : circle();
}

export function ejectCover(
  cover: Cover,
  body: { pos: Vec2; radius: number },
  circle: () => void,
): void {
  if (cover.coverArt) ejectMasonry(cover, body);
  else circle();
}
