import { Graphics, Texture } from 'pixi.js';
import { expect, it } from 'vitest';
import type { ZoneView } from '../src/engine/core/types';
import { drawAffixHazard } from '../src/render/pipeline/affixHazardVisual';

it.each(['molten', 'volatile'] as const)(
  '%s keeps the warning and active floor effect inside the same local footprint',
  (affixHazard) => {
    const at = { x: 540, y: 300 };
    const scale = 0.65;
    const zone: ZoneView = {
      id: 15,
      kind: 'voidZone',
      affixHazard,
      pos: at,
      radius: 90,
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
    const radius = zone.radius * scale;
    expect(warning.minX).toBeCloseTo(at.x - radius);
    expect(warning.maxX).toBeCloseTo(at.x + radius);
    expect(warning.minY).toBeCloseTo(at.y - radius);
    expect(warning.maxY).toBeCloseTo(at.y + radius);

    // Missing art still gives a legible footprint until the texture can load.
    g.clear();
    drawAffixHazard(g, { ...zone, armRemaining: undefined, remaining: 0.3 }, at, scale, 4, {});
    const active = g.getLocalBounds();
    expect(active.minX).toBeCloseTo(at.x - radius);
    expect(active.maxX).toBeCloseTo(at.x + radius);
    expect(active.maxY).toBeCloseTo(at.y + radius);
  },
);
