import { expect, it, vi } from 'vitest';
import type { Container, Filter } from 'pixi.js';
import { BossAffixCoat } from '../src/render/pipeline/bossAffixCoat';

const { created } = vi.hoisted(() => ({ created: [] as { destroy: () => void }[] }));
vi.mock('pixi.js', () => ({
  Filter: class {
    destroy = vi.fn();
    constructor() {
      created.push(this);
    }
  },
  UniformGroup: class {
    uniforms = { uMotion: new Float32Array(2) };
  },
  GlProgram: { from: () => ({}) },
  defaultFilterVert: '',
}));

it('tracks each rendered silhouette and preserves other body filters on expiry', () => {
  const coat = new BossAffixCoat();
  const frost = {} as Filter;
  const dragon = { filters: [frost] } as unknown as Container;
  const spider = {} as Container;
  const noStatus = { ward: 0, frenzy: 0, haste: 0, motion: { x: 0, y: 0 } };
  coat.begin();
  coat.apply(dragon, 1, { ...noStatus, ward: 1 });
  coat.apply(spider, 1, { ...noStatus, frenzy: 0.7, haste: 0.6, motion: { x: -1, y: 0 } });
  expect(dragon.filters).toEqual([frost, created[0]]);
  expect(spider.filters).toEqual([created[1]]);
  coat.end();

  coat.begin();
  dragon.filters = [created[0] as Filter, frost];
  coat.apply(dragon, 2, { ...noStatus, ward: 0.33 });
  expect(dragon.filters).toEqual([frost, created[0]]);
  coat.apply(spider, 2, noStatus);
  coat.end();
  expect(spider.filters).toEqual([]);
  expect(created[1].destroy).toHaveBeenCalledOnce();

  coat.destroy();
  expect(dragon.filters).toEqual([frost]);
  expect(created[0].destroy).toHaveBeenCalledOnce();
});

it('cleans up bodies removed or detached by a renderer switch', () => {
  const coat = new BossAffixCoat();
  const dead = { destroyed: true } as Container;
  const detached = {} as Container;
  const ward = { ward: 0.7, frenzy: 0, haste: 0, motion: { x: 0, y: 0 } };
  coat.apply(dead, 1, ward);
  coat.apply(detached, 1, ward);
  detached.filters = null;
  coat.destroy();
  expect(dead.filters).toHaveLength(1);
  expect(detached.filters).toEqual([]);
});
