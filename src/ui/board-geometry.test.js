import { describe, expect, it } from 'vitest';
import { areClose, cellAt, cellsAlong, cellTowards, columnsOf, padPlace, swipeDirection } from './board-geometry.js';

/** @typedef {import('../modes/contract.js').ViewCell} ViewCell */

/** @type {ViewCell[]} Three rows of three. */
const GRID = Array.from({ length: 9 }, (_, index) => ({
  id: `${index % 3},${Math.floor(index / 3)}`,
  x: (index % 3) + 0.5,
  y: Math.floor(index / 3) + 0.5,
}));
const HEX = [0, 1, 2, 3, 4, 5].map((index) => ({
  id: String(index),
  angle: index * 60,
  label: '',
  keys: [],
}));
const [first, , , , middle] = GRID;

describe('cells under a pointer', () => {
  it('takes the cell the point is in, and the nearest one just beside the board', () => {
    expect(cellAt(GRID, 1.02, 0.02)?.id).toBe('1,0');
    expect(cellAt(GRID, -0.15, 0.5)?.id).toBe('0,0');
    expect(cellAt(GRID, -0.8, 0.5)).toBe(null);
  });

  it('never takes a blocked cell', () => {
    const cells = GRID.map((cell) => (cell.id === '1,1' ? { ...cell, kind: /** @type {const} */ ('blocked') } : cell));
    expect(cellAt(cells, 1.5, 1.5)).toBe(null);
  });

  it('lists the cells a fast pointer passes, without those whose corner it cuts', () => {
    const from = { x: 0.5, y: 0.5 };
    expect(cellsAlong(GRID, from, { x: 2.5, y: 0.5 }).map(({ id }) => id)).toEqual(['0,0', '1,0', '2,0']);
    expect(cellsAlong(GRID, from, { x: 2.5, y: 2.5 }).map(({ id }) => id)).toEqual(['0,0', '1,1', '2,2']);
  });

  it('counts corners as close, and nothing further', () => {
    expect(areClose(first, middle)).toBe(true);
    expect(areClose(first, GRID[2])).toBe(false);
    expect(areClose(first, undefined)).toBe(false);
  });
});

describe('arrow keys on cells', () => {
  it('goes to the neighbour and stops at the edge', () => {
    expect(cellTowards(GRID, middle, 0, 1).id).toBe('1,2');
    expect(cellTowards(GRID, first, -1, 0)).toBe(first);
  });

  it('skips blocked cells and finds a way between rows of hexagons', () => {
    const row = GRID.slice(0, 3).map((cell, index) => (index === 1 ? { ...cell, kind: /** @type {const} */ ('blocked') } : cell));
    expect(cellTowards(row, row[0], 1, 0).id).toBe('2,0');
    /** @type {ViewCell[]} */
    const hexes = [{ id: 'low', x: 1, y: 1.4 }, { id: 'high', x: 0.5, y: 0.55 }];
    expect(cellTowards(hexes, hexes[0], 0, -1).id).toBe('high');
  });
});

describe('columns', () => {
  it('lists them from the left with their cells from the top', () => {
    const columns = columnsOf([...GRID].reverse());
    expect(columns.map(({ x }) => x)).toEqual([0.5, 1.5, 2.5]);
    expect(columns[2].cells.map(({ id }) => id)).toEqual(['2,0', '2,1', '2,2']);
  });
});

describe('swipes', () => {
  it('means the nearest of six directions', () => {
    expect(swipeDirection(HEX, 100, 5)?.id).toBe('0');
    expect(swipeDirection(HEX, 40, 80)?.id).toBe('1');
    expect(swipeDirection(HEX, 100, -60)?.id).toBe('5');
    expect(swipeDirection(HEX, -100, -1)?.id).toBe('3');
  });

  it('ignores directions without an angle and swipes far from every direction', () => {
    expect(swipeDirection([{ id: 'in', label: '', angle: null, keys: [] }], 10, 0)).toBe(null);
    expect(swipeDirection([HEX[0], HEX[3]], 3, 100)).toBe(null);
  });
});

describe('direction buttons', () => {
  it('stand on the edge of a square or in a circle, where their direction points', () => {
    expect(padPlace(180).x).toBeCloseTo(-1);
    expect(padPlace(45).x).toBeCloseTo(1);
    expect(padPlace(45).y).toBeCloseTo(1);
    expect(padPlace(300).y).toBeCloseTo(-1);
    expect(padPlace(300).x).toBeCloseTo(0.577, 2);
    expect(padPlace(300, true).y).toBeCloseTo(-0.866, 2);
  });
});
