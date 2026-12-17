import { expect, it, vi } from 'vitest';
import type { Container } from 'pixi.js';
import { FrostCoat } from '../src/render/pipeline/frostCoat';

vi.mock('pixi.js', () => ({
  Filter: class {
    destroy() {}
  },
  GlProgram: { from: () => ({}) },
  UniformGroup: class {
    uniforms = { uCoatTime: 0 };
  },
  defaultFilterVert: '',
}));

it('removes the frost coat on thaw, preserves existing filters, and ignores removed bodies', () => {
  const coat = new FrostCoat();
  const original = {};
  const normal = { filters: [original], destroyed: false } as unknown as Container;
  const unfiltered = { destroyed: false } as Container;
  const removed = { destroyed: true } as Container;
  coat.begin(1);
  coat.apply(normal);
  coat.apply(unfiltered);
  coat.apply(removed);
  expect(normal.filters).toHaveLength(2);
  expect(unfiltered.filters).toHaveLength(1);
  coat.begin(2);
  expect(normal.filters).toEqual([original]);
  expect(unfiltered.filters).toEqual([]);
  expect(removed.filters).toHaveLength(1);
  const detached = {} as Container;
  coat.apply(detached);
  detached.filters = null;
  coat.destroy();
  expect(detached.filters).toEqual([]);
});
