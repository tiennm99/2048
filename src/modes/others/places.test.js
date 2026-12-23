import { describe, expect, it } from 'vitest';
import { placeThree, placeThreeHex } from './places.js';

/** @typedef {import('../contract.js').Mode} Mode */

/**
 * Makes a game.
 * @param {Mode} mode Mode.
 * @param {Record<string, number>} blocks Numbers by cell.
 * @param {number[]} values Numbers of the piece.
 * @param {Record<string, any>} [fields] Other fields; `side` turns the piece.
 * @returns {any} The state.
 */
function game(mode, blocks, values, { side = 0, ...fields } = {}) {
  const tiles = Object.entries(blocks).map(([cell, value], index) => ({ key: index + 1, cell, value }));
  return { ...mode.newGame(1), tiles, nextId: tiles.length + 1, piece: { values, side }, ...fields };
}

/** @type {(mode: Mode, state: any, cell: string) => any} */
const place = (mode, state, cell) => mode.play(state, { type: 'cells', cells: [cell] })?.state;
/** @type {(mode: Mode, state: any, tool: string) => any} */
const use = (mode, state, tool) => mode.play(state, { type: 'tool', tool })?.state;
const blocksOf = (/** @type {any} */ { tiles }) =>
  Object.fromEntries(tiles.map((/** @type {any} */ { cell, value }) => [cell, value]));

describe('place-three', () => {
  it('joins three in the cell that was placed', () => {
    const next = place(placeThree, game(placeThree, { '1,1': 2, '2,1': 2 }, [2]), '3,1');
    expect(blocksOf(next)).toEqual({ '3,1': 3 });
    expect(next.score).toBe(6);
  });

  it('does not join two, nor over corners', () => {
    const pair = place(placeThree, game(placeThree, { '1,1': 2 }, [2]), '1,2');
    expect(blocksOf(pair)).toEqual({ '1,1': 2, '1,2': 2 });
    const loose = place(placeThree, game(placeThree, { '1,1': 2, '3,3': 2 }, [2]), '2,2');
    expect(blocksOf(loose)).toEqual({ '1,1': 2, '3,3': 2, '2,2': 2 });
  });

  it('makes an M of 6s that a join completes', () => {
    const state = game(placeThree, { '0,0': 6, '1,0': 6, '3,0': 5, '4,0': 5 }, [5]);
    const next = place(placeThree, state, '2,0');
    expect(blocksOf(next)).toEqual({ '2,0': 7 });
    expect(next.score).toBe(5 * 3 + 6 * 3);
    expect(placeThree.view(next).tiles[0].text).toBe('M');
  });

  it('clears nine cells when three Ms meet', () => {
    const state = game(placeThree, { '1,2': 7, '1,1': 7, '2,1': 6, '3,1': 6, '3,3': 5, '4,3': 5, '0,4': 1, '2,3': 6, '4,4': 1 }, [5]);
    // The 5s make a 6 at 3,2, the 6s an M there, and that M touches no other M.
    const near = place(placeThree, state, '3,2');
    expect(blocksOf(near)).toMatchObject({ '3,2': 7, '1,2': 7, '1,1': 7 });

    const blast = game(placeThree, { '1,2': 7, '1,1': 7, '2,1': 6, '3,1': 6, '2,3': 5, '2,4': 5, '3,3': 1, '0,4': 1 }, [5]);
    const next = place(placeThree, blast, '2,2');
    expect(blocksOf(next)).toEqual({ '0,4': 1 });
    expect(next.score).toBe(15 + 18 + 21);
  });

  it('settles the lower half of a double first', () => {
    // The 1 joins to a 2, which with the other 2s takes in the second half.
    const state = game(placeThree, { '0,0': 1, '0,1': 1, '2,1': 2 }, [2, 1], { side: 2 });
    const next = place(placeThree, state, '2,0');
    expect(blocksOf(next)).toEqual({ '1,0': 3 });
    expect(next.score).toBe(3 + 6);
  });

  it('turns a double by a quarter and tries every side before the end', () => {
    const state = game(placeThree, {}, [1, 2]);
    expect(place(placeThree, state, '4,0')).toBeUndefined();
    const turned = use(placeThree, state, 'rotate');
    expect(blocksOf(place(placeThree, turned, '4,0'))).toEqual({ '4,0': 1, '4,1': 2 });
    expect(use(placeThree, game(placeThree, {}, [1]), 'rotate')).toBeUndefined();
  });

  it('draws numbers up to one below the highest made', () => {
    const numbers = (/** @type {number} */ best) => {
      const found = new Set();
      for (let rng = 0; rng < 200; rng += 1) {
        const next = use(placeThree, game(placeThree, {}, [1], { best, rng: rng * 7919 }), 'trash');
        for (const value of next.piece.values) found.add(value);
      }
      return Math.max(...found);
    };
    expect([1, 3, 4, 5, 6, 7].map(numbers)).toEqual([2, 2, 3, 4, 5, 5]);
  });

  it('is lost when nothing fits and the trash is used', () => {
    const blocks = Object.fromEntries(
      Array.from({ length: 25 }, (_, index) => [`${index % 5},${Math.floor(index / 5)}`, 1 + ((index % 5) + 2 * Math.floor(index / 5)) % 5]),
    );
    delete blocks['0,0'];
    delete blocks['4,4'];
    const state = game(placeThree, blocks, [1, 2]);
    expect(placeThree.actions(state)).toEqual([{ type: 'tool', tool: 'trash', cells: [] }]);
    expect(placeThree.view(state).note).toContain('bỏ');
    expect(placeThree.isState({ ...state, trash: 0, over: true })).toBe(true);
    expect(placeThree.isState({ ...state, trash: 0, over: false })).toBe(false);
  });
});

describe('place-three-hex', () => {
  it('joins three over the sides of hexagons', () => {
    const next = place(placeThreeHex, game(placeThreeHex, { '0,0': 2, '1,0': 2 }, [2]), '0,1');
    expect(blocksOf(next)).toEqual({ '0,1': 3 });
    expect(next.score).toBe(6);
  });

  it('clears a cell and the six around it when three 7s meet', () => {
    const blocks = { '-1,0': 7, '-1,1': 7, '1,0': 6, '1,-1': 6, '0,1': 5, '0,2': 5, '0,-1': 1, '2,0': 1, '1,1': 3 };
    const next = place(placeThreeHex, game(placeThreeHex, blocks, [5]), '0,0');
    expect(blocksOf(next)).toEqual({ '2,0': 1, '1,1': 3 });
    expect(next.score).toBe(15 + 18 + 21);
  });

  it('turns a double through six sides', () => {
    let state = game(placeThreeHex, {}, [1, 2]);
    const seen = [];
    for (let turn = 0; turn < 6; turn += 1) {
      seen.push(Object.keys(blocksOf(place(placeThreeHex, state, '0,0')))[1]);
      state = use(placeThreeHex, state, 'rotate');
    }
    expect(seen).toEqual(['1,0', '0,1', '-1,1', '-1,0', '0,-1', '1,-1']);
    expect(state.piece.side).toBe(0);
  });
});
