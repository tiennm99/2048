import { describe, expect, it } from 'vitest';
import { tapToTen, tapWithBombs } from './taps.js';

/** @typedef {import('../contract.js').Mode} Mode */

/**
 * Makes a game from its rows, 0 for a bomb.
 * @param {Mode} mode Mode.
 * @param {number[][]} rows Five rows.
 * @param {number} [rng] State of the generator.
 * @returns {any} The state.
 */
function withRows(mode, rows, rng = 1) {
  const tiles = rows.flatMap((row, y) => row.map((value, x) => ({ key: 5 * y + x + 1, cell: `${x},${y}`, value })));
  return { ...mode.newGame(1), rng, nextId: 26, tiles };
}

/** @type {(mode: Mode, state: any, cell: string) => any} */
const tap = (mode, state, cell) => mode.play(state, { type: 'cells', cells: [cell] })?.state;
const valueAt = (/** @type {any} */ state, /** @type {string} */ cell) =>
  state.tiles.find((/** @type {any} */ tile) => tile.cell === cell).value;

/** No two neighbours are equal. */
const STUCK = [
  [5, 6, 5, 6, 5],
  [6, 5, 6, 5, 6],
  [5, 6, 5, 6, 5],
  [6, 5, 6, 5, 6],
  [5, 6, 5, 6, 5],
];
/** @type {(changes: Record<string, number>) => number[][]} The stuck board with some other values. */
const changed = (changes) => STUCK.map((row, y) => row.map((value, x) => changes[`${x},${y}`] ?? value));

describe('tap-to-ten', () => {
  it('makes one tile of a whole group, whatever its size', () => {
    const state = withRows(tapToTen, changed({ '1,4': 2, '2,4': 2, '3,4': 2 }));
    const next = tap(tapToTen, state, '2,4');
    expect(next.score).toBe(6);
    expect([valueAt(next, '2,4'), valueAt(next, '1,4'), valueAt(next, '3,4')]).toEqual([3, 5, 5]);
    expect(next.tiles).toHaveLength(25);
    expect(next.nextId).toBe(28);
  });

  it('refuses a tile without an equal neighbour', () => {
    const state = withRows(tapToTen, changed({ '0,0': 2, '1,0': 2, '1,1': 9 }));
    expect(tap(tapToTen, state, '4,4')).toBeUndefined();
    expect(tapToTen.actions(state)).toHaveLength(2);
  });

  it('is won by a 10 and lost without equal neighbours', () => {
    const next = tap(tapToTen, withRows(tapToTen, changed({ '0,4': 9, '1,4': 9, '4,0': 4, '4,1': 4 })), '0,4');
    expect(next).toMatchObject({ won: true, over: false });
    expect(tapToTen.isState({ ...withRows(tapToTen, STUCK), over: true })).toBe(true);
    expect(tapToTen.isState({ ...withRows(tapToTen, STUCK), over: false })).toBe(false);
  });
});

describe('tap-with-bombs', () => {
  it('clears the nine cells around a bomb without points', () => {
    const next = tap(tapWithBombs, withRows(tapWithBombs, changed({ '2,2': 0 })), '2,2');
    expect(next).toMatchObject({ score: 0, nextId: 35 });
  });

  it('clears fewer cells in a corner, another bomb included', () => {
    const next = tap(tapWithBombs, withRows(tapWithBombs, changed({ '0,0': 0, '1,1': 0 })), '0,0');
    expect(next).toMatchObject({ score: 0, nextId: 30 });
  });

  it('never has more than two bombs, and only some of the new tiles are bombs', () => {
    let bombs = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      const { tiles } = /** @type {any} */ (tapWithBombs.newGame(seed * 7919));
      const count = tiles.filter((/** @type {any} */ { value }) => value === 0).length;
      expect(count).toBeLessThanOrEqual(2);
      bombs += count;
    }
    expect(bombs / 400).toBeGreaterThan(0.5);
    expect(bombs / 400).toBeLessThan(0.9);
    expect(tapWithBombs.rules.join(' ')).toContain('kể cả khối đầu ván');
  });

  it('goes on while a bomb is left, and bombs form no group', () => {
    const state = withRows(tapWithBombs, changed({ '1,1': 0, '1,2': 0 }));
    expect(tapWithBombs.isState(state)).toBe(true);
    expect(tapWithBombs.actions(state)).toHaveLength(2);
    expect(tap(tapWithBombs, state, '1,1').score).toBe(0);
  });
});
