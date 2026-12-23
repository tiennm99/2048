import { describe, expect, it } from 'vitest';
import { isInside, SHAPES, shapePath } from './shapes.js';

/** @type {import('./shapes.js').Shape[]} */
const NAMES = ['square', 'hex', 'hex-flat', 'tri-up', 'tri-down', 'round'];

describe('shapes', () => {
  it.each([
    ['square', 1, 1],
    ['hex', 1, 1.1547],
    ['hex-flat', 1.1547, 1],
    ['tri-up', 1, 0.866],
    ['tri-down', 1, 0.866],
    ['round', 1, 1],
  ])('keeps %s inside its cell with a rim around it', (name, width, height) => {
    const box = SHAPES[/** @type {import('./shapes.js').Shape} */ (name)];
    for (const [low, size, cell] of [
      [box.left, box.width, width],
      [box.top, box.height, height],
    ]) {
      expect(low).toBeGreaterThan(-cell / 2);
      expect(low + size).toBeLessThan(cell / 2);
      expect(size).toBeGreaterThan(cell * 0.75);
    }
  });

  it.each(NAMES)('finds the centre of %s inside and a far point outside', (shape) => {
    expect(isInside({ id: 'a', x: 3, y: 2, shape }, 3, 2)).toBe(true);
    expect(isInside({ id: 'a', x: 3, y: 2, shape }, 3.7, 2)).toBe(false);
  });

  it('follows the slanted sides of a triangle and the size of a cell', () => {
    const up = { id: 'a', x: 0, y: 0, shape: /** @type {const} */ ('tri-up') };
    expect(isInside(up, 0.35, 0.35)).toBe(true);
    expect(isInside(up, 0.35, -0.35)).toBe(false);
    expect(isInside({ ...up, size: 0.5 }, 0.35, 0.35)).toBe(false);
  });

  it('draws a closed path around the centre', () => {
    const path = shapePath('hex', 2, 3, 0.5);
    expect(path).toMatch(/^M[\d. L]+Z$/);
    const ys = [...path.matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y));
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(3, 2);
  });
});
