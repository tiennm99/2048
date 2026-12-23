import { describe, expect, it } from 'vitest';
import modes from './opponents.js';
import { added, board, find, play, shares, stateWith, STUCK, valuesOf } from './twists-kit.js';

const tileText = (/** @type {{ cell: string, value: number }} */ { cell, value }) => `${cell} ${value}`;

describe('spiteful-spawn', () => {
  const mode = find(modes, 'spiteful-spawn');

  it('goes beside the largest tile', () => {
    // After the slide: [4,2,_,_], [8,_,_,_], [16,4,2,_] and an empty row.
    const state = stateWith(mode, board([[null, 4, 2, null], [8], [16, 4, 2, null]]));
    expect(shares(mode, state, 'left', tileText, 50)).toEqual({ '0,3 2': 1 });
  });

  it('brings a 4 when a 2 is beside the cell', () => {
    const state = stateWith(mode, board([[null, 64, 8], [null], [2]]));
    expect(shares(mode, state, 'left', tileText, 50)).toEqual({ '0,1 4': 1 });
  });

  it('falls back to a 2 when every cell touches a 2 and a 4', () => {
    const state = stateWith(mode, board([[8, 16, 8, 16], [16, 8, 16, 2], [8, 16, 8, null], [16, 8, 4, 8]]));
    const after = play(mode, { ...state, tiles: state.tiles.filter(({ cell }) => cell !== '3,3') }, 'down');
    expect(added(state, after)).toHaveLength(1);
    // The only gap after this swipe is the end of the last row, between a 2 above and a 4 beside it.
    const gap = stateWith(mode, board([[8, 16, 8, 16], [16, 8, 16, 8], [8, 16, 8, 2], [null, 16, 8, 4]]));
    expect(shares(mode, gap, 'left', tileText, 20)).toEqual({ '3,3 2': 1 });
  });

  it('starts in a corner and places the second tile the same way', () => {
    const near = { '0,0': ['1,0', '0,1'], '3,0': ['2,0', '3,1'], '3,3': ['2,3', '3,2'], '0,3': ['0,2', '1,3'] };
    for (let seed = 0; seed < 60; seed += 1) {
      const [first, second] = /** @type {any} */ (mode.newGame(seed)).tiles;
      expect([2, 4]).toContain(first.value);
      expect(near[/** @type {keyof typeof near} */ (first.cell)]).toContain(second.cell);
      expect(second.value).toBe(first.value === 2 ? 4 : 2);
    }
  });
});

describe('hostile-spawn', () => {
  const mode = find(modes, 'hostile-spawn');

  it('takes the tile that ends the game', () => {
    // The only gap is beside a 2, so a new 2 could merge and a 4 could not.
    const state = stateWith(mode, board([[null, 8, 16, 8], [16, 8, 16, 2], [8, 16, 8, 16], [16, 8, 16, 8]]));
    const after = play(mode, state, 'left');
    expect(added(state, after)).toMatchObject([{ cell: '3,0', value: 4 }]);
    expect(after.over).toBe(true);
  });

  it('starts like classic 2048', () => {
    const cells = new Set();
    for (let seed = 0; seed < 100; seed += 1) {
      const { tiles } = /** @type {any} */ (mode.newGame(seed));
      expect(tiles).toHaveLength(2);
      cells.add(tiles[0].cell);
    }
    expect(cells.size).toBe(16);
  });
});

describe('you-place-tiles', () => {
  const mode = find(modes, 'you-place-tiles');
  /** @type {(cell: string) => import('../contract.js').Action} */
  const at = (cell) => ({ type: 'cells', cells: [cell] });

  it('lets the computer answer every tile with a swipe', () => {
    const before = stateWith(mode, { '0,0': 8, '1,0': 4 });
    const { state, frames } = /** @type {any} */ (mode.play(before, at('3,0')));
    expect(frames).toHaveLength(2);
    expect(frames[0].tiles).toContainEqual(expect.objectContaining({ cell: '3,0', text: '2' }));
    // Swiping down keeps the 4 and the 2 apart, which the computer likes better than packing them.
    expect(state).toMatchObject({ score: 1, swiped: 'down' });
    expect(valuesOf(state)).toEqual({ '0,3': 8, '1,3': 4, '3,3': 2 });
  });

  it('names its score, which is no points', () => {
    expect(mode.scoreName).toBe('Khối đã đặt');
  });

  it('places the number that was chosen', () => {
    const switched = play(mode, stateWith(mode, { '0,0': 64 }), { type: 'tool', tool: 'switch' });
    expect(mode.view(switched).pieces?.[0].tiles[0].text).toBe('4');
    expect(switched.score).toBe(0);
    const after = play(mode, switched, at('1,0'));
    expect(Object.values(valuesOf(after))).toEqual([64, 4]);
    expect(mode.play(after, at(after.tiles[0].cell))).toBeNull();
  });

  it('makes the computer merge when it can', () => {
    const after = play(mode, stateWith(mode, { '0,0': 2, '0,1': 32 }), at('1,0'));
    expect(Object.values(valuesOf(after)).sort()).toEqual([32, 4]);
    expect(after.score).toBe(1);
  });

  it('is won when the computer is stuck, and lost when it makes 128', () => {
    const last = board([[null, 16, 8, 16], ...STUCK.slice(1)]);
    expect(play(mode, stateWith(mode, last), at('0,0'))).toMatchObject({ over: true, won: true });
    const lost = play(mode, stateWith(mode, { '0,0': 64, '1,0': 64 }), at('3,3'));
    expect(lost).toMatchObject({ over: true, won: false });
    expect(mode.view(lost).note).toBe('Máy đã gộp được khối 128.');
  });
});
