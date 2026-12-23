import { describe, expect, it } from 'vitest';
import { swapThree, swapThreeCylinder } from './swaps.js';

/** @typedef {import('../contract.js').Mode} Mode */

/**
 * Makes a full board on which nothing matches: large numbers, all different along rows and columns, with
 * some cells replaced.
 * @param {Mode} mode Mode.
 * @param {Record<string, number>} values Values by cell.
 * @param {number} [rng] State of the generator.
 * @returns {any} The state.
 */
function board(mode, values, rng = 1) {
  const state = /** @type {any} */ (mode.newGame(1));
  const tiles = state.tiles.map((/** @type {any} */ tile) => {
    const [x, y] = tile.cell.split(',').map(Number);
    return { ...tile, value: values[tile.cell] ?? 2 ** (20 + ((x + 3 * y) % 9)) };
  });
  return { ...state, rng, tiles };
}

/**
 * Swaps two cells and tells what the first wave made.
 * @param {Mode} mode Mode.
 * @param {any} state State.
 * @param {string} from Cell.
 * @param {string} to Cell.
 * @returns {{ made: Record<string, string>, gone: number, gains: string[] } | null} Text of the tiles that grew, and
 * how many vanished.
 */
function wave(mode, state, from, to) {
  const result = mode.play(state, { type: 'cells', cells: [from, to] });
  if (!result) return null;
  const [swapped, merged] = result.frames;
  const old = new Map(swapped.tiles.map((tile) => [tile.key, tile.text]));
  return {
    made: Object.fromEntries(merged.tiles.filter(({ key, text }) => old.get(key) !== text).map(({ cell, text }) => [cell, text])),
    gone: merged.gone?.length ?? 0,
    gains: (merged.gains ?? []).map(({ text }) => text),
  };
}

const row = (/** @type {number} */ y, /** @type {Record<number, number>} */ values) =>
  Object.fromEntries(Object.entries(values).map(([x, value]) => [`${x},${y}`, value]));

describe('swap-three', () => {
  it('puts the result in the swapped cell', () => {
    const state = board(swapThree, row(4, { 0: 4, 1: 4, 2: 8, 3: 4 }));
    expect(wave(swapThree, state, '2,4', '3,4')).toEqual({ made: { '2,4': '8' }, gone: 2, gains: ['+8'] });
    expect(wave(swapThree, state, '3,4', '2,4')).toEqual({ made: { '2,4': '8' }, gone: 2, gains: ['+8'] });
  });

  it('doubles once more for each further tile', () => {
    const state = board(swapThree, { ...row(4, { 0: 2, 1: 2, 3: 2, 4: 2 }), '2,5': 2 });
    expect(wave(swapThree, state, '2,4', '2,5')).toEqual({ made: { '2,4': '16' }, gone: 4, gains: ['+16'] });
  });

  it('counts crossing runs as one match, with the result where they cross', () => {
    const state = board(swapThree, { ...row(4, { 2: 2, 3: 2 }), '4,5': 2, '4,6': 2, '5,4': 2 });
    expect(wave(swapThree, state, '4,4', '5,4')).toEqual({ made: { '4,4': '16' }, gone: 4, gains: ['+16'] });
    // The swapped cell lies at the end of the row, away from the crossing.
    const aside = board(swapThree, { ...row(4, { 1: 2, 2: 2 }), '1,5': 2, '1,6': 2, '3,3': 2 });
    expect(wave(swapThree, aside, '3,3', '3,4')).toEqual({ made: { '1,4': '16' }, gone: 4, gains: ['+16'] });
  });

  it('refuses swaps that match nothing, and cells that are no neighbours', () => {
    const state = board(swapThree, { ...row(4, { 0: 2, 1: 2, 3: 2 }), '8,4': 2 });
    expect(wave(swapThree, state, '5,5', '6,5')).toBeNull();
    expect(wave(swapThree, state, '2,4', '8,4')).toBeNull();
    expect(wave(swapThree, state, '2,4', '3,3')).toBeNull();
  });

  it('starts without a match, always with a swap', () => {
    for (const mode of [swapThree, swapThreeCylinder]) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const state = mode.newGame(seed);
        expect(mode.isState(state)).toBe(true);
        expect(mode.actions(state).length).toBeGreaterThan(0);
      }
    }
    expect(swapThree.isState(board(swapThree, row(4, { 0: 2, 1: 2, 2: 2, 5: 4, 6: 4, 8: 4 })))).toBe(false);
  });
});

describe('swap-three-cylinder', () => {
  it('matches across the joined edges', () => {
    const state = board(swapThreeCylinder, { ...row(4, { 8: 2, 0: 2 }), '1,5': 2 });
    expect(wave(swapThreeCylinder, state, '1,4', '1,5')).toEqual({ made: { '1,4': '4' }, gone: 2, gains: ['+4'] });
    expect(wave(swapThree, board(swapThree, { ...row(4, { 8: 2, 0: 2 }), '1,5': 2 }), '1,4', '1,5')).toBeNull();
  });

  it('swaps over the edge', () => {
    const cells = { ...row(4, { 1: 2, 2: 2, 8: 2 }) };
    expect(wave(swapThreeCylinder, board(swapThreeCylinder, cells), '0,4', '8,4')).toMatchObject({ made: { '0,4': '4' } });
    expect(wave(swapThree, board(swapThree, cells), '0,4', '8,4')).toBeNull();
  });

  it('counts a full ring once', () => {
    const cells = { ...row(4, { 0: 2, 1: 2, 2: 2, 3: 2, 5: 2, 6: 2, 7: 2, 8: 2 }), '4,3': 2 };
    // Eight equal tiles would match already, so this board only shows how a closed ring is counted.
    expect(wave(swapThreeCylinder, board(swapThreeCylinder, cells), '4,3', '4,4')).toEqual({
      made: { '4,4': '256' },
      gone: 8,
      gains: ['+256'],
    });
  });
});
