import { describe, expect, it } from 'vitest';
import { pathDoubling, pathEqual } from './paths.js';

/** @typedef {import('../contract.js').Mode} Mode */

/**
 * Makes a full board from its first row; below it no two neighbours are equal.
 * @param {Mode} mode Mode.
 * @param {number[]} top Values of the top row; the last one fills the rest of it.
 * @param {number[]} filler Four values for the other rows.
 * @returns {any} The state.
 */
function withTop(mode, top, filler) {
  const state = /** @type {any} */ (mode.newGame(1));
  const tiles = state.tiles.map((/** @type {any} */ tile) => {
    const [x, y] = tile.cell.split(',').map(Number);
    return { ...tile, value: y === 0 ? (top[x] ?? top[top.length - 1]) : filler[(x % 2) + 2 * (y % 2)] };
  });
  return { ...state, tiles };
}

/** @type {(...xs: number[]) => import('../contract.js').Action} Path along the top row. */
const along = (...xs) => ({ type: 'cells', cells: xs.map((x) => `${x},0`) });
const valueAt = (/** @type {any} */ state, /** @type {string} */ cell) =>
  state.tiles.find((/** @type {any} */ tile) => tile.cell === cell)?.value;
const FAR = [128, 256, 512, 64];

describe('path-doubling', () => {
  it('rounds the sum up to a power of two and scores the sum', () => {
    const doubled = /** @type {any} */ (pathDoubling.play(withTop(pathDoubling, [2, 2, 4, 8, 32], FAR), along(0, 1, 2, 3)));
    expect(doubled.state.score).toBe(16);
    expect(valueAt(doubled.state, '3,0')).toBe(16);
    const equal = /** @type {any} */ (pathDoubling.play(withTop(pathDoubling, [2, 2, 2, 32, 4], FAR), along(0, 1, 2)));
    expect(equal.state.score).toBe(6);
    expect(valueAt(equal.state, '2,0')).toBe(8);
  });

  it('refuses paths that do not follow the rules', () => {
    const state = withTop(pathDoubling, [2, 4, 4, 2, 2], FAR);
    expect(pathDoubling.play(state, along(0, 1))).toBeNull();
    expect(pathDoubling.play(state, along(1, 2, 3))).toBeNull();
    expect(pathDoubling.play(state, along(3, 4, 3))).toBeNull();
    expect(pathDoubling.play(state, along(3, 4, 2))).toBeNull();
    expect(pathDoubling.play(state, along(4))).toBeNull();
    expect(pathDoubling.play(state, along(3, 4))).not.toBeNull();
    expect(pathDoubling.play(state, along(4, 3, 2, 1))).not.toBeNull();
  });

  it('goes over corners', () => {
    const state = withTop(pathDoubling, [2, 512, 32], FAR);
    expect(pathDoubling.play(state, { type: 'cells', cells: ['1,0', '0,1'] })).not.toBeNull();
  });

  it('draws new tiles from a range that follows the largest one', () => {
    const shown = (/** @type {number} */ largest) => pathDoubling.view(withTop(pathDoubling, [largest], [2, 4, 8, 16])).stats?.[0].value;
    for (let exponent = 6; exponent < 30; exponent += 1) {
      let [from, to] = [1, 4];
      if (exponent >= 9) [from, to] = [Math.floor((exponent - 9) / 2 + 1), Math.min(7, exponent - 4)];
      if (exponent >= 13) [from, to] = [Math.floor((exponent - 10) / 2 + 1), Math.min(8, exponent - 6)];
      if (exponent >= 16) [from, to] = [exponent - 12, exponent - 7];
      expect(shown(2 ** exponent)).toBe(`${2 ** from} đến ${2 ** to}`);
    }
  });

  it('removes tiles that have become too small', () => {
    const state = withTop(pathDoubling, [1024, 1024, 2, 4, 2], [64, 128, 256, 512]);
    const { state: next } = /** @type {any} */ (pathDoubling.play(state, along(0, 1)));
    expect(next.score).toBe(2048);
    expect(next.tiles).toHaveLength(40);
    expect(Math.min(...next.tiles.map((/** @type {any} */ { value }) => value))).toBeGreaterThanOrEqual(4);
  });

  it('keeps the largest numbers exact', () => {
    const state = withTop(pathDoubling, [2 ** 52, 2 ** 52, 2 ** 45], [2 ** 41, 2 ** 42, 2 ** 43, 2 ** 44]);
    const { state: next } = /** @type {any} */ (pathDoubling.play(state, along(0, 1)));
    expect(valueAt(next, '1,0')).toBe(2 ** 52);
    expect(pathDoubling.isState(next)).toBe(true);
  });
});

describe('path-equal', () => {
  it('doubles once more when the path is twice as long', () => {
    const three = /** @type {any} */ (pathEqual.play(withTop(pathEqual, [4, 4, 4, 2], FAR), along(0, 1, 2)));
    expect([valueAt(three.state, '2,0'), three.state.score]).toEqual([8, 12]);
    const four = /** @type {any} */ (pathEqual.play(withTop(pathEqual, [4], FAR), along(0, 1, 2, 3)));
    expect([valueAt(four.state, '3,0'), four.state.score]).toEqual([16, 16]);
  });

  it('takes only equal tiles', () => {
    expect(pathEqual.play(withTop(pathEqual, [2, 2, 4, 8], FAR), along(0, 1, 2))).toBeNull();
  });

  it('is won by a 2048 and goes on', () => {
    const { state } = /** @type {any} */ (pathEqual.play(withTop(pathEqual, [1024, 1024, 2, 2], [4, 8, 16, 32]), along(0, 1)));
    expect(state).toMatchObject({ won: true, over: false });
  });

  it('is won, too, by a path that jumps over 2048', () => {
    const { state } = /** @type {any} */ (pathEqual.play(withTop(pathEqual, [1024], FAR), along(0, 1, 2, 3)));
    expect(valueAt(state, '3,0')).toBe(4096);
    expect(state.won).toBe(true);
  });

  it('lets tiles fall and fills the board from the top', () => {
    const state = withTop(pathEqual, [2, 4, 8, 16], FAR);
    const falling = valueAt(state, '0,1');
    const down = { ...state, tiles: state.tiles.map((/** @type {any} */ tile) => (['0,4', '0,5'].includes(tile.cell) ? { ...tile, value: 2 } : tile)) };
    const { state: next } = /** @type {any} */ (pathEqual.play(down, { type: 'cells', cells: ['0,5', '0,4'] }));
    expect(valueAt(next, '0,5')).toBe(4);
    expect(valueAt(next, '0,2')).toBe(falling);
    expect(valueAt(next, '0,1')).toBe(2);
    expect(next.tiles).toHaveLength(24);
  });
});
