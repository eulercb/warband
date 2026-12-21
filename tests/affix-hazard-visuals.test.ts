import { Graphics, Texture } from 'pixi.js';
import { expect, it } from 'vitest';
import type { ZoneView } from '../src/engine/core/types';
import {
  footprintRadius,
  moltenFootprint,
  volatileFootprint,
} from '../src/engine/world/affixFootprints';
import { drawAffixHazard } from '../src/render/pipeline/affixHazardVisual';

it.each(['molten', 'volatile'] as const)(
  '%s keeps the warning and active floor effect inside the same local footprint',
  (affixHazard) => {
    const at = { x: 540, y: 300 };
    const scale = 0.65;
    const contour = (affixHazard === 'molten' ? moltenFootprint : volatileFootprint)(90, 0, 15);
    const zone: ZoneView = {
      id: 15,
      kind: 'voidZone',
      affixHazard,
      pos: at,
      radius: footprintRadius(contour),
      contour,
      duration: 5,
      remaining: 5,
      armRemaining: 0.42,
      armTotal: 0.75,
    };
    const g = new Graphics();
    // Independent paths must not connect to an earlier drawing at the screen origin.
    g.moveTo(0, 0);
    const art = { 'molten-crust': Texture.WHITE, 'fracture-bed': Texture.WHITE };
    drawAffixHazard(g, zone, at, scale, 4, art);
    const warning = g.getLocalBounds();
    const left = at.x + Math.min(...contour.map(({ x }) => x)) * scale;
    const right = at.x + Math.max(...contour.map(({ x }) => x)) * scale;
    const bottom = at.y + Math.max(...contour.map(({ y }) => y)) * scale;
    expect(warning.minX).toBeCloseTo(left);
    expect(warning.maxX).toBeCloseTo(right);
    expect(warning.maxY).toBeCloseTo(bottom);

    // Missing art still gives a legible footprint until the texture can load.
    g.clear();
    drawAffixHazard(g, { ...zone, armRemaining: undefined, remaining: 0.3 }, at, scale, 4, {});
    const active = g.getLocalBounds();
    expect(active.minX).toBeCloseTo(left);
    expect(active.maxX).toBeCloseTo(right);
    expect(active.maxY).toBeCloseTo(bottom);
  },
);
